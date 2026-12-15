#!/usr/bin/env python3
"""Build and check pixel-art layers, tiled platforms, sprite sheets and Phaser atlases."""
import argparse
import fcntl
import json
from datetime import date
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

from palette import PANEL_FILL, hex_to_rgb, is_palette_only, quantize_image
from sprite_pipeline import ART, ASSETS, MANIFEST, ROOT, split
from sprite_pixels import MASTER, INK, key, outline, recolour

SPECS = ART / "specs/assets"
TOOL = "tools/asset_pipeline.py"
PARTIAL = ART / "manifest.d/assets.json"


def mini(spec):
    """Derive a mini-scale spec from its full-size twin (`mini_of`), reducing from the same raw art.

    `scale` multiplies every row size, padding and `hold` box (props, chasers, obstacles).
    `size` plus `padding` instead sets one cell for every row, for atlases where the figure should
    fill a fixed share of the cell (guests). Raw `boxes` and `crop` are untouched, so the reduction
    always starts from the original image and never from the shipped full-size PNG.
    """
    base = json.loads((SPECS / f"{spec['mini_of']}.json").read_text())
    out = {**base, "output": spec["output"]}
    if "prompt_file" in spec:
        out["prompt_file"] = spec["prompt_file"]

    def fit(row):
        row = dict(row)
        if "scale" in spec:
            k = spec["scale"]
            row["size"] = [max(1, round(n * k)) for n in row["size"]]
            if "padding" in row:
                row["padding"] = round(row["padding"] * k)
            if "hold" in row:
                w, h = row["size"]
                left, top, right, bottom = (round(n * k) for n in row["hold"])
                row["hold"] = [min(left, w - 1), min(top, h - 1), min(right, w), min(bottom, h)]
        else:
            row["size"], row["padding"] = spec["size"], spec.get("padding", 0)
        return row

    if "rows" in base:
        out["rows"] = [fit(r) for r in base["rows"]]
    else:
        out.update({**fit(base), "output": spec["output"]})
    out["mini_of"] = spec["mini_of"]
    return out


def downsample(image, size):
    if any(n <= 0 or n > src for n, src in zip(size, image.size)):
        raise ValueError(f"Cannot reduce {image.size} to {size}")
    return image.resize(tuple(size), Image.Resampling.BOX)


def source(spec):
    image = Image.open(ART / "raw" / spec["path"]).convert("RGBA")
    if "crop" in spec:
        x, y, r, b = spec["crop"]
        if x < 0 or y < 0 or r > image.width or b > image.height:
            raise ValueError("Crop outside the source")
        image = image.crop((x, y, r, b))
    if "chroma" not in spec:
        return image
    cutout = key(image, spec["chroma"])
    if spec.get("solid"):
        # A saturated purple inside a closed shape can trip the magenta key.
        # Restore only enclosed areas, preserving de-spill on the silhouette.
        mask = ImageOps.expand(cutout.getchannel("A"), 1)
        ImageDraw.floodfill(mask, (0, 0), 128)
        holes = mask.crop((1, 1, image.width+1, image.height+1)).point(lambda a: 255 if a == 0 else 0)
        cutout.paste(image, mask=holes)
    return cutout


def colour(value):
    if value not in MASTER - {INK}:
        raise ValueError(f"Use a master colour, reserving ink for edges: {value}")
    return hex_to_rgb(value)


def backdrop(spec):
    image = downsample(source(spec), spec["size"])
    # Grade into a narrow, cool range. Stage ramps preserve a few distinct
    # hues even where an unrestricted RGB match would collapse into grey.
    low, span = {"far": (62, 71), "mid": (42, 84)}[spec["depth"]]
    pixels = np.array(image)
    rgb = pixels[:, :, :3].astype(np.float32)
    light = rgb @ np.array([0.24, 0.62, 0.14], np.float32)
    # Suppress single-pixel colour noise around the boundaries of large fog bands.
    if spec.get("smooth", False):
        light = np.asarray(Image.fromarray(light.astype(np.uint8)).filter(ImageFilter.MedianFilter(5)), dtype=np.float32)
    black, white = spec.get("levels", [0, 255])
    if not 0 <= black < white <= 255:
        raise ValueError("Expected increasing levels between 0 and 255")
    value = np.clip((light - black) / (white - black), 0, 1)
    if "ramp" in spec:
        def grade(ramp):
            colours = np.array([colour(c) for c in ramp])
            return colours[np.minimum((value * len(ramp)).astype(int), len(ramp) - 1)]

        pixels[:, :, :3] = grade(spec["ramp"])
        if "warm" in spec:
            warm = rgb[:, :, 0] > rgb[:, :, 2] + spec.get("threshold", 8)
            pixels[warm, :3] = grade(spec["warm"])[warm]
        visible = pixels[:, :, 3] >= 128
        pixels[~visible] = 0
        pixels[visible, 3] = 255
        return Image.fromarray(pixels)
    pixels[:, :, :3] = np.clip((low + span * value[:, :, None])
                                + (rgb - light[:, :, None]) * 0.12 + [-4, 0, 10], 0, 255)
    return quantize_image(Image.fromarray(pixels))


