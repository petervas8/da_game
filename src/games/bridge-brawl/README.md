# Bridge Brawl — rules layer (pure sim)

Two shields, two balls, one wall of props. Break plank bricks to lay your half of the bridge.
This folder is the **rules only**: no Phaser, no DOM, no `Math.random`. The scene (a later task) renders
`sim.state` and reacts to the events `sim.step()` returns. Rules: `GAME_DESIGN.md` section 2.

```
def.ts                 bridgeBrawlDef: MinigameDef (pure data)
sim/sim.ts             createBridgeSim, helpers          sim/geometry.ts  swept circle vs box / circle
sim/bot.ts             bridgeBot (3 levels)              sim/types.ts     state + event types
sim/index.ts           re-exports                        data/tuning.ts   every number the rules use
data/layouts.ts        9 ASCII layouts                   data/validate.ts expandLayout, validateLayout, pickLayouts
data/strip.ts          bridge strip geometry             data/types.ts    LayoutDef, BrickType, ...
ART_NEEDS.md           sprite list for the art task
```

## Using the sim

```ts
import { createBridgeSim, bridgeBot } from '@/games/bridge-brawl/sim';
import { bridgeBrawlDef } from '@/games/bridge-brawl/def';

const sim = createBridgeSim({ players: 2, settings: matchConfig.settings, seed: matchConfig.seed });
// every tick (SIM_DT = 1/60 s), inputs[i] = sim player i (0 = left shield, 1 = right shield):
const events = sim.step([input0, input1]);   // a fresh array each call; the first call also has 'level_start'
sim.state;                                   // plain data, read only
sim.over;                                    // true after the last score card is closed
sim.placements();                            // [{ playerIndex: sim player, rank, score, detail }]
```

- Always a duel. `players` is ignored (a lone human gets a CPU rival from the seat; heats run duels).
  `playerIndex` in placements is the **sim player** (0 or 1): the scene maps it to `PlayerSlot.index`.
