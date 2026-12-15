# Maze Mayhem — rules layer (pure sim)

Everything the scene needs to run Maze Mayhem. The sim has no Phaser, DOM, `Math.random` or
`Date.now`. It never reads `characterId`: heroes are cosmetic. Rules: `GAME_DESIGN.md` section 1.
Art list: `ART_STATUS.md` (current) and `art_src/specs/maze_v2_kits.md` (building kits).

| File | What it holds |
|---|---|
| `def.ts` | `mazeMayhemDef` (settings: `levels` 1/3/5, `difficulty`, `theme` = `ladder` (By level, default) / `random` / a place; `ladder` = 40 levels) |
| `data/ladder.ts` | `MAZE_LEVELS`: the 40-level ladder (maze, place, chasers, speed, intro). Ids `maze_01..40` are saved by the progress store: keep them stable |
| `data/floors.ts` | the 40 floors (`FLOORS`), frozen ASCII rows, legend at the top. Never edit by hand |
| `data/floorSpecs.ts` | one spec per floor: rooms (node rectangles + style), furniture, pens, exit, tools, trick |
| `data/plan.ts` | `generateFloor`: the seeded floor-plan generator (rooms, walls, doorways, furniture islands, loops). Refreeze: `MAZE_FREEZE=1 npx vitest run tests/unit/maze-mayhem/gen.test.ts` |
| `data/furniture.ts` | furniture letters, footprints (32x32, 64x32, 32x64) and kit frame names per building |
| `sim/levels.ts` | `planLadder` (which ladder levels a match plays), `THEMES`, `mazeById` |
| `data/tuning.ts` | every number (speeds, timers, points). `TILE`, `COLS`, `ROWS`, `FIELD_W/H` |
| `sim/sim.ts` | `createMazeSim`, `MazeSim`, level and match flow |
| `sim/hero.ts`, `crates.ts`, `tools.ts`, `chasers.ts`, `drone.ts`, `world.ts` | rule modules |
| `sim/maze.ts` | `parseMaze`, `validateMazeRows`, `bfs`, tile helpers (`centre`, `tileOf`) |
| `sim/scoring.ts` | score cards and final ranking |
| `sim/bot.ts` | `mazeBot` (skill 1-3) |
| `sim/types.ts` | `MazeState`, `MazeEvent` and the sub-shapes below |

## Using the sim

```ts
import { createMazeSim } from '@/games/maze-mayhem/sim/sim';
import { mazeBot } from '@/games/maze-mayhem/sim/bot';

const sim = createMazeSim({
  players: 3,                       // 1 = solo run (3 lives, up the ladder), 2-4 = versus
  settings: resolvedSettings,       // { levels, difficulty, theme, startLevel }
  seed,
  slotIndices: [0, 2, 3],           // PlayerSlot.index per sim player, used by placements()
});
// fixed step, SIM_DT = 1/60 s
const events = sim.step(inputs);    // one InputFrame per sim player; bots: mazeBot(sim.state, i, level)
if (sim.over) sim.placements();
```

Wrong or missing settings fall back to 3 levels, `normal`, `ladder`, start level 1. Optional
`customMazes` and `tuning` are for tests only (they skip the ladder: all three chasers, old speed step).

## Ladder (UPDATE_2 section 1)

- `startLevel` (1-based, read with `startLevelFrom`) picks the first ladder level. Versus plays `levels`
  levels from there (clamped at level 40). **Solo is a run:** level after level up the ladder until
  the lives run out or level 40 is done; the HUD shows `LEVEL 12/40`.
- Each ladder level sets its maze, place, chaser line-up (0-3, in release order), a speed share added
  to every chaser, and an `intro` line shown under the level banner. Difficulty still scales on top.
- 5 buildings x 8 floors (UPDATE_3 section C): Nakatomato Plaza 1-8, Le Doomas Manor 9-16, Freighter
  Nostromop 17-24, The Incontinental 25-32, Tropic Blunder film set 33-40.
- Ramp: L1 nobody chasing, no tools. Then one slow guard (2), box (3), vents (4), cart (5), horn (6),
  crate (7), bookcases (9), the second guard (10), the drone (14), slime (17), coin floor (25), smoke
  machines (33). Chaser speed share rises smoothly from -0.30 (L2) to -0.03 (L40).
  `tests/unit/maze-mayhem/mazes.test.ts` pins this order.
