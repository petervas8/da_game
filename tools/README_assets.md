# Environment and prop pipeline

Use Python 3.10+, Pillow 10.1+ and NumPy from the repo root. Builds work offline. Run these commands on Linux.

```bash
flock art_src/.pipeline.lock python3 tools/asset_pipeline.py menu_far menu_mid
flock art_src/.pipeline.lock python3 tools/asset_pipeline.py art_src/specs/assets/*.json
flock art_src/.pipeline.lock python3 tools/asset_pipeline.py --check
```

The first command builds two specs. The second rebuilds all of them. The third checks all shipped outputs without writing. Add spec names after `--check` to check a subset. It checks dimensions, RGBA mode, palette, binary alpha, opaque solid blocks and far layers, keyed overlay transparency, and atlas metadata and frames.

Keep original images in `art_src/raw/env/` or `art_src/raw/props/`. Record prompts and references in `art_src/prompts/env.md`. Copy a JSON spec into `art_src/specs/assets/` under a new name. Each spec owns one `output` PNG relative to `public/assets/`. The `path` starts in `art_src/raw/`. Give `size` as [width, height] in logical pixels. An optional `crop` is [left, top, right, bottom] in source pixels with right and bottom excluded. All palette entries use six lowercase hex digits without a hash.

## Backdrop

Use `mode` of `backdrop` and set `depth` to `far` or `mid`. The default grade narrows the light range and fades colours toward blue-grey. Use `chroma` of `green` or `magenta` for overlays. Omit it for an opaque image or an existing alpha channel.

For art direction, set `ramp` to a short list of muted master colours from dark to light. This replaces the default grade. `levels` sets black and white input points on a 0–255 scale. `warm` is an optional second ramp for pixels whose red exceeds blue by more than `threshold` (8 by default). Use `smooth` for a 5×5 median filter on brightness before mapping broad fog bands. Keep artwork subdued and verify the assembled scene in game.

## Block

Use `mode` of `block`. Supply an opaque texture and `tile` size. The tool reduces the source once by area, then repeats the tile on whole pixels and clips the excess. `gain` sets how much of the source shows over dark violet, from 0 to 1. The default is 0.72. Set `top` to three master colours for face, lip and shadow. The tool adds a white two-pixel highlight and inks the outer edge. `height` is the last face row (default 7). `joint` adds optional seams every given number of pixels.

## Sprite

Here is a two-frame strip using the pilot blimp. The game itself reads these frames from the combined atlas.

```json
{
  "mode": "sprite",
  "output": "games/action-arena/example.png",
  "path": "props/arena_blimp.png",
  "chroma": "green",
  "grid": [1, 2],
  "size": [130, 52],
  "columns": 2,
  "origin": "center",
  "padding": 0,
  "outline": true
}
```

- Omit `grid` for one cutout. A keyed `grid` is [columns, rows] with clear gutters. The hero pipeline finds the cuts. Cells are numbered left to right, then down from zero. `cells` selects or repeats source cells in output order. The output follows the input grid unless you set `columns`.
- By default the art fits inside each cell with its proportions intact. `origin` aligns the art to the horizontal center and the vertical `top`, `center` or `bottom`. `padding` reserves pixels on each side. The default one-pixel outline can be disabled for decorations.
- For exact animation registration, give `boxes` instead of `grid`. Each raw rectangle including its margins maps to one full padded cell. Use `solid` only for fully enclosed objects where the key cuts out interior colours. `turns` is a list of clockwise quarter-turn counts (0–3), one per output. `hold` copies a rectangle from the first finished frame into the same position in every later frame to prevent jitter.
- A `remap` object can replace master colours with other master colours on sprites or block textures. Ink is reserved for outlines.
- To pack several sizes, use [the arena atlas](../art_src/specs/assets/arena_sprites.json). Each entry in `rows` defines a sprite sequence and its exact `names` in the Phaser JSON hash. The scene uses the suffix `_0` even for pickups with just one frame. Check names against the scene's actual lookup.

## Mini scale

A mini spec is a tiny file next to its full-size twin. It names the twin in `mini_of` and the new
`output`. The tool reads the twin, changes only the sizes and reduces from the same raw art (it never
shrinks a shipped PNG).

```json
{"mini_of": "mm_bulldog_0", "output": "games/maze-mayhem/bulldog_mini_0.png", "prompt_file": "art_src/prompts/props.md", "scale": 0.666667}
```

- `scale` multiplies every row `size`, `padding` and `hold` box. Used for props, chasers and obstacles (2/3).
- `size` plus `padding` set one cell for every row. Used for guests: cell 48 with `padding` 3 gives a
  36 px figure on a feet line of y=40 (`GUEST_MINI_*` in `src/core/contracts.ts`).
- Shipped minis: `cc_guests_mini`, `cc_guest_sash_mini`, `cc_obs_<set>_mini` (7 sets), and for Maze Mayhem
  `mm_{bulldog,ambusher,hawk,hawk_lock}_mini_{0,1}` (32×37), `mm_box_p{1-4}_mini`,
  `mm_{cart_full,cart_empty,crate}_<place>_mini` (32×32). Keys are the old key with `_mini` before the frame
  number or at the end, for example `mm_bulldog_mini_0` and `mm_crate_nakatomato_mini`.
- Rebuild: `flock art_src/.pipeline.lock python3 tools/asset_pipeline.py art_src/specs/assets/*_mini*.json`.
  `--check` works on mini specs too. Code-painted art (air horn, pickups, tiles) has no raw file, so the
  game paints that at the mini size itself.

## Review

Every build writes `art_src/review/assets_<name>.png` at 1× and 2× and updates `ASSET_MANIFEST.json` and `art_src/manifest.d/assets.json` by output path. Use the same lock as other art builds. Review the pictures at native scale and compare the screenshots in `test-results/screens/` to `art_src/review/env_before/`.

```bash
E2E_PORT=5231 npx playwright test tests/e2e/action-arena.spec.ts tests/e2e/menus.spec.ts
python3 tools/vision_check.py test-results/screens/action-arena_peak_4p.png
```
