# Brief: art set A — Chaos Crew guests + Nakatomato Plaza + Le Doomas Manor (Update 2)

Read `AGENTS.md`, `ART_BIBLE.md`, `tools/README_assets.md`, then `docs/briefs/UPDATE_2.md` (all of it;
sections 2 and 6 are yours). Port for any dev-server screenshots: **5245**.
You are the 2D artist. Use your image generation tool for raw art. Raw files go to `art_src/raw/…`; only the
pipeline tools write `public/assets/…` and `ASSET_MANIFEST.json`. Run every pipeline command under the
lock: `flock art_src/.pipeline.lock <command>`. Another art agent (set B) works at the same time on other
places; never touch its files.

## Order of work
1. **Chaos Crew guests first** (a code agent waits for them). Redraw the `guests` atlas and the
   `guest_sash` overlay (see `src/games/chaos-crew/ART_STATUS.md`, `assets.ts`, `ART_NEEDS.md`) at hero
   scale: figures about 52-56 px tall in 64x64 cells (dog and kid a bit smaller), same 5 types, same
   silhouette rule. Add a distinct **8-frame dance per type** (waiter tray spin, granny twist, DJ headphone
   pump, flower kid hop + petals, dog spin on hind legs) on top of the existing walk/run/conga/dazed/pose
   rows. Keep the frame names the code uses, add new ones for the dances, and write the final frame list
   and cell size into `ART_STATUS.md` so the code agent can wire it up. Put them side by side with a hero
   sprite in a check image and look at it: same size, same pixel density.
2. **nakatomato** for Maze Mayhem, Bomb Squad, Chaos Crew, Trigger Frenzy and Bridge Brawl.
3. **doomas_manor** for Maze Mayhem, Chaos Crew, Trigger Frenzy and Action Arena.

For each (place, game) pair: open that game's `assets.ts`, `ART_STATUS.md` and the specs in
`art_src/specs/assets/` to see what one existing theme of that game is made of. Make the same kinds of
files for the new place (same sizes, same key pattern with the place id swapped in) plus the signature
props from section 2. Follow `ART_BIBLE.md`: backdrops dim and quiet, gameplay pieces bold with a dark
outline, palette and pixel scale as the bible says. Parody only: no real logos, names, likeness or
creature designs.

## Done means
- All files through the pipeline, manifest updated, `art_src/specs/story_kits_a.md` lists every key you
  made per game (key, size, frames, what it is for), so game agents can use them without guessing.
- One contact sheet per place in `art_src/review/story/` that you looked at yourself.
- `npx vitest run tests/unit/assets` (or whichever asset/manifest tests exist) passes.

Report: what you made, what you checked by eye, anything missing or weak.
