#!/usr/bin/env python3
"""Write placeholder hero art so the game runs before the real art lands.

For each of the 20 heroes (CHARACTERS.md) and each file below, the file is written ONLY IF IT DOES NOT
EXIST YET. Real art is never overwritten.

    public/assets/characters/<id>.png         576x288 atlas, 6x3 cells of 96x96, frames in CHARACTER_FRAMES order
    public/assets/characters/<id>.json        Phaser JSON-Hash atlas (same shape as tools/sprite_pipeline.py)
    public/assets/characters/<id>_v1..v3.png  hue-shifted costume variants (same json)
    public/assets/portraits/<id>.png          160x160 big head with initials
    public/assets/icons/<id>.png              48x48 head with initials

Every file this tool writes is recorded, with its sha256, in art_src/manifest.d/placeholders.json. A file
counts as "still a placeholder" while it exists and its sha256 still matches that record.

Usage:
    python3 tools/make_placeholders.py                  # write what is missing (default, --force-missing-only)
    python3 tools/make_placeholders.py --list           # show which hero files are placeholder / real / missing
    python3 tools/make_placeholders.py --hero bride     # only some heroes (repeatable)
    python3 tools/make_placeholders.py --regenerate     # redraw files that are STILL placeholders (hash matches)
    python3 tools/make_placeholders.py --review         # also write art_src/review/placeholders_sheet.png

Needs Pillow and numpy only.
"""
from __future__ import annotations

import argparse
import colorsys
import datetime as _dt
import hashlib
import io
import json
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Tuple

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
import palette as pal  # noqa: E402

ASSETS = ROOT / "public" / "assets"
MANIFEST = ROOT / "art_src" / "manifest.d" / "placeholders.json"
TOOL = "tools/make_placeholders.py"
CELL, FEET_X, FEET_Y, COLS = 96, 48, 88, 6

RGB = Tuple[int, int, int]


def contract_frames() -> List[str]:
    """Read CHARACTER_FRAMES from the game's single source of truth (same trick as sprite_pipeline.py)."""
    src = (ROOT / "src/core/contracts.ts").read_text(encoding="utf-8")
    block = re.search(r"CHARACTER_FRAMES\s*=\s*\[(.*?)\]", src, re.S)
    if not block:
        raise SystemExit("CHARACTER_FRAMES not found in src/core/contracts.ts")
    names = re.findall(r"""['"](\w+)['"]""", block[1])
    if len(names) != 18:
        raise SystemExit(f"expected 18 frames, found {len(names)}")
    for k, v in (("CHAR_CELL", CELL), ("CHAR_FEET_X", FEET_X), ("CHAR_FEET_Y", FEET_Y)):
        if not re.search(rf"{k}\s*=\s*{v}\b", src):
            raise SystemExit(f"{k} changed in contracts.ts; update this tool")
    return names


# ----------------------------------------------------------------------------------------------
# Hero data. Colours come from CHARACTERS.md "Main colours", all picked from the master palette.
# skin = face/hands, top = torso, legs = legs, accent = hair / headgear / belt, hair = hair style
# ----------------------------------------------------------------------------------------------


@dataclass(frozen=True)
class Hero:
    id: str
    initials: str
    skin: str
    top: str
    legs: str
    accent: str
    hair: str = "cap"  # cap | flat | hat | bald


