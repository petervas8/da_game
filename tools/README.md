# Character sprite pipeline

Run from the repo root with Python 3.10+, Pillow 10.1+ and NumPy. The pilot used Python 3, Pillow 12.1.1 and NumPy 2.3.5. Generation is separate. All rebuilds are local and need no key.

## Rebuild and check the pilot

```bash
python3 tools/style_reference.py
python3 tools/sprite_pipeline.py tuxinator mcpain
python3 tools/check_sprites.py --mockup tuxinator mcpain
```

The first command is optional. It rebuilds the five-hero reference and the two design crops from the original lineup. It is specific to that image. The other two commands rebuild the exports and check the files on disk. Use one invocation with multiple ids so manifest updates happen in sequence.

## Add a hero

1. Read the visual design, colours and pose cues in `CHARACTERS.md` and `ART_BIBLE.md`. Pick the exact roster id. The examples below use `bride`.
2. Get an approved idle design. For a hero in the lineup, crop the entire matching panel of `art_src/style/style_ref.png` (580×724 pixels per panel, in roster order). For others, generate a new single idle using the style sheet, save the original in `art_src/raw/style/`, then keep the approved design in `art_src/style/<id>.png`.
3. Follow [the prompt blocks](../art_src/prompts/characters.md). Attach the lineup and the approved single hero. Generate three six-pose sheets and one square bust. Keep the same key colour throughout. Use magenta for green clothing. Inspect for missing props, touching poses and inconsistent head size before acceptance. Save untouched PNGs under `art_src/raw/`.

   ```text
   characters/bride_move.png
   characters/bride_fight.png
   characters/bride_extra.png
   portraits/bride.png
   ```

4. Copy a pilot spec. Remove `nudges`, `reuse`, `cleanup`, `depth`, `regions` and `costume` until the first review. Set the paths, key colour, face crop, swatches and three remaps for this hero. Keep the frame map if the sheet order matches. Document the exact subject and any prompt changes in the prompt file.

   ```bash
   cp art_src/specs/tuxinator.json art_src/specs/bride.json
   ```

5. Build and check. These commands replace this id’s shipped art, including any placeholders. Reruns preserve the first manifest date.

   ```bash
   python3 tools/sprite_pipeline.py bride
   python3 tools/check_sprites.py --mockup bride mcpain
   ```

6. Inspect `art_src/review/bride_contact.png` at 100% on both backgrounds. Check the stance, eyes, mouth, silhouette and all prop tips. Watch `bride_anims.gif` and follow the eyes through both contacts and passes. Compare the four costumes, bust and icon in `bride_colours.png`. Check the 960×540 size test in `bride_mcpain_scale.png`. Adjust the spec and rerun step 5. Regenerate a failed sheet if the actual poses or proportions are wrong. Check real play with tags and effects before approving a batch.

## Mini scale (Maze Mayhem and Chaos Crew)

The two small-sprite games use heroes at about 2/3 size: cell 64×64, feet at (32, 59), figure 38 px tall,
same 18 frame names, same three palettes. They are reduced from the same raw sheets as the full atlas, in
one step (area reduction, then palette match). They are never made by shrinking the 96 px atlas. The numbers
are `CHAR_MINI_*` in `src/core/contracts.ts`, and the tool refuses to run if they drift from `MINI` in
`tools/sprite_pipeline.py`.

```bash
# every hero that has a spec (about 20 s)
flock art_src/.pipeline.lock python3 tools/sprite_pipeline.py --mini --all
python3 tools/check_sprites.py --mini $(python3 -c "import sys; sys.path.insert(0,'tools'); from sprite_pipeline import hero_ids; print(' '.join(hero_ids()))")

# new heroes: write the full atlas, portrait, icon and the mini atlas in one go
flock art_src/.pipeline.lock python3 tools/sprite_pipeline.py --both smirk bossman slayclaus
python3 tools/check_sprites.py smirk bossman slayclaus && python3 tools/check_sprites.py --mini smirk bossman slayclaus

# contact sheet: art_src/review/u3/mini_scale.png (1x and 2x), then look at it
python3 tools/mini_contact.py
```

### HD heroes (Graphics: HD)

`--hd` writes smooth atlases for the HD graphics setting from the same raw sheets: same frame names,
frames and anchors, cells 3x bigger (H in `tools/sprite_hd.py`, HD_SCALE in
`src/core/characters/hdChoice.ts`), Lanczos on premultiplied alpha, green despill, no palette work. It
also writes the pop rim (`<id>_rim.webp`) and the mini set, plus a 480 px portrait. All HD files are lossy WebP (quality 86, alpha kept), about 1.4 MB per hero. Costume variants use a mask closed over stains so pants and shirts recolour whole. Output goes to
`public/assets/characters/hd/` and `public/assets/portraits/hd/`; a hero without these files stays
pixel art in HD mode.

```bash
flock art_src/.pipeline.lock python3 tools/sprite_pipeline.py --hd mcpain
flock art_src/.pipeline.lock python3 tools/sprite_pipeline.py --hd --all   # every hero (about 2 min)
# check: art_src/review/hd/<id>_atlas.png and <id>_mini_atlas.png (rim + atlas on grey)
```

