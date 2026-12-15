"""HD hero atlases: the same frames, names and anchors as the pixel atlas, H times bigger and smooth.

The pixel build (sprite_pipeline.build) quantizes to the master palette and draws a 1 px ink outline.
The HD build skips all of that: it keys the raw sheet, removes the green fringe, and shrinks with
Lanczos on premultiplied alpha, so edges stay soft and clean. It also writes a rim atlas (the "pop"
white outline, one logical pixel = H HD pixels wide) because the runtime rim bake in
src/core/fx/pop.ts is too slow on textures this big.

Output: public/assets/characters/hd/<id>{,_v1..3,_rim}.webp (atlas json names the .webp) + <id>.json, the same for <id>_mini, and
public/assets/portraits/hd/<id>.webp. Keep H equal to HD_SCALE in src/core/characters/hd.ts.
"""
import json

import numpy as np
from PIL import Image, ImageFilter

from palette import hex_to_rgb as rgb
from sprite_pixels import key

# HD cells are H times the pixel cells. 3 matches a 1440p screen 1:1, is a gentle 0.67 downscale at
# 1080p and a mild upscale at 4K; 4 would double the files for detail most screens cannot show.
H = 3
FULL_PIXEL = dict(cell=96, x=48, y=88, height=56)
MINI_PIXEL = dict(cell=64, x=32, y=59, height=38)


WEBP_QUALITY = 86


def save_webp(image, path):
    """Lossy WebP with alpha: about a fifth of the PNG size. Colour under fully transparent pixels is
    cleared (exact=False) so it cannot bleed into soft edges."""
    image.save(path, "WEBP", quality=WEBP_QUALITY, alpha_quality=95, method=6)
    path.with_suffix(".png").unlink(missing_ok=True)  # the pilot's PNG twin


def premultiplied_resize(image, size):
    """Lanczos on premultiplied RGBA, so transparent (keyed green) pixels do not bleed into edges."""
    data = np.asarray(image.convert("RGBA")).astype(np.float32) / 255
    a = data[:, :, 3:4]
    pre = np.concatenate([data[:, :, :3] * a, a], axis=2)
    channels = [Image.fromarray(pre[:, :, i]).resize(size, Image.Resampling.LANCZOS) for i in range(4)]
    out = np.stack([np.asarray(c) for c in channels], axis=2)
    out = np.clip(out, 0, 1)
    alpha = out[:, :, 3:4]
    rgb_ = np.where(alpha > 1e-4, out[:, :, :3] / np.maximum(alpha, 1e-4), 0)
    result = np.concatenate([np.clip(rgb_, 0, 1), alpha], axis=2)
    result[alpha[:, :, 0] < 8 / 255] = 0  # drop faint Lanczos ringing outside the silhouette
    return Image.fromarray((result * 255 + 0.5).astype(np.uint8), "RGBA")


def despill(image, chroma):
    """Pull the key colour out of every kept pixel (stricter than `key`, which leaves +10 of slack)."""
    data = np.array(image).astype(np.int16)
    r, g, b = data[:, :, 0], data[:, :, 1], data[:, :, 2]
    if chroma == "green":
        data[:, :, 1] = np.minimum(g, np.maximum(r, b))
    else:
        cap = g + np.abs(r - b)
        data[:, :, 0] = np.minimum(r, cap)
        data[:, :, 2] = np.minimum(b, cap)
    # The keyed edge pixel is half background: drop a one-pixel ring of the raw silhouette.
    solid = data[:, :, 3] > 0
    inner = solid.copy()
    inner[1:, :] &= solid[:-1, :]
    inner[:-1, :] &= solid[1:, :]
    inner[:, 1:] &= solid[:, :-1]
    inner[:, :-1] &= solid[:, 1:]
    data[~inner, 3] = 0
    return Image.fromarray(data.astype(np.uint8), "RGBA")


def split_hd(sheet, chroma, split):
    """The same cells `split` cuts (it decides the gutters), but from a despilled, softer key."""
    return [despill(cell, chroma) for cell in split(sheet, chroma)]


def pt(prof, x, y):
    k = prof["height"] / FULL_PIXEL["height"]
    return round(prof["x"] + (x - FULL_PIXEL["x"]) * k), round(prof["y"] + (y - FULL_PIXEL["y"]) * k)


def rect(prof, box):
    left, top = pt(prof, box[0], box[1])
    right, bottom = pt(prof, box[2], box[3])
    return [left, top, max(right, left + 1), max(bottom, top + 1)]


def hd_profile(pixel):
    return {k: v * H for k, v in pixel.items()}