HEROES: List[Hero] = [
    Hero("mcpain", "MP", "fdcbb0", "c7dcd0", "9e4539", "625565", "bald"),
    Hero("governator", "JG", "e6904e", "676633", "4c3e24", "e83b3b", "flat"),
    Hero("bride", "RB", "fdcbb0", "ffffff", "c7dcd0", "f9c22b", "cap"),
    Hero("deadfool", "DF", "ffffff", "905ea9", "0eaf9b", "6b3e75", "hat"),
    Hero("tuxinator", "TX", "ffffff", "2e222f", "2e222f", "e83b3b", "cap"),
    Hero("wolfgang", "LW", "fdcbb0", "ae2334", "547e64", "ffffff", "cap"),
    Hero("wuhoo", "WH", "fdcbb0", "fb6b1d", "e6904e", "ffffff", "bald"),
    Hero("germinator", "TG", "9babb2", "f9c22b", "625565", "30e1b9", "bald"),
    Hero("riley", "RR", "e6904e", "fb6b1d", "7f708a", "45293f", "cap"),
    Hero("bones", "MB", "c7dcd0", "ab947a", "694f62", "7a3045", "hat"),
    Hero("ohno", "ON", "fdcbb0", "ffffff", "3e3546", "18141f", "cap"),
    Hero("maxine", "MX", "fca790", "9e4539", "3e3546", "ea4f36", "flat"),
    Hero("juan", "CJ", "e6904e", "2e222f", "3e3546", "1ebc73", "hat"),
    Hero("yeti", "BY", "7f708a", "ffffff", "2e222f", "8fd3ff", "cap"),
    Hero("robochop", "RC", "9babb2", "4d65b4", "484a77", "f9c22b", "cap"),
    Hero("ian", "IB", "fdcbb0", "e83b3b", "7a3045", "fb6b1d", "cap"),
    Hero("shhnobi", "SH", "fdcbb0", "484a77", "323353", "e83b3b", "cap"),
    Hero("gran", "GH", "fdcbb0", "905ea9", "6b3e75", "9babb2", "cap"),
    Hero("creditor", "TC", "0eaf9b", "625565", "3e3546", "e83b3b", "bald"),
    Hero("major", "MJ", "fca790", "676633", "4c3e24", "f9c22b", "hat"),
]
HERO_IDS = [h.id for h in HEROES]
VARIANT_HUES = (72, 162, 252)  # degrees; costume only, skin is kept


def _rgb(h: str) -> RGB:
    return pal.hex_to_rgb(h)


def hue_shift(c: RGB, deg: float) -> RGB:
    h, s, v = colorsys.rgb_to_hsv(*(x / 255.0 for x in c))
    if s < 0.12:  # greys and whites stay greys; make them tinted a little so the variant is visible
        s = 0.35 if v > 0.25 else 0.0
        h = 0.0
    r, g, b = colorsys.hsv_to_rgb((h + deg / 360.0) % 1.0, s, v)
    return pal.nearest((round(r * 255), round(g * 255), round(b * 255)))


def mix(a: RGB, b: RGB, t: float) -> RGB:
    return tuple(round(a[i] * (1 - t) + b[i] * t) for i in range(3))  # type: ignore[return-value]


def lighter(c: RGB) -> RGB:
    return pal.nearest(mix(c, (255, 240, 205), 0.32))  # lights shift warm


def darker(c: RGB) -> RGB:
    return pal.nearest(mix(c, (38, 28, 78), 0.45))  # shadows shift cool


@dataclass
class Look:
    skin: RGB
    top: RGB
    legs: RGB
    accent: RGB
    hair: str
    initials: str

    @staticmethod
    def of(h: Hero, variant: int = 0) -> "Look":
        top, legs, accent = _rgb(h.top), _rgb(h.legs), _rgb(h.accent)
        if variant:
            d = VARIANT_HUES[variant - 1]
            top, legs, accent = hue_shift(top, d), hue_shift(legs, d), hue_shift(accent, d)
        return Look(_rgb(h.skin), top, legs, accent, h.hair, h.initials)


# ----------------------------------------------------------------------------------------------
# Tiny 3x5 pixel font for the initials (kept here so the tool has no dependency on the built fonts)
# ----------------------------------------------------------------------------------------------

_F = {
    "A": ".#.|#.#|###|#.#|#.#", "B": "##.|#.#|##.|#.#|##.", "C": ".##|#..|#..|#..|.##",
    "D": "##.|#.#|#.#|#.#|##.", "E": "###|#..|##.|#..|###", "F": "###|#..|##.|#..|#..",
    "G": ".##|#..|#.#|#.#|.##", "H": "#.#|#.#|###|#.#|#.#", "I": "###|.#.|.#.|.#.|###",
    "J": "..#|..#|..#|#.#|.#.", "K": "#.#|#.#|##.|#.#|#.#", "L": "#..|#..|#..|#..|###",
    "M": "#.#|###|###|#.#|#.#", "N": "##.|#.#|#.#|#.#|#.#", "O": ".#.|#.#|#.#|#.#|.#.",
    "P": "##.|#.#|##.|#..|#..", "Q": ".#.|#.#|#.#|###|.##", "R": "##.|#.#|##.|#.#|#.#",
    "S": ".##|#..|.#.|..#|##.", "T": "###|.#.|.#.|.#.|.#.", "U": "#.#|#.#|#.#|#.#|###",
    "V": "#.#|#.#|#.#|#.#|.#.", "W": "#.#|#.#|###|###|#.#", "X": "#.#|#.#|.#.|#.#|#.#",
    "Y": "#.#|#.#|.#.|.#.|.#.", "Z": "###|..#|.#.|#..|###",
}
FONT35 = {k: np.array([[c == "#" for c in row] for row in v.split("|")], bool) for k, v in _F.items()}


