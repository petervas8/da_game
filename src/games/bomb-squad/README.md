# Bomb Squad — rules layer (pure sim)

Classic grid bombing for 2-4 heroes. Last hero standing takes the round.
This folder is the **rules only**: no Phaser, no DOM, no `Math.random`, no `characterId`. The scene (a later
task) renders `sim.state` and reacts to the events `sim.step()` returns. Rules: `GAME_DESIGN.md` section 5.

```
def.ts            bombSquadDef: MinigameDef (pure data, settings)
data/arenas.ts    the four arenas as 15x11 ASCII maps (legend in the file)
data/tuning.ts    TUNING: every number the rules use (speeds, fuse, caps, round flow)
sim/sim.ts        createBombSquadSim, resolveSettings, cornerFor
sim/movement.ts   grid movement, corner assist, early turns
sim/grid.ts       buildArena, blastGeometry, SPIRAL (sudden-death order), idx/tileOf/centerOf
sim/danger.ts     computeDanger: per-tile fire prediction incl. chains (used by the bot)
sim/bot.ts        bombBot (3 levels)
sim/types.ts      state, event and constant types
sim/index.ts      re-exports all of the above
ART_NEEDS.md      sprite / FX / SFX list for the art and scene tasks
```

## Using the sim

```ts
import { createBombSquadSim, bombBot } from '@/games/bomb-squad/sim';
import { bombSquadDef } from '@/games/bomb-squad/def';

const sim = createBombSquadSim({ players: matchConfig.players, settings: matchConfig.settings, seed: matchConfig.seed });
// every fixed tick (SIM_DT = 1/60 s); inputs[i] belongs to matchConfig.players[i]:
const events = sim.step(inputs);   // fresh array each call; the first call also carries round 1's 'round_start'
sim.state;                         // BombState, plain data, mutated in place. Read only.
sim.config;                        // resolved settings { wins, roundTicks, arena, powerupRate, suddenDeath }
sim.over;                          // true once the match is decided ('match_end' was emitted)
sim.placements();                  // Placement[], playerIndex = PlayerSlot.index
```

- `players` is a number **or** the `PlayerSlot[]` of the match. With slots, `placements()` uses
  `slot.index` as `playerIndex` (what `MatchScene.finishMatch` wants). With a number it uses sim indices.
- `botLevels` is accepted but unused: CPU seats call `bombBot(sim.state, simPlayer, level)` every tick
  (from `MatchScene.botInput`). The bot is deterministic (hashes seed + tick, no `Math.random`). It keeps a
  little memory in a `WeakMap` keyed by the state object, so a fresh sim starts with fresh bots.
- Settings (ids in `def.ts`): `wins` 1/2/3/5, `roundTime` 60/120/180 s, `arena`
  `random | bunker | server_farm | ice_station | jungle_camp` (Random rolls a new arena each round),
  `powerups` `low | normal | high` (20/35/50% of soft blocks), `suddenDeath` true/false.
  Unknown or missing values fall back to the defaults.

### Input

| Input | Effect |
|---|---|
| `moveX/moveY` (or held d-pad buttons when the vector is 0) | walk. Stick axes count past 0.35. On a diagonal the hero takes whichever turn is open |
| `pressed.a` or `pressed.x` | drop a bomb on the hero's tile (if under the bomb limit and the tile is free) |

Kicking needs no button: walk into a resting bomb while holding Kick.

## Coordinates

- Field = 15x11 tiles of 48 px = **720x528 sim px**, origin = field top-left, +y down. The scene adds an
  offset (centred: `(120, 6)` on the 960x540 screen) and rounds to whole pixels when drawing.
- Tile `(tx, ty)` has index `i = ty * 15 + tx`, top-left `(tx*48, ty*48)`, centre `(tx*48+24, ty*48+24)`.
  Helpers: `idx`, `tileOf`, `centerOf` in `sim/grid.ts`.
- Hero `x, y` = centre of a 30x30 hitbox. "The hero's tile" (pickups, flames, crush) = the tile of the
  centre. A hero is always exactly centred on a lane in at least one axis.
- Bomb `x, y` = centre px (moves only while kicked or teleported), `tx, ty` = tile of the centre.
- Event coordinates: `x, y` are **tile** coordinates except `teleport` (`fromX`... are px) and
  `player_died` (px of the hero).

### Interpolation

The scene's `draw(alpha)` gets `alpha = accumulator / step`. Because the state is mutated in place, copy
each hero's and each bomb's `x, y` right **before** calling `sim.step()` and draw
`prev + (cur - prev) * alpha`. Do **not** interpolate across a `teleport` event (snap that hero/bomb),
nor across `round_start` (everyone respawns). Bombs are keyed by `id`; a bomb that is new this tick has
no previous position (draw it at its current one). Everything else (tiles, flames, timers) is drawn as is.
Use `p.moving` and `p.dir` for the walk/idle animation and facing (flip X for left), `p.sliding` for an
ice-glide pose.

