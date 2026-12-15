# HD heroes mode (pilot: one hero)

The user wants a Graphics setting: **Pixel** (today, default) or **HD**. In HD, heroes use smooth,
sharp art made from the big raw drawings instead of the shrunk pixel art. Maps, props, menus and other
art stay pixel art. Do **one hero first (`mcpain`)**, end to end, then stop and report with screenshots.
The lead shows them to the user before the other 22 heroes are built.

Why the raw art: `art_src/raw/characters/<id>_{move,fight,extra,combat}.png` are 1536x1024 sheets, about
4x the game size. `tools/sprite_pipeline.py` cuts, keys and shrinks them into 96 px cells
(`public/assets/characters/<id>.png`) and 64 px minis (`<id>_mini`). See
`art_src/review/` for contact sheets and `art_src/specs/<id>.json` for regions, nudges, cleanup.

## What to build

1. **Setting.** `graphics: 'pixel' | 'hd'` in core settings, default `'pixel'`, shown in the Settings
   screen (controller-first, `t()` strings). If switching needs a reload, say so on screen and reload
   cleanly (keep the save).
2. **Render scale.** HD art is useless if the canvas is still 960x540 and stretched. In HD the game must
   draw at a higher backing resolution (for example 2x on 1080p, up to 4x) while all game code keeps
   using 960x540 logical coordinates. Phaser 4 has no `resolution` config; read
   `node_modules/phaser/skills/{scale-and-responsive,cameras,phaser4-core}/SKILL.md` and pick the
   cleanest way (for example a larger game size plus a camera zoom applied once in a shared place, such
   as `MatchScene` and the menu base, not per scene). Pointer/touch input, camera shake helpers
   (`src/core/fx`), render textures, the HTML touch layer and fullscreen must still line up. Pixel mode
   must render exactly as today.
3. **HD hero atlases.** Add an `--hd` output to `tools/sprite_pipeline.py`: same frame names, same
   frames and anchors as the pixel atlas, but cells H times bigger (pick H, likely 3 or 4), smooth
   Lanczos downscale, no palette reduction or pixelation, clean chroma fringe (no green edge). Same for
   the mini. Write to `public/assets/characters/hd/` and update `ASSET_MANIFEST.json`. Run the pipeline
   under `flock art_src/.pipeline.lock`. Bake the "pop" white rim + outline into the HD files offline (the
   runtime rim bake in `src/core/fx/pop.ts` is too slow on textures 9-16x bigger), or skip runtime
   baking for HD textures.
4. **Use them.** One shared place picks the texture (`src/core/characters/*`): in HD, if an HD atlas
   exists for the hero, use it with LINEAR filtering and draw it at 1/H scale so its logical size is
   unchanged; else fall back to the pixel atlas. No per-game or per-hero ifs. Load HD atlases only for
   heroes in the match (GPU memory), not all 23 at boot.
5. **Portraits.** If raw portraits are big enough (`art_src/raw/portraits/`), give `mcpain` an HD
   portrait for character select and results too.

## Rules and checks

- AGENTS.md rule 8 (integer scaling) is waived for HD hero sprites only; the lead logs it in
  DECISIONS.md. Tell the lead any other rule you had to bend.
- Unit tests for the setting, texture choice and fallback. E2E (use `E2E_PORT=5267 --workers=1`): boot in
  HD, start Action Arena and one other game with `mcpain`, no console errors. Re-run the existing e2e
  files you could affect to show Pixel mode is unchanged.
- Screenshots to `art_src/review/hd/` and look at them: Action Arena fight `mcpain` (HD) vs a pixel hero,
  character select, Bomb Squad or Chaos Crew with `mcpain`, and the same Arena shot in Pixel mode. Take
  them at 1920x1080 so the render scale shows.
- Report frame time in HD vs Pixel if you can (software rendering is slow; say so).
- Do not commit. Lean: read only what you need.

## Final report

What you built, the files you touched outside `src/core/characters`/`tools`, the H you chose and why,
the commands you ran with results, the screenshots you looked at, and what is left to roll out to the
other 22 heroes (ideally one pipeline command).

## Rollout (after the pilot; user approved all 23)

The pilot works (see the pilot report items below, and `art_src/review/hd/`). Now:
1. **Smaller files.** The pilot is ~5.6 MB per hero (~130 MB for 23, the game is on GitHub Pages and
   phones). Write HD atlases and HD portraits as WebP (lossy, high quality, alpha kept) or another way
   to reach about 1.5 MB per hero or less, with no visible loss at 1080p. Check that the asset index
   (`vite.config.ts` plugin) and the loader accept the format. Remove the pilot's PNG HD files once
   replaced. If colour variants can be shared or made smaller, do it.
2. **HD portraits** in character select and results (the pilot built them but crops break with the
   resolution trick; add a small shared helper).
3. **Colour variants** v1-v3: fix half-recoloured parts (pants) in HD.
4. Apply per-hero `mini` corrections from `art_src/specs/<id>.json` to HD minis.
5. "Reset to Defaults" must reload if it changes Graphics.
6. Build all 23: `flock art_src/.pipeline.lock python3 tools/sprite_pipeline.py --hd --all`. Make one
   contact sheet of all 23 HD heroes (`art_src/review/hd/all_heroes.png`) and look at it: no green
   fringe, no cut-off limbs, anchors right.
7. Checks: `npx tsc --noEmit`, `npx vite build`, `npx vitest run tests/unit/hd tests/unit/core`,
   `E2E_PORT=5267 npx playwright test tests/e2e/hd-mode.spec.ts tests/e2e/menus.spec.ts --workers=1`.
   Screenshot HD character select and one 4-player HD match at 1920x1080 and look at them. Report total
   HD bytes.

Another agent may be editing Maze Mayhem files in this checkout: do not touch `src/games/maze-mayhem/**`
or `tests/unit/maze-mayhem/_preview.test.ts` (an untracked scratch test that fails without `OUT`).
