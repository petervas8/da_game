"""Generate offline review boards and timing-accurate previews from exported cells."""
from PIL import Image, ImageDraw, ImageFont

DARK, GREY = "#29263e", "#8b8b8b"


def zoom(sprite, scale):
    return sprite.resize((sprite.width * scale, sprite.height * scale), Image.Resampling.NEAREST)


def review(folder, hero, frames, anims, colours, portrait, icon):
    folder.mkdir(exist_ok=True)
    cell = next(iter(frames.values())).width
    big_scale = 384 // cell  # 4 for the 96 px cell, 6 for the 64 px mini cell: same 384 px preview
    rows = max(6, -(-len(frames) // 3))  # 18 frames: 6 rows. With the six combat frames: 8.
    board = Image.new("RGB", (3 * 964, rows * 422), "#18141f")
    draw = ImageDraw.Draw(board)
    for i, (name, image) in enumerate(frames.items()):
        x, y = 964 * (i % 3), 422 * (i // 3)
        draw.text((x + 12, y + 6), name, font=ImageFont.load_default(size=18))
        for j, bg in enumerate([DARK, GREY]):
            left = x + j * 480
            draw.rectangle((left, y + 32, left + 479, y + 415), fill=bg)
            big = zoom(image, big_scale)
            board.paste(big, (left, y + 32), big)
            board.paste(image, (left + 384, y + 176), image)
    board.save(folder / f"{hero}_contact.png")

    compare = Image.new("RGB", (832, 210), DARK)
    if portrait is not None:
        compare.paste(portrait, (12, 35), portrait)
        compare.paste(icon, (175, 96), icon)
    for i, atlas in enumerate(colours):
        standing = zoom(atlas.crop((cell // 8, 0, cell * 7 // 8, cell)), big_scale // 2)
        compare.paste(standing, (230 + i * 148, 8), standing)
    compare.save(folder / f"{hero}_colours.png")

    images, durations = [], []
    for group, repeats in [("idle", 2), ("run", 5), ("attack", 4), ("special", 3), ("victory", 4)]:
        names, fps = anims[group]
        for i, name in enumerate(names * repeats):
            image = Image.new("RGB", (cell, cell), DARK)
            image.paste(frames[name], mask=frames[name])
            images.append(zoom(image, big_scale))
            # GIF has centisecond resolution. Round cumulative time to avoid drift.
            durations.append(10 * (round((i + 1) * 100 / fps) - round(i * 100 / fps)))
    images[0].save(folder / f"{hero}_anims.gif", save_all=True, append_images=images[1:],
                   duration=durations, loop=0, optimize=False)
