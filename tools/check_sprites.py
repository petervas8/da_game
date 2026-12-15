"""Check pilot exports on disk and compose an offline four-player size test."""
import argparse
import json

import numpy as np
from PIL import Image, ImageDraw, ImageSequence

from palette import INK, is_palette_only
from sprite_pipeline import ART, ASSETS, MANIFEST, ROOT, CELL, X, Y, FULL, MINI, combat_frames, contract
from sprite_pixels import outline


def check(hero, prof=FULL):
    CELL, X, Y, sfx = prof.cell, prof.x, prof.y, prof.suffix
    stand = prof.height
    names, anims = contract()
    manifest = json.loads(MANIFEST.read_text())
    rows = {e["path"]: e for e in manifest}

    def shipped(path):
        row = rows[path.relative_to(ROOT).as_posix()]
        for src in [*row["source_raw"], row["prompt_file"], row["tool"]]:
            assert (ROOT / src).is_file(), src
        return path

    def png(folder, name, size):
        image = Image.open(shipped(ASSETS / folder / f"{name}.png"))
        assert image.mode == "RGBA" and image.size == size, image.filename
        assert is_palette_only(image), image.filename
        assert image.tobytes() == outline(image).tobytes(), image.filename
        return image

    atlas_json = shipped(ASSETS / f"characters/{hero}{sfx}.json")
    frames = json.loads(atlas_json.read_text())["frames"]
    # The combat sheet is optional: all six extra frames in a 4th row, or none (and always none for mini).
    extra = combat_frames() if prof is FULL and combat_frames()[0] in frames else []
    assert list(frames) == names + extra
    names = names + extra
    atlas_rows = 3 + bool(extra)
    if prof is FULL:
        png("icons", hero, (48, 48))
        png("portraits", hero, (160, 160))
    atlases = [png("characters", hero + sfx + suffix, (CELL * 6, CELL * atlas_rows)) for suffix in ("", "_v1", "_v2", "_v3")]
    assert len({im.tobytes() for im in atlases}) == 4
    for v in atlases[1:]:
        assert v.getchannel("A").tobytes() == atlases[0].getchannel("A").tobytes()
    for i, name in enumerate(names):
        x, y = i % 6 * CELL, i // 6 * CELL
        assert frames[name]["frame"] == dict(x=x, y=y, w=CELL, h=CELL)
        box = (x, y, x + CELL, y + CELL)
        poses = [im.crop(box) for im in atlases]
        assert len({pose.tobytes() for pose in poses}) == 4, name
        l, t, r, b = poses[0].getbbox()
        assert 0 < l < r < CELL and 0 < t < b <= Y, name
        if name.startswith("idle"):
            assert b == Y and b - t == (stand if name == "idle_0" else stand - 1)
            feet = np.flatnonzero(np.asarray(poses[0])[Y - 4:Y, :, 3].any(axis=0))
            assert abs((int(feet[0]) + int(feet[-1]) + 1) / 2 - X) <= 1

    with Image.open(ART / f"review/{hero}{sfx}_anims.gif") as preview:
        assert preview.size == (384, 384)
        it = iter(ImageSequence.Iterator(preview))
        for group, repeats in [("idle", 2), ("run", 5), ("attack", 4), ("special", 3), ("victory", 4)]:
            seq, fps = anims[group]
            ms = 0
            for i, frame in enumerate(seq * repeats):
                ms += next(it).info["duration"]
                assert abs(ms - 1000 * (i + 1) / fps) <= 5.01, frame
        assert next(it, None) is None
    print(f"{hero}{sfx}: atlas, anchors, colours, variants, outline, timing and provenance passed")


def mockup(first, second):
    # A size check only. No UI, tags, effects, or level logic are simulated.
    stage = Image.open(ART / "raw/style/rooftop_test.png").convert("RGB")
    stage = stage.resize((960, 540), Image.Resampling.BOX)
    for hero, pose, x, y, flip in [(first, 2, 182, 372, False), (second, 0, 332, 391, True),
                                    (second + "_v1", 9, 605, 452, False),
                                    (first + "_v2", 13, 678, 452, True)]:
        atlas = Image.open(ASSETS / f"characters/{hero}.png")
        u, v = pose % 6 * CELL, pose // 6 * CELL
        cell = atlas.crop((u, v, u + CELL, v + CELL))
        if flip:
            cell = cell.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        ImageDraw.Draw(stage, "RGBA").ellipse((x - 24, y - 4, x + 24, y + 4), (*INK, 89))
        stage.paste(cell, (x - X, y - Y), cell)
    stage.save(ART / "review" / f"{first}_{second}_scale.png")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("heroes", nargs="+")
    parser.add_argument("--mockup", action="store_true", help="use first two heroes in the size test")
    parser.add_argument("--mini", action="store_true", help="check the <id>_mini atlases instead of the full ones")
    args = parser.parse_args()
    for hero in args.heroes:
        check(hero, MINI if args.mini else FULL)
    if args.mockup and not args.mini:
        if len(args.heroes) < 2:
            parser.error("--mockup needs two heroes")
        mockup(*args.heroes[:2])