- The scene records a level as finished (`progress.recordFinished`) on `levelEnd`, except a solo run
  losing its last life.

## Story places and their tricks (UPDATE_2 section 2)

| Place | Legend | Trick |
|---|---|---|
| `nakatomato` Nakatomato Plaza | `V` | Air vents: dead ends in pairs (reading order). Reach the middle of one, pop out of its partner facing out. Shut while a dangerous chaser is near the far end. Heroes only; crates never go in a vent. |
| `doomas_manor` Le Doomas Manor | `S` | Bookcase doors (`secret` tile): heroes walk through, guards treat them as wall, never stamped. |
| `nostromop` Freighter Nostromop | `~` | Slime floor: everyone on foot moves at `slimeSpeedMul` (0.55). The drone flies over it. |
| `incontinental` The Incontinental | `$` | Gold coin floor: a hero standing on it cannot be hunted or caught. |
| `tropic_blunder` Tropic Blunder | `M` | Smoke machines: walkable floor foggers, on/off in turns (`smokeOnTicks`/`smokeOffTicks`, staggered). Every tile within `SMOKE_RADIUS` steps is in the cloud. A hero in live smoke (`hidden`) cannot be hunted (guards and the drone lose sight), but a guard that walks into them still catches them. |

Each trick appears only in its own place. The validator checks vents (even count, dead ends, at least
`VENT_MIN_APART` tiles apart on foot), bookcases (between two paths), doors (in a wall line) and smoke
machines (not on a pen or exit mouth, chaser hatch outside the cloud). Every floor is 29 x 15. The `vent` event (player, from, to) drives the crawl FX.

### Input

Only movement matters in play: `moveX/moveY` (stick or d-pad, digital `held.*` wins over the stick).
There is no action button: tools work on touch. In `intermission`, `pressed.a` from any player skips
the score cards once they have been up 1.5 s (`intermissionSkipTicks`). Pause is the scene's job: just
stop calling `step`.

## Coordinates

- Field = 29 x 15 tiles of 32 px = **928 x 480** sim px. Sim px = logical px. Drawn at the screen offset
  **(16, 30)**: the player badges sit in the 30 px band above, the progress bar and level name in the
  band below. Voice subtitles sit on the bottom wall ring (`subtitleBottom`).
- Every `x, y` in state is a **centre**. Tile index `i = r * maze.cols + c`. `centre(c) = c * 32 + 16`,
  `tileOf(px) = floor(px / 32)`.
- Heroes and ground guards are always on a lane centre line. Draw them at `Math.round(x, y)`.

## State (`MazeState`)

| Field | Notes |
|---|---|
| `mode` | `'solo'` or `'versus'` |
| `levelId`, `ladderNo`, `ladderTotal` | ladder id (`maze_12`), 1-based ladder number, 40 (null / 0 / 0 for test mazes) |
| `phase` | `ready` (countdown, `phaseTicks`) → `play` → `intermission` (cards, `phaseTicks`) → next `ready` … → `over` |
| `level`, `levelCount`, `levelTick`, `tick` | 0-based level, ticks this level (play only), ticks this match |
| `maze` | `MazeGrid` (see below). A new object every level |
| `stamps[i]` | owner of the boot print on tile `i`, `-1` = none. Draw prints in player colour **and** shape |
| `tilesLeft`, `tilesTotal` | progress bar. Tiles under crates do not count until uncovered |
| `heroes[]` | `HeroState` per sim player |
| `chasers[]` | the level's line-up from the ladder, 0-3, in release order (`id` says who). Test mazes: all 3 |
| `crates[]` | `{ id, c, r, fromC, fromR, slideTicks }`. Lerp from `from` to `c,r` while `slideTicks > 0` (`crateSlideTicks` = 10) |
| `pickups[]` | `{ id, kind: 'box'|'horn', c, r, present, respawnTicks }` |
| `carts[]` | donut carts `{ id, c, r, full, refillTicks }`. Draw empty carts differently |
| `gateOpen`, `gateTicks` | exit open; versus only: ticks until the level ends (`-1` = not counting) |
| `lives` | solo lives left, `null` in versus |
| `guardSpeed`, `droneSpeed` | px/tick this level |
| `lastCards`, `lastReason` | score cards and reason of the level that just ended (intermission screen) |
| `history` | all finished levels' cards (for a final table) |

