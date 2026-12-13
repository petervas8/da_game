#!/usr/bin/env python3
"""Bake the four UI fonts into AngelCode BMFonts that Phaser 4 `BitmapText` loads.

Roles (ART_BIBLE.md section 10):

    display   Jersey 15 at x2   cap 30   big titles, countdown, "KO!"
    title     Jersey 15 at x1   cap 15   headings
    body      Jersey 10 at x1   cap 10   menus, descriptions, HUD numbers
    small     Micro 5   at x1   cap 5    tags, button hints

Each role is written twice: plain (`<role>.png/.xml`, white glyphs) and outlined (`<role>_o.png/.xml`,
white glyph + ink outline + drop shadow, so a tint keeps the outline dark).

How it stays crisp: these are real pixel fonts. Every outline point sits on a grid of `unit` font
units. We rasterise with FreeType at 8 px per font pixel and sample the centre of each cell. That gives
the exact 1-bit font bitmap, with no hinting or anti-aliasing. Integer scaling (display = x2) is a
plain pixel repeat.

Run (needs fonttools; Pillow and numpy come with the repo's Python):

    uv run --with fonttools --with pillow --with numpy python tools/build_fonts.py
    python3 tools/build_fonts.py --check          # verify files on disk, no rebuild

Outputs: public/assets/fonts/*.png|xml, art_src/review/fonts_specimen.png,
art_src/manifest.d/fonts.json, art_src/fonts/<font>/ (source font + licence).
"""
from __future__ import annotations

import argparse
import datetime as _dt
import hashlib
import io
import json
import shutil
import sys
import xml.etree.ElementTree as ET
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
import palette as pal  # noqa: E402

TMP_DIR = ROOT / "art_src" / "fonts_tmp"
SRC_DIR = ROOT / "art_src" / "fonts"
OUT_DIR = ROOT / "public" / "assets" / "fonts"
REVIEW_DIR = ROOT / "art_src" / "review"
MANIFEST_PATH = ROOT / "art_src" / "manifest.d" / "fonts.json"

SS = 8  # supersample factor used to sample the exact pixel grid

# ----------------------------------------------------------------------------------------------
# Source fonts (open licence, downloaded from npm as @fontsource/*; see art_src/fonts_tmp/)
# `unit` is the pixel size of the font's design grid in font units (verified: every outline point of
# A-Z a-z 0-9 is a multiple of it).
# ----------------------------------------------------------------------------------------------


@dataclass(frozen=True)
class Source:
    name: str
    npm: str
    version: str
    unit: int
    license: str
    homepage: str
    cap: int  # cap height in font pixels (checked at build time)

    @property
    def tmp_dir(self) -> Path:
        return TMP_DIR / f"x_fontsource-{self.name}-{self.version}" / "package"

    @property
    def dir(self) -> Path:
        return SRC_DIR / self.name

    @property
    def file(self) -> Path:
        return self.dir / f"{self.name}-latin-400-normal.woff"


SOURCES: Dict[str, Source] = {
    "jersey-10": Source("jersey-10", "@fontsource/jersey-10", "5.3.1", 75, "OFL-1.1",
                        "https://github.com/scfried/soft-type-jersey", 10),
    "jersey-15": Source("jersey-15", "@fontsource/jersey-15", "5.3.1", 50, "OFL-1.1",
                        "https://github.com/scfried/soft-type-jersey", 15),
    "micro-5": Source("micro-5", "@fontsource/micro-5", "5.3.1", 150, "OFL-1.1",
                      "https://github.com/scfried/soft-type-micro", 5),
}


@dataclass(frozen=True)
class Role:
    name: str
    src: str
    scale: int  # integer pixel repeat
    headroom: int  # px between cap line and line top (room for tall glyphs), in final px
    leading: int  # extra px under the deepest descender, in final px
    outline: int  # ink outline thickness in final px
    shadow: int  # extra ink drop shadow rows below the outline, in final px
    symbol: int  # size of drawn symbols (arrows, heart, star) in base px, before scale