def block(spec):
    w, h = spec["size"]
    image = source(spec)
    tile = downsample(image, spec.get("tile", image.size))
    if tile.getchannel("A").getextrema() != (255, 255):
        raise ValueError("Block textures must be opaque")
    tile = Image.blend(Image.new("RGBA", tile.size, "#29203b"), tile, spec.get("gain", 0.72))
    tile = quantize_image(tile)
    if "remap" in spec:
        tile = recolour(tile, spec["remap"])
    result = Image.new("RGBA", (w, h))
    face, lip, shadow = map(colour, spec["top"])
    height = spec.get("height", 7)
    if not 3 <= height < h - 3:
        raise ValueError("Invalid top face height")
    for y in range(height + 3, h, tile.height):
        for x in range(0, w, tile.width):
            result.paste(tile, (x, y))
    draw = ImageDraw.Draw(result)
    draw.rectangle((0, 0, w - 1, 2), fill="#ffffff")
    draw.rectangle((0, 3, w - 1, height), fill=face)
    draw.line((0, height + 1, w - 1, height + 1), fill=lip)
    draw.line((0, height + 2, w - 1, height + 2), fill=shadow)
    for x in range(spec.get("joint", w), w, spec.get("joint", w)):
        draw.line((x, 3, x, height + 1), fill=lip)
        draw.point((x + 1, 3), fill="#ffffff")
    return outline(result)


