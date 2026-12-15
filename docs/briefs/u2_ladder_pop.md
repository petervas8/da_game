# Brief: level ladder core + visual pop (Update 2, sections 1 and 3)

Read `AGENTS.md`, then `docs/briefs/UPDATE_2.md` (all of it), then `ARCHITECTURE.md` and `ART_BIBLE.md`.
You own **section 1 (the shared ladder core only)** and **section 3 (pop, in all six games)**. E2E port: **5244**.

## Your files
- New `src/core/progress/**`, `src/scenes/MatchSettingsScene.ts`, `src/scenes/TournamentSetupScene.ts`,
  `src/core/tournament/**`, new `src/core/fx/pop.ts` (+ export from `src/core/fx`), `src/data/strings.ts`
  (new keys only), the `LadderLevel` type in `src/core/contracts.ts` (you may adjust it), your tests.
- For pop: the **render code** of all six games (`src/games/*/scene/**`, `src/games/*/index.ts`). Only
  pop-related edits there. Do not change sims, data, defs or layouts.
- Another agent works at the same time on touch input, settings, the rules card, `flow.ts` and
  `NextUpScene`. Do not edit those. Later agents will convert each game to its ladder and add story maps;
  you do not.

## Done means
1. Ladder core: a progress store (read the default start level, record a finished level, per game,
   `localStorage`, safe if storage is missing). "Start at level" in Match settings, built from
   `def.ladder`, showing number, name and stars, default from the store; hidden for games with no ladder
   yet. Tournament "Challenge: Gentle / Normal / Tough". The chosen start level reaches the game through
   the match config settings (document the exact key, e.g. `settings.startLevel`, in
   `src/core/progress/README.md` with a 10-line "how a game uses this" example). Unit tests.
2. Pop: `src/core/fx/pop.ts` with a backdrop-quieting helper and an actor helper (outline/rim + ground
   shadow), cheap enough for phones (measure: note draw calls / per-frame cost before and after in your
   report). Apply it in all six games to heroes, enemies, guests, bandits, chasers, pickups, balls, bombs
   (whatever the player must react to). Tune per game.
3. Before/after screenshots of every game, taken with `?seed=1&mute=1`, saved to `art_src/review/pop/`,
   and **looked at by you**. The actors must clearly stand out; backdrops still look good, not muddy.
4. `npx tsc --noEmit` clean for your files; `npx vitest run` passes; the e2e specs of all six games pass
   (`E2E_PORT=5244 npx playwright test tests/e2e/<game>.spec.ts --workers=1`).

Report: what you built, what you ran (with results), the cost numbers, what you could not check (no real
GPU, no real phone), and decisions for `DECISIONS.md`.
