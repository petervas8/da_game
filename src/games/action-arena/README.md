# Action Arena — combat engine (pure sim)

The platform fighter of Action Arcade. This folder holds the **rules only**: a pure, deterministic
simulation with no Phaser, no DOM, no `Math.random`, no `Date.now`. The scene (added later in
`scene/`) renders `sim.state` and reacts to the events `step()` returns.

| Path | What |
|---|---|
| `def.ts` | `actionArenaDef: MinigameDef` (settings, controls, rules text) |
| `sim/arenaSim.ts` | `createArenaSim`, `resolveSettings`, `hashState` |
| `sim/types.ts` | every data shape: kits, moves, arenas, state, events |
| `sim/constants.ts` | engine tuning shared by all kits (buffers, shield, knockback, items) |
| `sim/fighter.ts` | fighter state machine, move phases, movement physics |
| `sim/combat.ts` | hit resolution, knockback, hit-stun, shields, armour, counters, grabs, clashes |
| `sim/entities.ts` | projectiles, lobbed bombs, waves, boomerangs, traps, blasts, reflect, walls |
| `sim/physics.ts` | swept AABB movement (no tunnelling) |
| `sim/stage.ts` | moving and crumbling platforms |
| `sim/items.ts`, `sim/hazards.ts` | crane items, the arena hazard |
| `sim/match.ts` | KOs, respawn, elimination, time limit, sudden death, placements |
| `sim/bot.ts` | `arenaBot: BotFn<ArenaState>`, levels 1-3 |
| `sim/motion.ts` | motion input parser (`bf`, `db`, `df`), numpad directions relative to facing |
| `sim/finisher.ts` | Health-mode finisher window and gag timing |
| `kits/templates.ts` | one template per move tag; `buildKit` (v1 spec, converted by `deriveV2`) |
| `kits/v2.ts` | kit schema v2: `buildKitV2`, `deriveV2`, shared normals, throw, supers, default weapon / finisher, abilities |
| `kits/<id>.ts`, `kits/index.ts` | all 23 hero kits plus `default`, and the registry (`getKit`, unknown ids → `default`; `kitMoveNames(id)` five move names for menus; `kitMoveList(id)` the full move list for pause / training) |
| `data/arenas.ts` | `rooftop`, `temple`, `jungle`, `server`, `wedding` and the four story stages `doomas_manor`, `nostromop`, `incontinental`, `thunderdump` (`ARENA_IDS`) |
| `data/ladder.ts` | the 10-level ladder (`ARENA_LADDER`): stage, hazard on/off, items, hazard tempo per level |
| `KIT_AUTHORING.md` | how to write a kit, balance budget, checklist |
| `ART_NEEDS.md` | every sprite and FX the scene needs |

## Fight engine v2 (ARENA_V2)

| Input | Action |
|---|---|
| Stick | walk (back walk is slower), **Up** jump, Up again double jump, Up with no jumps left = recovery; **Down** crouch / fast fall, Down twice = drop through a thin platform |
| X / Y / A / B | punch / heavy punch / kick / heavy kick; crouching and air versions; forward + Y = signature overhead, back + B = roundhouse |
| R2 (hold) | block (crouch to block lows; jump-ins are overheads). Block + left/right = roll; in the air = air dodge |
| L1 | throw (beats block; hold back to throw backwards); when grabbed, L1 within 14 ticks breaks it; also picks up / throws items |
| R1 | weapon (ammo, refills over time). With **Easy specials** on: forward / back / down + R1 = special 1 / 2 / 3 |
| motion + button | specials: `bf`, `db`, `df` + the kit's button (always on) |
| L2 | super when the meter is full (freeze frame, invulnerable start); at "FINISH 'EM!" also the finisher |

- Fighters face the nearest rival on the ground. Normals have cancel windows: the next string step,
  a special on contact, or the super on contact. Combo damage scales from the third hit (min 40%);
  after 5 airborne hits in one combo the victim cannot be hit until they land.