- Bots: `bridgeBot(sim.state, simPlayer, 1|2|3)` returns an `InputFrame`. Call it every tick for a CPU seat
  (the CPU level is the seat's level, not a setting). The bot also presses A on the score card.
- Settings (all ids are in `def.ts`): `levels` 1/3/5 (any 1..9 works), `steps` 6/8/10 (4..10 works),
  `arena` `canyon | rooftop | mansion | random`.
- `liveLevelTotal(state, p)` gives the running level score for a HUD (the card total without the trophy bonus
  not yet earned).
- Heroes are cosmetic: the sim never reads `characterId` (a unit test greps for it).

### Input

| Input | Effect |
|---|---|
| `moveY` (or held up/down) | shield up/down, -1..1, snappy acceleration |
| `pressed.a` | launch the stuck ball (the ball also launches by itself after 2 s). `moveY` held on that tick steers the launch up to 35 degrees |
| `pressed.x` | dash (780 px/s for 7 ticks, 20 tick cooldown), direction = `moveY`, else the last direction |
| `pressed.a` on the score card | close it (after 45 ticks; it closes itself after 10 s) |

## Coordinates

Everything is in screen pixels (960x540, +y down), floats in the sim, round when drawing.

- Top strip `y 0..80`: the canyon/bridge track. Pure presentation. The sim only counts steps.
- Play field `y 80..540`, balls radius 6, walls at y=80 and y=540.
- Shields: left centre x=24, right x=936, 12 wide, 72 tall (Wide: 108). Anchor = centre. A stuck ball sits
  1 px in front of the shield (`x = shield.x +- 13`).
- Brick grid: 24 cols x 22 rows of 24x20 px cells, origin (192, 90). Cell (c, r) box =
  `cellBox(c, r)`, centre `cellCenter(c, r)`. Index in `state.bricks` = `r * state.cols + c`.
- Goals: a ball whose centre passes `x < 12` or `x > 948` is behind that shield.
- Bumpers (Rooftop): circles r=10 that slide on a vertical rail; `state.bumpers[i].y` is the current y.

## State (`BridgeState`)

```
tick, levelTick         ticks since match start / since this level started
phase                   'playing' | 'levelEnd' | 'card' | 'matchEnd'   (phaseTimer = ticks in it)
level, levels, stepsToTrophy, arena, layoutId, layoutName
bricks[]                Brick | null  { type, hp, maxHp, variant }   type: color big plank stone x2 x3 jinx wide twin tnt
bumpers[]               { x, y, r, baseY, amp, period, phase }
players[0..1]           { steps, blockPoints, multiplier, goals, lostBalls, bricksBroken, planksBroken,
                          twinTimer, runningTotal, trophies,
                          paddle: { x, y, vy, w, h, wideTimer, dashTimer, dashCooldown, ... } }
balls[]                 { id, owner, twin, mode: 'stuck'|'live'|'gone', x, y, vx, vy, speed, hits, timer }
blasts[]                pending TNT explosions { col, row, owner, fuse }
safetyLeft              ticks until the 150 s timer fires (draw a clock when it is low, e.g. < 15 s)
card, history[]         ScoreCard of the level that just ended / all finished cards
winner                  match winner (0, 1 or null) once phase is 'matchEnd'
```

`variant` is the colour index (0..2) of colour bricks. `ball.owner` decides the ball's colour/shape sprite.
`ball.mode === 'gone'` balls are not drawn (they return to the shield after 1 s). `twin` balls are drawn
with the owner's sprite plus a ghost outline.

### Phases

`playing` -> (trophy or timer) -> `levelEnd` (90 ticks, everything frozen: play the win pose and a
"TROPHY!" stamp) -> `card` (score card, A closes it) -> next level `playing`, or `matchEnd` after the last
card (`sim.over` becomes true then). While not `playing` the sim ignores paddle input.

### Score card (`ScoreCard`, one column per player)

`trophyBonus` (500 trophy / 250 leader at the 150 s timer / 0), `bonusKind`, `blockPoints`, `multiplier`,
`blockTotal` (= blockPoints x multiplier), `goals`, `goalPoints` (+100 each), `lostBalls`, `lostPenalty`
(75 each, shown as a minus), `levelTotal` (= trophyBonus + blockTotal + goalPoints - lostPenalty),
`runningTotal`. `card.reason` is `trophy | timeout | timeout_tie`, `card.winner` the player or null.

## Events (`BridgeEvent`, field `type`)

| type | fields | scene reaction |
|---|---|---|
| `level_start` | level, levels, arena, layoutId, name | build the arena, show "Level 2 / 3" |
| `launch` | ball, owner, auto, twin, x, y | whoosh, ring |
| `paddle_hit` | ball, owner, paddle, x, y, offset (-1..1), angleDeg, speed | shield squash, spark, pitch by `speed` |
| `wall_bounce` | ball, owner, x, y, wall | small spark |
| `bumper_hit` | ball, owner, x, y, bumper | bumper squash, boing |
| `ball_bounce` | a, b, x, y | clack, ring |
| `brick_hit` | ball, owner, col, row, brick, hpLeft | flash; big brick -> cracked frame when `hpLeft === 1`; stone = clink |
| `brick_broken` | ball (null for TNT), owner, col, row, brick, points, viaTnt | debris, float text `+points` in the owner colour |
| `step` | player, steps, target, col, row | lay plank + walk the racer (see strip) |
| `special` | player, kind (x2 x3 jinx wide twin), col, row, multiplier? | pop-up banner "x3!", HUD badge |
| `special_expired` | player, kind (wide twin) | shrink / fade |
| `twin_spawn` | ball, owner, x, y | extra ball sprite |
| `tnt_explode` | col, row, owner, chain | 3x3 explosion at the cell, shake |
| `goal` | player, ball, twin, points, x, y | "+100" at the rival's back wall, flash the rail |
| `lost_ball` | player, ball, twin, points (-75, 0 for twin), x, y | "-75", fall away |
| `ball_return` | ball, owner | ball pops back onto the shield |
| `planks_spawned` | cells[] | poof + plank sprites appear (symmetric groups of 4) |
| `nudge` | ball, owner | none (anti-stall; maybe a tiny spark) |
| `dash` | player, dir | dust trail |
| `level_end` | reason, winner, ticks, card | freeze, stamp, then show the card |
| `card_closed` | | transition |
| `match_end` | winner, totals | hand over to `finishMatch(sim.placements())` |

## Drawing the bridge strip from the step counts

Use `STRIP`, `plankX`, `racerX`, `bridgeStartX` from `data/strip.ts` (all whole pixels):

- Planks are 36x8, `STRIP.deckY` = 72 is the hero's feet line, the rock with the trophy is at
  x 456..504 (`STRIP.trophyX` = 480). The bridge of a racer is `steps` planks long, ending at the rock.
- Left racer (side 0): plank k (0-based) at `x = plankX(0, k, steps)`; the cliff fills everything left of
  `bridgeStartX(0, steps)`. Right racer mirrors it (`plankX(1, ...)`).
- Draw plank k for `k < players[side].steps` only. The racer's feet-centre x is
  `racerX(side, players[side].steps, state.stepsToTrophy)`; tween between the old and new value over about
  14 ticks after a `step` event (`reducedMotion`: jump). The right racer faces left.
- Because the strip is `steps * 36` px long, 6 steps = 216 px of bridge, 10 steps = 360 px. Longer cliff for
  fewer steps: tile the cliff art.
- The race is the readable progress bar: no extra HUD is needed. Show the multiplier badge next to
  the hero when `multiplier > 1`, and a timer ring for Wide / Twin (`paddle.wideTimer`, `twinTimer`, 600 ticks).

## Rules in short (and the choices we made where the doc is silent)

- Speed 300 px/s, +4% per shield hit up to 540, reset when the ball relaunches. Bounce angle =
  `offset * 60 deg` (offset = where the ball met the shield, -1..1). A moving shield adds
  `vy * 0.2` as spin (angle limit 68 deg). Every bounce keeps `|vx| >= 0.32 * speed`.
- Collision: sub-stepped (4 per tick) and swept circle vs box (faces exact, corners as circles); a hit on
  the seam of two bricks breaks both and bounces once. Ball-ball is an elastic bounce at constant speed.
- Anti-stall: a live ball whose x did not move 30 px in 4 s gets a nudge (`nudge` event).
- A ball that is behind a shield's centre line is lost: the shield cannot touch it any more.
- Brick points: colour +20, big +50 (2 hits), plank +30 and a step, every special +20, stone 0.
  Multiplier applies to **all** block points of the level at the card. Jinx = back to x1 (never x0). The
  multiplier is for the ball's owner, resets every level.
- TNT: after a 6 tick fuse the 8 neighbours break (big bricks die at once, stone survives). TNT next
  to TNT chains (8 ticks per link). All of it is credited to the ball owner who started it.
- Twin: a second live ball of the owner appears at their shield for 10 s (picking up another Twin
  only refreshes the timer). A twin that scores gives +100, one that is lost costs nothing; it never respawns.
- Wide: 108 px shield for 10 s (refresh on pick-up).
- Both balls hit bricks for their **owner**, whoever bounced them last.
- Trophy is decided at the end of the tick: if two planks finish a race in the same tick (TNT), the ball
  processed first wins; the processing order alternates every tick so neither side is favoured.
- Plank respawn: every 0.5 s the sim checks the planks left against what the **trailing** racer still needs;
  if short it adds planks in 4-way mirrored groups on free reachable cells (never next to a ball), and
  if no cell is free it turns colour/big bricks into planks. So a level can always be finished.
- Fixed arena with more levels than layouts (5 levels, 3 layouts): layouts repeat in shuffled
  order with the special bricks rotated (`remix`). Random arena uses distinct layouts for up to 9 levels.
- Match winner = highest running total; tie -> more trophies; still tied -> draw (shared rank 1).

## Layouts (`data/layouts.ts`)

ASCII, one char per cell. Data is the **left half**, 12 chars wide, outer column first; 11 rows = the top-left
quadrant (mirrored down and right by the loader), 22 rows = the full left half.

```
. empty   a b c colour   B big (2 hits)   P plank   # stone
2 x2   3 x3   J Jinx   W Wide   T Twin   X TNT
```

`validateLayout(def)` returns a list of problems: shape, legal chars, symmetry, planks >= 12 in total and
>= 6 per half (more than the largest steps setting, for each player), every plank reachable from both
sides, a stone-free route from edge to edge, stone <= 30% of bricks, bumpers on the field. Add a layout
by appending to `LAYOUTS`; `tests/unit/bridge-brawl/layouts.test.ts` checks every layout automatically.

Arena twists: **Canyon Outpost** classic walls; **Rooftop Gap** two stone walls with a gap plus bumpers that
slide on rails (`Gap Wall`, `Water Towers`; `Billboard` uses ledges and a bumper pair); **Mansion Hall**
`Grand Diamond` is a diamond wall of breakable bricks around a stone core.

## Bot

`bridgeBot` predicts where each ball will cross its shield line (tick-by-tick trace with wall bounces; level 3
also bounces off bricks), chooses the shield position, and when returning its own ball picks the hit offset
that sends it to the most valuable brick (plank > x3 > x2 > TNT with planks around > twin > wide).
Level 1: late and noisy (22 tick plans, 14 tick lag, +-42 px error, 70% speed, no aiming).
Level 2: wall prediction, aims with some noise. Level 3: brick-aware prediction, dash, blocks the rival's
goal attempt first when both balls arrive together. The bot keeps a little memory in a `WeakMap` keyed by
the state object: still deterministic, nothing in the sim changes.

## Tests

`npx vitest run tests/unit/bridge-brawl` — geometry, collisions (corners, max speed, seams, ball-ball),
bounce table, spin, speed cap, goals and lost balls, every brick type and special with timers, TNT chains,
trophy, safety timer, score card arithmetic, multi-level flow, layout validator, determinism, bot
soak (all 9 layouts, all three bot levels, no stuck balls, level length 40-150 s, hard beats easy).