## State (`BombState`)

```
cols 15, rows 11, tile 48, seed
tick                  ticks since the match began
arena                 'bunker' | 'server_farm' | 'ice_station' | 'jungle_camp' (this round)
phase                 'start' (round card, frozen) | 'play' | 'end' (round decided, ~2 s) | 'over'
phaseTicks            ticks left in 'start' / 'end'
round                 1-based
roundTick             ticks played this round
timeLeft              round clock in ticks; stops at 0 (sudden death or time-up)
hurry                 true in the last 30 s (speed the music up)
suddenDeath           steel blocks are falling
sdEnabled             setting
sdNext, sdTimer       tile index of the next steel block (-1 none) and ticks until it lands: draw a shadow
winsNeeded
roundWinner           sim index, -1 draw, null while undecided
matchWinner           sim index once over
lastStandAt           roundTick when only one hero was left (-1)
tiles[i]              T_FLOOR 0 | T_HARD 1 | T_SOFT 2 | T_STEEL 3 (sudden-death block)
ground[i]             G_NORMAL 0 | G_ICE 1 | G_MUD 2 | G_PAD 3 (teleport pad)
powerups[i]           visible power-up kind or null
hidden[i]             power-up inside a soft block (do NOT draw it)
burning[i]            ticks left of a hit soft block crumbling (still solid while > 0; animate it)
flame[i]              ticks of flame left (0 none). Lethal while > 0
flameOwner[i]         sim index of the bomb owner, -1 none
flameShape[i]         F_UP 1 | F_RIGHT 2 | F_DOWN 4 | F_LEFT 8 | F_CENTER 16 bits: pick the flame frame
pads[]                the two pad tile indices (Server Farm), else []
players[]             BombPlayer, see below
bombs[]               Bomb, see below
nextBombId
```

`BombPlayer`: `index, x, y, alive, dir ('up'|'down'|'left'|'right'), moving, moveDir, sliding,
maxBombs, range, speedSteps (0..3), kick, shield (ticks left, 0 none), invuln (ticks of blink after a
shield pop), activeBombs, padLock, corner (0 TL, 1 TR, 2 BR, 3 BL), wins, kos, selfKos, deaths, diedAt`.

`Bomb`: `id, owner, x, y, tx, ty, fuse (ticks left), range, slide (Dir while kicked, else null),
passers (bitmask of heroes still allowed to walk off it), chained (lit by another blast: it will go off
within 6 ticks, flash it fast), padLock`.

Flame frame from `flameShape`: `F_CENTER` set = centre piece. Otherwise the bits are the directions the
flame connects to: both of an axis (e.g. `F_LEFT|F_RIGHT`) = middle segment, one bit = arm tip pointing
away from that bit. Overlapping blasts OR their bits together, so crossings come out right.

## Events (`BombEvent`)

| Event | Fields | Scene use |
|---|---|---|
| `round_start` | `round, arena, corners[]` | rebuild the field, "ROUND n" card, announcer. Comes on the first `step()` too |
| `round_go` | `round` | "GO!" (round 1: right away, the MatchScene countdown already ran) |
| `bomb_placed` | `id, player, x, y` | drop thud |
| `bomb_exploded` | `id, player, x, y, flames[{x,y,shape}], chained` | explosion FX on every flame tile, shake (via `src/core/fx`), boom |
| `chain_lit` | `id, by` | bomb starts flashing fast |
| `block_destroyed` | `x, y` | crate break (the tile stays solid for 30 ticks while `burning`) |
| `powerup_spawned` | `x, y, kind` | pop-in sparkle |
| `powerup_collected` | `player, x, y, kind, capped` | pickup SFX, hero `pickup` voice, "+1" pop (capped: dull sound) |
| `powerup_burned` | `x, y, kind` | sizzle puff |
| `player_died` | `player, killer (-1 none), cause 'flame'\|'crush', self, x, y` (px) | KO anim, voices (killer `ko`/`laugh`, self-KO `hurt`) |
| `shield_popped` | `player` | bubble burst; hero blinks while `invuln > 0` |
| `shield_expired` | `player` | bubble fades |
| `kick` | `player, bomb, dir` | kick whoosh |
| `bomb_stopped` | `bomb, x, y` | thunk |
| `teleport` | `who 'player'\|'bomb', id, fromX, fromY, toX, toY` (px) | warp FX at both pads, snap (no interpolation) |
| `hurry_up` | | "HURRY UP!", faster music |
| `time_up` | | clock hits 0 |
| `sudden_death` | | "SUDDEN DEATH!" banner (only when the setting is on) |
| `sd_block` | `x, y, crushed[]` | steel slam, dust, shake |
| `round_end` | `round, winner (-1 draw), wins[]` | winner card / "DRAW", victory pose |
| `match_end` | `winner` | call `finishMatch(sim.placements())` |

