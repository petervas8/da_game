"""Master palette for Action Arcade (ART_BIBLE.md section 3).

Resurrect 64 (by Kerrie Lake) plus one ink colour. Every shipped pixel must be one of these
colours (additive glow FX are the only exception, and they are drawn at runtime, not baked).

Use as a module:   from palette import nearest, quantize_image, INK, PANEL_FILL ...
Run as a script:   python3 tools/palette.py swatch out.png      (writes a labelled swatch sheet)
                   python3 tools/palette.py quantize in.png out.png [--dither]
"""
from __future__ import annotations

import sys
from typing import Dict, Iterable, List, Sequence, Tuple

RGB = Tuple[int, int, int]

# Keep this table identical to ART_BIBLE.md section 3. The groups exist only for readability.
GROUPS: Dict[str, List[str]] = {
    "ink": ["18141f"],
    "greys": ["2e222f", "3e3546", "625565", "966c6c", "ab947a", "694f62", "7f708a", "9babb2", "c7dcd0", "ffffff"],
    "reds": ["6e2727", "b33831", "ea4f36", "f57d4a", "ae2334", "e83b3b", "fb6b1d", "f79617", "f9c22b"],
    "browns": ["7a3045", "9e4539", "cd683d", "e6904e", "fbb954"],
    "olives": ["4c3e24", "676633", "a2a947", "d5e04b", "fbff86"],
    "greens": ["165a4c", "239063", "1ebc73", "91db69", "cddf6c"],
    "moss": ["313638", "374e4a", "547e64", "92a984", "b2ba90"],
    "teals": ["0b5e65", "0b8a8f", "0eaf9b", "30e1b9", "8ff8e2"],
    "blues": ["323353", "484a77", "4d65b4", "4d9be6", "8fd3ff"],
    "purples": ["45293f", "6b3e75", "905ea9", "a884f3", "eaaded"],
    "pinks": ["753c54", "a24b6f", "cf657f", "ed8099", "831c5d", "c32454", "f04f78", "f68181", "fca790", "fdcbb0"],
}


def hex_to_rgb(h: str) -> RGB:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def rgb_to_hex(rgb: Sequence[int]) -> str:
    return "%02x%02x%02x" % (int(rgb[0]), int(rgb[1]), int(rgb[2]))


ALL_HEX: List[str] = [h for g in GROUPS.values() for h in g]
PALETTE: List[RGB] = [hex_to_rgb(h) for h in ALL_HEX]  # 65 colours: ink + Resurrect 64
assert len(PALETTE) == 65 and len(set(PALETTE)) == 65, "palette must be ink + 64 unique colours"

# --- Named colours used by the UI (ART_BIBLE sections 3 and 10) -------------------------------
INK: RGB = hex_to_rgb("18141f")
PANEL_FILL: RGB = hex_to_rgb("2e222f")
PANEL_BORDER: RGB = hex_to_rgb("3e3546")
WHITE: RGB = hex_to_rgb("ffffff")
TEXT_SOFT: RGB = hex_to_rgb("c7dcd0")  # secondary body text on dark panels
FOCUS: RGB = hex_to_rgb("fbff86")  # 2 px focus frame
DANGER: RGB = hex_to_rgb("e83b3b")
WARNING: RGB = hex_to_rgb("f9c22b")

# Same order and values as PLAYER_COLORS / PLAYER_COLORS_DARK in src/core/contracts.ts.
PLAYER_COLORS: List[RGB] = [hex_to_rgb(h) for h in ("e83b3b", "4d9be6", "f9c22b", "1ebc73")]
PLAYER_COLORS_DARK: List[RGB] = [hex_to_rgb(h) for h in ("6e2727", "323353", "9e4539", "165a4c")]
PLAYER_NAMES = ["Red", "Blue", "Yellow", "Green"]

NAMED: Dict[str, RGB] = {
    "ink": INK, "panel_fill": PANEL_FILL, "panel_border": PANEL_BORDER, "white": WHITE,
    "text_soft": TEXT_SOFT, "focus": FOCUS, "danger": DANGER, "warning": WARNING,
    "p1": PLAYER_COLORS[0], "p2": PLAYER_COLORS[1], "p3": PLAYER_COLORS[2], "p4": PLAYER_COLORS[3],
}
for _n, _c in NAMED.items():
    assert _c in PALETTE, f"named colour {_n} is not in the master palette"


# --- Helpers ----------------------------------------------------------------------------------
def _np():
    import numpy as np  # imported lazily so `import palette` is cheap

    return np




def nearest(rgb: Sequence[int]) -> RGB:
    """Return the palette colour closest to `rgb` (weighted RGB distance, see `_dist2`)."""
    np = _np()
    arr = np.asarray([[tuple(int(v) for v in rgb[:3])]], dtype=np.int32)
    idx = _nearest_indices(arr.reshape(-1, 3))
    return PALETTE[int(idx[0])]


def nearest_index(rgb: Sequence[int]) -> int:
    np = _np()
    return int(_nearest_indices(np.asarray([tuple(int(v) for v in rgb[:3])], dtype=np.int32))[0])


