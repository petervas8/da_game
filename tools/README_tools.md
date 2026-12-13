# tools — fonts, placeholders, palette, vision check

Owner: tools engineer. (`tools/README.md`, `sprite_pipeline.py` and `ASSET_MANIFEST.json` belong to the art lead.)

All tools run from the repo root. They need Python 3 with Pillow and numpy. Only `build_fonts.py` also
needs `fonttools`; use `uv` so you do not have to install it:

```bash
UVRUN="$HOME/.local/bin/uv run --with fonttools --with pillow --with numpy python"
```

## `tools/palette.py` — master palette

Resurrect 64 plus ink `18141f` (65 colours, same table as `ART_BIBLE.md` section 3).

```python
import sys; sys.path.insert(0, "tools")
import palette as pal
pal.nearest((200, 30, 40))                 # -> closest palette colour (redmean distance)
pal.quantize_image(img)                    # PIL RGBA in, palette-only RGBA out, alpha forced to 0/255
pal.quantize_image(img, dither=True)       # 4x4 ordered dither: backgrounds only
pal.is_palette_only(img)                   # True if every opaque pixel is a palette colour
pal.INK, pal.PANEL_FILL, pal.PANEL_BORDER, pal.WHITE, pal.TEXT_SOFT, pal.FOCUS
pal.PLAYER_COLORS, pal.PLAYER_COLORS_DARK  # same order as src/core/contracts.ts
pal.contrast_ratio(a, b)                   # WCAG ratio, text needs >= 4.5
```

CLI: `python3 tools/palette.py swatch out.png` and `python3 tools/palette.py quantize in.png out.png [--dither]`.

## `tools/build_fonts.py` — bitmap fonts

```bash
$UVRUN tools/build_fonts.py             # rebuild everything
python3 tools/build_fonts.py --check    # verify the files on disk (no fonttools needed)
$UVRUN tools/build_fonts.py --specimen-only
```

Writes `public/assets/fonts/{display,title,body,small}[_o].png|xml` (AngelCode BMFont XML, one 1-bit RGBA
page each), `art_src/review/fonts_specimen.png`, `art_src/manifest.d/fonts.json`, and copies the source
fonts with licences to `art_src/fonts/<font>/`. Sources are read from `art_src/fonts/` (or staged from
`art_src/fonts_tmp/` on the first run).

| key | source font | scale | cap | x-height | base | lineHeight |
|---|---|---|---|---|---|---|
| `display` | Jersey 15 (OFL-1.1) | x2 | 30 | 22 | 34 | 44 |
| `title` | Jersey 15 (OFL-1.1) | x1 | 15 | 11 | 17 | 24 |
| `body` | Jersey 10 (OFL-1.1) | x1 | 10 | 8 | 11 | 16 |
| `small` | Micro 5 (OFL-1.1) | x1 | 5 | 4 | 6 | 9 |

`<role>_o` is the same font with an ink outline and drop shadow (display: 2 px outline + 2 px shadow,
title: 1 + 1, body and small: 1 px outline). Advances, `base` and `lineHeight` are identical to the plain
font, so plain and outlined text line up. The outlined glyphs are white with an ink border, so a
`setTint` keeps the border dark.

Phaser 4 usage:

```ts
this.load.bitmapFont('body', 'assets/fonts/body.png', 'assets/fonts/body.xml');
const t = this.add.bitmapText(x, y, 'body_o', 'PRESS A TO JOIN');   // default size = 1:1
```

- Do not pass a `fontSize` other than the default. The XML `size` equals `lineHeight`, so any other value
  scales the font by a non-integer factor (breaks ART_BIBLE rule 8). For bigger text use another role.
- Glyph set: ASCII 32-126 and `© · … × ÷ ← → ↑ ↓ ♥ ★`. The arrows, heart and star are drawn by the tool
  (the source fonts do not have them).
- `setMaxWidth` wraps on spaces only.

## `tools/make_placeholders.py` — placeholder hero art

```bash
python3 tools/make_placeholders.py              # write only the files that do not exist yet (default)
python3 tools/make_placeholders.py --list       # table: placeholder / real / missing per hero file
python3 tools/make_placeholders.py --hero bride # one hero (repeatable)
python3 tools/make_placeholders.py --regenerate # redraw files that are still placeholders
python3 tools/make_placeholders.py --review     # also write art_src/review/placeholders_sheet.png
```

For each of the 20 heroes: `characters/<id>.png|.json`, `<id>_v1..v3.png`, `portraits/<id>.png`,
`icons/<id>.png`. A file is created with exclusive-create, so real art is never overwritten. Every file the
tool writes goes into `art_src/manifest.d/placeholders.json` with its sha256. A file is "still a
placeholder" while it exists and its hash matches; once someone replaces it, `--list` shows it as `real`.
The placeholder is a mannequin (22 px head, trapezoid torso, 8 px legs, about 55 px tall) in the hero's
main colours, hero initials on the chest, a different pose per frame, and hue-shifted variants.
The JSON has the same shape that `tools/sprite_pipeline.py` writes.

## `tools/vision_check.py` — colour-blind, greyscale and half-size check

```bash
python3 tools/vision_check.py shot.png                   # -> art_src/review/vision_shot.png
python3 tools/vision_check.py a.png b.png --out-dir DIR --scale 2
python3 tools/vision_check.py shot.png --no-sheet --stats bg=0,0,960,150 --stats play=100,200,760,300
```

The sheet shows original, greyscale, protanopia, deuteranopia, tritanopia (Machado 2009, linear RGB) and a
half-size nearest copy. `--stats NAME=x,y,w,h` prints value (HSV V) min/max, robust range (p2..p98),
mean saturation and mean luminance. With regions named `bg` and `play` it also checks the ART_BIBLE
section 6 rule (background value range <= 35 %, saturation <= 60 % of the play layer) and exits 1 on failure.
