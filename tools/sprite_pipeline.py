#!/usr/bin/env python3
"""Build a character's atlas, palettes, mug shots, review material and manifest."""
import argparse
import json
import re
from datetime import date
from pathlib import Path

import numpy as np
from palette import hex_to_rgb
from PIL import Image

from sprite_pixels import MASTER, INK, key, recolour, reduce_art, remove_flecks
from sprite_review import review
from sprite_hd import build_hd

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "art_src"
ASSETS = ROOT / "public/assets"
MANIFEST = ROOT / "ASSET_MANIFEST.json"
CELL, X, Y = 96, 48, 88
COLS = 6
HEIGHT = 56


class Profile:
    """One output scale: cell size, feet anchor and standing height. `k` maps full-size spec
    coordinates to this scale, measured from the feet anchor so a face rectangle stays on the face."""

    def __init__(self, name, cell, x, y, height, suffix):
        self.name, self.cell, self.x, self.y, self.height, self.suffix = name, cell, x, y, height, suffix
        self.k = height / HEIGHT

    def pt(self, x, y):
        return round(self.x + (x - X) * self.k), round(self.y + (y - Y) * self.k)

    def rect(self, box):
        left, top = self.pt(box[0], box[1])
        right, bottom = self.pt(box[2], box[3])
        return [left, top, max(right, left + 1), max(bottom, top + 1)]


# Mini heroes (Maze Mayhem, Chaos Crew) come from the same raw sheets, reduced once, never from the
# 96 px atlas. Keep these numbers equal to CHAR_MINI_* in src/core/contracts.ts (contract() checks).
FULL = Profile("full", CELL, X, Y, HEIGHT, "")
MINI = Profile("mini", 64, 32, 59, 38, "_mini")


def combat_frames():
    """The six optional combat frame names, in sheet order (COMBAT_FRAMES in src/core/contracts.ts)."""
    source = (ROOT / "src/core/contracts.ts").read_text()
    names = re.findall(r"""['"](\w+)['"]""", re.search(r"COMBAT_FRAMES\s*=\s*\[(.*?)\]", source, re.S)[1])
    if len(names) != 6:
        raise ValueError("Combat contract changed. Check COMBAT_FRAMES in src/core/contracts.ts.")
    return names


def contract():
    """Read the fixed list and rates from the game's single source of truth."""
    source = (ROOT / "src/core/contracts.ts").read_text()
    frames = re.search(r"CHARACTER_FRAMES\s*=\s*\[(.*?)\]", source, re.S)[1]
    names = re.findall(r"""['"](\w+)['"]""", frames)
    anims = {}
    for name, sequence, rate in re.findall(
        r"(\w+):\s*\{\s*frames:\s*\[(.*?)\],\s*fps:\s*(\d+)", source, re.S
    ):
        anims[name] = (re.findall(r"""['"](\w+)['"]""", sequence), int(rate))
    if len(names) != 18 or not all(re.search(rf"{k}\s*=\s*{n}\b", source) for k, n in
                                  [("CHAR_CELL", CELL), ("CHAR_FEET_X", X), ("CHAR_FEET_Y", Y)]):
        raise ValueError("Atlas contract changed. Check src/core/contracts.ts.")
    if not all(re.search(rf"{k}\s*=\s*{n}\b", source) for k, n in
               [("CHAR_MINI_CELL", MINI.cell), ("CHAR_MINI_FEET_X", MINI.x),
                ("CHAR_MINI_FEET_Y", MINI.y), ("CHAR_MINI_HEIGHT", MINI.height)]):
        raise ValueError("Mini atlas contract changed. Check CHAR_MINI_* in src/core/contracts.ts.")
    return names, anims


def cuts(occupied, count):
    """Snap approximate grid cuts to empty gutters to avoid splitting extremities."""
    step = len(occupied) / count
    clear = np.flatnonzero(~occupied)
    bounds = [0]
    for i in range(1, count):
        target = round(i * step)
        if not len(clear) or min(abs(clear - target)) > step * 0.2:
            raise ValueError(f"No gutter around {target}. Check for touching poses.")
        bounds.append(int(clear[np.argmin(abs(clear - target))]))
    bounds.append(len(occupied))
    return list(zip(bounds, bounds[1:]))


