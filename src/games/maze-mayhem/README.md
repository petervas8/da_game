# Maze Mayhem — rules layer (pure sim)

Everything the scene needs to run Maze Mayhem. The sim has no Phaser, DOM, `Math.random` or
`Date.now`. It never reads `characterId`: heroes are cosmetic. Rules: `GAME_DESIGN.md` section 1.
Art list: `ART_NEEDS.md`.

| File | What it holds |
|---|---|
| `def.ts` | `mazeMayhemDef` (settings: `levels` 1/3/5, `difficulty`, `theme` incl. `random`) |
| `data/mazes.ts` | 15 ASCII mazes (`MAZES`), 5 tiers per theme, legend at the top |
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
  players: 3,                       // 1 = solo (3 lives), 2-4 = versus
  settings: resolvedSettings,       // { levels, difficulty, theme }
  seed,
  slotIndices: [0, 2, 3],           // PlayerSlot.index per sim player, used by placements()
});
// fixed step, SIM_DT = 1/60 s
const events = sim.step(inputs);    // one InputFrame per sim player; bots: mazeBot(sim.state, i, level)
if (sim.over) sim.placements();
```

Wrong or missing settings fall back to 3 levels, `normal`, `random`. Optional `customMazes` and
`tuning` are for tests only.

### Input

Only movement matters in play: `moveX/moveY` (stick or d-pad, digital `held.*` wins over the stick).
There is no action button: tools work on touch. In `intermission`, `pressed.a` from any player skips
the score cards once they have been up 1.5 s (`intermissionSkipTicks`). Pause is the scene's job: just
stop calling `step`.

## Coordinates

- Field = 19 x 11 tiles of 48 px = **912 x 528** sim px. Sim px = logical px. Draw it at the integer
  screen offset **(24, 6)** (centred on 960 x 540). There is no free band for the HUD: put HUD badges
  over the outer wall ring (it is never walkable, except the exit tile) and keep them clear of the exit.
- Every `x, y` in state is a **centre**. Tile index `i = r * maze.cols + c`. `centre(c) = c * 48 + 24`,
  `tileOf(px) = floor(px / 48)`.
- Heroes and ground guards are always on a lane centre line. Draw them at `Math.round(x, y)`.

## State (`MazeState`)

| Field | Notes |
|---|---|
| `mode` | `'solo'` or `'versus'` |
| `phase` | `ready` (countdown, `phaseTicks`) → `play` → `intermission` (cards, `phaseTicks`) → next `ready` … → `over` |
| `level`, `levelCount`, `levelTick`, `tick` | 0-based level, ticks this level (play only), ticks this match |
| `maze` | `MazeGrid` (see below). A new object every level |
| `stamps[i]` | owner of the boot print on tile `i`, `-1` = none. Draw prints in player colour **and** shape |
| `tilesLeft`, `tilesTotal` | progress bar. Tiles under crates do not count until uncovered |
| `heroes[]` | `HeroState` per sim player |
| `chasers[]` | always 3: `[0]` Bulldog, `[1]` Ambusher, `[2]` Hawk-Eye |
| `crates[]` | `{ id, c, r, fromC, fromR, slideTicks }`. Lerp from `from` to `c,r` while `slideTicks > 0` (`crateSlideTicks` = 10) |
| `pickups[]` | `{ id, kind: 'box'|'horn', c, r, present, respawnTicks }` |
| `carts[]` | donut carts `{ id, c, r, full, refillTicks }`. Draw empty carts differently |
| `gateOpen`, `gateTicks` | exit open; versus only: ticks until the level ends (`-1` = not counting) |
| `lives` | solo lives left, `null` in versus |
| `guardSpeed`, `droneSpeed` | px/tick this level |
| `lastCards`, `lastReason` | score cards and reason of the level that just ended (intermission screen) |
| `history` | all finished levels' cards (for a final table) |

### `MazeGrid`

`tiles[i]` is `'wall' | 'path' | 'pen' | 'exit'`. `penOwner[i]` = player 0-3 on pen tiles. `pens[p]` and
`penMouths[p]` (the path tile outside) exist for all 4 players; draw pens of empty seats closed.
`exit` is on the border, `exitMouth` is the path next to it. `chaserSpawn` is a normal path tile (draw a
small hatch/doghouse decal). `boxes`, `horns`, `carts`, `crates` are the start positions; live
positions are in state. `theme` (`jungle`/`ruins`/`snow`), `name`, `tier` 1-5 for the level card.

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

- **Movement:** 150 px/s. A turn pressed up to 8 ticks early is remembered; a late turn within 14 px of
  a junction is nudged onto the new lane. Reverse is instant; letting go stops.
- **Stamps:** first hero onto a path tile owns it. Pens, exit and tiles under crates are not stamped.
- **Pens:** only the owner may enter; chasers never enter; heroes on their pen are untouchable.
- **Chasers:** Bulldog hunts the nearest hero by path. Ambusher hunts the hero with the most tracks and
  aims `ambushLookAhead` tiles ahead of it, keeping off the Bulldog's tile. Both see heroes only within
  `guardSightTiles` of walking distance, never U-turn mid-corridor, and hunt in bursts with breaks
  (`guardChaseTicks`/`guardBreakTicks`). Hawk-Eye hovers, then locks the target's tile and sweeps there in
  a straight line over walls and crates.
- **Difficulty:** guard speed 85/95/103 % of the hero (doc), plus per difficulty: guard sight range,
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
placements, determinism), maze validator, bot soak with difficulty stats (`--silent=false` prints them).
