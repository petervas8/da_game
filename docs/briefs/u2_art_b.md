# Brief: art set B — Nostromop, Incontinental, Volcano Lair, Thunderdump (Update 2)

Read `AGENTS.md`, `ART_BIBLE.md`, `tools/README_assets.md`, then `docs/briefs/UPDATE_2.md` (all of it;
section 2 is yours). Port for any dev-server screenshots: **5246**.
You are the 2D artist. Use your image generation tool for raw art. Raw files go to `art_src/raw/…`; only the
pipeline tools write `public/assets/…` and `ASSET_MANIFEST.json`. Run every pipeline command under the
lock: `flock art_src/.pipeline.lock <command>`. Another art agent (set A) works at the same time on other
places; never touch its files.

## Places and games (from the table in UPDATE_2.md section 2)
1. **nostromop**: Maze Mayhem, Bomb Squad, Bridge Brawl, Action Arena.
2. **volcano_lair**: Bomb Squad, Chaos Crew, Trigger Frenzy, Bridge Brawl.
3. **thunderdump**: Bomb Squad, Trigger Frenzy, Bridge Brawl, Action Arena.
4. **incontinental**: Maze Mayhem, Chaos Crew, Action Arena.

For each (place, game) pair: open that game's `assets.ts`, `ART_STATUS.md` and the specs in
`art_src/specs/assets/` to see what one existing theme of that game is made of. Make the same kinds of
files for the new place (same sizes, same key pattern with the place id swapped in) plus the signature
props from section 2. Follow `ART_BIBLE.md`: backdrops dim and quiet, gameplay pieces bold with a dark
outline, palette and pixel scale as the bible says. Parody only: no real logos, names, likeness or
creature designs (the Nostromop pods must not look like the film creature or its eggs).

## Done means
- All files through the pipeline, manifest updated, `art_src/specs/story_kits_b.md` lists every key you
  made per game (key, size, frames, what it is for), so game agents can use them without guessing.
- One contact sheet per place in `art_src/review/story/` that you looked at yourself.
- `npx vitest run tests/unit/assets` (or whichever asset/manifest tests exist) passes.

Report: what you made, what you checked by eye, anything missing or weak.
