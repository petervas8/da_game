# Chaos Crew — rules layer

Pure rules for the conga game (after "Conga Longa"). No Phaser, no DOM, no `Math.random`, no
`Date.now`. A later task builds `scene/` and `index.ts` on top. Rules text: `GAME_DESIGN.md` section 4.

```
def.ts                 chaosCrewDef: MinigameDef (1-4 players, 3 settings)
data/tuning.ts         every number (speeds, radii, times). FIELD rectangle.
data/guests.ts         five guest types, three power-ups, chaosStrings (English UI text)
data/levels.ts         level table (hearts, quota, bonus), difficulty, population target
data/arenas.ts         Wedding Hall, Rooftop Party, Street Parade (props, spawns, floats)
data/validate.ts       validateArena / validateAllArenas
sim/sim.ts             createChaosSim(config): ChaosSim
sim/bot.ts             chaosBot: BotFn<ChaosState>
sim/view.ts            helpers for scenes (followerDrawPos, livePoints, heartsView, blinkOff)
sim/types.ts           ChaosState, ChaosEvent and friends
sim/{leaders,dancers,pickups,scoring,path,geometry,ctx}.ts   internals
```

## Playfield

| | |
|---|---|
| Screen | 960 x 540 logical px |
| HUD strip | y 0..48 |
| **Playable rectangle** | **x 24..936, y 48..528 (912 x 480)**. `state.field`, `FIELD` in `data/tuning.ts`. |
| Walls | the rectangle edge. A leader's head centre stays 8 px inside it. |
| Guest doors | guests spawn 14 px OUTSIDE the rectangle and walk in. Top-edge guests come out from under the HUD strip: draw the HUD (depth 80+) over them. Bottom-edge guests are off screen (y > 540). |

## Using the sim

```ts
import { createChaosSim } from './sim/sim';
const sim = createChaosSim({ players, settings: matchConfig.settings, seed, slotIndices });
// each fixed tick, inputs[i] belongs to sim player i:
const events = sim.step(inputs);          // ChaosEvent[]
sim.state                                 // read only
sim.over; sim.placements();               // placements use slotIndices[i] when given
```

* `settings`: `levels` (1/3/5, default 3), `difficulty` (`easy|normal|hard`), `arena`
  (`random|wedding_hall|rooftop_party|street_parade`). Unknown values fall back to defaults.
* **Call `sim.step` in every phase.** The sim owns the whole flow (intro, play, time up, card,
  intermission, over). The scene reads `state.phase` to know what to show.
* `MatchScene` only runs `fixedUpdate` while its own phase is `playing`. That is fine: the scene's
  3-2-1-GO comes first, then level 1's intro state starts. Call `finishMatch(sim.placements())`
  when `sim.over` becomes true (after the final card).
* **Card and intermission skipping:** the sim waits for a press of **A from every player** (after
  1.5 s on the card, 0.5 s on the intermission) or times out (9 s / 2.4 s). Bots skip by themselves:
  `chaosBot` returns `pressed.a` in those phases. The scene must pass real `InputFrame`s (with
  `pressed.a`) all the time.
* **Lone player:** with `players === 1` the quota applies and missing it ends the run
  (`state.runFailed`). If the scene adds a CPU rival the match has 2 players and there is no quota.
* Characters are cosmetic: the sim never reads `characterId`. The scene maps sim player `i` to the
  seat's hero.
* Bots: `chaosBot(state, simPlayer, level)`. It keeps a little memory per `state` object in a
  `WeakMap`, so create a new sim for a new match (a rematch does).

## Timings

| | |
|---|---|
| Level intro (`phase 'intro'`) | 204 ticks (3.4 s). VIP announced. Leaders stand still; guests mill about; clock waits. |
| Play | `heartsTotal * 120` ticks. L1 = 30 hearts = 60 s. |
| Time up (`'timeup'`) | 72 ticks. Everything freezes: show "TIME!". |
| Card (`'card'`) | until all press A (>= 90 ticks) or 540 ticks |
| Intermission | until all press A (>= 30 ticks) or 144 ticks. Shows totals and the next arena. |
| Over | `sim.over` is true |

Hearts: L1 30, L2 32, L3 (bonus) 24, L4 34, L5 36 ... cap 44. Easy +4, Hard -4 (min 20).
Solo quota (normal): 4, 5, bonus 0, 6, 7, bonus 0, 8 ... Easy x0.75 (min 3), Hard x1.3.

## State (what to read)

`ChaosState` highlights (all in `sim/types.ts`):