- **Health** (internal value `deathmatch`) is the default mode: 150 HP (100/150/200), falling costs
  25 HP plus 2 s protection. Damage taken scales with weight (light x1.12, heavy x0.86). When the last
  rival hits 0 HP over the stage, "FINISH 'EM!" runs for 3 s: the finisher motion + button (or L2)
  plays the kit's comic gag. Missing it just ends the match. A full-HP winner gets "No Scratch!".
- Blocking never runs out. Normals do no chip; specials, shots and supers chip 20% and chip can never
  finish anyone. The signature overhead crushes a guard (short stun).
- Super meter fills from damage dealt (x1) and taken (x0.6), never from a super's own hits.

### Training hook

`createArenaSim({ ..., rules })` and `sim.rules` (the same object as `state.rules`, change fields
between steps): `refillHealth[i]` (HP / damage refill once a combo is over), `meterFull[i]`,
`infiniteAmmo[i]`, `noFinisher`. All default off. The training-mode scene owns the UI.

### Training mode and move list

Mode "Training" (match settings) starts a normal match scene with `settings.mode === 'training'`; the sim
runs as Health with no clock, items or hazards and `rules.noFinisher`. Code: `training/` (pure: `dummy.ts`
dummy modes, `inputLog.ts` input display + combo counter data, `moveList.ts` move list from kit data,
`boxes.ts` hitbox overlay, `settings.ts` toggles -> `sim.rules`) and `scene/TrainingHud.ts`,
`scene/TrainingPanels.ts` (move list, hero picker). The pause menu rows come from `MatchScene.pauseItems()`.
A normal match's pause menu also has "Move list". Reset / switch hero rebuild the sim and its views.

## Using the sim

```ts
import { createArenaSim, arenaBot } from '@/games/action-arena/sim';

const sim = createArenaSim({
  players: cfg.players.map((p) => ({ kitId: p.characterId /* or CharacterDef.arenaKitId */, slotIndex: p.index })),
  settings: cfg.settings,          // ids from def.ts: mode, lives, health, timeLimit, arena, items, hazards
  seed: cfg.seed,
});
// every fixed tick (SIM_DT):
const inputs = players.map((p, i) => (p.isBot ? arenaBot(sim.state, i, p.botLevel) : input.frame(p.deviceId)));
const events = sim.step(inputs);
if (sim.over) finish(sim.placements());   // playerIndex is the slotIndex you passed in
```

- `sim.kits[i]` is the `KitDef` of sim player `i` (stats, move names, entity sprites).
- `resolveSettings` accepts the raw settings record and fills defaults; `'random'` arena is picked from
  the seed, so `state.arenaId` / `state.settings.arena` tell the scene which arena to draw.
- `entranceTicks` (default 30) is the pose before fighters can act. The scene's own 3-2-1-GO comes
  before the first `step()`.
- `hashState(state)` is an FNV hash of the whole state, for replays and tests.
- The bot keeps its private memory in a `WeakMap` keyed by the state object, so it needs no setup.

## Coordinates and units

- Pixels and ticks (60 per second). Screen is 960x540, origin top-left, **+y is down**.
- Action Arena uses a **fixed 1.0 camera**. Every platform top, spawn and respawn point is inside the
  view (a test enforces it). Blast zones are at least 100 px outside the frame; show off-screen heroes
  with the shared edge arrow.
- A fighter's `(x, y)` is the **centre of its feet**. Its hurtbox is `x ± width/2`, `y - height .. y`
  (`kits[i].stats.width/height`, half height during low-profile moves and knockdown). Draw the 96x96
  character cell with its feet anchor `(48, 88)` at `(round(x), round(y))`.
- Entities and items store their **centre** `(x, y)` and size `w, h`.
- Platforms store their top-left `x, y` and `w, h`. Thin platforms are stand-on-top only.
- Move data is authored **facing right**; the engine mirrors boxes for `facing: -1`. Angles are in
  "facing space": 0 forward, 90 up.

