#!/usr/bin/env python3
"""Accessibility helper for screenshots and sprite sheets (ART_BIBLE.md sections 6, 14 and 15).

1. Comparison sheet. For every input PNG it writes one labelled sheet with six panels:
       original | greyscale | protanopia | deuteranopia | tritanopia | half size (nearest)
   Colour-blindness is simulated with the Machado, Oliveira and Fernandes (2009) matrices in linear RGB
   (full severity; `--severity` blends toward the original). Greyscale uses Rec.709 luminance.
   Alpha is composited over `--bg` (default: the UI panel colour 2e222f).

2. Region statistics. `--stats NAME=x,y,w,h` prints, for that rectangle: value (HSV V) min / max,
   robust range (2nd to 98th percentile), mean saturation, mean WCAG luminance. Give it twice with the
   names `bg` and `play` to also check the ART_BIBLE section 6 rule: background value range <= 35 % and
   background saturation <= 60 % of the play layer. (Coordinates are source pixels of the input image.)

Usage:
    python3 tools/vision_check.py shot.png                      # -> art_src/review/vision_shot.png
    python3 tools/vision_check.py a.png b.png --out-dir /tmp/x   # one sheet per input
    python3 tools/vision_check.py shot.png -o out.png --scale 2  # enlarge panels x2 (nearest)
    python3 tools/vision_check.py shot.png --no-sheet \\
        --stats bg=0,0,960,150 --stats play=100,200,760,300
    python3 tools/vision_check.py shot.png --stats play=100,200,760,300   # sheet and stats

Exit code is 1 when the bg/play rule fails, otherwise 0.
Needs Pillow and numpy only.
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
import palette as pal  # noqa: E402

# Machado et al. 2009, severity 1.0, applied to LINEAR RGB (rows produce R', G', B').
MATRICES: Dict[str, np.ndarray] = {
    "protanopia": np.array([[0.152286, 1.052583, -0.204868],
                            [0.114503, 0.786281, 0.099216],
                            [-0.003882, -0.048116, 1.051998]]),
    "deuteranopia": np.array([[0.367322, 0.860646, -0.227968],
                              [0.280085, 0.672501, 0.047413],
                              [-0.011820, 0.042940, 0.968881]]),
    "tritanopia": np.array([[1.255528, -0.076749, -0.178779],
                            [-0.078411, 0.930809, 0.147602],
                            [0.004733, 0.691367, 0.303900]]),
}


def srgb_to_linear(a: np.ndarray) -> np.ndarray:
    a = a / 255.0
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


def linear_to_srgb(a: np.ndarray) -> np.ndarray:
    a = np.clip(a, 0.0, 1.0)
    out = np.where(a <= 0.0031308, a * 12.92, 1.055 * np.power(a, 1 / 2.4) - 0.055)
    return np.clip(np.round(out * 255.0), 0, 255).astype(np.uint8)


def load_rgb(path: Path, bg: Tuple[int, int, int]) -> np.ndarray:
    """Load a PNG as uint8 RGB, compositing any transparency over `bg`."""
    im = Image.open(path).convert("RGBA")
    base = Image.new("RGBA", im.size, (*bg, 255))
    base.alpha_composite(im)
    return np.asarray(base.convert("RGB"))


def simulate(rgb: np.ndarray, kind: str, severity: float = 1.0) -> np.ndarray:
    lin = srgb_to_linear(rgb.astype(np.float64))
    m = MATRICES[kind]
    m = np.eye(3) * (1.0 - severity) + m * severity
    return linear_to_srgb(lin @ m.T)


def greyscale(rgb: np.ndarray) -> np.ndarray:
    lin = srgb_to_linear(rgb.astype(np.float64))
    y = lin @ np.array([0.2126, 0.7152, 0.0722])
    g = linear_to_srgb(y)
    return np.stack([g, g, g], axis=-1)


def half_size(rgb: np.ndarray) -> np.ndarray:
    """Nearest-neighbour half size: keep every second pixel, like a 480x270 render of a 960x540 frame."""
    return rgb[::2, ::2]


def _font(size: int = 11) -> ImageFont.ImageFont:
    try:
        return ImageFont.load_default(size=size)
    except TypeError:  # old Pillow
        return ImageFont.load_default()


def make_sheet(rgb: np.ndarray, title: str, severity: float = 1.0, scale: int = 1) -> Image.Image:
    panels: List[Tuple[str, np.ndarray]] = [
        ("original", rgb),
        ("greyscale", greyscale(rgb)),
        ("protanopia (no red)", simulate(rgb, "protanopia", severity)),
        ("deuteranopia (no green)", simulate(rgb, "deuteranopia", severity)),
        ("tritanopia (no blue)", simulate(rgb, "tritanopia", severity)),
        ("half size, nearest", half_size(rgb)),
    ]
    h, w = rgb.shape[:2]
    pad, bar, cols = 6, 16, 3
    cw, ch = w * scale, h * scale
    rows = (len(panels) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * (cw + pad) + pad, rows * (ch + bar + pad) + pad + bar),
                      (*pal.INK,))
    d = ImageDraw.Draw(sheet)
    f = _font(11)
    d.text((pad, 2), f"{title}  {w}x{h}", fill=(255, 255, 255), font=f)
    for i, (name, arr) in enumerate(panels):
        x = pad + (i % cols) * (cw + pad)
        y = bar + pad + (i // cols) * (ch + bar + pad)
        im = Image.fromarray(np.ascontiguousarray(arr), "RGB")
        if scale != 1:
            im = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
        d.rectangle([x, y, x + cw - 1, y + bar - 1], fill=pal.PANEL_BORDER)
        d.text((x + 3, y + 1), name + (f"  {arr.shape[1]}x{arr.shape[0]}" if name.startswith("half") else ""),
               fill=(255, 255, 255), font=f)
        sheet.paste(im, (x, y + bar))
    return sheet


# ---- statistics ------------------------------------------------------------------------------


def parse_rect(text: str) -> Tuple[str, Tuple[int, int, int, int]]:
    name, _, coords = text.partition("=")
    if not coords:
        name, coords = "region", text
    try:
        x, y, w, h = (int(v) for v in coords.split(","))
    except ValueError:
        raise SystemExit(f"bad rectangle {text!r}; use NAME=x,y,w,h")
    return name, (x, y, w, h)


def region_stats(rgb: np.ndarray, rect: Tuple[int, int, int, int]) -> Dict[str, float]:
    x, y, w, h = rect
    H, W = rgb.shape[:2]
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    if x1 <= x0 or y1 <= y0:
        raise SystemExit(f"rectangle {rect} is outside the {W}x{H} image")
    px = rgb[y0:y1, x0:x1].reshape(-1, 3).astype(np.float64) / 255.0
    mx, mn = px.max(axis=1), px.min(axis=1)
    sat = np.where(mx > 0, (mx - mn) / np.where(mx > 0, mx, 1), 0.0)
    lum = srgb_to_linear(px * 255.0) @ np.array([0.2126, 0.7152, 0.0722])
    lo, hi = np.percentile(mx, [2, 98])
    return {"v_min": float(mx.min()), "v_max": float(mx.max()), "v_p2": float(lo), "v_p98": float(hi),
            "v_range": float(hi - lo), "sat_mean": float(sat.mean()), "lum_mean": float(lum.mean()),
            "pixels": float(len(px))}


def print_stats(name: str, s: Dict[str, float], rect: Tuple[int, int, int, int]) -> None:
    print(f"[{name}] rect x={rect[0]} y={rect[1]} w={rect[2]} h={rect[3]}  ({int(s['pixels'])} px)")
    print(f"    value (HSV V): min {s['v_min']:.2f}  max {s['v_max']:.2f}  "
          f"robust range (p2..p98) {s['v_range'] * 100:.0f}%")
    print(f"    mean saturation: {s['sat_mean'] * 100:.0f}%   mean luminance: {s['lum_mean']:.3f}")


def check_rule(bg: Dict[str, float], play: Dict[str, float]) -> bool:
    """ART_BIBLE section 6 rule 2: bg value range <= 35 %, bg saturation <= 60 % of the play layer."""
    ok_range = bg["v_range"] <= 0.35
    ratio = bg["sat_mean"] / play["sat_mean"] if play["sat_mean"] > 0 else float("inf")
    ok_sat = ratio <= 0.60
    print("ART_BIBLE section 6 rule 2 (background vs play layer):")
    print(f"    bg value range {bg['v_range'] * 100:.0f}% (limit 35%)  -> {'PASS' if ok_range else 'FAIL'}")
    print(f"    bg saturation / play saturation = {ratio * 100:.0f}% (limit 60%)  -> {'PASS' if ok_sat else 'FAIL'}")
    return ok_range and ok_sat


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("images", nargs="+", type=Path, help="PNG file(s)")
    ap.add_argument("-o", "--out", type=Path, help="output sheet path (only with a single input)")
    ap.add_argument("--out-dir", type=Path, default=ROOT / "art_src" / "review",
                    help="where sheets go (default art_src/review)")
    ap.add_argument("--scale", type=int, default=1, help="integer enlargement of every panel (nearest)")
    ap.add_argument("--severity", type=float, default=1.0, help="0..1 blend of the colour-blind matrices")
    ap.add_argument("--bg", default="2e222f", help="hex colour placed behind transparent pixels")
    ap.add_argument("--no-sheet", action="store_true", help="skip the sheet, only print statistics")
    ap.add_argument("--stats", action="append", default=[], metavar="NAME=x,y,w,h",
                    help="print value range and mean saturation of a rectangle (repeatable)")
    args = ap.parse_args()
    if args.out and len(args.images) != 1:
        ap.error("-o needs exactly one input image; use --out-dir for several")
    if not 0.0 <= args.severity <= 1.0:
        ap.error("--severity must be between 0 and 1")
    bg = pal.hex_to_rgb(args.bg)
    rc = 0
    for path in args.images:
        if not path.exists():
            print(f"missing: {path}", file=sys.stderr)
            rc = 2
            continue
        rgb = load_rgb(path, bg)
        if not args.no_sheet:
            out = args.out or (args.out_dir / f"vision_{path.stem}.png")
            out.parent.mkdir(parents=True, exist_ok=True)
            make_sheet(rgb, path.name, args.severity, max(1, args.scale)).save(out)
            print("wrote", out)
        results: Dict[str, Dict[str, float]] = {}
        for text in args.stats:
            name, rect = parse_rect(text)
            results[name] = region_stats(rgb, rect)
            print_stats(name, results[name], rect)
        if "bg" in results and "play" in results and not check_rule(results["bg"], results["play"]):
            rc = max(rc, 1)
    return rc


if __name__ == "__main__":
    raise SystemExit(main())