`--mini` writes `public/assets/characters/<id>_mini.png|.json` and `<id>_mini_v1..v3.png` (384×192, one
shared JSON), plus `art_src/review/<id>_mini_contact.png|_colours.png|_anims.gif` and manifest rows. A hero
needs only its normal spec. The 96 px coordinates in `nudges`, `reuse`, `cleanup`, `depth`, `costume` and
`regions` are mapped to the mini cell around the feet anchor (factor 38/56). If one frame comes out wrong
(a stretched pose touching the cell edge, feet off centre), add a `mini` object to that hero's spec. Its keys
replace the derived ones: `"mini": {"nudges": {"special_1": [8, 0]}}` (see `bones.json`, `governator.json`).
`check_sprites.py --mini` checks the 384×192 size, the anchors (idle height 38 and 37), palette, outline,
variants, timing and provenance.

## Combat sheet (optional 4th sheet, Action Arena v2)

A hero may have a fourth six-pose raw sheet, `art_src/raw/characters/<id>_combat.png` (prompt: "Combat sheet" in
`art_src/prompts/characters.md`). If the file exists, the full build maps its cells 0-5 to `crouch_0`, `low_0`,
`kick_0`, `kick_1`, `uppercut_0`, `throw_0` (`COMBAT_FRAMES` in `src/core/contracts.ts`) and writes them as a
fourth atlas row: 576×384 instead of 576×288, in the base atlas and the three variants. No spec edit is needed.
`nudges`, `reuse`, `cleanup`, `depth` and `regions` work on these names like on any frame. A spec may also list
a `"combat"` sheet and the six frames itself (all six or none). Heroes without the file build exactly as before
(same bytes). Mini atlases never carry combat frames. `check_sprites.py` accepts both shapes: the atlas must have
the 18 frames, or the 18 plus all six combat frames. At runtime ask for them with `resolveCharacterFrame` /
`characterFrame` (`src/core/characters/frames.ts`): a hero without combat art gets a base frame (e.g. `kick_1`
becomes `attack_1`).

```bash
flock art_src/.pipeline.lock python3 tools/sprite_pipeline.py --both <id>   # rebuild after adding the sheet
python3 tools/check_sprites.py <id> && python3 tools/check_sprites.py --mini <id>
python3 tools/test_combat_sheet.py                                          # offline test, writes nothing
```

## Spec fields

All hex colours use six lowercase digits without a hash. All cell coordinates start at the top left. Right and bottom bounds are exclusive.

| Field | Meaning |
| --- | --- |
| `chroma` | `green` or `magenta`. The chosen hue must be absent from the subject. |
| `sheets` | Nickname to `{"path":"characters/bride_move.png","grid":[3,2]}`. Grid defaults to three columns and two rows. A cut can move by up to 20% of a cell to find a clear gap. |
| `frames` | Contract frame name to `[nickname, cell]`. Cells start at zero and run left to right, then down. Use the same cell for both idles. |
| `portrait` | Raw path and `head` crop as `[left, top, side]` in the finished 160×160 bust. Choose a square of at least 48 px. |
| `swatches` | Representative source RGB to master hex. Sample each material's highlights, base and shadows. Include a very dark local colour for inner lines. Ink is reserved for the silhouette. |
| `variants` | Three dictionaries mapping master colours to replacement master colours. Avoid changing skin, fur or the edges. |
| `costume` | Optional list of rectangles `[left, top, right, bottom]` in the 96×96 cell where swaps apply. Append allowed source hex strings to narrow a rectangle to those colours. Defaults to the full cell. |
| `regions` | Overrides the costume rectangles for named poses. Later overlapping rectangles have priority. |
| `nudges` | Frame to `[dx, dy]` after bottom centering. Positive x moves right. Keep y zero for grounded frames. For an extended punch, center the stance and allow the fist to reach out. |
| `breath_row` | Torso row removed from the first idle, default 65. The upper body moves down one pixel while feet stay fixed. |
| `reuse` | Frame to a list of `[earlierFrame, sourceRectangle, [left, top]]` copies. Check seams. Useful for keeping a face steady or planting victory feet. |
| `cleanup` | Frame to a list of `[x, y, length, masterHex]` horizontal colour corrections on existing solid pixels. Use sparingly on lost expression lines. |
| `depth` | Frame to `[rectangle, remap]` to shade a distant limb. |

The tool computes one scale from the first idle height. It combines area coverage and a centre sample, maps to the hero's subset of the shared palette, removes tiny islands below eight pixels and inks the four-neighbour contour. It rejects upscaling. The eight rows below the anchor stay transparent. The frame list and animation rates come from `src/core/contracts.ts`. GIF delays use accumulated centisecond rounding.

## Outputs

Each id has a 576×288 base PNG, three matching variants and a shared Phaser JSON hash under `public/assets/characters/`. The bust and icon go to `public/assets/portraits/` and `public/assets/icons/`. The tool updates `ASSET_MANIFEST.json` by path and writes matching character rows in `art_src/manifest.d/characters.json`. The size test uses an unshipped rooftop plate and simulated ground shadows. It is an offline comparison only.