## State (`ArenaState`)

| Field | Meaning |
|---|---|
| `tick`, `phase`, `phaseT` | `phase`: `entrance` → `playing` → (`suddenDeathIntro` → `suddenDeath`) → `over` |
| `timeLeft` | ticks left, `-1` when there is no time limit |
| `settings`, `arenaId` | resolved settings |
| `stage.platforms[]` | `PlatformState`: `x, y, w, h, kind, active, crumble ('' / idle / shake / gone), sprite`. Pillars made by moves appear here too (`entity >= 0`) |
| `stage.blast` | blast-zone rectangle |
| `fighters[]` | see below |
| `entities[]` | `EntityState`: `kind, sprite, x, y, w, h, vx, vy, facing, owner, age, life, scale` |
| `items[]` | `ItemState`: `kind (burger/bomb/drink/bubble), x, y, heldBy, thrownBy, fuse` |
| `crane` | `active, x, y, targetX, kind`: draw the crane carrying `kind` along the top rail while `active` |
| `hazard` | `HazardState` or `null`: `phase (idle/warn/active), x, y, w, h, rot, variant, sprite` |
| `winner`, `endReason` | set when `phase === 'over'` (`winner -1` = nobody) |

### Fighter (`FighterState`), the fields a scene needs

| Field | Use |
|---|---|
| `x, y, facing` | position (feet) and facing; draw with `flipX = facing < 0` |
| `anim`, `animFrame` | animation name from `CHARACTER_ANIMS` and, for `attack`/`special`, the pose (0 wind-up, 1 release). Use the frame hint instead of the animation clock during moves |
| `act`, `actT` | detailed state (see table below) |
| `moveId`, `phaseIdx`, `phaseT`, `chargeLevel` | current move; `chargeLevel` 1-3 while charging the Heavy (glow per level) |
| `flashT` | > 0: draw the white hit-flash |
| `blink`, `invulnT` | respawn / get-up protection: blink the sprite while `blink` |
| `hitstop` | > 0: frozen; shake the victim sprite by 1 px |
| `damage` (Knockout) / `hp`, `maxHp` (Health), `lives` | HUD |
| `pose` | exact v2 frame for this tick (`crouch_0`, `kick_1`, `uppercut_0`...) or `''`; resolve it with `characterFrame` (combat frames are optional per hero) |
| `crouching`, `shieldStun` | block: crouching guard, block-stun ticks left |
| `meter` (0..`SUPER_MAX`), `ammo`, `comboOut` | HUD super meter, ammo pips, the attacker's live combo count |
| `armorT`, `bubble`, `drinkT` | armour glow, Bubble item ring, Energy Drink sparkle |
| `status.{slow,freeze,burn,root,slip,silence,stun}` | ticks left; small icon over the head, ice tint for freeze, flames for burn |
| `heldItem` | id of the held Prop Bomb (`-1` none) |
| `eliminated`, `stats` | results: `kos, falls, damageDealt, damageTaken, longestCombo, selfDestructs` |

### Which animation per state

`anim` is already chosen by the engine. For reference:

| `act` | `anim` |
|---|---|
| `idle`, `land`, `respawn` | `idle` (respawn: on a hover platform, blinking) |
| `run` | `run` |
| `air` | `jump` while rising, `fall` while falling |
| `attack` | per move phase (`attack`, `special`, `action`, `guard`, `jump`, `fall`, `hurt`) |
| `shield` (block), `roll`, `airdodge`, `getup` | `guard` (crouch block: pose `crouch_0`; roll / air dodge: motion trail and 50% alpha during i-frames) |
| `crouch` | `guard` with pose `crouch_0` |
| `dazed` (finisher window loser) | `hurt` with dazed stars |
| `finisher` (winner during the gag) | `victory`; the gag steps force exact frames |
| `hitstun`, `tumble`, `stunned`, `grabbed`, `shieldbreak` | `hurt` (tumble: spin is allowed as FX; shield break: dizzy stars) |
| `knockdown`, `ko`, `out` | `ko` |
| `entrance` | `victory` on the ground, `fall` in the air |
| winner after `over` | `victory` |