def initials_bits(text: str, scale: int) -> np.ndarray:
    """Bitmap of `text` in the 3x5 font, 1 px gap between letters, repeated `scale` times."""
    cols = []
    for i, ch in enumerate(text):
        if i:
            cols.append(np.zeros((5, 1), bool))
        cols.append(FONT35[ch])
    bits = np.concatenate(cols, axis=1)
    return np.kron(bits, np.ones((scale, scale), bool))


# ----------------------------------------------------------------------------------------------
# Drawing primitives. All drawing is 1-bit (no anti-aliasing) on 'L' masks.
# ----------------------------------------------------------------------------------------------


class Canvas:
    def __init__(self, w: int, h: int):
        self.w, self.h = w, h
        self.px = np.zeros((h, w, 4), np.uint8)
        self.occ = np.zeros((h, w), bool)

    def _mask(self, draw_fn) -> np.ndarray:
        im = Image.new("L", (self.w, self.h), 0)
        draw_fn(ImageDraw.Draw(im))
        return np.asarray(im) > 127

    def part(self, mask: np.ndarray, base: RGB, shade_edges: bool = True) -> None:
        """Fill `mask` with `base`; 1 px light on top/left edges, 1 px shadow on bottom/right edges."""
        col = np.zeros((self.h, self.w, 3), np.uint8)
        col[:] = base
        if shade_edges:
            up = np.zeros_like(mask); up[1:, :] = mask[:-1, :]
            lf = np.zeros_like(mask); lf[:, 1:] = mask[:, :-1]
            dn = np.zeros_like(mask); dn[:-1, :] = mask[1:, :]
            rt = np.zeros_like(mask); rt[:, :-1] = mask[:, 1:]
            shade = mask & (~dn | ~rt)
            light = mask & (~up | ~lf) & ~shade
            col[light] = lighter(base)
            col[shade] = darker(base)
        self.px[mask, :3] = col[mask]
        self.px[mask, 3] = 255
        self.occ |= mask

    def poly(self, pts: Sequence[Tuple[float, float]], base: RGB, **kw) -> None:
        self.part(self._mask(lambda d: d.polygon([(round(x), round(y)) for x, y in pts], fill=255)), base, **kw)

    def rect(self, x0: int, y0: int, x1: int, y1: int, base: RGB, **kw) -> None:
        """Inclusive pixel rectangle."""
        self.part(self._mask(lambda d: d.rectangle([x0, y0, x1, y1], fill=255)), base, **kw)

    def rrect(self, x0: int, y0: int, x1: int, y1: int, r: int, base: RGB, **kw) -> None:
        self.part(self._mask(lambda d: d.rounded_rectangle([x0, y0, x1, y1], radius=r, fill=255)), base, **kw)

    def limb(self, pts: Sequence[Tuple[int, int]], width: int, base: RGB, **kw) -> None:
        r = width // 2

        def fn(d: ImageDraw.ImageDraw) -> None:
            d.line(pts, fill=255, width=width)
            for x, y in pts:
                d.ellipse([x - r, y - r, x + r - (1 - width % 2), y + r - (1 - width % 2)], fill=255)

        self.part(self._mask(fn), base, **kw)

    def dots(self, mask: np.ndarray, colour: RGB) -> None:
        self.px[mask, :3] = colour
        self.px[mask, 3] = 255

    def put(self, x: int, y: int, bits: np.ndarray, colour: RGB) -> None:
        h, w = bits.shape
        for j in range(h):
            for i in range(w):
                if bits[j, i] and 0 <= x + i < self.w and 0 <= y + j < self.h:
                    self.px[y + j, x + i] = (*colour, 255)

    def fill_rect_px(self, x0: int, y0: int, x1: int, y1: int, colour: RGB) -> None:
        x0, x1 = max(0, x0), min(self.w - 1, x1)
        y0, y1 = max(0, y0), min(self.h - 1, y1)
        if x1 >= x0 and y1 >= y0:
            self.px[y0:y1 + 1, x0:x1 + 1] = (*colour, 255)

    def outline(self, ink: RGB = pal.INK) -> None:
        """Closed 1 px ink outline around the whole silhouette (8 neighbours)."""
        sil = self.px[..., 3] > 0
        p = np.pad(sil, 1)
        ring = np.zeros_like(sil)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                ring |= p[1 + dy:1 + dy + self.h, 1 + dx:1 + dx + self.w]
        ring &= ~sil
        self.px[ring] = (*ink, 255)

    def image(self) -> Image.Image:
        return Image.fromarray(self.px, "RGBA")


