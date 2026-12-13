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

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "art_src"
ASSETS = ROOT / "public/assets"
MANIFEST = ROOT / "ASSET_MANIFEST.json"
CELL, X, Y = 96, 48, 88
COLS = 6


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


def place(sprite, nudge):
    dx, dy = nudge
    x, y = X - sprite.width // 2 + dx, Y - sprite.height + dy
    if x < 0 or y < 0 or x + sprite.width > CELL or dy > 0:
        raise ValueError(f"Outside safe bounds: {sprite.size} at {(x,y)}")
    frame = Image.new("RGBA", (CELL, CELL))
    frame.paste(sprite, (x, y))
    return frame


def process_frames(spec, names):
    sheets = {k: split(s, spec["chroma"]) for k, s in spec["sheets"].items()}
    sources = {n: sheets[s][i] for n, (s, i) in spec["frames"].items()}
    if set(sources) != set(names):
        raise ValueError(f"Check frame names: {set(sources) ^ set(names)}")
    if spec["frames"]["idle_1"] != spec["frames"]["idle_0"]:
        raise ValueError("Both idle frames must use the same source")
    scale = 56 / sources["idle_0"].height
    frames = {}
    for name in names:
        if name == "idle_1":
            # Remove one torso row. Independent renders cause the whole face to flicker.
            data = np.asarray(frames["idle_0"])
            row = spec.get("breath_row", 65)
            frame = Image.fromarray(np.delete(np.pad(data, ((1, 0), (0, 0), (0, 0))), row + 1, 0))
        else:
            sprite = reduce_art(sources[name], scale, spec["swatches"])
            frame = place(sprite, spec.get("nudges", {}).get(name, [0, 0]))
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


def costume_swap(frames, spec, remap):
    # Costume and skin often quantize to the same tones. Restrict changes
    # to the garment region whenever the swatch alone is ambiguous.
    variants = {}
    for name, image in frames.items():
        shifted = image.copy()
        for region in spec.get("regions", {}).get(name, spec.get("costume", [[0, 0, CELL, CELL]])):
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


def pack(frames, hero):
    atlas = Image.new("RGBA", (CELL * COLS, CELL * 3))
    records = {}
    for i, (name, image) in enumerate(frames.items()):
        x, y = i % COLS * CELL, i // COLS * CELL
        atlas.paste(image, (x, y))
        size = dict(w=CELL, h=CELL)
        records[name] = dict(frame=dict(x=x, y=y, **size), rotated=False, trimmed=False,
                             spriteSourceSize=dict(x=0, y=0, **size), sourceSize=size)
    meta = dict(image=f"{hero}.png", format="RGBA8888", scale="1",
                size=dict(w=atlas.width, h=atlas.height))
    return atlas, dict(frames=records, meta=meta)


def update_manifest(files, spec):
    entries = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else []
    by_path = {row["path"]: row for row in entries}
    for path, kind in files.items():
        name = path.relative_to(ROOT).as_posix()
        sources = [spec["portrait"]] if kind in ["portrait", "icon"] else spec["sheets"].values()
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


def build(hero):
    spec = json.loads((ART / "specs" / f"{hero}.json").read_text())
    if not set(spec["swatches"].values()) <= MASTER - {INK} or len(spec["variants"]) != 3:
        raise ValueError("Use master colours, reserving ink for edges, and three swaps.")
    names, anims = contract()
    frames = process_frames(spec, names)
    atlas, metadata = pack(frames, hero)
    variants = [pack(costume_swap(frames, spec, remap), hero)[0] for remap in spec["variants"]]
    portrait, icon = portrait_pair(spec)
    folder = ASSETS / "characters"
    files = {}
    for path, kind, image in [
        (folder / f"{hero}.png", "character", atlas),
        (ASSETS / f"portraits/{hero}.png", "portrait", portrait),
        (ASSETS / f"icons/{hero}.png", "icon", icon),
        *((folder / f"{hero}_v{i}.png", "character_variant", v) for i, v in enumerate(variants, 1))
    ]:
        path.parent.mkdir(parents=True, exist_ok=True)
        image.save(path)
        files[path] = kind
    atlas_json = folder / f"{hero}.json"
    atlas_json.write_text(json.dumps(metadata, indent=2) + "\n")
    files[atlas_json] = "character_atlas"
    review(ART / "review", hero, frames, anims, [atlas, *variants], portrait, icon)
    update_manifest(files, spec)
    print(f"{hero}: {len(frames)} frames, {len(files)} shipped files")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("heroes", nargs="+", help="hero ids in art_src/specs")
    for hero_id in parser.parse_args().heroes:
        build(hero_id)
