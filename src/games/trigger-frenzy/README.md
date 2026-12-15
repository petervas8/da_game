# Trigger Frenzy — rules layer

Pure TypeScript, no Phaser, no DOM, no `Math.random`, no `Date.now`, never reads `characterId`.
The scene (a later task) only feeds inputs, draws `state` and reacts to `events`.

```
def.ts                 MinigameDef (title, rules, settings: levels 3/5/7, difficulty, set incl. Random)
data/tuning.ts         every number that shapes the feel (TUNING), medals
data/themes.ts         7 theme layouts (3 sets + 4 story maps: nakatomato, doomas_manor, volcano_lair, thunderdump; the convoy map drifts its critters): rails, spots, counter slots, friendly paths, mix
data/ladder.ts         the 15-level ladder (def.ladder) and the wave recipe of each level (level 1 = targets only)
data/waves.ts          15 levels x 7 themes wave tables (WAVES) + buildWave() scaling
data/validate.ts       validateAll() / validateTheme() / validateWave() / validateTables()
sim/crosshair.ts       stick + keys -> crosshair movement (stepAimer, speedForMag, magForSpeed)
sim/sim.ts             createTriggerSim({ players, settings, seed })
sim/hits.ts            pickTarget(), resolveShots() (same-tick rule), FULL ROW
sim/director.ts        wave table -> targets (seeded)
sim/world.ts           motion of targets and the raccoon state machine
sim/bot.ts             triggerBot (BotFn, levels 1-3)
```

`import { createTriggerSim, triggerBot } from '@/games/trigger-frenzy/sim'`,
`import { triggerFrenzyDef } from '@/games/trigger-frenzy/def'`.
There is no `index.ts` and no `scene/` yet.

## Using the sim from a scene

```ts
const sim = createTriggerSim({ players: n, settings: cfg.settings, seed: cfg.seed });
// MatchScene.fixedUpdate(inputs):  (inputs[i] = sim player i; bots: triggerBot(sim.state, i, level))
for (const e of sim.step(inputs)) handle(e);
if (sim.over) this.finishMatch(sim.placements());
```

* Sim player `i` is `MatchConfig.players[i]`. `Placement.playerIndex` is `i` too: the scene must map it
  to `PlayerSlot.index` before calling `finishMatch`.
* The first `step()` also returns the `level_start` event of level 1.
* `sim.over` turns true when the clear pause of the LAST level ends (`match_end` event). `state.cards`
  holds every score card, so the scene can show the last card while it plays the FINISH banner.
* After `over`, `step()` returns `[]` and changes nothing.
* The scene never writes state. Tests may (e.g. `state.directorOn = false`).

## Phases