def place(sprite, nudge, prof):
    dx, dy = nudge
    x, y = prof["x"] - sprite.width // 2 + dx, prof["y"] - sprite.height + dy
    if x < 0 or y < 0 or x + sprite.width > prof["cell"]:
        raise ValueError(f"Outside safe bounds: {sprite.size} at {(x, y)}")
    frame = Image.new("RGBA", (prof["cell"], prof["cell"]))
    frame.paste(sprite, (x, y))
    return frame


def shift_colours(image, box, swatches, remap, only):
    """Costume swap for smooth art. A pixel is recoloured when its nearest *swapped* swatch is close
    and no kept swatch is clearly closer; it then moves by (new - old) of that swatch, which keeps its
    shading. Raw art is noisy (stains, shading between swatches), so the mask is median filtered and
    then closed: holes inside a recoloured area are recoloured too (no half-changed pants).
    `only` limits the swap like a region's palette."""
    data = np.array(image).astype(np.float32)
    x0, y0, x1, y1 = box
    part = data[y0:y1, x0:x1]
    if part.size == 0:
        return image
    master = list(swatches.values())
    raw = np.array([rgb(c) for c in swatches], dtype=np.float32)
    dist = np.sqrt(((part[:, :, None, :3] - raw) ** 2).sum(axis=-1))
    swapped = np.array([m in remap and (not only or m in only) for m in master])
    if not swapped.any():
        return image
    d_swap = np.where(swapped, dist, 1e9)
    d_keep = np.where(swapped, 1e9, dist)
    pick = d_swap.argmin(axis=-1)
    near = d_swap.min(axis=-1)
    visible = part[:, :, 3] > 0
    hit = visible & (near < 110) & (near <= d_keep.min(axis=-1) * 1.25)
    k = 2 * H + 1
    as_img = lambda m: Image.fromarray((m * 255).astype(np.uint8))
    hit = np.asarray(as_img(hit).filter(ImageFilter.MedianFilter(k))) > 127
    closed = np.asarray(as_img(hit).filter(ImageFilter.MaxFilter(k)).filter(ImageFilter.MinFilter(k))) > 127
    hit = (hit | closed) & visible
    deltas = np.array([np.array(rgb(remap[m]), np.float32) - np.array(rgb(m), np.float32) if m in remap else np.zeros(3, np.float32)
                       for m in master])
    part[hit, :3] += deltas[pick][hit]
    data[y0:y1, x0:x1] = np.clip(part, 0, 255)
    return Image.fromarray(data.astype(np.uint8), "RGBA")


def rim_of(frame):
    """White outline H px wide around the silhouette. It covers the soft edge but not the opaque
    body, so a semi-transparent (ghost) hero does not show a white shape behind it."""
    alpha = np.asarray(frame)[:, :, 3].astype(np.float32)
    grown = alpha.copy()
    for i in range(H):
        p = np.pad(grown, 1)
        n = [p[1:-1, :-2], p[1:-1, 2:], p[:-2, 1:-1], p[2:, 1:-1]]
        if i % 2:  # alternate 4- and 8-neighbour steps: a round-ish (octagonal) outline
            n += [p[:-2, :-2], p[:-2, 2:], p[2:, :-2], p[2:, 2:]]
        grown = np.maximum.reduce([grown, *n])
    rim = np.where(alpha >= 250, 0, grown).astype(np.uint8)
    out = np.zeros((*rim.shape, 4), np.uint8)
    out[:, :, :3] = 255
    out[:, :, 3] = rim
    return Image.fromarray(out, "RGBA")


def build_frames(spec, names, pixel, split):
    """Mirror of sprite_pipeline.process_frames without palette work. Nudges and reuse boxes scale;
    pixel cleanup lines are skipped (they fix reduction damage the HD art does not have)."""
    prof = hd_profile(pixel)
    k = prof["height"] / FULL_PIXEL["height"]
    mini = spec.get("mini", {}) if pixel is MINI_PIXEL else {}
    nudges = {n: [round(dx * k), round(dy * k)] for n, (dx, dy) in spec.get("nudges", {}).items()}
    if pixel is MINI_PIXEL and "nudges" in mini:
        nudges.update({n: [round(dx * H), round(dy * H)] for n, (dx, dy) in mini["nudges"].items()})
    used = {spec["frames"][n][0] for n in names}
    sheets = {s: split_hd(v, spec["chroma"], split) for s, v in spec["sheets"].items() if s in used}
    sources = {n: sheets[spec["frames"][n][0]][spec["frames"][n][1]] for n in names}
    scale = prof["height"] / sources["idle_0"].height
    frames = {}
    for name in names:
        if name == "idle_1":
            # Same breath as the pixel atlas: drop one logical torso row (H HD rows) under the face.
            row = pt(prof, 0, spec.get("breath_row", 65))[1]
            data = np.asarray(frames["idle_0"])
            data = np.pad(data, ((H, 0), (0, 0), (0, 0)))
            frame = Image.fromarray(np.delete(data, range(row + 1, row + 1 + H), 0))
        else:
            src = sources[name]
            size = (max(1, round(src.width * scale)), max(1, round(src.height * scale)))
            frame = place(premultiplied_resize(src, size), nudges.get(name, [0, 0]), prof)
        for other, box, at in spec.get("reuse", {}).get(name, []):
            frame.paste(frames[other].crop(rect(prof, box)), pt(prof, *at))
        if name in spec.get("depth", {}):
            # The far leg is a shade darker so it reads as behind (the pixel build recolours it).
            box = rect(prof, spec["depth"][name][0])
            part = np.asarray(frame.crop(box)).astype(np.float32)
            part[:, :, :3] *= 0.78
            frame.paste(Image.fromarray(part.astype(np.uint8), "RGBA"), box[:2])
        frames[name] = frame
    return frames, prof