### `MazeGrid`

`tiles[i]` is `'wall' | 'path' | 'pen' | 'exit' | 'secret'`. `ventPair[i]`, `slow[i]`, `safe[i]` and
the `vents` / `secrets` lists hold the story tricks (see above). `penOwner[i]` = player 0-3 on pen tiles. `pens[p]` and
`penMouths[p]` (the path tile outside) exist for all 4 players; draw pens of empty seats closed.
`exit` is on the border, `exitMouth` is the path next to it. `chaserSpawn` is a normal path tile (draw a
small hatch/doghouse decal). `boxes`, `horns`, `carts`, `crates` are the start positions; live
positions are in state. `theme` (one of the five buildings), `name`, `tier` 1-5 (ladder stars) for the level card.

### `HeroState`

| Field | Draw |
|---|---|
| `x, y, dir, moving` | walk anim while `moving`, idle facing `dir` otherwise |
| `status` | `active`; `caught` = sitting in the pen (`waitTicks` left, show a 1.5 s ring); `out` = walked out, hide |
| `inPen` | safe on its own pen tile |
| `graceTicks` | blink: cannot be caught |
| `disguiseTicks` | show the box costume; blink in the last second |
| `hasHorn` | horn icon over the head / in the HUD badge |
| `tracks, fooled, lured, scared, captures` | this level, for HUD counters |
| `total, totalTracks, totalCaptures` | match totals |
| `bufDir`, `blockedCrate`, `pushCooldown`, `fooledMask`, `exited`, `exitBonus` | internal; ignore |

### `ChaserState`

| Field | Draw |
|---|---|
| `id`, `kind` | `ground` guards walk on lanes; `air` (Hawk-Eye) flies over everything: draw it on top with a ground shadow |
| `x, y, dir` | position and facing (drone: rough heading) |
| `mode` | `waiting` (at spawn, harmless, dim), `chase`, `patrol`, `lured` (walks to a cart), `eating`, `scared` (flee anim), `hover`, `sweep` (drone) |
| `targetPlayer` | hero being hunted (`-1` none). **Show the target's P-tag/shape icon over the chaser** |
| `targetTile` | where it is heading. Optional subtle marker; for the drone during `sweep` draw a crosshair on `aimX, aimY` (it is fixed for the whole sweep, so players can step off it) |
| `modeTicks` | drone `hover`: flash a "lock-on" warning in the last ~20 ticks |

Harmless modes (no capture): `waiting`, `lured`, `eating`, `scared`. Draw them clearly calmer.

### Score card (`ScoreCard`, one per hero)

`tracks`/`trackPoints` (10 each), `fooled`/`lured`/`scared` with `…Points` (+100 each),
`captures`, `cantCatchBonus` (300 − 100 per capture, min 0; 0 when solo runs out of lives),
`exitBonus` (150, only the hero who walked out), `levelTotal`, `total` (running).

## Events (`MazeEvent`, field `type`)

| Event | Fields | Scene reaction |
|---|---|---|
| `levelStart` | level, mazeId, theme | build the tilemap, level title card |
| `go` | | start music / "Action!" |
| `stamp` | player, c, r, tilesLeft | print decal + tiny puff, progress bar |
| `release` | chaser | chaser leaves the spawn (bark/buzz) |
| `spotted` | chaser, player | "!" over the guard |
| `patrol` | chaser | guard gives up / takes a break ("?" or shrug) |
| `capture` | player, chaser, x, y, livesLeft | "Take five!" poof at `x,y`, hero appears in pen, life lost (solo) |
| `penRelease` | player | pen door opens, grace blink starts |
| `pickup` | player, kind, pickup, c, r | box: costume on; horn: icon |
| `pickupRespawn` | pickup, kind | pop-in |
| `disguiseEnd` | player | box falls off |
| `fooled` | player, chaser | "?" over chaser, "+100" |
| `lureSpill` | player, cart, c, r | donuts spill, cart empty |
| `lured` | player, chaser, cart | heart/drool over guard, "+100" |
| `eatStart` / `eatEnd` | chaser (cart) | munch anim on / off |
| `cartRefill` | cart | cart full again |
| `scared` / `scareEnd` | player, chaser / chaser | horn blast ring, chaser flees, "+100" |
| `cratePush` | player, crate, fromC, fromR, toC, toR | scrape sound, dust |
| `crateBlocked` | player, crate, reason (`wall`, `crate`, `occupied`, `item`, `wouldSplit`, `gateOpen`) | small shake of the crate, thud. Fires once per bump |
| `gateOpen` | c, r | exit opens, arrow to it, sting |
| `gateCountdown` | secondsLeft (9..1) | versus: big countdown |
| `exit` | player, bonus | hero runs off screen, "+150" |
| `levelEnd` | level, reason (`exit`, `gateTimer`, `outOfLives`), cards, mostTracks, lastLevel | open score card screen |
| `matchEnd` | placements | hand off to results |