ROLES: Dict[str, Role] = {
    "display": Role("display", "jersey-15", 2, 4, 2, 2, 2, 13),
    "title": Role("title", "jersey-15", 1, 2, 3, 1, 1, 13),
    "body": Role("body", "jersey-10", 1, 1, 3, 1, 0, 9),
    "small": Role("small", "micro-5", 1, 1, 2, 1, 0, 5),
}

# Printable ASCII plus the extras from the brief.
ASCII = [chr(c) for c in range(32, 127)]
EXTRAS = list("©·…×÷←→↑↓♥★")
CHARSET = ASCII + EXTRAS
DRAWN = set("←→↑↓♥★")  # no source font has these: we draw them

INK_RGBA = (*pal.INK, 255)
WHITE_RGBA = (255, 255, 255, 255)


# ----------------------------------------------------------------------------------------------
# Glyph bitmaps
# ----------------------------------------------------------------------------------------------


@dataclass
class Glyph:
    bits: np.ndarray  # bool (h, w), cropped to its ink
    left: int  # pixels from pen position to bits column 0 (may be negative)
    top: int  # rows from baseline up to bits row 0 (positive = above the baseline)
    adv: int  # pen advance

    @property
    def w(self) -> int:
        return self.bits.shape[1]

    @property
    def h(self) -> int:
        return self.bits.shape[0]


def _crop(bits: np.ndarray) -> Tuple[np.ndarray, int, int]:
    ys, xs = np.nonzero(bits)
    if len(ys) == 0:
        return np.zeros((0, 0), bool), 0, 0
    return bits[ys.min():ys.max() + 1, xs.min():xs.max() + 1], int(xs.min()), int(ys.min())