def variants(frames, spec, prof):
    out = []
    for remap in spec["variants"]:
        shifted = {}
        for name, image in frames.items():
            for region in spec.get("regions", {}).get(name, spec.get("costume", [[0, 0, 96, 96]])):
                box = rect(prof, region[:4])
                image = shift_colours(image, box, spec["swatches"], remap, set(region[4:]))
            shifted[name] = image
        out.append(shifted)
    return out


def pack(frames, image_name, cell, cols=6):
    rows = max(3, -(-len(frames) // cols))
    atlas = Image.new("RGBA", (cell * cols, cell * rows))
    records = {}
    for i, (name, image) in enumerate(frames.items()):
        x, y = i % cols * cell, i // cols * cell
        atlas.paste(image, (x, y))
        size = dict(w=cell, h=cell)
        records[name] = dict(frame=dict(x=x, y=y, **size), rotated=False, trimmed=False,
                             spriteSourceSize=dict(x=0, y=0, **size), sourceSize=size)
    meta = dict(image=image_name, format="RGBA8888", scale=str(H), size=dict(w=atlas.width, h=atlas.height))
    return atlas, dict(frames=records, meta=meta)


def portrait(spec, art):
    raw = key(Image.open(art / "raw" / spec["portrait"]["path"]), spec["chroma"])
    raw = despill(raw, spec["chroma"])
    size = 160 * H
    if raw.width < size:
        return None
    return premultiplied_resize(raw, (size, size))


def build_hd(hero, spec, names, mini, root, art, split):
    """Write the HD atlas set for one hero at one scale. Returns {path: kind} for the manifest."""
    pixel = MINI_PIXEL if mini else FULL_PIXEL
    sfx = "_mini" if mini else ""
    frames, prof = build_frames(spec, names, pixel, split)
    folder = root / "public/assets/characters/hd"
    folder.mkdir(parents=True, exist_ok=True)
    atlas, meta = pack(frames, f"{hero}{sfx}.webp", prof["cell"])
    files = {}
    outputs = [(f"{hero}{sfx}.webp", "character_hd" + sfx, atlas),
               (f"{hero}{sfx}_rim.webp", "character_hd_rim" + sfx,
                pack({n: rim_of(f) for n, f in frames.items()}, "", prof["cell"])[0])]
    outputs += [(f"{hero}{sfx}_v{i}.webp", "character_hd_variant" + sfx, pack(v, "", prof["cell"])[0])
                for i, v in enumerate(variants(frames, spec, prof), 1)]
    for name, kind, image in outputs:
        save_webp(image, folder / name)
        files[folder / name] = kind
    (folder / f"{hero}{sfx}.json").write_text(json.dumps(meta, indent=2) + "\n")
    files[folder / f"{hero}{sfx}.json"] = "character_hd_atlas" + sfx
    if not mini:
        face = portrait(spec, art)
        if face is not None:
            path = root / "public/assets/portraits/hd" / f"{hero}.webp"
            path.parent.mkdir(parents=True, exist_ok=True)
            save_webp(face, path)
            files[path] = "portrait_hd"
    # A contact sheet to eyeball fringes and anchors.
    review = art / "review/hd"
    review.mkdir(parents=True, exist_ok=True)
    board = Image.new("RGBA", atlas.size, (90, 98, 112, 255))
    board.alpha_composite(outputs[1][2])
    board.alpha_composite(atlas)
    board.convert("RGB").save(review / f"{hero}{sfx}_atlas.png")
    print(f"{hero}{sfx} HD x{H}: {len(frames)} frames, {len(files)} files")
    return files
