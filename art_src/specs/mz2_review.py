"""Rebuild native-size layout studies from the shipped Maze v2 atlas hashes."""

import json
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
FILES = ROOT / "public/assets/games/maze-mayhem"
REVIEW = ROOT / "art_src/review/maze_v2"
REVIEW.mkdir(exist_ok=True)
# Corner room extents above and below the main hall, as (width, height).
ROOMS = {
    "nakatomato": ((7, 5), (9, 4)),
    "doomas_manor": ((8, 5), (6, 5)),
    "nostromop": ((10, 4), (7, 5)),
    "incontinental": ((6, 5), (7, 4)),
    "tropic_blunder": ((7, 4), (9, 4)),
}


def frames(place):
    result = {}
    for path in FILES.glob(f"mz2_{place}_*.json"):
        atlas = Image.open(path.with_suffix(".png"))
        for name, row in json.loads(path.read_text())["frames"].items():
            box = row["frame"]
            x, y = box["x"], box["y"]
            result[name] = atlas.crop((x, y, x + box["w"], y + box["h"]))
    result["pen"] = Image.open(FILES / f"mz2_{place}_pen.png")
    return result


def sketch(place):
    art = frames(place)
    board = Image.new("RGBA", (928, 480))
    solid = set()
    objects = {}
    door_axes = {}

    def across(y, a, b, *gaps):
        solid.update((x, y) for x in range(a, b + 1) if x not in gaps)
        for x in gaps:
            objects[x, y] = "ns"
            door_axes[x, y] = (0, 1)

    def down(x, a, b, *gaps):
        solid.update((x, y) for y in range(a, b + 1) if y not in gaps)
        for y in gaps:
            objects[x, y] = "ew"
            door_axes[x, y] = (1, 0)

    def put(name, *points):
        for x, y in points:
            assert name in art, name
            assert (x, y) not in objects, (name, x, y)
            objects[x, y] = name

    across(0, 0, 28)
    across(14, 0, 28)
    down(0, 1, 13)
    down(28, 1, 13)
    solid.remove((14, 0))
    put("open", (14, 0))
    put("pen", (13, 12), (15, 12))

    if place == "nakatomato":
        down(8, 1, 6, 3)
        down(20, 1, 6, 4)
        across(6, 1, 8, 4)
        across(6, 20, 27, 24)
        across(9, 1, 10, 5)
        across(9, 18, 27, 22)
        down(10, 10, 13, 12)
        down(18, 10, 13, 11)
        put("cubicle", (1, 1), (4, 1), (2, 4), (5, 4), (9, 2), (18, 2))
        put("chair", (2, 2), (5, 2), (12, 4), (15, 4))
        put("copier", (7, 1), (19, 5), (21, 5))
        put("mail", (21, 1), (22, 1), (23, 1), (21, 3), (22, 3), (23, 3))
        put("server", *((x, y) for x in (25, 27) for y in (1, 2, 3, 4)))
        put("tree", (14, 3), (25, 11))
        put("gifts", (13, 3), (15, 3), (26, 11), (25, 12))
        put("sofa", (10, 5), (16, 5), (20, 12), (23, 10))
        put("reception", (13, 7), (15, 7))
        put("planter", (9, 5), (11, 7), (18, 7), (12, 1), (16, 1), (20, 10), (27, 13), (11, 13), (17, 13))
        put("car", (2, 10), (4, 10), (6, 10), (8, 10))
        put("ac_unit", (1, 13), (2, 13), (8, 13), (9, 13))
        put("vent", (1, 5), (23, 13))
    elif place == "doomas_manor":
        down(9, 1, 6, 3)
        down(19, 1, 6, 4)
        across(6, 1, 9, 5)
        across(6, 19, 27, 22, 26)
        across(8, 1, 6, 3)
        down(7, 8, 13, 11)
        down(21, 8, 13, 9, 11)
        across(8, 22, 27, 25)
        put("books", (1, 1), (3, 1), (6, 1), (2, 3), (5, 3), (1, 5), (7, 5), (12, 1), (15, 1))
        objects.pop((5, 6))
        objects.pop((21, 11))
        put("bookcase", (5, 6), (21, 11))
        put("armchair", (2, 2), (7, 4), (12, 3), (16, 3), (20, 2), (27, 5), (10, 12), (18, 12))
        put("bed", (23, 1), (25, 1))
        put("clock", (8, 1), (27, 1), (11, 5), (8, 13))
        put("trunk", (23, 4), (25, 4), (6, 13), (27, 13))
        put("barrel", *((x, y) for x in (1, 3, 5) for y in (10, 12)))
        put("stove", (22, 13), (23, 13), (24, 13), (27, 10))
        put("banquet", (24, 11), (9, 9), (12, 9), (15, 9), (18, 9))
        put("piano", (16, 5))
        put("trophy", (10, 1), (18, 1), (9, 7), (19, 7))
        put("candles", (11, 9), (17, 9), (22, 1), (26, 1), (1, 13), (8, 8), (20, 8), (12, 5))
        put("cake", (14, 7))
    elif place == "nostromop":
        across(5, 1, 11, 4, 10)
        across(5, 17, 27, 18, 24)
        down(11, 1, 4, 3)
        down(17, 1, 4, 2)
        down(6, 1, 4, 3)
        down(22, 1, 4, 3)
        across(8, 1, 7, 3)
        across(8, 21, 27, 25)
        down(8, 8, 13, 11)
        down(20, 8, 13, 10)
        across(10, 11, 17, 14)
        put("console", (12, 1), (15, 1), (13, 4), (12, 9), (15, 9), (25, 1))
        put("seat", (13, 2), (15, 2), (26, 2), (11, 9), (17, 9))
        put("cryo_pod", (1, 1), (3, 1), (5, 1), (7, 1), (9, 1))
        put("medkit", (1, 4), (7, 4), (8, 4))
        put("bunk", (18, 1), (18, 3), (20, 1), (23, 1), (26, 4))
        put("locker", (20, 4), (21, 4), (23, 4), (27, 1))
        put("pipes", (1, 9), (1, 10), (2, 9), (6, 9), (7, 9), (7, 13), (27, 13), (20, 7), (8, 7))
        put("reactor", (3, 11), (5, 11), (12, 6), (16, 6))
        put("fan", (1, 13), (2, 13), (5, 13), (6, 13), (10, 10), (18, 10))
        put("cargo", *((x, y) for x in (21, 22, 24, 25, 27) for y in (11, 12)))
        put("mess_table", (2, 6), (6, 6), (21, 6), (25, 6))
        put("slime", (9, 7), (10, 7), (11, 7), (19, 6), (19, 7))
        put("cat", (23, 10))
    elif place == "incontinental":
        down(7, 1, 6, 3)
        down(21, 1, 6, 4)
        across(6, 1, 7, 4)
        across(6, 21, 27, 23)
        across(9, 1, 7, 5)
        across(9, 21, 27, 23)
        down(8, 9, 13, 11)
        down(20, 9, 13, 11)
        down(11, 10, 13, 12)
        down(17, 10, 13, 12)
        put("palm", (8, 1), (20, 1), (8, 6), (20, 6), (12, 10), (16, 10), (9, 13), (19, 13), (27, 5), (1, 5))
        put("coin_counter", (11, 3), (13, 3), (15, 3))
        put("safe", (10, 1), (11, 1), (17, 1), (18, 1))
        put("bell_cart", (9, 4), (19, 4), (10, 7), (18, 7))
        put("sofa", (9, 5), (17, 5), (13, 8), (2, 5), (24, 5))
        put("armchair", (12, 6), (16, 6), (11, 8), (17, 8), (22, 1), (22, 3))
        put("bar", (23, 1), (25, 1), (24, 4))
        put("speaker", (22, 2), (27, 4), (22, 5), (27, 1))
        put("bath", (1, 1), (3, 1), (5, 1))
        put("washer", (1, 10), (2, 10), (3, 10), (1, 12), (2, 12), (3, 12), (6, 13), (7, 13))
        put("mannequin", (21, 10), (24, 10), (26, 10), (22, 12), (24, 12), (26, 12))
        put("puppy", (14, 6))
        put("coin", (13, 5), (14, 5), (15, 5), (14, 9))
    elif place == "tropic_blunder":
        across(5, 1, 7, 3)
        across(5, 21, 27, 25)
        down(8, 1, 5, 3)
        down(20, 1, 5, 3)
        down(10, 9, 13, 11)
        down(18, 9, 13, 11)
        across(9, 1, 9, 6)
        across(9, 19, 27, 22)
        across(7, 11, 17, 14)
        put("canoe", (1, 1), (3, 1), (5, 1), (7, 1))
        put("fern", (2, 1), (6, 1), (1, 4), (7, 4), (9, 1), (19, 1), (13, 3), (15, 3), (1, 10), (27, 10))
        put("palm", (10, 3), (18, 3), (2, 7), (26, 7), (2, 12), (26, 12), (11, 12), (17, 12))
        put("idol", (12, 1), (16, 1), (14, 3))
        put("sandbags", (10, 5), (16, 5), (4, 7), (23, 7), (11, 10), (16, 10))
        put("mixer", (22, 1), (25, 1), (23, 3), (13, 9))
        put("speaker", (21, 1), (27, 1), (21, 4), (27, 4), (9, 10), (9, 13))
        put("buffet", (2, 10), (4, 10), (5, 12), (7, 12))
        put("camera", (12, 6), (16, 6), (20, 10), (24, 10), (22, 12))
        put("light", (9, 4), (19, 4), (11, 8), (17, 8), (4, 12), (20, 12), (24, 12))
        put("chair", (14, 5), (12, 4), (16, 4), (22, 3), (25, 3))
        put("drums", (1, 7), (27, 7), (20, 13), (21, 13), (26, 13), (27, 13))
        put("smoke", (9, 6), (19, 6))
    taken = set(solid)
    for (x, y), name in objects.items():
        tile = art[name]
        for j in range(tile.height // 32):
            for i in range(tile.width // 32):
                assert (x + i, y + j) not in taken, (x + i, y + j, name)
                taken.add((x + i, y + j))
    blocked = taken - {
        p
        for p, name in objects.items()
        if name in ("open", "ns", "ew", "pen", "bookcase", "vent", "slime", "coin", "smoke")
    }
    for (x, y), (dx, dy) in door_axes.items():
        assert not ({(x - dx, y - dy), (x + dx, y + dy)} & blocked), (x, y, "blocked door")
    path = {(x, y) for x in range(29) for y in range(15)} - blocked
    queue = [(14, 0)]
    while queue:
        x, y = queue.pop()
        if (x, y) in path:
            path.remove((x, y))
            queue.extend([(x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)])
    assert not path, ("unreachable floor", sorted(path))
    (nw, nh), (sw, sh) = ROOMS[place]
    for y in range(15):
        for x in range(29):
            side = min(x, 28 - x)
            alt = (side <= nw and y <= nh) or (side <= sw and y >= 14 - sh)
            code = 2 if alt else int((x * 13 + y * 19 + x * y) % 11 == 0)
            if y == 8 and x in (3, 9, 14, 19, 25):
                code = 3
            board.paste(art[f"floor_{code}"], (x * 32, y * 32))
    for x, y in solid:
        mask = sum(
            1 << i for i, p in enumerate([(x, y - 1), (x + 1, y), (x, y + 1), (x - 1, y)]) if p in solid
        )
        board.alpha_composite(art[f"wall_{mask}"], (32 * x, 32 * y))
    for (x, y), name in objects.items():
        board.alpha_composite(art[name], (x * 32, y * 32))
    board.save(REVIEW / f"{place}.png")


if __name__ == "__main__":
    for building in sys.argv[1:] or ROOMS:
        sketch(building)
