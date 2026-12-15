"""Prepare the Maze v2 tile masters and specs. Run under the art pipeline lock."""

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tools"))
from asset_pipeline import ART, SPECS, build, downsample
from palette import hex_to_rgb, quantize_image
from sprite_pipeline import cuts
from sprite_pixels import key, outline

# Trim, cap, edge, shade, main floor, joint, second floor and trick.
KITS = {
    "nakatomato": (
        "8fd3ff 484a77 4d65b4 323353 9babb2 7f708a c7dcd0",
        "vent",
        "copier tree mail server planter gifts ac_unit chair cubicle sofa reception car",
    ),
    "doomas_manor": (
        "e6904e 753c54 9e4539 45293f fdcbb0 fca790 ab947a",
        "bookcase",
        "barrel cake candles trophy stove armchair clock trunk piano banquet books bed",
    ),
    "nostromop": (
        "92a984 374e4a 547e64 313638 9babb2 7f708a b2ba90",
        "slime",
        "cargo reactor medkit locker fan pipes cat seat console mess_table bunk cryo_pod",
    ),
    "incontinental": (
        "fbb954 45293f 6b3e75 2e222f c7dcd0 9babb2 9babb2",
        "coin",
        "bell_cart puppy speaker washer palm safe mannequin armchair coin_counter bar sofa bath",
    ),
    "tropic_blunder": (
        "92a984 165a4c 547e64 374e4a b2ba90 92a984 ab947a",
        "smoke",
        "camera light palm idol chair drums fern speaker sandbags buffet mixer canoe",
    ),
}
INK = "#18141f"


def find_cells(path, cols=4, rows=4):
    # Use the same clear gutters as the hero splitter, retaining raw box coordinates.
    image = key(Image.open(ART / "raw" / path), "magenta")
    mask = np.array(image.getchannel("A")) > 0
    boxes = []
    for y, end in cuts(mask.any(axis=1), rows):
        # The wide bridge console pushes all three gutters rightward.
        if path.endswith("mz2_nostromop.png") and len(boxes) == 8:
            spans = [(0, 380), (380, 697), (697, 1025), (1025, image.width)]
        else:
            spans = cuts(mask[y:end].any(axis=0), cols)
        for x, right in spans:
            l, t, r, b = image.crop((x, y, right, end)).getbbox()
            boxes.append([x + l, y + t, x + r, y + b])
    return boxes, [image.crop(b) for b in boxes]