## Events (`ArenaEvent`, field `type`)

| Event | Scene reaction |
|---|---|
| `hit` | spark at `(x, y)` sized by `strength` (light/medium/heavy), hit-stop is in the state; shake on `heavy`; `armored: true` = small clank, no flinch; `combo` for a combo counter |
| `block` | blocked hit: clank at `(x, y)`; `chip` taken, `crouching` |
| `guardCrush` | the signature crushed a guard: glass burst + dizzy stars |
| `throwBreak` | a throw was broken: clash spark |
| `string` | a combo string continued (`name`, `step`) |
| `super` | super started: freeze `ticks`, cut-in with portrait and `name` |
| `meterFull`, `weaponEmpty` | "SUPER READY" / empty click |
| `finishWindow`, `finisher`, `finisherStep`, `finisherMissed`, `noScratch` | "FINISH 'EM!" banner for `ticks`; gag start (`name`, `caption` i18n key); gag step `step` (frames, prop, FX from `kit.finisher.steps`); window missed; full-HP winner |
| `clash` | two equal attacks cancelled: clash spark at `(x, y)` |
| `counter` | counter flash on `player` (bespoke FX via the move's cue) |
| `reflect` | reflect flash at `(x, y)` |
| `bubblePop` | Bubble item pops |
| `status` | status icon / tint starts (`kind`, `ticks`) |
| `grab` | grab grip FX |
| `ko` | KO burst at the screen edge (`dir`, `x`, `y` are clamped to the screen); `by` gets credit; `livesLeft` |
| `eliminated` | out of the match; `place` |
| `respawn` | respawn platform appears at `(x, y)` |
| `move` | a special, weapon, super, recovery, throw or signature started (`move` id, `name`, `slot` = the move kind) |
| `cue` | phase cue: `sfx`, `fx` (generic: `quake`, `blast`, `armor_on`, `counter`), `cue` (bespoke hero FX key such as `tux_kernel_panic`) |
| `voice` | play a voice line for `player`, `event` is a `VoiceEvent` (attack, special, hurt, ko, nearmiss, pickup, victory, surprise, grunt, laugh, taunt, battlecry) |
| `motion` | dust and whoosh: `jump`, `doubleJump`, `land`, `roll`, `airDodge`, `getup`, `knockdown`, `drop` |
| `entitySpawn`, `entityEnd` | create / destroy the sprite for entity `id` (`reason`: life, hit, shield, wall, ground, caught, clash, blast) |
| `trapPlaced`, `trapTriggered` | trap set / sprung (`effect`: mine, slip, burn, cloud, wall, beacon, roller, platform) |
| `craneStart`, `itemSpawn`, `itemPickup`, `itemThrow`, `itemExplode`, `itemExpire` | crane and items |
| `hazardWarning`, `hazardActive`, `hazardEnd` | show the warning (door glow, blimp shadow, warning line) for `ticks`, then the hazard |
| `platform` | crumbling platform `shake` / `gone` / `back` |
| `countdown`, `timeWarning`, `suddenDeath` | announcer: last 5 s, 60/30/10 s left, sudden death banner + 3-2-1 (`n: 0` = GO) |
| `nearMiss` | a strong hit whiffed within 14 px: `victim` voice "nearmiss" (also sent as `voice`) |
| `matchEnd` | GAME banner; `reason`: last-standing, time, sudden-death, finisher (show the gag caption) |

## Where visuals come from

- Fighters: character atlas `<kitId>` (18 frames), chosen by `anim` / `animFrame` / `facing`.
- Entities: frame `entity.sprite` in the `arena_sprites` atlas (`arena_proj_*`, `arena_trap_*`,
  `arena_wave_*`, `arena_fx_*`). Mirror with `facing`. Spinning things (chicken, bouquet, chair,
  boulder) use their spin frames, not sprite rotation (ART_BIBLE 2); `hazard.rot` and `entity.age` pick
  the frame. Beacons grow: switch to the larger beacon frame by `scale`, never scale by a fraction.
- Items: `arena_item_<kind>`. Hazard: `hazard.sprite`. Platforms: `platform.sprite`.
- The `arena_` prefix keeps these apart from the shared core textures, which use `aa_`.
- Generic FX by name from `cue.fx` and the event table above; bespoke hero FX by `cue.cue`.
- Use `src/core/fx` for shake and flashes so the accessibility switches apply.

Full list with sizes: `ART_NEEDS.md`.

## Rules in short (choices beyond GAME_DESIGN 6; v2 rules above win where they differ)

- **Knockback** (Knockout): `kb = (base + growth * % / 100) * 200 / (weight + 100)`, using the
  percent after the hit. Launch speed = `kb * 0.195` px/tick, decaying by 0.42 px/tick² (2.5x on the
  ground). Hit-stun = `0.4 * kb` capped at 45, then multiplied by `1 - 0.14 * (combo - 1)` (min 0.35).
  The same move landing a third time in one combo gets only 25% hit-stun, so nothing loops.
- **Deathmatch** uses the same formula at a fixed 60%. Falling out costs 25 HP; at 0 HP you are out.
- **DI** bends the launch up to 12 degrees toward the stick. kb ≥ 55 is a tumble that ends in a
  knockdown; getting up gives 20 invulnerable ticks.
- **Heavy**: hold X 12 ticks; charge levels at 18 and 36 charge ticks (x1.25 / x1.5 damage); always
  breaks shields.
- **Shield**: 60 HP, drains while held, regenerates when down; break = 110-tick stun.
  Roll and air dodge have i-frames (3-17 and 2-16). Projectiles die on shields.
- **Status effects** are capped (`STATUS_CAPS`); freeze/stun/slip chain at most twice before the victim
  can act again.
- **Recovery** (the up special) is once per airtime and refreshes on landing *or when hit*, so a
  juggled hero can always come back. Side specials that move you are once per airtime too.
- **KO credit** goes to the last hitter within 10 s, otherwise it is a self-destruct.
- **Time-up**: most lives then least damage (Knockout) / most HP (Deathmatch). Leaders who tie go to
  Sudden Death at 300% / 1 HP; it ends by a hard cap after 60 s (most damage dealt wins).
- **Placements**: by elimination order; same-tick eliminations by KOs, then damage dealt. `score` is
  KOs, `detail` is "N KOs · D dmg".
- **Clash**: two melee hits within 4 damage of each other that overlap cancel with a clash spark.

## Adding a kit

1. Create `kits/<heroId>.ts` and export `buildKitV2({...})` (see `KIT_AUTHORING.md`; the pilots
   `mcpain`, `slayclaus`, `wuhoo` are full examples).
2. Register it in `KITS` in `kits/index.ts`.
3. Run `npx vitest run tests/unit/action-arena`. `kits.test.ts` checks the moves, the frame-data and
   damage budget, the wind-up rule and cooldowns; `winRates.test.ts` checks the win rates against a reference set; `botSpecials.test.ts` checks the CPU uses all your specials.
4. Add new sprites to `ART_NEEDS.md`.

## The ladder (UPDATE_2)

A match is one stage, so a ladder level is **a stage + whether its hazard runs + how many items drop +
how often the hazard comes** (`hazardTempo`, 1 = normal, 0.7 = a third more often). Level 1 is a plain
rooftop with nothing else; hazards arrive on level 4; the last level is the Server Room with a faster
laser and a lot of items. The sim reads the level from settings: `arena: 'by_level'` plus
`startLevel` (1-based, `startLevelFrom`). `resolveSettings` writes `ladderLevel`, `ladderId` and
`hazardTempo` into `state.settings`; the scene shows the level card from them and calls
`progress.recordFinished` when a match with a human ends (never on quit). Items and Hazards settings
also have **By level** (default): they follow the ladder level, and fall back to Low / On when the arena
was picked by hand. A missing `arena` key is still the old 'random' (tests, tools).

## Story stages (UPDATE_2 section 2)

| Stage | Signature | Hazard |
|---|---|---|
| `doomas_manor` | two staircases and a dumbwaiter lift that rides up to a chandelier | the goat charges across the hall at floor level (`roller`); the stairs are out of its way |
| `nostromop` | the loader's cargo cage rides sideways across the bay | steam jets burst from one of three floor grilles (new hazard kind `jet`) |
| `incontinental` | two winch chandeliers trade places (one rises while the other sinks) | a gold coin shower from a ceiling corner (`volley` with downward angles) |
| `thunderdump` | a trailer flatbed drives back and forth over the deck | the concert truck barrels through at floor height (`mover`); the ledges are above it |

Art: backdrops from `public/assets/env/<place>/`, platforms `arena_<place>_*.png`, goat / truck / steam
pipe from the `story_<place>` props atlas through `STORY_FRAMES` in `assets.ts`. Coins and steam are drawn
in code. Status: `ART_STATUS.md`.

## Adding an arena

Add an `ArenaDef` to `data/arenas.ts` and to `ARENAS`, and add its choice to the `arena` setting in
`def.ts`. Moving lifts use `motion: { kind: 'path' }`, chandeliers `motion: { kind: 'swing' }`,
laser sweeps a `mover` hazard, the swinging log a `swing` hazard, the cork volley a `volley` hazard,
steam a `jet` hazard (a fixed column over one of its `vents`).
`arenas.test.ts` checks it fits the 960x540 view.

## Bot

`arenaBot(state, player, level)` plays through normal inputs only. It perceives enemy attacks with a
reaction delay (28 / 16 / 9 ticks plus jitter for levels 1 / 2 / 3), decides every few ticks, spaces,
dials combo strings, crouch pokes, sweeps and uppercuts, uses the signature on stunned foes and
crouching blockers, picks specials by what they are for (`kit.botUse`: approach, zone, punish, close,
antiair, defend), fires its weapon when it has ammo, blocks (crouch-blocks lows) or rolls on reaction,
throws blockers, breaks throws, supers when the meter is full, does the finisher (level 1 with L2,
levels 2-3 with the motion), avoids the hazard, picks up and throws items, gets out from under the
stage, and recovers with double jump, the recovery move and air dodge. Level 1 uses Easy specials
when the setting is on; levels 2-3 always input motions. Level 2 and 3 use DI and avoid walking off edges.

## Tests

`tests/unit/action-arena/`: `physics`, `input` (v2 buttons, strings, motions, Easy specials, buffers),
`templates` (every move tag), `combat` (knockback, hit-stun, block rules, guard crush, chip, dodges, clashes),
`v2systems` (motion parser, strings, scaling, juggle limit, throws and breaks, ammo, abilities, meter
and super, finisher, training hook), `modes` (Knockout, Deathmatch, time-up,
sudden death), `items-hazards`, `arenas`, `kits` (budget and roster rules), `determinism`
(6000-tick hashes), `botSoak` (full bot matches stay sane and end), `botSpecials` (the CPU fires every special, weapon and recovery of every kit; blocks, throws, supers and finishes),
`winRates` (Health mode; reference-set balance by default; the full matrix with `ARENA_FULL_MATRIX=1`),
`newArenas` (jungle, server, wedding hazards), `ladder` (ladder data and level resolution), `storyStages` (the four story stages: layout, reachability, every hazard and moving platform), `ladderSoak` (CPUs play every ladder level).
`fixtureKits.ts` holds test-only kits for the templates no shipped hero uses yet.
