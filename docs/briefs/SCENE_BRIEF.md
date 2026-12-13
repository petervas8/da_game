# Scene brief — how to build a game scene in Action Arcade

You are the game-scene engineer for ONE minigame. Its pure rules layer (sim, data, def, bot, unit
tests) is done. The shared core is done. Your job: the playable, polished Phaser scene on top, so the
game is fun, readable and good-looking with every supported player count. Do the work yourself; do
not spawn subagents.

`<id>` below is your game id (folder name), e.g. `bomb-squad`.

## Read first

1. `AGENTS.md`, `ARCHITECTURE.md` (all; especially 3, 4.4, 4.6-4.10, 5, 7), `GAME_DESIGN.md` (section 0
   and your game's section), `ART_BIBLE.md` (all: hierarchy, palette, outlines, FX, accessibility).
2. Your game's `src/games/<id>/README.md`, `ART_NEEDS.md`, its sim sources (state and event types, bot).
3. The real core code you build on: `src/core/game/MatchScene.ts` (+ `IntroCard`, `PauseOverlay`),
   `src/games/_stub/**` (a complete minimal MatchScene game: copy its structure), `src/core/ui/**`
   (text, panels, `PlayerTag`, `PlayerBadge`, `Banner`, `pixelTex` helpers for code-drawn textures,
   palette), `src/core/fx/**`, `src/core/characters/**`, `src/core/audio` (SFX ids, `registerSfx`,
   `voice`, `announce`, `music`), `src/core/assets/index.ts`, `src/core/i18n`.
4. Phaser 4 is not Phaser 3. Consult `node_modules/phaser/skills/*/SKILL.md` instead of guessing.
5. Your visual target: `art_src/mockups/game_<id with underscores>.png`. Study it with your image
   viewer. Copy layout, staging and mood. Ignore garbled text and anything that contradicts
   `GAME_DESIGN.md`.

## Your files (only these)

- `src/games/<id>/index.ts` — must export `gameModule: GameModule`. The registry finds it by itself.
  Do NOT edit `src/games/registry.ts`.
- `src/games/<id>/scene/**`, `src/games/<id>/assets.ts`, `src/games/<id>/strings.ts`,
  `src/games/<id>/ART_STATUS.md`, `tests/e2e/<id>.spec.ts`.
- Small fixes inside `src/games/<id>/sim/**` or `data/**` ONLY for a real bug or a feel problem. Keep
  its unit tests green (`npx vitest run tests/unit/<id>`).
- Do not edit `src/core/**`, other games, or docs. Report needed core changes instead.
- Other agents work in this checkout at the same time. Ignore typecheck errors outside your files.

## Build

1. **Scene class** `extends MatchScene` (key = `def.sceneKey`). Create the sim from
   `this.matchConfig`. Sim seat `i` is `matchConfig.players[i]`: map seat numbers back to
   `players[i].index` for tags, colours and for the placements you pass to `finishMatch`. Step the sim
   in `fixedUpdate(inputs)`. Drive CPU seats through `botInput` with the sim's bot. Render in
   `draw(alpha)`, interpolating movement between ticks. Turn sim events into FX, SFX, voice and
   announcer cues. Show the round / level intro, score card and intermission states the sim exposes.
   Call `finishMatch` once when the sim is over. Clean shutdown, so rematch works with no leaks and no
   duplicate listeners.
2. **Heroes** are drawn with `CharacterSprite` (shadow, ring, head tag, facing, animations: idle, run,
   jump, fall, attack, special, hurt, guard, ko, victory, action). In games 1-5 heroes are cosmetic.
   Hero voice lines (`audio.voice(characterId, event)`) on the big moments: intro, pickup, taunt, ko,
   victory, defeat, hurt. Announcer cues (`audio.announce`) where keys exist.
3. **Player identity** everywhere: P-number tag + colour + shape (ART_BIBLE section 7). Tags are never
   hidden by FX. HUD per player with `ui.playerBadge` (portrait icon, tag, name, the game's value).
4. **Art through the optional-asset pattern** (ARCHITECTURE 4.10):
   - `assets.ts` lists every texture key with its file path under `public/assets/games/<id>/` and its
     pixel size, following the names in `ART_NEEDS.md`.
   - `preload` queues the files that exist (`loadImageIfPresent`, `loadSheetIfPresent`, ...).
   - Anything missing gets a **code-drawn pixel-art texture** made with the `pixelTex` helpers: palette
     colours only, 1 px ink outline on gameplay objects, light from the top-left, whole pixels.
   - Make the code-drawn art genuinely good. Flat floors, tiles, bricks, flames, HUD pieces, simple
     pickups and FX can be FINAL in code. Painted sprites will later replace characters, creatures,
     complex props and backdrops; your stand-ins must still be readable and distinct in silhouette.
   - Backdrops: a dim, cool, quiet code-drawn set (ART_BIBLE section 6) that is replaced automatically
     when `public/assets/env/<stage>/...` or game backdrop files appear.
   - `ART_STATUS.md`: one row per key: `final-code`, `final-art` or `awaiting-art`, with exact pixel
     size, frame count and a one-line description for the artist.
5. **Readability rules** (ART_BIBLE 3, 6, 7): walkable surfaces flat and pale with clear edges, solid
   obstacles with ink outline and a top face, hazards in danger styling (red + yellow, sharp, pulsing),
   collectibles bright with sparkle and bob, decoration with no outline and low contrast. Never colour
   alone. Follow the depth convention in ARCHITECTURE section 7.
6. **Game feel:** responsive controls first (tune sim constants if needed), squash and stretch, dust,
   hit sparks, small hit-stop on big moments, controlled shake, satisfying sounds for every action
   (register game SFX recipes with `audio.registerSfx`). Everything through `this.fx`, so the
   accessibility settings (shake, flashes, reduced motion) are honoured.
7. **Strings** through `registerStrings('<short>', ...)` and `t()`.

## Quality loop (mandatory)

1. Write `tests/e2e/<id>.spec.ts` and run it on your private port (given in your task):
   `E2E_PORT=<port> npx playwright test tests/e2e/<id>.spec.ts`. Use the URL
   `/?fast=1&mute=1&seed=1&dev=1`. See `tests/e2e/smoke.spec.ts` for joining virtual pads. Start the
   match through `window.__AA__` (`session`, `flow.launch(...)`; read `src/core/session/flow.ts`)
   rather than clicking through menus, because the menus are being built by another agent right now.
2. The test must: (a) play a full match with the maximum player count as CPU seats to the results
   hand-over with no console errors; (b) play with at least one virtual pad that sends real inputs;
   (c) save screenshots to `test-results/screens/<id>_*.png` at calm and peak moments.
3. LOOK at the screenshots with your image viewer. Compare with the mock-up and the checklist in
   ART_BIBLE section 15. Run `python3 tools/vision_check.py test-results/screens/<peak>.png` and inspect
   the greyscale, colour-blind and half-size sheet. Iterate until every player is found in under a
   second, surfaces, hazards and pickups are unmistakable, the background is quiet, text is crisp and
   unclipped, and the screen looks like a professional indie game.
4. Measure frame time during a peak moment via `page.evaluate` and report the numbers (the test
   browser uses software rendering; say so).

## Verify

`npx tsc --noEmit` (no errors in your files), `npx vitest run tests/unit/<id>`, your e2e spec,
`npx vite build`.

## Final report (under 350 words)

Files, how it plays, what you tuned, test results and frame times, screenshot paths, the ART_STATUS
summary (how many keys await art), core gaps you hit, anything unfinished. Be honest about visual
weaknesses. Do not claim real-controller testing.
