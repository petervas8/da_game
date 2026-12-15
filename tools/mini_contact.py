#!/usr/bin/env python3
"""Compose art_src/review/u3/mini_scale.png: mini heroes, guests, chasers, tools and a 32 px tile side by side.

Every panel is shown at 1x and 2x with nearest-neighbour scaling, to judge pixel density, outlines and faces.
The 32 px maze tile is a stand-in painted here until the Maze v2 art kit ships (it only shows density).
"""
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "public/assets"
OUT = ROOT / "art_src/review/u3/mini_scale.png"
BG, LABEL = (41, 38, 62), (199, 220, 208)
FONT = ImageFont.load_default(size=13)


def frame(atlas, name):
    path = ASSETS / atlas
    rect = json.loads(path.with_suffix(".json").read_text())["frames"][name]["frame"]
    return Image.open(path).convert("RGBA").crop((rect["x"], rect["y"], rect["x"] + rect["w"], rect["y"] + rect["h"]))


def tile(kind):
    """Stand-in 32 px floor and wall block in the master palette (light top edge, ink outline, dark front)."""
    t = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(t)
    if kind == "floor":
        d.rectangle((0, 0, 31, 31), fill="#7f708a")
        d.rectangle((0, 0, 31, 1), fill="#9babb2")
        d.rectangle((0, 30, 31, 31), fill="#625565")
    else:
        d.rectangle((0, 0, 31, 31), fill="#18141f")
        d.rectangle((1, 1, 30, 20), fill="#c7dcd0")
        d.rectangle((1, 1, 30, 2), fill="#ffffff")
        d.rectangle((1, 21, 30, 30), fill="#484a77")
        d.rectangle((1, 27, 30, 30), fill="#323353")
    return t


def strip(items, floor_y=44):
    """Items stand on one floor line. Each is (image, feet_y_in_image, label)."""
    width = sum(i.width + 10 for i, _, _ in items) + 10
    canvas = Image.new("RGBA", (width, floor_y + 12), BG + (255,))
    x = 10
    for image, feet, _ in items:
        canvas.alpha_composite(image, (x, floor_y - feet))
        x += image.width + 10
    return canvas


def main():
    names = sorted(p.name[:-10] for p in (ASSETS / "characters").glob("*_mini.json"))
    hero = lambda h, f="idle_0": (frame(f"characters/{h}_mini.png", f), 59, h)
    guest = lambda g, f="walk_0": (frame("games/chaos-crew/guests_mini.png", f"{g}_{f}"), 40, g)
    prop = lambda p, feet: (Image.open(ASSETS / f"games/maze-mayhem/{p}.png").convert("RGBA"), feet, p)
    row = strip([hero("tuxinator"), hero("mcpain"), hero("bones"), guest("waiter"), guest("granny"), guest("dj"),
                 guest("flower_kid"), guest("dog"), prop("bulldog_mini_0", 36), prop("ambusher_mini_0", 36),
                 prop("hawk_mini_0", 30), prop("box_p1_mini", 28), prop("crate_nakatomato_mini", 30),
                 prop("cart_full_nakatomato_mini", 30), (tile("floor"), 31, "tile"), (tile("wall"), 31, "wall")])
    heroes = Image.new("RGBA", (10 * 64, 2 * 64), BG + (255,))
    for i, h in enumerate(names[:20]):
        heroes.alpha_composite(frame(f"characters/{h}_mini.png", "idle_0"), (i % 10 * 64, i // 10 * 64))
    runs = Image.new("RGBA", (10 * 64, 2 * 64), BG + (255,))
    for i, h in enumerate(names[:20]):
        runs.alpha_composite(frame(f"characters/{h}_mini.png", "victory_0"), (i % 10 * 64, i // 10 * 64))
    parts = [("Side by side: mini heroes, guests (feet line y=40), chasers, tools, stand-in 32 px tile and wall", row),
             (f"All mini heroes with art ({len(names)}): idle_0", heroes), ("Same heroes: victory_0", runs)]
    width = max(p.width for _, p in parts) * 2 + 20
    height = sum(p.height * 3 + 50 for _, p in parts) + 10
    sheet = Image.new("RGB", (width, height), (24, 20, 31))
    draw = ImageDraw.Draw(sheet)
    y = 8
    for label, image in parts:
        draw.text((10, y), label + "   (1x above, 2x below)", font=FONT, fill=LABEL)
        y += 22
        sheet.paste(image, (10, y), image)
        y += image.height + 6
        two = image.resize((image.width * 2, image.height * 2), Image.Resampling.NEAREST)
        sheet.paste(two, (10, y), two)
        y += two.height + 22
    OUT.parent.mkdir(parents=True, exist_ok=True)
    sheet.crop((0, 0, width, y)).save(OUT)
    print(OUT.relative_to(ROOT), sheet.size)


if __name__ == "__main__":
    main()