def _nearest_indices(px):
    """px: (N,3) int array -> (N,) palette indices. Uses the 'redmean' perceptual distance."""
    np = _np()
    pal = np.asarray(PALETTE, dtype=np.int32)  # (P,3)
    px = px.astype(np.int32)
    out = np.empty(len(px), dtype=np.int32)
    # Work on unique colours only: sprites have few of them, so this is fast.
    uniq, inv = np.unique(px, axis=0, return_inverse=True)
    inv = inv.reshape(-1)
    d_idx = np.empty(len(uniq), dtype=np.int32)
    for i, c in enumerate(uniq):
        rmean = (pal[:, 0] + c[0]) / 2.0
        dr, dg, db = pal[:, 0] - c[0], pal[:, 1] - c[1], pal[:, 2] - c[2]
        d2 = (2 + rmean / 256.0) * dr * dr + 4.0 * dg * dg + (2 + (255 - rmean) / 256.0) * db * db
        d_idx[i] = int(np.argmin(d2))
    out[:] = d_idx[inv]
    return out


_BAYER4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
]


def quantize_image(img, dither: bool = False):
    """Quantise a PIL image to the master palette and make alpha binary.

    - Alpha >= 128 becomes 255, anything else becomes fully transparent (RGB zeroed).
    - `dither=False`: plain nearest colour. Use this for characters, icons and UI.
    - `dither=True`: 4x4 ordered (Bayer) dither. Deterministic, light, for backgrounds only.
    Returns a new RGBA PIL image.
    """
    from PIL import Image

    np = _np()
    rgba = np.asarray(img.convert("RGBA")).astype(np.int32)
    h, w = rgba.shape[:2]
    alpha = rgba[..., 3] >= 128
    rgb = rgba[..., :3].astype(np.float32)
    if dither:
        bayer = (np.asarray(_BAYER4, dtype=np.float32) + 0.5) / 16.0 - 0.5  # -0.5..0.5
        tile = np.tile(bayer, (h // 4 + 1, w // 4 + 1))[:h, :w]
        rgb = rgb + tile[..., None] * 32.0  # strength: about one palette step in a ramp
    rgb = np.clip(rgb, 0, 255).astype(np.int32)
    idx = _nearest_indices(rgb.reshape(-1, 3)).reshape(h, w)
    pal = np.asarray(PALETTE, dtype=np.uint8)
    out = np.zeros((h, w, 4), dtype=np.uint8)
    out[..., :3] = pal[idx]
    out[..., 3] = np.where(alpha, 255, 0)
    out[~alpha, :3] = 0
    return Image.fromarray(out, "RGBA")


def is_palette_only(img) -> bool:
    """True if every opaque pixel of `img` is a palette colour and alpha is binary."""
    np = _np()
    a = np.asarray(img.convert("RGBA"))
    if not np.isin(a[..., 3], (0, 255)).all():
        return False
    opaque = a[a[..., 3] == 255][:, :3]
    if len(opaque) == 0:
        return True
    pal = {c for c in PALETTE}
    return all(tuple(int(v) for v in c) in pal for c in np.unique(opaque, axis=0))


def luminance(rgb: Sequence[int]) -> float:
    """WCAG relative luminance, 0..1."""

    def lin(v: float) -> float:
        v = v / 255.0
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4

    r, g, b = (lin(float(v)) for v in rgb[:3])
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast_ratio(a: Sequence[int], b: Sequence[int]) -> float:
    """WCAG contrast ratio (ART_BIBLE section 14 wants >= 4.5 for text on its panel)."""
    la, lb = luminance(a), luminance(b)
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)


def multiply(a: Sequence[int], b: Sequence[int]) -> RGB:
    """Colour multiply, like a Phaser tint (255 = no change)."""
    return tuple(int(round(a[i] * b[i] / 255.0)) for i in range(3))  # type: ignore[return-value]


def swatch_sheet(cell: int = 40):
    """A 13x5 swatch sheet of the palette (for docs and review)."""
    from PIL import Image, ImageDraw

    cols = 13
    rows = (len(PALETTE) + cols - 1) // cols
    im = Image.new("RGBA", (cols * cell, rows * cell), (0, 0, 0, 255))
    d = ImageDraw.Draw(im)
    for i, c in enumerate(PALETTE):
        x, y = (i % cols) * cell, (i // cols) * cell
        d.rectangle([x, y, x + cell - 1, y + cell - 1], fill=c)
        lum = luminance(c)
        d.text((x + 2, y + 2), ALL_HEX[i], fill=(0, 0, 0) if lum > 0.4 else (255, 255, 255))
    return im


def _main(argv: Iterable[str]) -> int:
    args = list(argv)
    if len(args) >= 2 and args[0] == "swatch":
        swatch_sheet().save(args[1])
        print("wrote", args[1])
        return 0
    if len(args) >= 3 and args[0] == "quantize":
        from PIL import Image

        out = quantize_image(Image.open(args[1]), dither="--dither" in args)
        out.save(args[2])
        print("wrote", args[2])
        return 0
    print(__doc__)
    return 1


if __name__ == "__main__":
    raise SystemExit(_main(sys.argv[1:]))