* `phase`, `phaseTick`, `level`, `levelCount`, `plan` (`arena`, `bonus`, `vip`, `quota`, `hearts`).
* `heartsTotal`, `heartsLeft` (whole hearts), `ticksLeft`. `heartsView(state)` gives the partly
  drained heart too.
* `leaders[i]`: `x,y` (head centre), `heading` (radians, 0 = right, +y down), `speed`, `effect`
  (`none|hot_sauce|syrup`), `effectTicks`, `invulnTicks` (> 0: blink), `followers[]`, `stats`.
* `leaders[i].followers[k]`: `type`, `trait`, `x,y` (slot), `angle` (path direction), `joinAge`,
  `fromX/fromY` (see "Fly-in").
* `dancers[]` (free guests): `type`, `trait` (`normal|speedy|dancing`), `x,y`, `heading`,
  `mode` (`enter|wander|dance|leave|dazed`), `frozen`, `anim` (tick clock for frame choice).
* `pickups[]`: `kind`, `x,y`, `ttl` (blink when < 180).
* `obstacles[]`: `id`, `sprite`, `shape` (`circle|rect`), `x,y` centre, `r` or `hw/hh`, `vx/vy`,
  `moving`.
* `freezeTicks` (Freeze Frame running), `cards`, `history`, `totals`, `matchStats`, `runFailed`.

## Events