# ----------------------------------------------------------------------------------------------
# The mannequin
# ----------------------------------------------------------------------------------------------

Pt = Tuple[int, int]


@dataclass
class Pose:
    pelvis: Pt = (48, 75)
    shoulder: Pt = (48, 56)
    head: Pt = (50, 44)  # centre of the 22x22 head
    f_leg: Tuple[Pt, Pt] = ((52, 81), (52, 85))  # knee, ankle (front = near the camera)
    b_leg: Tuple[Pt, Pt] = ((44, 81), (44, 85))
    f_arm: Tuple[Pt, Pt] = ((55, 62), (56, 68))  # elbow, hand
    b_arm: Tuple[Pt, Pt] = ((41, 62), (40, 68))
    eyes: str = "open"  # open | shut | x
    mouth: str = "smile"  # smile | open | grim | shout
    fist_front: bool = True
    spin: int = 0


# All coordinates are cell pixels. Feet touch the ground when the ankle y is 85 (boot rows 83-87).
POSES: Dict[str, Pose] = {
    "idle_0": Pose(),
    "idle_1": Pose(shoulder=(48, 57), head=(50, 45), f_arm=((55, 63), (56, 69)), b_arm=((41, 63), (40, 69))),
    "run_0": Pose(pelvis=(47, 75), shoulder=(53, 57), head=(56, 45),
                  f_leg=((57, 79), (62, 85)), b_leg=((43, 80), (36, 80)),
                  f_arm=((46, 62), (42, 57)), b_arm=((58, 62), (64, 59))),
    "run_1": Pose(pelvis=(47, 74), shoulder=(52, 56), head=(55, 44),
                  f_leg=((51, 80), (50, 85)), b_leg=((44, 78), (40, 73)),
                  f_arm=((49, 62), (46, 63)), b_arm=((55, 62), (57, 60))),
    "run_2": Pose(pelvis=(47, 75), shoulder=(53, 57), head=(56, 45),
                  f_leg=((43, 80), (36, 80)), b_leg=((57, 79), (62, 85)),
                  f_arm=((58, 62), (64, 59)), b_arm=((46, 62), (42, 57))),
    "run_3": Pose(pelvis=(47, 74), shoulder=(52, 56), head=(55, 44),
                  f_leg=((44, 78), (40, 73)), b_leg=((51, 80), (50, 85)),
                  f_arm=((55, 62), (57, 60)), b_arm=((49, 62), (46, 63))),
    "jump_0": Pose(pelvis=(48, 70), shoulder=(48, 52), head=(50, 40),
                   f_leg=((57, 74), (52, 80)), b_leg=((45, 75), (43, 80)),
                   f_arm=((57, 46), (58, 38)), b_arm=((39, 46), (38, 38)), mouth="open"),
    "fall_0": Pose(pelvis=(48, 70), shoulder=(48, 52), head=(50, 40),
                   f_leg=((44, 76), (37, 79)), b_leg=((40, 74), (33, 73)),
                   f_arm=((60, 54), (68, 52)), b_arm=((38, 54), (30, 52)), mouth="open"),
    "attack_0": Pose(pelvis=(48, 75), shoulder=(46, 56), head=(47, 44),
                     f_leg=((53, 81), (55, 85)), b_leg=((42, 81), (38, 85)),
                     f_arm=((38, 58), (30, 56)), b_arm=((52, 62), (58, 58)), mouth="grim"),
    "attack_1": Pose(pelvis=(48, 75), shoulder=(54, 57), head=(57, 45),
                     f_leg=((57, 81), (62, 85)), b_leg=((42, 81), (36, 85)),
                     f_arm=((66, 58), (78, 57)), b_arm=((44, 62), (39, 66)), mouth="shout"),
    "special_0": Pose(pelvis=(48, 76), shoulder=(47, 59), head=(48, 47),
                      f_leg=((55, 82), (57, 85)), b_leg=((41, 82), (39, 85)),
                      f_arm=((55, 50), (52, 38)), b_arm=((40, 50), (43, 38)), mouth="grim"),
    "special_1": Pose(pelvis=(47, 75), shoulder=(55, 58), head=(58, 46),
                      f_leg=((58, 81), (64, 85)), b_leg=((41, 81), (35, 85)),
                      f_arm=((68, 58), (80, 58)), b_arm=((66, 63), (78, 64)), mouth="shout"),
    "hurt_0": Pose(pelvis=(50, 75), shoulder=(44, 57), head=(41, 46),
                   f_leg=((55, 80), (58, 85)), b_leg=((50, 80), (47, 82)),
                   f_arm=((52, 52), (58, 46)), b_arm=((36, 62), (30, 66)), eyes="x", mouth="shout"),
    "guard_0": Pose(pelvis=(47, 77), shoulder=(50, 61), head=(53, 50),
                    f_leg=((57, 82), (60, 85)), b_leg=((40, 82), (36, 85)),
                    f_arm=((61, 66), (62, 54)), b_arm=((57, 69), (66, 62)), mouth="grim"),
    "ko_0": Pose(pelvis=(58, 75), shoulder=(40, 75), head=(27, 76),
                 f_leg=((68, 78), (78, 81)), b_leg=((68, 81), (80, 84)),
                 f_arm=((50, 79), (58, 82)), b_arm=((34, 81), (42, 83)), eyes="x", mouth="open"),
    "victory_0": Pose(pelvis=(48, 75), shoulder=(48, 56), head=(50, 44),
                      f_leg=((53, 81), (56, 85)), b_leg=((43, 81), (40, 85)),
                      f_arm=((58, 49), (62, 38)), b_arm=((38, 49), (34, 38)), mouth="shout"),
    "victory_1": Pose(pelvis=(48, 72), shoulder=(48, 54), head=(50, 42),
                      f_leg=((55, 77), (58, 82)), b_leg=((42, 77), (39, 82)),
                      f_arm=((57, 48), (60, 36)), b_arm=((40, 60), (35, 66)), mouth="shout"),
    "action_0": Pose(pelvis=(48, 75), shoulder=(51, 57), head=(53, 45),
                     f_leg=((53, 81), (55, 85)), b_leg=((43, 81), (40, 85)),
                     f_arm=((62, 58), (74, 58)), b_arm=((45, 62), (43, 68))),
}