Out heroes stay out until the next round (they watch). The scene should dim their HUD badge.

## Round flow

`round_start` → 'start' for 60 ticks (0 before round 1) → 'play' → the round is decided →
'end' for 120 ticks → next `round_start` (3 s between rounds), or `match_end` → 'over'.
During 'end' flames and crumbling blocks keep burning down (and may reveal power-ups); fuses, heroes
and the result are frozen. Placements rank by round wins, then KOs, then fewer self-KOs
(`score` = round wins, `detail` = "n KOs"). Ties share a rank.

## Update 2: ladder, story arenas and hazards

- `data/ladder.ts`: 10 levels (`bs_01`..`bs_10`). A match is rounds: round r plays level
  `startLevel + r - 1` (clamped at 10) when the arena setting is **By level** (default). The sim reads
  `settings.startLevel`; the scene records each finished round with `progress.recordFinished`
  (human seated only). Any other arena setting ignores the ladder (`state.level` = 0).
- New arenas `nakatomato`, `nostromop`, `thunderdump`, `volcano_lair` (`data/arenas.ts` legend lists the
  new map characters). All maps are the same after a half turn, so every corner is equal.
- Hazards, all in the pure sim: **belts** (`G_BELT`, carry a hero 0.6 px/tick, never a bomb), **lava
  cracks** (`G_LAVA`, `state.lava[i]` ticks to eruption, 75 tick warning glow, fire like a flame with no
  killer), **air vents** (`G_VENT`, shove a resting bomb along `state.flow[i]`; `ventPush` in `slide.ts`),
  **explosive drums** (`state.drum[i]`, a `T_SOFT` tile that blasts for range 2 when it has crumbled;
  credit goes to who lit it), **four pads** (pairs 0<->1, 2<->3, `padPartner`). Oil slicks reuse ice.
- The CPU forecast (`sim/danger.ts`) knows lava, vents and drums; bots never settle on pads, belts or lava.
- Events added: `vent_push`, `lava_erupt`; `round_start` carries `level` and `levelId`.

## Design choices beyond GAME_DESIGN

- **Corner assist has no distance cap** (GAME_DESIGN says up to 14 px). The hero's centre is always inside
  the lane's tile, so the furthest it can be off is 24 px. A 14 px cap left a dead zone (14-24 px) where a
  press did nothing, which feels sticky. Plus an **early-turn buffer**: a perpendicular press up to 32 px
  before an opening keeps the hero walking and turns at the opening.
- **Blast arms also stop at a bomb** (which is chain-lit) and **at a visible power-up** (which burns). Hard
  walls and steel stop the arm before the tile.
- **Chain timing:** a bomb touched by flames explodes exactly 6 ticks later (or sooner if its own fuse is
  shorter). Kicked bombs that slide into flames are lit the same way.
- **Shield:** blocks one blast, then 60 ticks of invulnerability (longer than the 30-tick flames so the same
  blast cannot kill). Picking up a second shield refreshes the 20 s timer.
- **Ice:** a hero with no input keeps gliding in the last direction until blocked; any input steers
  normally. Kicked bombs move 1.5x faster on ice.
- **Mud:** heroes move at 70%; kicked bombs stop on the first mud tile.
- **Teleport pads:** a hero or kicked bomb reaching a pad's centre warps to the other pad (if it is free)
  and must leave the destination pad before it can warp again. Pads never get soft blocks.
- **Last stand grace 18 ticks:** a hero left alone wins only if still alive 18 ticks later; if they die in
  that window it is a draw ("same blast" with chain stagger). It is below the 24-tick steel interval so a
  sudden-death crush one block later still has a winner.
- **Sudden death:** steel lands every 24 ticks in a clockwise spiral from the top-left, outer ring first.
  It crushes the hero whose centre is on the tile (`killer -1`, not a self-KO) and destroys any bomb and
  power-up there. Without the setting, time-up is a draw.
- **Fair fields:** soft blocks and hidden power-ups are rolled with 4-fold mirror symmetry; the 3 tiles of
  each spawn corner stay clear. Two players always start in opposite corners; spawns rotate each round.
- **Safety cap:** a match of endless draws ends after `wins * 4 + 6` rounds (ranked as usual).