| type | when | useful fields |
|---|---|---|
| `level_intro` | start of a level (level 1's arrives with the first `step`) | `level, levelCount, arena, vip, bonus, quota, hearts` |
| `play_start` | intro ends | `level` |
| `catch` | head touches a free guest | `player, guest, trait, x, y, lineLength, bonus (0/25/100 teaser), isVip, run` |
| `crash` | a real crash | `kind: self\|obstacle\|wall\|line\|leader, player, x, y, lost, freed[], lineLength, other` |
| `bounce` | blinking leader bounced for free | `player, x, y` |
| `invuln_end` | blink over | `player` |
| `powerup_spawn / powerup_pickup / powerup_expire` | `kind`; expire has `reason: unclaimed\|effect_end` and the `player` | |
| `heart_lost` | every 2 s of play | `heartsLeft` |
| `quota_reached` | solo line reaches the quota | `player, quota, lineLength` |
| `time_up` | clock hit zero | `level` |
| `level_end` | card built | `cards[]` (per player), `runFailed` |
| `intermission` | card done, more levels | `nextLevel, arena, totals` |
| `match_end` | after the last card (or a failed solo run) | `totals, runFailed` |

`crash.freed` lists the guests released (`type, trait, x, y`): spawn dust and "!" there.
`crash.other` is the line owner (`line`) or the other leader (`leader`), else -1.

## Rules as built (numbers in `data/tuning.ts`)

* Leaders move at 150 px/s always. The stick sets a desired heading, turn rate 3.6 rad/s (radius
  ~42 px, U-turn ~0.87 s). Stick under 0.2 keeps the heading. A 180-degree request keeps turning
  the way the leader last turned. After a bounce, steering is locked for 14 ticks.
* Hot Sauce x1.45, Syrup x0.62 (6 s, the newest replaces the older). Turn rate follows speed a
  little, so Hot Sauce is still steerable. Freeze Frame stops all free guests for 6 s.
* Followers sit at fixed ARC LENGTH (22 px) behind the head on its path history. Speed changes never
  bunch or stretch the line.
* Catch radius 19 px head-to-guest. New guests join the end.
* Crashes (then 90 ticks of blinking, no crash of any kind during it):
  * wall or prop: always solid; bounce to the clearest open heading, last 2 followers freed;
  * own line: cut at the hit follower, the rest freed. The first 3 followers behind the head can
    never be hit (fair tight turns). A line of 0 followers cannot be cut;
  * another player's line: YOUR line breaks, you keep `floor(n / 3)`. No bounce (you slip through);
  * leader vs leader (neither blinking): both bounce apart, both lose 1.
* Freed guests are `dazed` for 30 ticks (cannot be caught, they scatter), then wander and can be
  re-collected by anyone.
* Safety net: a leader that bounces 4 times within ~0.4 s is set down in the nearest roomy spot.
  The validator forbids the pockets that would cause it, and tests prove it never triggers.
* Score card (counted from the line when the clock runs out): 25 per guest, +100 per speedy,
  +25 per dancing, +25 per VIP-type guest, +25 per guest inside a same-type run of 3 or more.
* Free guests: director keeps `plan.population` guests on the floor (12 + 4 per player, 30 + 8 per
  player in a bonus round), spawns one at the door nearest to any leader who has fewer than 2 guests
  within 260 px. Speedy 10 %, dancing 12 % (4 % each in a bonus round). Bonus round: 88 % of new
  guests are the VIP type, spawn rate x2.2.
* Power-ups: first at 6-10 s, then every 8-13 s, max 2 on the floor, at most one per kind, never on a
  float lane, gone after 14 s.

## Drawing it (scene guide)

Depth (ARCHITECTURE.md section 7): floor 10, shadows and pickup glow 15-19, y-sorted world 20-59,
FX 60-69, player tags 70-79, HUD 80-89, intro/card overlays 90+.

**World objects are y-sorted:** `depth = 20 + (y / 540) * 38` for obstacles, free guests,
followers and heads. Heads get `+0.4` so the leader stays above the guest right behind it.

**Followers.** One sprite per follower at `followerDrawPos(f, out)` (whole pixels). Face by the
sign of `cos(f.angle)` (flipX). Frame = conga step from a shared line clock
(`(tick / 7 + index) % 4`) so the line ripples. Over each guest draw the **sash overlay**: the
guest's sash frame tinted with `PLAYER_COLORS[slot]` and, at the sash anchor (see `ART_NEEDS.md`),
the player's shape glyph (circle, diamond, triangle, square) drawn by the shared ui kit. Same
colour AND shape on every sash of a line, so lines never get mixed up even in greyscale. Place the
sash and glyph on the same depth as the guest, `+0.01`.

**Fly-in.** `followerDrawPos` lerps a new guest from where it was caught to its slot over
`JOIN_TICKS` (12) with a small hop. Fire a `squash` on the leader on `catch`.

**Leader.** The seat's hero (`CharacterSprite`, run anim) at the head, facing by `cos(heading)`,
with tag and ring. `blinkOff(l.invulnTicks)` -> alpha 0.35 for the blink. Hot Sauce: red speed
streaks and flame puffs behind; Syrup: blue drips and a slower run anim rate.

**Free guests.** Choose the frame by `mode`: `enter/wander/leave` walk (run for `speedy`), `dance`
front-facing dance loop, `dazed` stars over the head. `frozen`: hold the pose frame with an ice
tint. Speedy gets a lightning badge, dancing gets a music-note badge. VIP-type guests get a small
gold star over the head during play so players can find them.

**Obstacles.** Use `o.sprite` and the footprint anchors in `ART_NEEDS.md`. Moving floats: draw
hazard stripes along the lane and a small arrow while they travel, wheels spin with `vx`.

**HUD.** Hearts top-left (`heartsView`): `full` hearts, the last one drains by `partial`; pop
animation on `heart_lost`; flash red under 5 hearts. Top-right per player: `line . quota`
(`quota` only when `plan.quota > 0`), the line number turns red while under quota. Per-player badge
with `livePoints(state, i)`. Freeze Frame: thin ice-blue border while `freezeTicks > 0`.

**Intro (`phase 'intro'`).** Show the VIP big, spinning at top centre ("VIP: Granny", or
"Bonus Round!"), the arena name, "Quota N" when solo.

**Card (`'card'`).** Rows from `state.cards[i].rows` (`dancers, speedy, dancing, vip, runs`), then
`levelTotal` and `runningTotal`. Count up row by row. Solo and `failed`: show the quota miss.

**Audio hooks** (events -> sfx): `catch` `pickup` (pitch up with `run`), `crash` by `kind`
(`hit_heavy`/`break`), `bounce` `bounce`, `powerup_pickup` `powerup`, `heart_lost` `ui_tick`
(alarm under 5), `quota_reached` `cheer`, `time_up` `alarm`, `invuln_end` nothing.
Voice: hero `pickup` on VIP catch, `hurt` on own crash, `laugh` when `other === me` on `line`.

## Tests

`tests/unit/chaos-crew/` — steering, followers, catching, crashes (incl. a no-crash-loop sweep
across every wall and prop of every arena), dancers, power-ups, rules (hearts, scoring, quota,
bonus, flow, placements), arenas + validator, determinism, soak (1-4 bots, many seeds, balance
numbers printed). Run: `npx vitest run tests/unit/chaos-crew` (about a minute; the soak file takes most).

## Bot levels

All three plan by driving candidate headings forward with the real turn-rate rules.
* L1: short look-ahead, thinks every 0.3 s, slips about once per 2 s, ignores where rival lines are
  going, barely sees power-ups.
* L2: 1 s look-ahead, predicts rival lines moving, wants power-ups sensibly.
* L3: 1.3 s look-ahead, wide safety margins, values guests by exact card points, and steers across
  a rival head's predicted path so the rival hits its line.