`state.phase`: `intro` (75 ticks, "LEVEL n" card, crosshairs move, no firing) -> `play` -> `clear`
(100 ticks, no firing, cards already computed, `level_end` sent at its start) -> `card` (intermission,
420 ticks, any player's **Y** skips after 150) -> next level `intro`. The last level goes `clear` -> `over`.

`levelTick` counts play ticks, `timeLeft` the 75 s safety timer. `levelTicks[]` has the length of each
finished level. Ammo resets to 20 at every level start.

## Coordinates, lanes and scale

Everything is a **centre point** in 960x540 logical pixels (floats in the sim; round when drawing).
Three lanes. Art ships as three separate sprite sets, never scaled (AGENTS rule 8):

| lane | name | art scale | y band | disc r | critter r | disc spacing | bullseye pts |
|---|---|---|---|---|---|---|---|
| 0 | far | 0.5 | 100-230 | 12 | 13 | 46 | 50 |
| 1 | middle | 0.75 | 215-340 | 17 | 18 | 64 | 30 |
| 2 | near | 1.0 | 345-475 | 24 | 25 | 88 | 20 |

Hit radius is `thing.r`; a shot lands within `r + 5` (aim slop) of the centre. The hit test is a
circle, so draw art so that the visible target fills about `r`.
HUD cards sit in the four corners (y < 44 and y > 488). No target is ever placed there.

## State (`TriggerState`, all plain data)

* `players[i]`: `x,y` crosshair centre, `vx,vy`, `precise` (B held), `ammo` (0..30), `cooldown` (ticks to
  next shot), `hose` (ticks left), `empty` (ticks at 0 ammo; drip at 240), per-level `shots, hits,
  critterPoints, targetPoints, penalty (<=0), friendlyHits, fullRows`, `base` (total of finished levels)
  and `score` (live total, accuracy bonus lands at level end).
* `things[]` (`Thing`): `kind` (`disc gold critter drone friendly crate bucket hose`), `sub` (disc colour
  `red|blue|green|gold`, critter `duck|robot|pinata`, friendly `director|stunt|cat`, drone `clay`), `lane`,
  `x,y`, `r`, `phase`, `t` (ticks in phase), `age`, `hittable`, `anim` (0..1 rise/sink progress), `dir`,
  `flipped`, `rowId`. Drawing rules:
  * disc: `rise` (anim 0..1) -> `up` (face) -> optional `turn` (edge-on) -> `back` (grey back, NOT
    hittable) -> `turn` -> `up`; `hit` = knocked back; `sink` = leaving.
  * critter / bucket / hose: `rise` -> `up` -> `sink`; `hit`.
  * drone: `fly` along an arc (x,y given), `hit` = shatter.
  * friendly: `walk` (stunt double glides, its y bobs), `stun` = ouch pose for 50 ticks, immune.
  * crate: `swing` (hangs under the crane, y sways), `hit` = falls.
* `bandits[]` (`Bandit`): `stage` `queued | sneak | duck | hidden | pop | grab | flee | escape | done`.
  `sneak/duck/hidden`: far lane, `x` moves along `THEMES[theme].sneakY`. `pop`: 20 ticks jump to the
  counter slot (x,y already at the slot). `grab`: `reach` 0..1 = how close it is to grabbing, `hits` 0..3,
  `grabLeft` ticks. `flinch` > 0 for 12 ticks after a hit. `queued/done` are not on stage.
* `rows[]`: `{ id, rail, lane, discIds, size, cx, vx, open, ... }` (sliding rows move all their discs).
* `wave` (the scaled `WaveDef`), `theme` (current level), `banditsTotal/banditsChased`, `cards[level][player]`.

`LevelCard`: `critterPoints, targetPoints, friendlyPenalty (<=0), friendlyHits, shots, hits, accuracy,
accuracyBonus = round(hits/shots*500), levelTotal, runningTotal, fullRows, medal`.
Critter points = pop-up critters + raccoons. Target points = bullseyes, gold, drones, FULL ROW bonus.
Refills and the hose give no points. Friendly hits are shots but not hits (they lower accuracy).

## Events (`TriggerEvent`, `type` field)

`level_start, go, spawn, despawn, shot, dry, hit, miss, friendly_hit, row_complete, bandit_enter,
bandit_duck, bandit_pop, bandit_hit (stage 1..3), bandit_chased (players[]), ammo_stolen (amounts per
player), bandit_escape, bandit_return, refill (crate|bucket|drip), hose_start, hose_end, level_end
(cards), card_end, match_end`. `hit` carries `points` and `category` (`critter|target|none`) for the
score pop-up at `x,y`. Full definitions: `sim/types.ts`.

## Rules worth knowing

* **Crosshair.** Speed `v(m) = 45*min(1, m/0.15) + 835*m^2.2` px/s. Velocity eases toward the wanted
  velocity (3600 px/s^2 up, 8000 braking). B multiplies speed by 0.32. Digital input (keys, d-pad, or an
  exact +-1 / 0.7071 vector) ramps its magnitude from 0.28 to 1 over 30 ticks of hold, so a tap is a
  nudge and a hold is a sweep. Right stick adds to the left stick. Clamped to the screen.
* **Fire.** A or X. One press = one shot, 15 ticks between shots (4/s). A press made in the last 8 ticks of
  the cooldown is remembered. Hold repeats only while the hose is active (and then costs no ammo).
  Fire is resolved against the world as drawn (before this tick's movement).
* **Hit pick.** Nearest lane wins, then nearest centre, then lowest id. One target per shot.
* **Same-tick rule.** All shots of one tick see the same world. Two players on one target are both paid
  in full. On a raccoon every shot counts as a hit and pays the stage value of the start of the tick.
  Event order rotates with `tick % players`. A co-hit on the last disc of a row cancels FULL ROW.
* **Raccoon.** `sneak` (far lane, hit: +30, second hit +10, then it hides) -> `pop` at a counter slot ->
  `grab` for 240 ticks (3 hits: +20 +20 +60 chase it off) else it steals min(4, ammo) from every player,
  escapes and returns after 5-8 s with full health. A level ends when every bandit is chased off, or at 75 s.
* **Ammo.** Start 20, max 30, +10 crate, +5 bucket, +5 drip after 240 ticks at zero. Dry click when empty.
* **Fairness.** Spawn rate and caps grow with player count (rate 0.6 + 0.4n), +1 bandit from 3 players.
  Rails and spots are never double booked. No near-lane friendly spawns while a raccoon is at the counter.

## Draw order (depth, ARCHITECTURE section 7 numbering)

| depth | what |
|---|---|
| 0-9 | theme `far` and `mid` plates |
| 10-19 | `play` plate: rails, shelves, burrows, counter back |
| 20-29 | lane 0 objects (far discs, far critters, sneaking raccoon), y-sorted |
| 30-39 | lane 1 objects, crane and crate, drones |
| 40-49 | lane 2 objects, raccoon at the counter, near friendlies |
| 50-54 | counter front (hides the raccoon's feet), launchers |
| 55-59 | paint splats of misses and hits (fade 2 s) |
| 60-69 | FX: bursts, score pop-ups, FULL ROW banner |
| 70-79 | crosshairs (72) and player tags |
| 80-89 | HUD cards (corners) |
| 90+ | level card, intro, pause |

Friendlies draw in the depth band of their `lane`, above targets of the same lane.

## Decisions beyond the docs (for DECISIONS.md)

* Same-tick hits are both paid in full (no race, no loser). Rejected: first-come order, split points.
* Digital keys use a hold-time ramp instead of a magnitude. Rejected: constant top speed (no fine aim).
* Friendly hits count as shots but not hits for accuracy. Hose shots count as shots.
* Solo medal thresholds are tuned from bot soak runs, not from humans yet (`TUNING.medals`).
* Sneak hits: +30 first, +10 second, then the raccoon hides (stops farming). The raccoon keeps full health
  when it comes back.
* Match always plays levels 1..N of the 7-level table in order (3 levels = the easy ones).


## Ladder (Update 2)

* `settings.startLevel` (1-based) + `settings.levels` pick the plan (`levelsToPlay`). The sim computes it itself from
  `def.ladder`; it never touches storage. The scene calls `progress.recordFinished` on a `cleared` level end only.
* Theme setting `level` (default, "By level") uses the ladder level's `location`; any other value keeps one place.
* Levels 1-2 have no raccoons and end when `state.goal` targets are popped (`state.goalDone`, shared by all players,
  goal scaled by player count) or when the 50 s timer runs out. From level 3 the raccoons decide, as before.
* `LevelCard.level`, `state.ladderLevel` and the `level_start` event carry the ladder number; `state.levelIndex` is the position in the match.
* Medals are per ladder level (`TUNING.medals`, 15 rows from bot soak runs).