def _hair(c: Canvas, look: Look, hx: int, hy: int) -> None:
    """Hair / headgear in the accent colour, clipped to the head box so the silhouette stays 22x22."""
    x0, y0 = hx - 11, hy - 11
    if look.hair == "bald":
        c.rect(x0 + 3, y0, x0 + 18, y0 + 1, lighter(look.skin), shade_edges=False)
        return
    if look.hair == "flat":
        c.rect(x0 + 2, y0 - 5, x0 + 18, y0 + 5, look.accent)
        c.rect(x0 + 1, y0 + 6, x0 + 5, y0 + 12, look.accent)
    elif look.hair == "hat":
        c.rect(x0 - 3, y0 + 4, x0 + 25, y0 + 6, darker(look.accent))  # brim
        c.rect(x0 + 3, y0 - 3, x0 + 19, y0 + 4, look.accent)  # crown
    else:  # cap of hair
        c.rect(x0, y0, x0 + 21, y0 + 6, look.accent)
        c.rect(x0, y0 + 7, x0 + 5, y0 + 13, look.accent)


def _face(c: Canvas, look: Look, hx: int, hy: int, pose: Pose) -> None:
    """Eyes at least 3 px tall, mouth visible. Faces right."""
    ink, white = pal.INK, pal.WHITE
    ex = hx - 2
    ey = hy - 2
    if pose.eyes == "open":
        for dx in (0, 7):
            c.fill_rect_px(ex + dx, ey, ex + dx + 3, ey + 3, white)  # 4x4 eye white
            c.fill_rect_px(ex + dx + 2, ey + 1, ex + dx + 3, ey + 3, ink)  # pupil looks right
    elif pose.eyes == "shut":
        for dx in (0, 7):
            c.fill_rect_px(ex + dx, ey + 2, ex + dx + 3, ey + 2, ink)
    else:  # x eyes
        for dx in (0, 7):
            for k in range(4):
                c.fill_rect_px(ex + dx + k, ey + k, ex + dx + k, ey + k, ink)
                c.fill_rect_px(ex + dx + 3 - k, ey + k, ex + dx + 3 - k, ey + k, ink)
    my = hy + 5
    mx = hx + 2
    if pose.mouth == "smile":
        c.fill_rect_px(mx, my, mx + 6, my, ink)
        c.fill_rect_px(mx - 1, my - 1, mx - 1, my - 1, ink)
        c.fill_rect_px(mx + 7, my - 1, mx + 7, my - 1, ink)
    elif pose.mouth == "grim":
        c.fill_rect_px(mx, my, mx + 6, my, ink)
    else:  # open / shout
        h = 3 if pose.mouth == "open" else 4
        c.fill_rect_px(mx + 1, my - 1, mx + 5, my - 1 + h - 1, ink)
        c.fill_rect_px(mx + 2, my + h - 2, mx + 4, my + h - 2, (*pal.nearest((234, 79, 54)),)[:3])