def sprites(spec):
    if "boxes" in spec:
        raw = source(spec)
        cells = [raw.crop(box) for box in spec["boxes"]]
    elif "grid" in spec:
        if "crop" in spec:
            raise ValueError("Use boxes for a cropped sprite grid")
        cells = split(spec, spec["chroma"])
    else:
        raw = source(spec)
        if not raw.getbbox():
            raise ValueError("Empty sprite")
        cells = [raw.crop(raw.getbbox())]
    w, h = spec["size"]
    pad = spec.get("padding", 0)
    if pad < 0 or 2 * pad >= min(w, h):
        raise ValueError("Invalid padding")
    anchor = {"center": 0.5, "bottom": 1, "top": 0}[spec.get("origin", "center")]
    indices = spec.get("cells", range(len(cells)))
    turns = spec.get("turns", [0] * len(indices))
    first = None
    for index, turn in zip(indices, turns, strict=True):
        im = cells[index]
        if turn:
            im = im.transpose({1: Image.Transpose.ROTATE_270, 2: Image.Transpose.ROTATE_180,
                               3: Image.Transpose.ROTATE_90}[turn])
        target = (w - 2 * pad, h - 2 * pad)
        if "boxes" not in spec:
            scale = min(target[0] / im.width, target[1] / im.height)
            target = [round(n * scale) for n in im.size]
        im = downsample(im, target)
        im = quantize_image(im)
        if "remap" in spec:
            im = recolour(im, spec["remap"])
        if spec.get("outline", True):
            im = outline(im)
        frame = Image.new("RGBA", (w, h))
        y = pad + int((h - 2 * pad - im.height) * anchor)
        frame.paste(im, ((w - im.width) // 2, y))
        if first is None:
            first = frame
        elif "hold" in spec:
            box = spec["hold"]
            frame.paste(first.crop(box), box[:2])
            if spec.get("outline", True):
                frame = outline(frame)
        yield frame


def layout(spec):
    """Plain sheets use equal cells. Atlas rows may each have a different size."""
    if "rows" not in spec:
        cols, rows = spec.get("grid", [1, 1])
        count = len(spec.get("cells", spec.get("boxes", range(cols * rows))))
        cols = spec.get("columns", min(cols, count))
        w, h = spec["size"]
        return (w * cols, h * ((count + cols - 1) // cols)), None
    frames = {}
    width = y = 0
    for row in spec["rows"]:
        w, h = row["size"]
        for i, name in enumerate(row["names"]):
            if name in frames:
                raise ValueError(f"Duplicate frame {name}")
            frames[name] = dict(frame=dict(x=i*w, y=y, w=w, h=h), rotated=False, trimmed=False,
                                spriteSourceSize=dict(x=0, y=0, w=w, h=h), sourceSize=dict(w=w, h=h))
        width = max(width, w * len(row["names"]))
        y += h
    meta = dict(image=Path(spec["output"]).name, format="RGBA8888", scale="1", size=dict(w=width, h=y))
    return (width, y), dict(frames=frames, meta=meta)


def sheet(spec):
    size, atlas = layout(spec)
    image = Image.new("RGBA", size)
    if atlas:
        for row in spec["rows"]:
            for name, sprite in zip(row["names"], sprites(row), strict=True):
                box = atlas["frames"][name]["frame"]
                image.paste(sprite, (box["x"], box["y"]))
    else:
        w, h = spec["size"]
        cols = size[0] // w
        for i, sprite in enumerate(sprites(spec)):
            image.paste(sprite, (i % cols * w, i // cols * h))
    return image


def review(name, image):
    w, h = image.size
    panel = Image.new("RGB", (max(120, 2*w + 16), 3*h + 24), PANEL_FILL)
    panel.paste(image, (8, 8), image)
    zoom = image.resize((w*2, h*2), Image.Resampling.NEAREST)
    panel.paste(zoom, (8, h+16), zoom)
    path = ART / "review" / f"assets_{name}.png"
    path.parent.mkdir(exist_ok=True)
    panel.save(path)


def check(spec):
    path = ASSETS / spec["output"]
    size, atlas = layout(spec)
    with Image.open(path) as image:
        if image.format != "PNG" or image.mode != "RGBA" or image.size != size:
            raise ValueError(f"{path}: expected RGBA PNG {size}, got {image.mode} {image.size}")
        if not is_palette_only(image):
            raise ValueError(f"{path}: invalid palette or non-binary alpha")
        alpha = image.getchannel("A").getextrema()
        if not alpha[1] or ((spec["mode"] == "block" or spec.get("depth") == "far") and not alpha[0]):
            raise ValueError(f"{path}: empty or missing opaque surface")
        if "chroma" in spec and spec["mode"] == "backdrop" and alpha[0]:
            raise ValueError(f"{path}: expected transparent sky")
        if spec["mode"] == "block" and outline(image).tobytes() != image.tobytes():
            raise ValueError(f"{path}: open edge")
        if atlas:
            if json.loads(path.with_suffix(".json").read_text()) != atlas:
                raise ValueError(f"{path}: atlas does not match spec")
            for row in spec["rows"]:
                for name in row["names"]:
                    rect = atlas["frames"][name]["frame"]
                    x, y, w, h = (rect[k] for k in ("x", "y", "w", "h"))
                    frame = image.crop((x, y, x + w, y + h))
                    if not frame.getbbox() or (row.get("outline", True) and frame.tobytes() != outline(frame).tobytes()):
                        raise ValueError(f"{path}: empty frame or open outline in {name}")
    print(f"{spec['output']} {size[0]}x{size[1]} OK")


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(data, indent=2) + "\n")
    temporary.replace(path)


def update_manifest(files, spec):
    entries = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else []
    by_path = {row["path"]: row for row in entries}
    sources = sorted({"art_src/raw/" + row["path"] for row in spec.get("rows", [spec])})
    for path, kind in files.items():
        name = path.relative_to(ROOT).as_posix()
        by_path[name] = dict(
            path=name, kind=kind, source_raw=sources, tool=TOOL,
            prompt_file=spec.get("prompt_file", "art_src/prompts/env.md"),
            generator="OpenAI image generation via Codex",
            license="Project-owned, AI-generated; original design",
            created=by_path.get(name, {}).get("created", date.today().isoformat()))
    write_json(MANIFEST, list(by_path.values()))
    write_json(PARTIAL, [r for r in by_path.values() if r.get("tool") == TOOL])


def build(name, spec):
    mode = spec["mode"]
    image = {"sprite": sheet, "block": block, "backdrop": backdrop}[mode](spec)
    path = ASSETS / spec["output"]
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path)
    files = {path: mode}
    _, atlas = layout(spec)
    if atlas:
        metadata = path.with_suffix(".json")
        write_json(metadata, atlas)
        files[metadata] = "sprite_atlas"
    check(spec)
    review(name, image)
    update_manifest(files, spec)


def load(path):
    spec = json.loads(path.read_text())
    return mini(spec) if "mini_of" in spec else spec


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("specs", nargs="*", help="spec names or paths in art_src/specs/assets")
    parser.add_argument("--check", action="store_true", help="verify exports without rewriting them")
    args = parser.parse_args()
    if not args.specs and not args.check:
        parser.error("Choose at least one spec")
    paths = [SPECS / (Path(s).stem + ".json") for s in args.specs] or sorted(SPECS.glob("*.json"))
    if not paths:
        parser.error("No asset specs found")
    # util-linux flock passes the locked descriptor to its child. Reuse it:
    # opening and locking the file a second time would deadlock against the parent.
    with (ART / ".pipeline.lock").open("a") as lock:
        inherited = next((int(p.name) for p in Path("/proc/self/fd").glob("[0-9]*")
                          if int(p.name) != lock.fileno() and p.resolve() == Path(lock.name)), lock.fileno())
        fcntl.flock(inherited, fcntl.LOCK_EX)
        for path in paths:
            spec = load(path)
            if args.check:
                check(spec)
            else:
                build(path.stem, spec)


if __name__ == "__main__":
    main()