def split(sheet, chroma):
    image = key(Image.open(ART / "raw" / sheet["path"]), chroma)
    solid = np.asarray(image)[:, :, 3] > 0
    cols, rows = sheet.get("grid", [3, 2])
    cells = []
    for top, bottom in cuts(solid.any(axis=1), rows):
        for left, right in cuts(solid[top:bottom].any(axis=0), cols):
            part = image.crop((left, top, right, bottom))
            if not part.getbbox():
                raise ValueError(f"Empty cell {len(cells)} in {sheet['path']}")
            cells.append(part.crop(part.getbbox()))
    return cells


def place(sprite, nudge, prof=FULL):
    dx, dy = nudge
    x, y = prof.x - sprite.width // 2 + dx, prof.y - sprite.height + dy
    if x < 0 or y < 0 or x + sprite.width > prof.cell or dy > 0:
        raise ValueError(f"Outside safe bounds: {sprite.size} at {(x,y)}")
    frame = Image.new("RGBA", (prof.cell, prof.cell))
    frame.paste(sprite, (x, y))
    return frame


def fit_spec(spec, prof):
    """Return the spec with 96 px cell coordinates moved to `prof`.

    A hero spec may carry a `mini` object. Its keys replace the derived value one by one, for the
    few frames where a hand-tuned correction beats the automatic mapping.
    """
    if prof is FULL:
        return spec
    out = dict(spec)
    out["nudges"] = {n: [round(dx * prof.k), round(dy * prof.k)] for n, (dx, dy) in spec.get("nudges", {}).items()}
    out["reuse"] = {n: [[other, prof.rect(box), list(prof.pt(*at))] for other, box, at in rows]
                    for n, rows in spec.get("reuse", {}).items()}
    out["cleanup"] = {n: [[*prof.pt(x, y), max(1, round(length * prof.k)), colour]
                          for x, y, length, colour in rows] for n, rows in spec.get("cleanup", {}).items()}
    out["depth"] = {n: [prof.rect(box), remap] for n, (box, remap) in spec.get("depth", {}).items()}

    def regions(rows):
        return [[*prof.rect(r[:4]), *r[4:]] for r in rows]

    out["costume"] = regions(spec.get("costume", [[0, 0, CELL, CELL]]))
    out["regions"] = {n: regions(rows) for n, rows in spec.get("regions", {}).items()}
    out["breath_row"] = prof.pt(0, spec.get("breath_row", 65))[1]
    for key, value in spec.get("mini", {}).items():
        out[key] = {**out.get(key, {}), **value} if isinstance(value, dict) else value
    return out


def with_combat(spec, hero, prof=FULL):
    """Return the spec plus the optional "combat" sheet, and the frame names it adds (else []).

    The sheet is used when the spec lists it, or when `art_src/raw/characters/<id>_combat.png` exists
    (then cells 0-5 map to COMBAT_FRAMES in order, so a hero needs no spec edit). Mini atlases never
    carry combat frames. A hero without the sheet gets the spec back untouched, so its build is unchanged.
    """
    extra = combat_frames()
    if prof is not FULL:
        return spec, []
    listed = [n for n in extra if n in spec["frames"]]
    if not listed and "combat" not in spec["sheets"]:
        path = f"characters/{hero}_combat.png"
        if not (ART / "raw" / path).is_file():
            return spec, []
        spec = {**spec, "sheets": {**spec["sheets"], "combat": {"path": path}},
                "frames": {**spec["frames"], **{n: ["combat", i] for i, n in enumerate(extra)}}}
    elif listed and len(listed) != len(extra):
        raise ValueError(f"Combat frames come as all six or none. Missing: {sorted(set(extra) - set(listed))}")
    elif not listed:
        spec = {**spec, "frames": {**spec["frames"], **{n: ["combat", i] for i, n in enumerate(extra)}}}
    return spec, extra


