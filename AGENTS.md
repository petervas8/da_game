# AGENTS.md — how to work in this repo

Action Arcade is a browser party game: six minigames, 23 parody action heroes, up to four local players.
Read this file first. Then read the doc for your area.

| Doc | Read it when |
|---|---|
| `ARCHITECTURE.md` | You write any code. It names the shared modules and who owns which files. |
| `GAME_DESIGN.md` | You touch game rules, flow, scoring or the tournament. |
| `ART_BIBLE.md` | You make or integrate any visual asset, or draw anything on screen. |
| `CHARACTERS.md` | You touch the roster, portraits, or Action Arena kits. |
| `VOICE_BIBLE.md` | You touch voice lines or audio. |
| `IMPLEMENTATION_PLAN.md` | You want to know what is done and what is next. |
| `TEST_PLAN.md` | You write tests or check acceptance. |
| `DECISIONS.md` | You are about to change something that looks odd. It may be on purpose. |

## Stack

- TypeScript 7 (strict), Phaser 4.3, Vite 8, Vitest 5, Playwright 1.66. Node 22.
- **Phaser 4 is not Phaser 3.** Do not guess APIs. Phaser ships its own guides:
  `node_modules/phaser/skills/<topic>/SKILL.md` (start with `phaser4-core`, `v3-to-v4-migration`,
  `scenes`, `sprites-and-images`, `text-and-bitmaptext`, `particles`, `tweens`) and
  `node_modules/phaser/docs/`. Types are in `node_modules/phaser/types/phaser.d.ts`.
- Python 3 with Pillow and numpy is used for asset tools in `tools/`. ffmpeg is installed.

## Commands

```bash
npm run dev          # dev server on http://localhost:5173
npm run typecheck    # tsc --noEmit
npm run test         # vitest unit tests (tests/unit/**)
npm run e2e          # playwright tests (tests/e2e/**)
npm run build        # typecheck + production build into dist/
```

Several agents may work in this checkout at the same time. If `typecheck` shows errors in files you do
not own, ignore them and do not "fix" them. Filter to your own paths. Run only your own test files while
developing: `npx vitest run tests/unit/<your-area>`.

## Hard rules

1. **File ownership.** Only edit files inside the area you were given. `src/core/contracts.ts` and the
   root docs are owned by the lead. If you need a contract change, say so in your final report.
2. **Rules live in pure sims.** Each game keeps its rules in `src/games/<id>/sim/` with no Phaser, DOM,
   `Math.random` or `Date.now`. Use the seeded `Rng` from `src/core/rng.ts`. Scenes only render state and
   react to events. Every sim has unit tests.
3. **Fixed step.** Sims advance in ticks of `SIM_DT` (1/60 s). Never use frame delta for rules.
4. **Cosmetic characters.** In games 1-5 a character changes looks and voice only. Never read
   `characterId` inside those sims. Only Action Arena may.
5. **Data-driven.** Characters, kits, maps, levels, voice lines, settings and strings are data tables.
   No per-character `if` chains in engine code.
6. **Shared systems, no copies.** Input, audio, UI widgets, HUD badges, FX, settings, results and flow
   come from `src/core`. Do not re-implement them in a game.
7. **Controller first.** Every screen must work with a gamepad alone. No mouse-only features.
8. **Logical pixels.** The game is 960x540. Place things on whole pixels. Do not scale sprites by
   non-integer factors (flipX and squash-and-stretch tweens for game feel are fine).
9. **Readability beats decoration.** Follow the visual hierarchy in `ART_BIBLE.md`. Gameplay objects get
   the dark outline and full saturation. Backgrounds are dimmer and quieter.
10. **Accessibility switches** from `settings` must be honoured: screen shake amount, flashes, reduced
    motion, subtitles. Use the helpers in `src/core/fx`, never raw `camera.shake`.
11. **No runtime network or AI calls.** All assets are static files. No API keys in the client or in git.
12. **Honest reports.** Say what you ran and what you did not. Never claim a test, screenshot or
    controller check that you did not do.

## Code style

- Small modules, named exports, no default exports (Phaser scenes included).
- `@/` is an alias for `src/`.
- Comments explain *why*, not *what*.
- User-facing text goes through `t()` from `src/core/i18n` with keys in `src/data/strings.ts`.
- Keep per-frame allocations low in scenes (reuse objects, pool particles).

## Assets

- Never hand-place raw AI images into `public/`. Raw files go to `art_src/raw/…`, then through the tools
  in `tools/` (see `ART_BIBLE.md`, "Pipeline"), which write `public/assets/…` and update
  `ASSET_MANIFEST.json`.
- Asset names are lower-case, snake_case, no spaces.

## Decisions

Record any important, non-obvious choice in `DECISIONS.md` in a few sentences: what, why, and what was
rejected. Agents report such choices to the lead, who writes the entry.