def floors(place, colors, sample):
    base, joint, alt = colors[4:]
    # Keep only sparse high points of the texture so stamps have a flat field.
    grain = np.array(downsample(sample, (38, 38)).crop((3, 3, 35, 35)).convert("L"))
    for i in range(4):
        surface = alt if i == 2 else base
        line = base if i == 2 else joint
        tile = Image.new("RGBA", (32, 32), surface)
        d = ImageDraw.Draw(tile)
        if place == "doomas_manor":
            line = "#966c6c" if i == 2 else joint
            height = 16 if i == 2 else 8
            for y in range(0, 32, height):
                x = (y // height * 16 + 5) % 32
                d.line((0, y, 31, y), line)
                d.line((x, y, x, y + height - 1), line)
        elif place != "tropic_blunder":
            d.line((0, 31, 0, 0, 31, 0), line)
            if place == "nostromop":
                for x in (3, 29):
                    for y in (3, 29):
                        d.point((x, y), line)
            if place == "incontinental":
                for x in (0, 32):
                    for y in (0, 32):
                        d.polygon([(x - 3, y), (x, y - 3), (x + 3, y), (x, y + 3)], line)
        if i in (1, 3) or place == "tropic_blunder":
            for y, x in zip(*np.where(grain > np.percentile(grain, 96 if i == 1 else 99))):
                d.point((int(x), int(y)), line)
        if i == 3:
            d.polygon([(16, 5), (27, 16), (16, 27), (5, 16)], outline=line, width=2)
            d.polygon([(16, 12), (20, 16), (16, 20), (12, 16)], fill=line)
        yield tile


def wall(place, colors, sample, mask):
    trim, cap, edge, shade = colors[:4]
    n, e, s, w = [mask & bit for bit in (1, 2, 4, 8)]
    tile = Image.new("RGBA", (32, 32), cap)
    d = ImageDraw.Draw(tile)
    # A south connection continues the cap into the next tile. Other free
    # ends expose the facade. Side rails turn onto the cap at junctions.
    bottom = 31 if s else 18
    if not s:
        facade = downsample(sample, (32, 32)).crop((1, 14, 31, 31))
        tile.paste(quantize_image(downsample(facade, (30, 11))), (1, 20))
        d.line((0, 19, 31, 19), INK)
        d.line((0, 31, 31, 31), INK)
        d.line((0, 20, 0, 30), shade)
        d.line((31, 20, 31, 30), shade)
        d.line((0, 17, 31, 17), edge)
        d.line((0, 18, 31, 18), shade)
    if not n:
        d.rectangle((0, 1, 31, 2), fill=trim)
        d.line((0, 0, 31, 0), INK)
        d.line((0, 3, 31, 3), edge)
    for left, side in ((True, w), (False, e)):
        x, step = (0, 1) if left else (31, -1)
        if not side:
            d.line((x, 0, x, 31), INK)
            d.line((x + step, 1 if not n else 0, x + step, bottom), edge if left else shade)
            d.line((x + step * 2, 2 if not n else 0, x + step * 2, bottom), edge)
        elif s:
            d.line((x, 19, x + step * 2, 19), INK)
            d.line((x + step * 2, 19, x + step * 2, 31), shade)
            d.rectangle((min(x, x + step), 20, max(x, x + step), 31), fill=INK)
    if place == "nakatomato":
        if not (w and e):
            d.rectangle((7, 7, 24, 12), fill=shade)
            d.line((7, 13, 24, 13), edge)
            for x in (9, 13, 17, 21):
                d.line((x, 8, x, 11), cap)
        else:
            d.line((0, 4, 0, 16), shade)
            d.line((1, 4, 1, 16), edge)
    elif place == "doomas_manor":
        # Brass inlay and a lozenge on the end grain of the wainscoting.
        for y in (5, 15):
            d.line((0 if w else 4, y, 31 if e else 27, y), shade)
        d.polygon([(10, 10), (16, 6), (22, 10), (16, 14)], fill=shade)
        d.polygon([(13, 10), (16, 8), (19, 10), (16, 12)], fill=edge)
        d.line((15, 9, 16, 9), trim)
    elif place == "nostromop":
        # Paired lengths of conduit, bolted down at the bulkhead joints.
        for y in (6, 12):
            d.rectangle((3, y, 28, y + 3), fill=shade)
            d.line((4, y, 27, y), edge)
        for x in (4, 24):
            d.rectangle((x, 5, x + 3, 16), fill=cap, outline=shade)
            d.point((x + 1, 6), trim)
            d.point((x + 1, 14), trim)
    elif place == "incontinental":
        # Continuous gilt pinstripes which follow the wall on all four sides.
        for bit, rect in [
            (1, (14, 0, 17, 10)),
            (2, (15, 9, 31, 11)),
            (4, (14, 10, 17, 31)),
            (8, (0, 9, 15, 11)),
        ]:
            if mask & bit:
                d.rectangle(rect, fill=shade, outline="#966c6c")
        d.polygon([(10, 10), (15, 5), (16, 5), (21, 10), (16, 15), (15, 15)], fill=shade, outline="#ab947a")
        d.polygon([(13, 10), (16, 7), (18, 10), (16, 13)], fill=edge)
        d.point((15, 9), trim)
    elif place == "tropic_blunder":
        # Match the generated leaf clusters to a quiet ramp above the palisade.
        canopy = sample.crop((0, 0, sample.width, sample.height * 2 // 5))
        light = np.array(downsample(canopy, (32, 14)).convert("L"))
        ramp = np.array([hex_to_rgb(c) for c in ("313638", "374e4a", "165a4c", "547e64")], dtype=np.uint8)
        leaves = Image.fromarray(ramp[np.digitize(light, [40, 90, 170])]).convert("RGBA")
        l, r = (0 if w else 3), (32 if e else 29)
        tile.paste(leaves.crop((l, 0, r, 13)), (l, 4))
        if s:
            tile.paste(leaves.transpose(Image.Transpose.FLIP_LEFT_RIGHT).crop((3, 0, 29, 14)), (3, 18))
    return tile


def doors(colors):
    trim, cap, edge, shade = colors[:4]
    tile = Image.new("RGBA", (32, 32))
    d = ImageDraw.Draw(tile)
    for x in (0, 26):
        d.rectangle((x, 1, x + 5, 30), fill=shade, outline=INK)
        d.rectangle((x + 1, 3, x + 4, 18), fill=cap)
        d.rectangle((x + 1, 2, x + 4, 4), fill=trim)
        d.line((x + 1, 17, x + 4, 17), trim)
        d.rectangle((x + 2, 21, x + 3, 26), fill=edge)
    for x in (6, 22):
        d.rectangle((x, 15, x + 3, 16), fill=edge)
    yield tile
    yield tile.transpose(Image.Transpose.ROTATE_90)


def exits(source):
    tile = outline(quantize_image(downsample(source, (32, 32))))
    for opened in (False, True):
        panel = tile.copy()
        d = ImageDraw.Draw(panel)
        d.rectangle((9, 2, 22, 7), fill=INK)
        d.rectangle((10, 3, 21, 6), fill="#1ebc73" if opened else "#e83b3b")
        d.line((11, 3, 20, 3), "#8ff8e2" if opened else "#fca790")
        if opened:
            d.rectangle((6, 8, 25, 30), fill=INK)
            for y in (26, 29):
                d.line((7, y, 24, y), "#239063")
            for y in (12, 17):
                d.line((11, y + 4, 15, y, 16, y, 20, y + 4), "#91db69", width=2)
        else:
            d.rounded_rectangle((11, 12, 20, 21), radius=4, outline=INK, width=3)
            d.rounded_rectangle((12, 13, 19, 21), radius=3, outline="#ffffff")
            d.rectangle((9, 17, 22, 26), fill="#ae2334", outline=INK)
            d.rectangle((10, 18, 21, 23), fill="#e83b3b")
            d.rectangle((14, 20, 17, 22), fill=INK)
            d.line((15, 22, 15, 24), INK, width=2)
        yield outline(panel)


def pen(colors, floor):
    trim, _cap, edge, shade = colors[:4]
    tile = floor.copy()
    d = ImageDraw.Draw(tile)
    for x, dx in ((2, 1), (29, -1)):
        for y, dy in ((2, 1), (29, -1)):
            d.line((x + dx * 7, y, x, y, x, y + dy * 7), shade, width=2)
            d.line((x + dx * 6, y + dy * 2, x + dx * 2, y + dy * 2, x + dx * 2, y + dy * 6), trim)
    d.ellipse((9, 9, 22, 22), outline=edge, width=2)
    return tile


def make(place):
    palette, trick, names = KITS[place]
    colors = ["#" + c for c in palette.split()]
    stem = "mz2_" + place
    raw = f"props/{stem}.png"
    boxes, cells = find_cells(raw)

    if place == "incontinental":
        # Keep the dress form narrow. The sides of the box include empty gutter.
        boxes[6][0] -= 50
        boxes[6][2] += 50

    def export(kind, **fields):
        name = f"{stem}_{kind}"
        spec = dict(
            mode="sprite",
            output=f"games/maze-mayhem/{name}.png",
            prompt_file="art_src/prompts/mz2_kits.md",
            **fields,
        )
        (SPECS / (name + ".json")).write_text(json.dumps(spec, indent=2) + "\n")
        build(name, spec)

    # Regular sprites are sampled straight from generator output. Explicit
    # boxes give wide and tall pieces their full collision footprint.
    def row(start, end, size):
        return {
            "path": raw,
            "chroma": "magenta",
            "boxes": boxes[start:end],
            "size": size,
            "names": names.split()[start:end],
        }

    furniture = [row(0, 4, [32, 32]), row(4, 8, [32, 32]), row(8, 11, [64, 32]), row(11, 12, [32, 64])]
    if place == "incontinental":
        # Violet upholstery falls inside the key's rejection range.
        furniture[1]["solid"] = True
    export("furn", rows=furniture)
    pieces = [{"path": raw, "chroma": "magenta", "boxes": [boxes[15]], "size": [32, 32], "names": [trick]}]
    if trick in ("coin", "vent", "slime", "smoke"):
        # Keep visible floor around walkable effects, unlike full-cell obstacles.
        pieces[0]["padding"] = 4 if trick == "coin" else 2
        if trick in ("vent", "slime", "smoke"):
            boxes[15][1] -= 34
            boxes[15][3] += 34
    if place == "tropic_blunder":
        tools = "props/mz2_tropic_blunder_tools.png"
        tool_boxes, _ = find_cells(tools, 3, 1)
        # Only the full cart needs to retain pink icing inside the cutout.
        pieces.append(
            {
                "path": tools,
                "chroma": "magenta",
                "boxes": tool_boxes[:1],
                "size": [32, 32],
                "solid": True,
                "names": ["cart_full"],
            }
        )
        pieces.append(
            {
                "path": tools,
                "chroma": "magenta",
                "boxes": tool_boxes[1:],
                "size": [32, 32],
                "names": ["cart_empty", "crate"],
            }
        )
    export("trick", rows=pieces)

    # Snap the edge geometry into an intermediate master like fixed_code.png.
    # Split the master with the standard pipeline. No runtime tile transforms.
    path = f"props/{stem}_tiles.png"
    master = Image.new("RGBA", (128, 224))
    ground = list(floors(place, colors, cells[14]))

    def strip(y, sprites, labels):
        for x, im in enumerate(sprites):
            master.paste(im, (x * 32, y))
        return {
            "path": path,
            "size": [32, 32],
            "outline": False,
            "names": labels,
            "boxes": [[x * 32, y, x * 32 + 32, y + 32] for x in range(len(labels))],
        }

    floor_row = strip(0, ground, [f"floor_{i}" for i in range(4)])
    walls = [
        strip(
            32 + 8 * i,
            [wall(place, colors, cells[13], m) for m in range(i, i + 4)],
            [f"wall_{m}" for m in range(i, i + 4)],
        )
        for i in range(0, 16, 4)
    ]
    door_row = strip(160, doors(colors), ["ns", "ew"])
    exit_row = strip(192, exits(cells[12]), ["closed", "open"])
    master.paste(pen(colors, ground[0]), (96, 192))
    master.save(ART / "raw" / path)
    for kind, rows in [("floor", [floor_row]), ("wall", walls), ("door", [door_row]), ("exit", [exit_row])]:
        export(kind, rows=rows)
    export("pen", path=path, size=[32, 32], boxes=[[96, 192, 128, 224]], outline=False)


if __name__ == "__main__":
    for building in sys.argv[1:] or KITS:
        make(building)
