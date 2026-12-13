"""Chroma removal and palette-constrained reduction for the Action Arcade art tools."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from palette import ALL_HEX, hex_to_rgb as rgb

MASTER = set(ALL_HEX)
INK = "18141f"


def key(image, chroma):
    data = np.array(image.convert("RGB"))
    r, g, b = data.astype(np.int16).transpose(2, 0, 1)
    if chroma == "green":
        mask = g - np.maximum(r, b) < 60
        data[:, :, 1] = np.minimum(g, np.maximum(r, b) + 10)
    elif chroma == "magenta":
        mask = np.minimum(r, b) - g < 75
        for i in [0, 2]:
            data[:, :, i] = np.minimum(data[:, :, i], g + np.abs(r - b) + 25)
    else:
        raise ValueError(f"Unknown chroma {chroma}")
    result = Image.fromarray(data)
    result.putalpha(Image.fromarray(mask).convert("L").filter(ImageFilter.MedianFilter(3)))
    return result


def outline(image):
    """Use four neighbours so a diagonal contour remains a single pixel wide."""
    pixels = np.array(image)
    solid = pixels[:, :, 3] > 127
    padded = np.pad(solid, 1)
    inner = padded[1:-1, :-2] & padded[1:-1, 2:] & padded[:-2, 1:-1] & padded[2:, 1:-1]
    pixels[~solid] = 0
    pixels[solid, 3] = 255
    pixels[solid & ~inner, :3] = rgb(INK)
    return Image.fromarray(pixels)


def remove_flecks(image):
    """Keep intentional detached props but discard tiny stray islands after keying."""
    alpha = image.getchannel("A")
    remaining = alpha.copy()
    while remaining.getbbox():
        y, x = divmod(remaining.tobytes().find(b"\xff"), image.width)
        before = remaining.histogram()[255]
        ImageDraw.floodfill(remaining, (x, y), 0)
        if before - remaining.histogram()[255] < 8:
            ImageDraw.floodfill(alpha, (x, y), 0)
    image.putalpha(alpha)
    return outline(image)


def reduce_art(image, scale, swatches):
    """Match source colour samples to chosen palette entries, with no diffusion."""
    if scale > 1:
        raise ValueError("Source too small. Upscaling is not supported.")
    size = tuple(round(n * scale) for n in image.size)
    # A small central sample preserves thin brows and eyes. Mix with the full
    # area average for stable edges when source pixels fall between grid lines.
    area = image.resize(size, Image.Resampling.BOX)
    center = image.resize(size, Image.Resampling.NEAREST)
    reduced = Image.blend(area, center, 0.75)
    reduced.putalpha(area.getchannel("A"))
    pixels = np.array(reduced)
    source = np.array([rgb(c) for c in swatches], dtype=np.float32)
    target = np.array([rgb(c) for c in swatches.values()], dtype=np.uint8)
    delta = pixels[:, :, None, :3] - source
    labels = (delta ** 2).sum(axis=-1).argmin(axis=-1)
    # Remove isolated dots only when the four adjacent colours all agree.
    l, r = labels[1:-1, :-2], labels[1:-1, 2:]
    u, d = labels[:-2, 1:-1], labels[2:, 1:-1]
    same = (l == r) & (l == u) & (l == d)
    labels[1:-1, 1:-1][same] = l[same]
    pixels[:, :, :3] = target[labels]
    return outline(Image.fromarray(pixels))


def recolour(image, remap):
    data = np.array(image)
    result = data.copy()
    for before, after in remap.items():
        if before == INK or before not in MASTER or after not in MASTER - {INK}:
            raise ValueError(f"Invalid costume swap {before} -> {after}")
        result[(data[:, :, :3] == rgb(before)).all(axis=2), :3] = rgb(after)
    return Image.fromarray(result)