## Rules in short (and choices where the doc is silent)

- **Movement:** 120 px/s. A turn pressed up to 8 ticks early is remembered; a late turn within 9 px of
  a junction is nudged onto the new lane. Reverse is instant; letting go stops.
- **Stamps:** first hero onto a path tile owns it. Pens, exit and tiles under crates are not stamped.
- **Pens:** only the owner may enter; chasers never enter; heroes on their pen are untouchable.
- **Chasers:** Bulldog hunts the nearest hero by path. Ambusher hunts the hero with the most tracks and
  aims `ambushLookAhead` tiles ahead of it, keeping off the Bulldog's tile. Both see heroes only within
  `guardSightTiles` of walking distance, never U-turn mid-corridor, and hunt in bursts with breaks
  (`guardChaseTicks`/`guardBreakTicks`). Hawk-Eye hovers, then locks the target's tile and sweeps there in
  a straight line over walls and crates.
- **Difficulty:** guard speed 85/95/103 % of the hero (doc) plus the ladder level's speed share, plus per difficulty: guard sight range,
  hunt/break rhythm, drone hover time (2 / 1.5 / 1 s) and, on Hard only, drone lead-aim (it locks onto
  the tile 2 ahead of a moving hero, never past a wall). Each later level adds 2 % speed to every
  chaser (max 4 steps). The bot soak test asserts Easy < Normal < Hard on captures and solo losses.
- **Fairness:** 1.5 s in the pen after a capture, then 1.5 s grace; guards lingering 3 s near an occupied
  pen mouth are sent on patrol far away (leash).
- **Tools (all on touch):** box = 5 s disguise, each chaser that passes close counts once as fooled.
  Donut cart = every hunting ground guard walks there and eats 4 s; refills after 15 s. Horn = carried,
  next chaser touch scares it away for 5 s instead of capturing. Box and horn respawn after 20 s.
- **Crates:** heroes push one tile per bump (guards and the drone never push). A push is refused into a
  wall, pen, exit, another crate, a hero, a ground guard (or the tile it is stepping into), a pickup or a
  cart, and **if it would make any hero-walkable tile unreachable** (`wouldSplit`, checked by flood fill).
  So the maze is always completable, without any "pull" rule. After the gate opens a crate on an
  unstamped tile is locked (`gateOpen`) so no new floor appears in the final sprint. Ground guards
  re-path around crates.
- **Gate and level end:** gate opens when `tilesLeft` reaches 0. The first hero to walk out ends the
  level (solo and versus). Versus: the level also ends 10 s after the gate opens. Solo: losing the third
  life ends the whole match.
- **Placements:** total score, then total tracks; equal on both = shared rank.

## Rendering notes

- Walls: chunky outlined blocks. Paths: flat pale floor. Unstamped vs stamped must read at a glance.
- Draw order: floor → prints → pickups/carts → crates → pens/exit → heroes and ground guards (y-sort) →
  drone and its shadow → target icons → HUD.
- The exit tile is a wall-coloured gate while closed; animate it open on `gateOpen`.

## Bot

`mazeBot(state, player, level)`: 1 = slow reactions, no tools; 2-3 plan through tiles a guard can reach
first, predict the drone sweep, use box/cart/horn, and push crates to block a pursuer. All head for
the exit once it opens. Memory lives in a `WeakMap` keyed by the maze object, so bots need no reset.

## Tests

`tests/unit/maze-mayhem/`: movement, stamping, chasers, tools, crates, flow (gate, exit, cards, match,
placements, determinism, start level, solo run), maze validator for all 40 mazes and the ladder ramp,
story tricks (`signatures`), frozen generator output (`gen`), art table (`art`), bot soak with
difficulty stats and a soak over all 40 ladder levels (`--silent=false` prints them).