def process_frames(spec, names, prof=FULL):
    spec = fit_spec(spec, prof)
    unknown = set(spec["frames"]) - set(names) - set(combat_frames())
    missing = set(names) - set(spec["frames"])
    if unknown or missing:
        raise ValueError(f"Check frame names: {sorted(unknown | missing)}")
    # Split only the sheets the requested frames come from (the mini build skips the combat sheet).
    used = {spec["frames"][n][0] for n in names}
    sheets = {k: split(s, spec["chroma"]) for k, s in spec["sheets"].items() if k in used}
    sources = {n: sheets[spec["frames"][n][0]][spec["frames"][n][1]] for n in names}
    if spec["frames"]["idle_1"] != spec["frames"]["idle_0"]:
        raise ValueError("Both idle frames must use the same source")
    scale = prof.height / sources["idle_0"].height
    frames = {}
    for name in names:
        if name == "idle_1":
            # Remove one torso row. Independent renders cause the whole face to flicker.
            data = np.asarray(frames["idle_0"])
            row = spec["breath_row"] if prof is not FULL else spec.get("breath_row", 65)
            frame = Image.fromarray(np.delete(np.pad(data, ((1, 0), (0, 0), (0, 0))), row + 1, 0))
        else:
            sprite = reduce_art(sources[name], scale, spec["swatches"])
            frame = place(sprite, spec.get("nudges", {}).get(name, [0, 0]), prof)
        for other, box, offset in spec.get("reuse", {}).get(name, []):
            frame.paste(frames[other].crop(box), offset)
        # Small approved corrections restore expression lines lost to reduction.
        for x, y, length, colour in spec.get("cleanup", {}).get(name, []):
            if colour not in MASTER - {INK}:
                raise ValueError(f"Unknown correction colour {colour}")
            for col in range(x, x + length):
                if frame.getpixel((col, y))[3]:
                    frame.putpixel((col, y), (*hex_to_rgb(colour), 255))
        if name in spec.get("depth", {}):
            box, ramp = spec["depth"][name]
            frame.paste(recolour(frame.crop(box), ramp), box[:2])
        frames[name] = remove_flecks(frame)
    return frames


def costume_swap(frames, spec, remap, prof=FULL):
    # Costume and skin often quantize to the same tones. Restrict changes
    # to the garment region whenever the swatch alone is ambiguous.
    spec = fit_spec(spec, prof)
    variants = {}
    for name, image in frames.items():
        shifted = image.copy()
        for region in spec.get("regions", {}).get(name, spec.get("costume", [[0, 0, prof.cell, prof.cell]])):
            x, y, right, bottom, *palette = region
            colours = {k: v for k, v in remap.items() if not palette or k in palette}
            shifted.paste(recolour(image.crop((x, y, right, bottom)), colours), (x, y))
        variants[name] = shifted
    return variants


def portrait_pair(spec):
    photo = spec["portrait"]
    raw = key(Image.open(ART / "raw" / photo["path"]), spec["chroma"])
    if raw.width != raw.height:
        raise ValueError("Portrait source must be square")
    portrait = reduce_art(raw, 160 / raw.width, spec["swatches"])
    x, y, span = photo["head"]
    if min(x, y) < 0 or max(x, y) + span > 160:
        raise ValueError("Head region extends outside portrait")
    crop = portrait.crop((x, y, x + span, y + span))
    identity = {c: c for c in sorted(set(spec["swatches"].values()))}
    return portrait, reduce_art(crop, 48 / span, identity)


