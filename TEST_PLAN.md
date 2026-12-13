# TEST_PLAN.md

How we know Action Arcade works. Three layers: rule tests, browser journeys, and visual and manual checks.

## 1. Commands

```bash
npm run typecheck     # TypeScript, strict
npm run test          # Vitest unit tests (tests/unit/**)
npm run e2e           # Playwright journeys in Chromium (tests/e2e/**)
npm run build         # production build
```

## 2. Unit tests (Vitest, node)

Rules are pure simulations, so they are tested without a browser.

| Area | Folder | What is covered |
|---|---|---|
| Input, settings, text | `tests/unit/core-input/` | dead zones, press latching, menu repeat, hot-plug ids, four devices with no cross-talk, remap, settings persistence |
| Session, flow, heats | `tests/unit/core-ui/` | join and leave, one device per seat, duplicate hero variants, full quick-play path, rematch, heats for 3 and 4 players |
| Audio | `tests/unit/core-audio/` | sequencer timing, track data, voice cooldowns and priorities, missing clips |
| Tournament | `tests/unit/tournament/` | schedule, 10/6/3/1 points, ties, tie-breaks, two-player game rotation |
| Maze Mayhem | `tests/unit/maze-mayhem/` | movement feel cases, stamping, chasers, tools, crates, exit, score card |
| Bridge Brawl | `tests/unit/bridge-brawl/` | ball collisions, bounce angles, bricks, goals, steps, score card |
| Trigger Frenzy | `tests/unit/trigger-frenzy/` | crosshair, fire rate, hit priority, rows, bandits, ammo, accuracy |
| Chaos Crew | `tests/unit/chaos-crew/` | steering, line following, every crash type, hearts, quota, scoring |
| Bomb Squad | `tests/unit/bomb-squad/` | blast shape, chain reactions, kick, shield, power-ups, sudden death |
| Action Arena | `tests/unit/action-arena/` | physics, every move template, shield and dodge, knockback, both modes, kit validation |

Every game also has:

- **Determinism test:** same seed and inputs give the same state after thousands of ticks.
- **Bot soak test:** CPU players play full matches on many seeds. Matches must end, with no stuck
  states and no invalid numbers. Hard bots must beat easy bots.
- **Cosmetic check (games 1-5):** the sims never receive a hero id, so heroes cannot differ.
- **Balance matrix (Action Arena):** bot-vs-bot win rates per hero pair; pairs outside 25-75% fail.

## 3. Browser journeys (Playwright, Chromium)

Tests drive the real app with **virtual controllers** through `window.__AA__.input.addVirtualDevice()`.
Flags `?fast=1&mute=1&seed=1` shorten intros and fix randomness.

| Journey | Checks |
|---|---|
| Boot | loads with no console errors, title appears |
| Menu tour | every main-menu entry opens and closes with pad input only |
| Join and leave | four virtual pads join, one leaves and rejoins, seats and colours stay right |
| Character select | simultaneous cursors, lock and unlock, same hero twice gives two palettes |
| Quick play x6 | each game: lobby to results with four players (two for Bridge Brawl), then rematch |
| Pause | Start pauses, resume works, quit returns to the menu |
| Disconnect | a seated pad disconnects mid-match: pause panel shows; reconnect resumes |
| Heats | Bridge Brawl with 3 and 4 seats runs the right duels and merges ranks |
| Tournament | a full 3-game tournament with four players reaches the podium with correct points |
| Settings | changes persist after reload (volumes, shake, subtitles, key remap) |
| Voice | hero select triggers a voice line and a subtitle |

Each journey saves screenshots to `test-results/screens/`.

## 4. Visual QA

Run on real screenshots, never on mock-ups (checklist in `ART_BIBLE.md` section 15).

```bash
python3 tools/vision_check.py test-results/screens/<shot>.png
```

For each game, one calm shot and one peak shot (four players, most FX):

- normal size, half size, greyscale, protanopia, deuteranopia, tritanopia;
- background contrast and saturation against the play layer (`--stats`);
- every player found in under a second; paths, pickups and hazards obvious.

## 5. Performance

- Target: steady 60 FPS on a typical desktop.
- Check: Playwright samples frame times for 10 s during a four-player peak moment in each game.
  Pass: 95% of frames under 18 ms on this machine (note: the test browser may use software rendering,
  which is slower than a real GPU; the report says which was used).
- Sims: each soak test reports ticks per second; a tick must cost far less than 1 ms.

## 6. Manual checks

| Check | Status rule |
|---|---|
| Real Xbox, PlayStation and generic pads | **Needs a human.** This build machine has no physical pads. Reported as unverified until done. |
| Four physical pads at once | same |
| TV at 1080p and 4K, couch distance | needs a human |
| Listening to voices, music and SFX | needs a human; automated checks only cover loudness, length and silence |
| Firefox and Safari | needs a human, or a later Playwright run with those browsers installed |

## 7. Acceptance

The game is accepted when all automated suites pass, the production build succeeds, visual QA has no
open readability defects, and the final report lists honestly what was and was not verified.