class PixelFont:
    """Exact 1-bit rasteriser for a pixel-grid TrueType/WOFF font."""

    PAD = 6
    ASC = 44
    DESC = 18

    def __init__(self, src: Source):
        from fontTools.ttLib import TTFont  # imported here so --check works without fonttools

        self.src = src
        tt = TTFont(str(src.file))
        self.upm = tt["head"].unitsPerEm
        self.cmap = tt.getBestCmap()
        self.hmtx = tt["hmtx"]
        tt.flavor = None
        buf = io.BytesIO()
        tt.save(buf)
        buf.seek(0)
        self.pil = ImageFont.truetype(buf, size=self.upm / src.unit * SS)
        self.mismatch = 0  # cells where centre sample and block majority disagree (should be 0)
        self.cells = 0

    def has(self, ch: str) -> bool:
        return ord(ch) in self.cmap

    def glyph(self, ch: str) -> Glyph:
        u = self.src.unit
        adv_fu = self.hmtx[self.cmap[ord(ch)]][0]
        adv = int(round(adv_fu / u))
        if abs(adv_fu / u - adv) > 1e-6:
            raise ValueError(f"{self.src.name} {ch!r}: advance {adv_fu / u} is not a whole pixel")
        w = (adv + 2 * self.PAD) * SS
        h = (self.ASC + self.DESC) * SS
        im = Image.new("L", (w, h), 0)
        ImageDraw.Draw(im).text((self.PAD * SS, self.ASC * SS), ch, font=self.pil, anchor="ls", fill=255)
        a = np.asarray(im)
        c = SS // 2
        centre = a[c::SS, c::SS] > 127
        blocks = a.reshape(h // SS, SS, w // SS, SS).mean(axis=(1, 3)) > 127
        self.mismatch += int((centre != blocks).sum())
        self.cells += centre.size
        bits, x0, y0 = _crop(centre)
        if bits.size == 0:
            return Glyph(bits, 0, 0, adv)
        return Glyph(bits, x0 - self.PAD, self.ASC - y0, adv)


# ---- drawn symbols ---------------------------------------------------------------------------


def _arrow_right(n: int) -> np.ndarray:
    """Right arrow in an n x n box (n odd): triangle head, shaft `t` rows thick."""
    c = n // 2
    t = 1 if n <= 5 else (3 if n <= 9 else 5)
    a = np.zeros((n, n), bool)
    for x in range(n):
        head_start = n - 1 - c
        if x >= head_start:
            half = n - 1 - x
            a[c - half:c + half + 1, x] = True
        else:
            a[c - t // 2:c + t // 2 + 1, x] = True
    return a


def _heart(n: int) -> np.ndarray:
    """Heart from the classic implicit curve, sampled on the pixel grid, then cleaned symmetric."""
    a = np.zeros((n, n), bool)
    for j in range(n):
        for i in range(n):
            x = (i + 0.5 - n / 2) / (n / 2) * 1.18
            y = -((j + 0.5 - n / 2) / (n / 2)) * 1.18 + 0.12
            a[j, i] = (x * x + y * y - 1) ** 3 - x * x * y ** 3 <= 0
    a = a | a[:, ::-1]
    return a


def _star(n: int) -> np.ndarray:
    import math

    img = Image.new("1", (n * 8, n * 8), 0)
    cx, cy = n * 4, n * 4 + n * 0.35
    ro, ri = n * 4.0, n * 1.75
    pts = []
    for k in range(10):
        ang = -math.pi / 2 + k * math.pi / 5
        r = ro if k % 2 == 0 else ri
        pts.append((cx + r * math.cos(ang), cy + r * math.sin(ang)))
    ImageDraw.Draw(img).polygon(pts, fill=1)
    a = np.asarray(img).reshape(n, 8, n, 8).mean(axis=(1, 3)) >= 0.5
    return a | a[:, ::-1]


# Hand-tuned patterns win over generated ones where the generator looks poor. '#' = ink.
HAND = {
    ("→", 5): ["..#..", "...#.", "#####", "...#.", "..#.."],
    ("♥", 5): [".#.#.", "#####", "#####", ".###.", "..#.."],
    ("★", 5): ["..#..", "#####", ".###.", ".#.#.", "#...#"],
    ("♥", 9): [".##...##.", "####.####", "#########", "#########", "#########", ".#######.", "..#####..", "...###...", "....#...."],
    ("★", 9): ["....#....", "....#....", "...###...", "#########", ".#######.", "..#####..", "..#####..", ".###.###.", ".##...##."],
}


def _pattern(rows: List[str]) -> np.ndarray:
    w = max(len(r) for r in rows)
    return np.array([[ch == "#" for ch in r.ljust(w, ".")] for r in rows], bool)


def symbol_bits(ch: str, n: int) -> np.ndarray:
    key = (ch, n)
    if key in HAND:
        return _pattern(HAND[key])
    if ch == "♥":
        return _heart(n)
    if ch == "★":
        return _star(n)
    r = _pattern(HAND[("→", n)]) if ("→", n) in HAND else _arrow_right(n)
    # rot90(+1) turns the right arrow counter-clockwise (up); -1 gives down.
    return {"→": r, "←": r[:, ::-1], "↑": np.rot90(r, 1), "↓": np.rot90(r, -1)}[ch]


def symbol_glyph(ch: str, role: Role, cap: int) -> Glyph:
    bits, _, _ = _crop(symbol_bits(ch, role.symbol))
    lift = max(0, (cap - bits.shape[0]) // 2)  # centre the symbol on the cap height
    return Glyph(bits, 1, lift + bits.shape[0], bits.shape[1] + 2)


# ----------------------------------------------------------------------------------------------
# Building one font (plain + outlined)
# ----------------------------------------------------------------------------------------------


def scale_bits(bits: np.ndarray, k: int) -> np.ndarray:
    if k == 1 or bits.size == 0:
        return bits
    return np.kron(bits, np.ones((k, k), bool))


def dilate8(bits: np.ndarray, n: int) -> np.ndarray:
    """Grow `bits` by n px on all 8 neighbours (a square structuring element)."""
    out = bits
    for _ in range(n):
        p = np.pad(out, 1)
        grown = np.zeros_like(out)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                grown |= p[1 + dy:1 + dy + out.shape[0], 1 + dx:1 + dx + out.shape[1]]
        out = grown
    return out


@dataclass
class Baked:
    role: Role
    chars: Dict[str, Glyph]  # final pixel glyphs (scaled)
    cap: int
    base: int
    line_height: int
    descent: int
    x_height: int
    min_gap: int  # smallest empty columns between two neighbouring glyphs (for outline safety)


def bake_role(role: Role, fonts: Dict[str, PixelFont]) -> Baked:
    src = SOURCES[role.src]
    pf = fonts[role.src]
    k = role.scale
    chars: Dict[str, Glyph] = {}
    for ch in CHARSET:
        if ch in DRAWN:
            g = symbol_glyph(ch, role, src.cap)
        else:
            if not pf.has(ch):
                raise SystemExit(f"{src.name} lacks {ch!r}; add a drawn replacement")
            g = pf.glyph(ch)
        chars[ch] = Glyph(scale_bits(g.bits, k), g.left * k, g.top * k, g.adv * k)
    cap = src.cap * k
    base = cap + role.headroom
    descent = max((g.h - g.top for g in chars.values() if g.h), default=0)
    descent = max(0, descent)
    line_height = base + descent + role.leading
    xh = chars["x"].top
    rb = min(g.adv - (g.left + g.w) for g in chars.values() if g.w)
    lb = min(g.left for g in chars.values() if g.w)
    return Baked(role, chars, cap, base, line_height, descent, xh, rb + lb)


def glyph_image(g: Glyph, outlined: Optional[Role]) -> Tuple[Image.Image, int, int]:
    """Return the RGBA image of a glyph and its (pad_left, pad_top) so offsets can be adjusted."""
    if g.w == 0:
        return Image.new("RGBA", (0, 0)), 0, 0
    if outlined is None:
        arr = np.zeros((g.h, g.w, 4), np.uint8)
        arr[g.bits] = WHITE_RGBA
        return Image.fromarray(arr, "RGBA"), 0, 0
    o, s = outlined.outline, outlined.shadow
    h, w = g.h + 2 * o + s, g.w + 2 * o
    canvas = np.zeros((h, w), bool)
    canvas[o:o + g.h, o:o + g.w] = g.bits
    ring = dilate8(canvas, o)
    ink = ring.copy()
    if s:
        ink[s:, :] |= ring[:-s, :]
    arr = np.zeros((h, w, 4), np.uint8)
    arr[ink] = INK_RGBA
    arr[canvas] = WHITE_RGBA
    return Image.fromarray(arr, "RGBA"), o, o


def pack(images: Dict[str, Image.Image], max_w: int = 512) -> Tuple[Image.Image, Dict[str, Tuple[int, int]]]:
    """Shelf-pack glyph images with 1 px padding. Returns the atlas and {char: (x, y)}."""
    order = sorted(images, key=lambda c: (-images[c].height, c))
    pos: Dict[str, Tuple[int, int]] = {}

    def attempt(width: int):
        x, y, row_h = 1, 1, 0
        out = {}
        for c in order:
            im = images[c]
            if im.width == 0:
                out[c] = (0, 0)
                continue
            if x + im.width + 1 > width:
                x, y, row_h = 1, y + row_h + 1, 0
            out[c] = (x, y)
            x += im.width + 1
            row_h = max(row_h, im.height)
        return out, y + row_h + 1

    width = 64
    while True:
        out, height = attempt(width)
        if height <= width or width >= max_w:
            break
        width *= 2
    pos = out
    h = 1
    while h < height:
        h *= 2
    atlas = Image.new("RGBA", (width, h), (0, 0, 0, 0))
    for c, (x, y) in pos.items():
        if images[c].width:
            atlas.paste(images[c], (x, y))
    return atlas, pos


def write_font(baked: Baked, outlined: bool, out_dir: Path) -> Tuple[Path, Path]:
    role = baked.role
    name = role.name + ("_o" if outlined else "")
    images: Dict[str, Image.Image] = {}
    pads: Dict[str, int] = {}
    for ch, g in baked.chars.items():
        im, pl, _ = glyph_image(g, role if outlined else None)
        images[ch] = im
        pads[ch] = pl
    atlas, pos = pack(images)
    png = out_dir / f"{name}.png"
    xmlp = out_dir / f"{name}.xml"
    atlas.save(png, optimize=True)

    src = SOURCES[role.src]
    root = ET.Element("font")
    face = f"{src.name}-x{role.scale}-{role.name}" + ("-outlined" if outlined else "")
    # `size` is the nominal size: BitmapText scales by fontSize / size, so the default is scale 1.
    ET.SubElement(root, "info", face=face, size=str(baked.line_height), bold="0", italic="0", charset="",
                  unicode="1", stretchH="100", smooth="0", aa="1", padding="0,0,0,0", spacing="1,1", outline="0")
    ET.SubElement(root, "common", lineHeight=str(baked.line_height), base=str(baked.base),
                  scaleW=str(atlas.width), scaleH=str(atlas.height), pages="1", packed="0")
    pages = ET.SubElement(root, "pages")
    ET.SubElement(pages, "page", id="0", file=f"{name}.png")
    chars = ET.SubElement(root, "chars", count=str(len(baked.chars)))
    for ch, g in baked.chars.items():
        im = images[ch]
        x, y = pos[ch]
        o = role.outline if outlined else 0
        xoff = g.left - o
        yoff = (baked.base - g.top) - o if g.w else 0
        ET.SubElement(chars, "char", id=str(ord(ch)), x=str(x), y=str(y), width=str(im.width),
                      height=str(im.height), xoffset=str(xoff), yoffset=str(yoff), xadvance=str(g.adv),
                      page="0", chnl="15")
    ET.SubElement(root, "kernings", count="0")  # pixel fonts here carry no kerning pairs
    ET.indent(root)
    xmlp.write_text('<?xml version="1.0"?>\n' + ET.tostring(root, encoding="unicode") + "\n", encoding="utf-8")
    return png, xmlp


# ----------------------------------------------------------------------------------------------
# Reading a baked font back (also used for the specimen and for --check)
# ----------------------------------------------------------------------------------------------


@dataclass
class BMChar:
    x: int
    y: int
    w: int
    h: int
    xoff: int
    yoff: int
    adv: int


@dataclass
class BMFont:
    name: str
    atlas: Image.Image
    line_height: int
    base: int
    size: int
    chars: Dict[int, BMChar] = field(default_factory=dict)

    @staticmethod
    def load(xml_path: Path) -> "BMFont":
        root = ET.parse(xml_path).getroot()
        info, common = root.find("info"), root.find("common")
        page = root.find("pages/page")
        atlas = Image.open(xml_path.parent / page.get("file")).convert("RGBA")  # type: ignore[union-attr]
        f = BMFont(xml_path.stem, atlas, int(common.get("lineHeight")), int(common.get("base")),  # type: ignore[union-attr]
                   int(info.get("size")))  # type: ignore[union-attr]
        for c in root.iter("char"):
            f.chars[int(c.get("id"))] = BMChar(int(c.get("x")), int(c.get("y")), int(c.get("width")),
                                               int(c.get("height")), int(c.get("xoffset")), int(c.get("yoffset")),
                                               int(c.get("xadvance")))
        return f

    def measure(self, text: str) -> Tuple[int, int]:
        lines = text.split("\n")
        return max(sum(self.chars[ord(c)].adv for c in ln) for ln in lines), self.line_height * len(lines)

    def render(self, text: str, pad: int = 4, tint: Tuple[int, int, int] = (255, 255, 255)) -> Image.Image:
        """Draw `text` like Phaser's BitmapText (pen advance, yoffset from line top). Tint multiplies."""
        w, h = self.measure(text)
        im = Image.new("RGBA", (w + 2 * pad, h + 2 * pad), (0, 0, 0, 0))
        y = pad
        for ln in text.split("\n"):
            x = pad
            for c in ln:
                g = self.chars[ord(c)]
                if g.w and g.h:
                    tile = self.atlas.crop((g.x, g.y, g.x + g.w, g.y + g.h))
                    if tint != (255, 255, 255):
                        a = np.asarray(tile).astype(np.float32)
                        a[..., :3] = a[..., :3] * np.array(tint, np.float32) / 255.0
                        tile = Image.fromarray(a.round().astype(np.uint8), "RGBA")
                    im.alpha_composite(tile, (x + g.xoff, y + g.yoff)) if (x + g.xoff >= 0 and y + g.yoff >= 0) \
                        else _paste_clipped(im, tile, x + g.xoff, y + g.yoff)
                x += g.adv
            y += self.line_height
        return im


def _paste_clipped(im: Image.Image, tile: Image.Image, x: int, y: int) -> None:
    layer = Image.new("RGBA", im.size, (0, 0, 0, 0))
    layer.paste(tile, (x, y))
    im.alpha_composite(layer)


def verify_font(xml_path: Path) -> List[str]:
    """Return a list of problems (empty = fine): glyph rectangles inside the atlas, no overlap, etc."""
    probs: List[str] = []
    f = BMFont.load(xml_path)
    W, H = f.atlas.size
    occ = np.zeros((H, W), np.uint8)
    alpha = np.asarray(f.atlas)[..., 3]
    for code, g in f.chars.items():
        if g.w == 0 or g.h == 0:
            continue
        if g.x < 0 or g.y < 0 or g.x + g.w > W or g.y + g.h > H:
            probs.append(f"{xml_path.name}: char {code} outside atlas")
            continue
        occ[g.y:g.y + g.h, g.x:g.x + g.w] += 1
        if not alpha[g.y:g.y + g.h, g.x:g.x + g.w].any():
            probs.append(f"{xml_path.name}: char {code} is empty in the atlas")
    if (occ > 1).any():
        probs.append(f"{xml_path.name}: glyph rectangles overlap")
    # 1 px padding: no non-transparent pixel outside the glyph rectangles
    mask = occ > 0
    if (alpha[~mask] != 0).any():
        probs.append(f"{xml_path.name}: stray pixels outside glyph rectangles")
    a = np.asarray(f.atlas)
    if not np.isin(a[..., 3], (0, 255)).all():
        probs.append(f"{xml_path.name}: anti-aliased alpha found")
    for c in range(32, 127):
        if c not in f.chars:
            probs.append(f"{xml_path.name}: missing ASCII {c}")
    for ch in EXTRAS:
        if ord(ch) not in f.chars:
            probs.append(f"{xml_path.name}: missing {ch!r}")
    return probs


# ----------------------------------------------------------------------------------------------
# Specimen sheet
# ----------------------------------------------------------------------------------------------

SAMPLES = {
    "display": ["3 2 1 GO!", "P1 READY!", "Quick Play", "KO! +100 x3"],
    "title": ["PRESS A TO JOIN", "Quick Play", "P1 READY!", "3 2 1 GO!", "0123456789 +100 x3",
              "Tuxinator - Open-Source Muscle"],
    "body": ["PRESS A TO JOIN", "Quick Play", "P1 READY!", "3 2 1 GO!", "0123456789 +100 x3",
             "Tuxinator - Open-Source Muscle", "© 2026 · Wait… 4 × 3 ÷ 2 ← → ↑ ↓ ♥ ★ 50%"],
    "small": ["PRESS A TO JOIN", "Quick Play", "P1 READY!", "3 2 1 GO!", "0123456789 +100 x3",
              "Tuxinator - Open-Source Muscle", "© 2026 · Wait… 4 × 3 ÷ 2 ← → ↑ ↓ ♥ ★ 50%",
              "A B X Y START  Hold Y to charge  (1/2)"],
}
ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ\nabcdefghijklmnopqrstuvwxyz\n0123456789 !\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~"


def _scaled(im: Image.Image, k: int) -> Image.Image:
    return im if k == 1 else im.resize((im.width * k, im.height * k), Image.NEAREST)


def make_specimen(out_path: Path) -> None:
    dark = (*pal.PANEL_FILL, 255)
    light = (*pal.TEXT_SOFT, 255)
    gap = 12
    blocks: List[Image.Image] = []
    for role_name in ROLES:
        plain = BMFont.load(OUT_DIR / f"{role_name}.xml")
        outl = BMFont.load(OUT_DIR / f"{role_name}_o.xml")
        panels = []
        for bg_name, bg in (("dark", dark), ("light", light)):
            rows: List[Image.Image] = []
            for zoom in (1, 2):
                strings = SAMPLES[role_name] if not (role_name == "display" and zoom == 2) else SAMPLES[role_name][:1]
                for s in strings:
                    # plain text is white on dark and ink-tinted on light (that is how the UI would use it)
                    tint = (255, 255, 255) if bg_name == "dark" else pal.INK
                    a = _scaled(plain.render(s, tint=tint), zoom)
                    b = _scaled(outl.render(s), zoom)
                    row = Image.new("RGBA", (a.width + b.width + gap * 3, max(a.height, b.height) + gap), bg)
                    row.alpha_composite(a, (gap, gap // 2))
                    row.alpha_composite(b, (a.width + gap * 2, gap // 2))
                    rows.append(row)
            if role_name != "display":
                for fnt, tint in ((plain, (255, 255, 255) if bg_name == "dark" else pal.INK), (outl, (255, 255, 255))):
                    t = _scaled(fnt.render(ALPHABET, tint=tint), 1)
                    row = Image.new("RGBA", (t.width + 2 * gap, t.height + gap), bg)
                    row.alpha_composite(t, (gap, gap // 2))
                    rows.append(row)
            w = max(r.width for r in rows)
            h = sum(r.height for r in rows)
            panel = Image.new("RGBA", (w, h), bg)
            y = 0
            for r in rows:
                panel.alpha_composite(r, (0, y))
                y += r.height
            panels.append(panel)
        title_h = 24
        total_w = sum(p.width for p in panels) + 8
        h = max(p.height for p in panels) + title_h
        blk = Image.new("RGBA", (total_w, h), (*pal.INK, 255))
        d = ImageDraw.Draw(blk)
        base = plain
        d.text((6, 6), f"{role_name}: lineHeight {base.line_height}, base {base.base}, "
                       f"font {SOURCES[ROLES[role_name].src].name} x{ROLES[role_name].scale}",
               fill=(255, 255, 255, 255))
        x = 0
        for p in panels:
            blk.alpha_composite(p, (x, title_h))
            x += p.width + 8
        blocks.append(blk)
    W = max(b.width for b in blocks)
    H = sum(b.height + 10 for b in blocks)
    sheet = Image.new("RGBA", (W, H), (*pal.INK, 255))
    y = 0
    for b in blocks:
        sheet.alpha_composite(b, (0, y))
        y += b.height + 10
    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.convert("RGB").save(out_path)


# ----------------------------------------------------------------------------------------------
# Housekeeping: source copies, manifest
# ----------------------------------------------------------------------------------------------


def stage_sources() -> None:
    for s in SOURCES.values():
        s.dir.mkdir(parents=True, exist_ok=True)
        if s.file.exists() and (s.dir / "LICENSE").exists():
            continue
        if not s.tmp_dir.exists():
            raise SystemExit(f"{s.tmp_dir} not found and {s.file} missing; cannot stage {s.name}")
        files = s.tmp_dir / "files"
        for ext in ("woff", "woff2"):
            shutil.copy2(files / f"{s.name}-latin-400-normal.{ext}", s.dir / f"{s.name}-latin-400-normal.{ext}")
        shutil.copy2(s.tmp_dir / "LICENSE", s.dir / "LICENSE")
        pkg = json.loads((s.tmp_dir / "package.json").read_text(encoding="utf-8"))
        if pkg.get("version") != s.version or pkg.get("license") != s.license:
            raise SystemExit(f"{s.name}: package.json says {pkg.get('version')} {pkg.get('license')}")
        (s.dir / "SOURCE.txt").write_text(
            f"{s.name} {s.version}\nnpm: {s.npm}\nlicense: {s.license} (see LICENSE)\nhomepage: {s.homepage}\n"
            f"pixel unit: {s.unit} font units (cap height {s.cap} px)\n", encoding="utf-8")


def sha256(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def write_manifest(role_files: List[Tuple[Role, bool, Path]]) -> None:
    old = {}
    if MANIFEST_PATH.exists():
        old = {e["path"]: e for e in json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))}
    today = _dt.date.today().isoformat()
    entries = []
    for role, outlined, path in role_files:
        src = SOURCES[role.src]
        rel = str(path.relative_to(ROOT))
        source = (f"{src.name.replace('-', ' ').title()} {src.version} ({src.npm}), integer scale x{role.scale}"
                  + (", own pixel glyphs for arrows/heart/star" if True else "")
                  + (", baked with 1-bit ink outline and drop shadow" if outlined else ""))
        entries.append({
            "path": rel, "kind": "font", "source": source, "license": src.license,
            "tool": "tools/build_fonts.py", "created": old.get(rel, {}).get("created", today),
            "sha256": sha256(path),
        })
    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(json.dumps(entries, indent=2) + "\n", encoding="utf-8")


def build() -> Dict[str, Baked]:
    stage_sources()
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    fonts = {n: PixelFont(s) for n, s in SOURCES.items()}
    baked: Dict[str, Baked] = {}
    written: List[Tuple[Role, bool, Path]] = []
    for role in ROLES.values():
        b = bake_role(role, fonts)
        baked[role.name] = b
        for outlined in (False, True):
            png, xmlp = write_font(b, outlined, OUT_DIR)
            written += [(role, outlined, png), (role, outlined, xmlp)]
    for n, pf in fonts.items():
        if pf.mismatch:
            print(f"warning: {n}: {pf.mismatch}/{pf.cells} sample cells were not crisp")
    write_manifest(written)
    make_specimen(REVIEW_DIR / "fonts_specimen.png")
    return baked


def check() -> int:
    bad = 0
    for role in ROLES:
        for suffix in ("", "_o"):
            p = OUT_DIR / f"{role}{suffix}.xml"
            if not p.exists():
                print("missing", p)
                bad += 1
                continue
            probs = verify_font(p)
            for pr in probs:
                print("PROBLEM", pr)
            bad += len(probs)
            f = BMFont.load(p)
            print(f"ok  {p.name:14s} lineHeight={f.line_height:3d} base={f.base:3d} atlas={f.atlas.size} chars={len(f.chars)}")
    return 1 if bad else 0


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--check", action="store_true", help="verify the fonts on disk and exit")
    ap.add_argument("--specimen-only", action="store_true", help="only redraw art_src/review/fonts_specimen.png")
    args = ap.parse_args()
    if args.check:
        return check()
    if args.specimen_only:
        make_specimen(REVIEW_DIR / "fonts_specimen.png")
        print("wrote", REVIEW_DIR / "fonts_specimen.png")
        return 0
    baked = build()
    print(f"{'role':8s} {'cap':>4s} {'x-h':>4s} {'base':>5s} {'desc':>5s} {'lineHeight':>10s} {'minGap':>6s}")
    for r, b in baked.items():
        print(f"{r:8s} {b.cap:4d} {b.x_height:4d} {b.base:5d} {b.descent:5d} {b.line_height:10d} {b.min_gap:6d}")
    return check()


if __name__ == "__main__":
    raise SystemExit(main())
