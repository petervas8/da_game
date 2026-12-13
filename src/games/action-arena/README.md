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
| `kits/templates.ts` | one template per move tag; `buildKit` |
| `kits/<id>.ts`, `kits/index.ts` | all 20 hero kits plus `default`, and the registry (`getKit`, unknown ids → `default`; `kitMoveNames(id)` gives the five move names for menus) |
| `data/arenas.ts` | `rooftop`, `temple`, `jungle`, `server`, `wedding` (`ARENA_IDS`) |
| `KIT_AUTHORING.md` | how to write a kit, balance budget, checklist |
| `ART_NEEDS.md` | every sprite and FX the scene needs |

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
| `damage` (Knockout) / `hp`, `maxHp` (Deathmatch), `lives` | HUD |
| `shieldHp` | 0..`SHIELD_MAX`; draw the shield bubble while `act === 'shield'` with radius `lerp(SHIELD_RADIUS_MIN, SHIELD_RADIUS_MAX, shieldHp / SHIELD_MAX)` |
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
| `shield`, `roll`, `airdodge`, `getup` | `guard` (roll / air dodge: add a motion trail and 50% alpha during i-frames) |
| `hitstun`, `tumble`, `stunned`, `grabbed`, `shieldbreak` | `hurt` (tumble: spin is allowed as FX; shield break: dizzy stars) |
| `knockdown`, `ko`, `out` | `ko` |
| `entrance` | `victory` on the ground, `fall` in the air |
| winner after `over` | `victory` |

## Events (`ArenaEvent`, field `type`)

| Event | Scene reaction |
|---|---|
| `hit` | spark at `(x, y)` sized by `strength` (light/medium/heavy), hit-stop is in the state; shake on `heavy`; `armored: true` = small clank, no flinch; `combo` for a combo counter |
| `shieldHit`, `shieldBreak` | shield spark / glass burst + dizzy stars |
| `clash` | two equal attacks cancelled: clash spark at `(x, y)` |
| `counter` | counter flash on `player` (bespoke FX via the move's cue) |
| `reflect` | reflect flash at `(x, y)` |
| `bubblePop` | Bubble item pops |
| `status` | status icon / tint starts (`kind`, `ticks`) |
| `grab` | grab grip FX |
| `ko` | KO burst at the screen edge (`dir`, `x`, `y` are clamped to the screen); `by` gets credit; `livesLeft` |
| `eliminated` | out of the match; `place` |
| `respawn` | respawn platform appears at `(x, y)` |
| `move` | a Heavy or special started (`name`, `slot`) |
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
| `matchEnd` | FINISH banner; `reason`: last-standing, time, sudden-death |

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

## Rules in short (choices beyond GAME_DESIGN 6)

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

1. Create `kits/<heroId>.ts` and export `buildKit({...})` using the templates (see `KIT_AUTHORING.md`).
2. Register it in `KITS` in `kits/index.ts`.
3. Run `npx vitest run tests/unit/action-arena`. `kits.test.ts` checks the moves, the frame-data and
   damage budget, the wind-up rule and cooldowns; `winRates.test.ts` checks the win rates against a reference set; `botSpecials.test.ts` checks the CPU uses all your specials.
4. Add new sprites to `ART_NEEDS.md`.

## Adding an arena

Add an `ArenaDef` to `data/arenas.ts` and to `ARENAS`, and add its choice to the `arena` setting in
`def.ts`. Moving lifts use `motion: { kind: 'path' }`, chandeliers `motion: { kind: 'swing' }`,
laser sweeps a `mover` hazard, the swinging log a `swing` hazard, the cork volley a `volley` hazard.
`arenas.test.ts` checks it fits the 960x540 view.

## Bot

`arenaBot(state, player, level)` plays through normal inputs only. It perceives enemy attacks with a
reaction delay (28 / 16 / 9 ticks plus jitter for levels 1 / 2 / 3), decides every few ticks, spaces,
uses jab strings, charges Heavies on shields and stunned foes, picks specials by what they are for
(`kit.botUse`: approach, zone, punish, close, antiair, defend) and by range (`kit.botHints`), shields or rolls on reaction, uses counters as reactions, avoids the hazard, picks up
and throws items, and recovers with double jump, up special and air dodge. Level 2 and 3 use DI and
avoid walking off edges.

## Tests

`tests/unit/action-arena/`: `physics`, `input` (buffers, coyote time), `templates` (every move tag),
`combat` (knockback, hit-stun, shields, dodges, clashes), `modes` (Knockout, Deathmatch, time-up,
sudden death), `items-hazards`, `arenas`, `kits` (budget and roster rules), `determinism`
(6000-tick hashes), `botSoak` (full bot matches stay sane and end), `botSpecials` (the CPU fires every special of every kit),
`winRates` (reference-set balance by default; the full 21x21 matrix with `ARENA_FULL_MATRIX=1`),
`newArenas` (jungle, server, wedding hazards).
`fixtureKits.ts` holds test-only kits for the templates no shipped hero uses yet.