def _torso_poly(p: Pt, s: Pt, w_sh: float = 13, w_pel: float = 10) -> List[Tuple[float, float]]:
    """Trapezoid between pelvis and shoulders: wide chest, narrower hips."""
    dx, dy = s[0] - p[0], s[1] - p[1]
    n = (dx * dx + dy * dy) ** 0.5 or 1.0
    nx, ny = -dy / n, dx / n  # unit normal
    return [(p[0] + nx * w_pel, p[1] + ny * w_pel), (s[0] + nx * w_sh, s[1] + ny * w_sh),
            (s[0] - nx * w_sh, s[1] - ny * w_sh), (p[0] - nx * w_pel, p[1] - ny * w_pel)]


def draw_figure(look: Look, pose: Pose, size: int = CELL) -> Image.Image:
    c = Canvas(size, size)
    leg_c, leg_back = look.legs, darker(look.legs)
    boot_c = darker(look.legs)
    arm_c = look.top
    px, py = pose.pelvis
    sx, sy = pose.shoulder

    def leg(hip: Pt, knee_ankle: Tuple[Pt, Pt], col: RGB, boot: RGB) -> None:
        knee, ankle = knee_ankle
        ax, ay = ankle
        c.limb([hip, knee, (ax, ay - 1)], 8, col)
        c.rrect(ax - 4, ay - 2, ax + 6, ay + 2, 1, boot)

    def arm(root: Pt, elbow_hand: Tuple[Pt, Pt], col: RGB, hand_col: RGB) -> None:
        elbow, hand = elbow_hand
        c.limb([root, elbow, hand], 7, col)
        c.limb([hand], 9, hand_col)

    # back arm and leg first (darker, for depth)
    arm((sx - 8, sy + 3), pose.b_arm, darker(arm_c), darker(look.skin))
    leg((px - 4, py - 1), pose.b_leg, leg_back, darker(boot_c))
    # torso and front leg
    c.poly(_torso_poly(pose.pelvis, pose.shoulder), look.top)
    if abs(sy - py) > 8 and abs(sx - px) < 8:  # upright torso: draw a belt in the accent colour
        c.rect(px - 10, py - 3, px + 10, py - 1, look.accent, shade_edges=False)
    leg((px + 4, py - 1), pose.f_leg, leg_c, boot_c)
    # head
    hx, hy = pose.head
    c.rrect(hx - 11, hy - 11, hx + 10, hy + 10, 4, look.skin)
    _hair(c, look, hx, hy)
    _face(c, look, hx, hy, pose)
    # front arm last
    arm((sx + 8, sy + 3), pose.f_arm, arm_c, look.skin)
    c.outline()
    # initials on the chest, on a plate so they stay legible on any costume colour
    cx = (px + sx) // 2
    cy = (py + sy) // 2
    bits = initials_bits(look.initials, 2)
    plate = pal.INK if pal.luminance(look.top) > 0.3 else pal.WHITE
    # place the text only where the torso really is on screen (not hidden behind arms): centre of chest
    c.put(cx - bits.shape[1] // 2 - (3 if abs(sy - py) < 8 else 0), cy - bits.shape[0] // 2, bits, plate)
    # The poses are authored with ankle y 85 on the ground; the outline adds one row, so shift the whole
    # figure up by 1. The lowest ink row of a standing hero is then 87, like the real art.
    return c.image().transform((size, size), Image.AFFINE, (1, 0, 0, 0, 1, 1), resample=Image.NEAREST)


def draw_bust(look: Look, n: int) -> Image.Image:
    """Big head on shoulders with initials, drawn on an n x n logical grid (caller scales up)."""
    c = Canvas(n, n)
    u = n / 40.0  # all numbers below are authored for n = 40
    def S(v: float) -> int:
        return round(v * u)

    # shoulders / chest bar with initials
    c.rrect(S(4), S(29), S(35), n - 1, S(3), look.top)
    # head
    c.rrect(S(7), S(3), S(32), S(28), S(5), look.skin)
    if look.hair == "bald":
        c.rect(S(10), S(3), S(29), S(4), lighter(look.skin), shade_edges=False)
    elif look.hair == "flat":
        c.rect(S(9), S(0), S(30), S(9), look.accent)
        c.rect(S(7), S(9), S(11), S(19), look.accent)
    elif look.hair == "hat":
        c.rect(S(3), S(7), S(36), S(9), darker(look.accent))
        c.rect(S(10), S(1), S(29), S(7), look.accent)
    else:
        c.rect(S(7), S(3), S(32), S(10), look.accent)
        c.rect(S(7), S(10), S(11), S(20), look.accent)
    # face (facing the camera: two eyes and a mouth)
    ink, white = pal.INK, pal.WHITE
    ew, eh = max(3, S(5)), max(4, S(7))
    for ex in (S(15), S(25)):
        c.fill_rect_px(ex, S(13), ex + ew - 1, S(13) + eh - 1, white)
        c.fill_rect_px(ex + ew - max(2, S(3)), S(13) + max(1, S(2)), ex + ew - 1, S(13) + eh - 1, ink)
    c.fill_rect_px(S(17), S(24), S(26), S(24) + max(0, S(1) - 1), ink)
    c.outline()
    bits = initials_bits(look.initials, 1)
    plate = pal.INK if pal.luminance(look.top) > 0.3 else pal.WHITE
    room = n - S(29)
    if bits.shape[0] + 2 <= room:
        c.put((n - bits.shape[1]) // 2, S(29) + (room - bits.shape[0]) // 2, bits, plate)
    return c.image()


# ----------------------------------------------------------------------------------------------
# Files
# ----------------------------------------------------------------------------------------------


def make_atlas(look: Look, frames: Sequence[str]) -> Image.Image:
    rows = (len(frames) + COLS - 1) // COLS
    atlas = Image.new("RGBA", (COLS * CELL, rows * CELL), (0, 0, 0, 0))
    for i, name in enumerate(frames):
        atlas.alpha_composite(draw_figure(look, POSES[name]), ((i % COLS) * CELL, (i // COLS) * CELL))
    return pal.quantize_image(atlas)


def atlas_json(hero_id: str, frames: Sequence[str], size: Tuple[int, int]) -> str:
    size_d = dict(w=CELL, h=CELL)
    records = {}
    for i, name in enumerate(frames):
        records[name] = dict(frame=dict(x=(i % COLS) * CELL, y=(i // COLS) * CELL, **size_d), rotated=False,
                             trimmed=False, spriteSourceSize=dict(x=0, y=0, **size_d), sourceSize=size_d)
    meta = dict(image=f"{hero_id}.png", format="RGBA8888", scale="1", size=dict(w=size[0], h=size[1]))
    return json.dumps(dict(frames=records, meta=meta), indent=2) + "\n"


def to_bytes(img: Image.Image) -> bytes:
    buf = io.BytesIO()
    img.save(buf, "PNG", optimize=True)
    return buf.getvalue()


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def hero_files(h: Hero) -> List[Tuple[Path, str]]:
    ch = ASSETS / "characters"
    return [
        (ch / f"{h.id}.png", "character"),
        (ch / f"{h.id}.json", "character_atlas"),
        (ch / f"{h.id}_v1.png", "character_variant"),
        (ch / f"{h.id}_v2.png", "character_variant"),
        (ch / f"{h.id}_v3.png", "character_variant"),
        (ASSETS / "portraits" / f"{h.id}.png", "portrait"),
        (ASSETS / "icons" / f"{h.id}.png", "icon"),
    ]


def render_file(h: Hero, path: Path, frames: Sequence[str]) -> bytes:
    name = path.name
    if path.suffix == ".json":
        return atlas_json(h.id, frames, (COLS * CELL, ((len(frames) + COLS - 1) // COLS) * CELL)).encode("utf-8")
    m = re.search(r"_v(\d)\.png$", name)
    if path.parent.name == "characters":
        return to_bytes(make_atlas(Look.of(h, int(m[1]) if m else 0), frames))
    look = Look.of(h)
    if path.parent.name == "portraits":
        return to_bytes(pal.quantize_image(draw_bust(look, 40).resize((160, 160), Image.NEAREST)))
    return to_bytes(pal.quantize_image(draw_bust(look, 24).resize((48, 48), Image.NEAREST)))


def rel(p: Path) -> str:
    return p.relative_to(ROOT).as_posix()


def load_manifest() -> Dict[str, dict]:
    if MANIFEST.exists():
        return {e["path"]: e for e in json.loads(MANIFEST.read_text(encoding="utf-8"))}
    return {}


def save_manifest(entries: Dict[str, dict]) -> None:
    MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST.write_text(json.dumps([entries[k] for k in sorted(entries)], indent=2) + "\n", encoding="utf-8")


def file_state(path: Path, entries: Dict[str, dict]) -> str:
    """'missing', 'placeholder' (listed and hash unchanged) or 'real'."""
    if not path.exists():
        return "missing"
    e = entries.get(rel(path))
    if e and e.get("placeholder") and e.get("sha256") == sha(path.read_bytes()):
        return "placeholder"
    return "real"


def run(heroes: Sequence[Hero], regenerate: bool) -> int:
    frames = contract_frames()
    entries = load_manifest()
    today = _dt.date.today().isoformat()
    wrote = kept = 0
    for h in heroes:
        for path, kind in hero_files(h):
            state = file_state(path, entries)
            if state == "real" or (state == "placeholder" and not regenerate):
                kept += 1
                continue
            data = render_file(h, path, frames)
            path.parent.mkdir(parents=True, exist_ok=True)
            if state == "missing":
                try:
                    with open(path, "xb") as fh:  # 'x': never clobber a file that appeared meanwhile
                        fh.write(data)
                except FileExistsError:
                    kept += 1
                    continue
            else:
                path.write_bytes(data)
            old = entries.get(rel(path), {})
            entries[rel(path)] = dict(path=rel(path), kind=kind, placeholder=True, tool=TOOL,
                                      created=old.get("created", today), sha256=sha(data))
            wrote += 1
    save_manifest(entries)
    print(f"placeholders: wrote {wrote} files, left {kept} existing files alone")
    return 0


def list_state(heroes: Sequence[Hero]) -> int:
    entries = load_manifest()
    totals = {"placeholder": 0, "real": 0, "missing": 0}
    print(f"{'hero':11s} {'atlas':12s} {'json':12s} {'v1':12s} {'v2':12s} {'v3':12s} {'portrait':12s} {'icon':12s}")
    for h in heroes:
        states = [file_state(p, entries) for p, _ in hero_files(h)]
        for s in states:
            totals[s] += 1
        print(f"{h.id:11s} " + " ".join(f"{s:12s}" for s in states))
    print(f"\ntotal: {totals['placeholder']} placeholder, {totals['real']} real, {totals['missing']} missing")
    return 0


def review_sheet(heroes: Sequence[Hero]) -> None:
    frames = contract_frames()
    cell = 96
    sheet = Image.new("RGBA", (len(frames) * cell, len(heroes) * cell), (*pal.PANEL_FILL, 255))
    for r, h in enumerate(heroes):
        atlas = make_atlas(Look.of(h), frames)
        for i in range(len(frames)):
            tile = atlas.crop(((i % COLS) * cell, (i // COLS) * cell, (i % COLS + 1) * cell, (i // COLS + 1) * cell))
            sheet.alpha_composite(tile, (i * cell, r * cell))
    out = ROOT / "art_src" / "review" / "placeholders_sheet.png"
    out.parent.mkdir(parents=True, exist_ok=True)
    sheet.convert("RGB").save(out)
    print("wrote", rel(out))


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--list", action="store_true", help="print which hero files are placeholder / real / missing")
    ap.add_argument("--force-missing-only", action="store_true",
                    help="write only files that do not exist (this is already the default)")
    ap.add_argument("--regenerate", action="store_true", help="redraw files that are still placeholders (hash matches)")
    ap.add_argument("--hero", action="append", choices=HERO_IDS, help="limit to one hero (repeatable)")
    ap.add_argument("--review", action="store_true", help="write art_src/review/placeholders_sheet.png (all frames)")
    args = ap.parse_args()
    heroes = [h for h in HEROES if not args.hero or h.id in args.hero]
    if args.list:
        return list_state(heroes)
    rc = run(heroes, args.regenerate)
    if args.review:
        review_sheet(heroes)
    return rc


if __name__ == "__main__":
    raise SystemExit(main())