def pack(frames, hero, prof=FULL):
    CELL = prof.cell
    rows = max(3, -(-len(frames) // COLS))  # 18 frames: 3 rows as always. With combat frames: 4.
    atlas = Image.new("RGBA", (CELL * COLS, CELL * rows))
    records = {}
    for i, (name, image) in enumerate(frames.items()):
        x, y = i % COLS * CELL, i // COLS * CELL
        atlas.paste(image, (x, y))
        size = dict(w=CELL, h=CELL)
        records[name] = dict(frame=dict(x=x, y=y, **size), rotated=False, trimmed=False,
                             spriteSourceSize=dict(x=0, y=0, **size), sourceSize=size)
    meta = dict(image=f"{hero}{prof.suffix}.png", format="RGBA8888", scale="1",
                size=dict(w=atlas.width, h=atlas.height))
    return atlas, dict(frames=records, meta=meta)


def update_manifest(files, spec):
    entries = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else []
    # Drop HD rows whose file is gone (the pilot's PNGs, replaced by WebP).
    by_path = {row["path"]: row for row in entries
               if "/hd/" not in row["path"] or (ROOT / row["path"]).exists()}
    for path, kind in files.items():
        name = path.relative_to(ROOT).as_posix()
        sources = [spec["portrait"]] if kind in ["portrait", "icon", "portrait_hd"] else spec["sheets"].values()
        by_path[name] = dict(
            path=name, kind=kind, source_raw=["art_src/raw/" + s["path"] for s in sources],
            tool="tools/sprite_pipeline.py", prompt_file="art_src/prompts/characters.md",
            generator="OpenAI image generation via Codex",
            license="Project-owned, AI-generated; original design",
            created=by_path.get(name, {}).get("created", date.today().isoformat()))
    MANIFEST.write_text(json.dumps(list(by_path.values()), indent=2) + "\n")
    # Keep a matching contribution for builds that merge font and placeholder manifests.
    partial = ART / "manifest.d" / "characters.json"
    partial.parent.mkdir(exist_ok=True)
    records = [row for row in by_path.values() if row.get("tool") == "tools/sprite_pipeline.py"]
    partial.write_text(json.dumps(records, indent=2) + "\n")


def build(hero, prof=FULL):
    spec = json.loads((ART / "specs" / f"{hero}.json").read_text())
    if not set(spec["swatches"].values()) <= MASTER - {INK} or len(spec["variants"]) != 3:
        raise ValueError("Use master colours, reserving ink for edges, and three swaps.")
    names, anims = contract()
    spec, extra = with_combat(spec, hero, prof)
    frames = process_frames(spec, names + extra, prof)
    atlas, metadata = pack(frames, hero, prof)
    variants = [pack(costume_swap(frames, spec, remap, prof), hero, prof)[0] for remap in spec["variants"]]
    folder = ASSETS / "characters"
    sfx = prof.suffix
    outputs = [(folder / f"{hero}{sfx}.png", "character" + sfx, atlas),
               *((folder / f"{hero}{sfx}_v{i}.png", "character_variant" + sfx, v)
                 for i, v in enumerate(variants, 1))]
    portrait = icon = None
    if prof is FULL:
        portrait, icon = portrait_pair(spec)
        outputs += [(ASSETS / f"portraits/{hero}.png", "portrait", portrait),
                    (ASSETS / f"icons/{hero}.png", "icon", icon)]
    files = {}
    for path, kind, image in outputs:
        path.parent.mkdir(parents=True, exist_ok=True)
        image.save(path)
        files[path] = kind
    atlas_json = folder / f"{hero}{sfx}.json"
    atlas_json.write_text(json.dumps(metadata, indent=2) + "\n")
    files[atlas_json] = "character_atlas" + sfx
    review(ART / "review", hero + sfx, frames, anims, [atlas, *variants], portrait, icon)
    update_manifest(files, spec)
    print(f"{hero}{sfx}: {len(frames)} frames{' (with combat)' if extra else ''}, {len(files)} shipped files")


def build_hd_set(hero, mini=False):
    """Smooth HD atlases (graphics setting "HD") from the same raw sheets; see tools/sprite_hd.py."""
    spec = json.loads((ART / "specs" / f"{hero}.json").read_text())
    names, _ = contract()
    spec, extra = with_combat(spec, hero, MINI if mini else FULL)
    update_manifest(build_hd(hero, spec, names + extra, mini, ROOT, ART, split), spec)


def hero_ids():
    """Every id that has a spec with raw sheets (the asset specs live in a subfolder)."""
    return sorted(p.stem for p in (ART / "specs").glob("*.json") if "sheets" in json.loads(p.read_text()))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("heroes", nargs="*", help="hero ids in art_src/specs")
    parser.add_argument("--mini", action="store_true",
                        help="write only the 2/3 scale <id>_mini atlases (64 px cell) for Maze Mayhem and Chaos Crew")
    parser.add_argument("--both", action="store_true",
                        help="write the full atlas and then the mini atlas; use this for a new hero")
    parser.add_argument("--all", action="store_true", help="every hero that has a spec")
    parser.add_argument("--hd", action="store_true",
                        help="write only the smooth HD atlases (full and mini) to public/assets/characters/hd/")
    args = parser.parse_args()
    heroes = hero_ids() if args.all else args.heroes
    if not heroes:
        parser.error("Give hero ids or --all")
    # Reduce from raw, once per scale. Run under `flock art_src/.pipeline.lock`.
    for hero_id in heroes:
        if args.hd:
            build_hd_set(hero_id)
            build_hd_set(hero_id, mini=True)
            continue
        if not args.mini:
            build(hero_id, FULL)
        if args.mini or args.both:
            build(hero_id, MINI)


if __name__ == "__main__":
    main()
