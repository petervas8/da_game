# How to write an Action Arena kit (schema v2)

A kit is **pure data**. You never write engine code for a hero. You write one `KitV2Spec` in
`kits/<hero>.ts` and call `buildKitV2(spec)` from `kits/v2.ts`. Moves come from the templates in
`kits/templates.ts`, which turn a few readable numbers into `MoveDef` / `EntityDef` data.
Units are pixels and ticks (60 per second). All boxes are authored **facing right**, relative to the
fighter's feet; `y` negative is up.

The three pilots are full, commented examples. Copy one:
`kits/mcpain.ts` (all-rounder), `kits/slayclaus.ts` (heavy, armour), `kits/wuhoo.ts` (light, zoner).

Heroes nobody has rewritten yet still have a v1 file (`buildKit({...})`). `buildKit` converts it
automatically with `deriveV2` (see "Derived kits" below). Rewriting a hero = replacing `buildKit` with
`buildKitV2` and filling in the fields below.

## What every v2 kit has

| Field | Input (player) | What to write |
|---|---|---|
| `normals` | X, Y, A, B standing / crouching / in the air, f+Y, b+B | `{ power, reach, lag, names? }`. The 13 shared normals scaled by weight class; `names` renames any slot (`hp: 'Tired Cross'`) |
| `signature` | forward + Y | a `HeavySpec` (old Heavy numbers): slow overhead, crushes a guard |
| `strings` | e.g. X, X, Y | 2-3 `{ name, buttons, ender? }`. Steps use the standing normals; `ender` makes the last step its own strike |
| `specials` | motion + button, or direction + R1 (Easy) | exactly 3: `{ built, motion, button, easy, botUse }` |
| `recovery` | Up in the air with no jumps left | `rec({...})` — the hero's one recovery |
| `weapon` | R1 (no direction) | `{ built, ammo, refill, botUse? }`: usually `proj()`; `refill` = ticks per shot |
| `ability` | passive | `{ type, name, value? }` (table below) |
| `super` | L2 with a full meter | any `Built`; `superRush()` or `superBarrage()` are ready-made |
| `finisher` | at "FINISH 'EM!": motion + button, or L2 | `{ name, motion, button, caption, steps }` (below) |
| `throwName` | L1 | flavour name of the shared throw |

Move ids in the built kit: normals by slot (`lp`, `cr_hk`, `j_hp`...), `f_hp` (signature), `throw`,
`throw_f`, `throw_b`, `str1`.. (string enders), `sp1`..`sp3`, `rec`, `weapon`, `super`. Entities and
extra moves are prefixed with the move id (`sp1_arena_proj_chi`), so names never collide.

### Normal slots

| Slot | Input | Notes |
|---|---|---|
| `lp` `hp` `lk` `hk` | X / Y / A / B | `hp`, `hk` slower and stronger |
| `cr_lp` `cr_lk` | Down + X / A | `cr_lk` hits **low** |
| `cr_hp` | Down + Y | uppercut, launches |
| `cr_hk` | Down + B | sweep: low, knockdown |
| `j_lp` `j_hp` `j_lk` `j_hk` | in the air | hit **overhead** (beat a crouching block) |
| `f_hp` | forward + Y | the signature |
| `b_hk` | back + B | roundhouse |

### Motions and buttons

Motions are relative to facing and only two directions long: `bf` (back, forward), `db` (down,
back), `df` (down, forward). Button: `'p'` (X or Y), `'k'` (A or B), `'any'`, or one exact button
(`'lp'`, `'hp'`, `'lk'`, `'hk'`). The three specials need **different** motion+button pairs and must
use the Easy directions `f`, `b`, `d` once each (Easy = that direction + R1, setting "Easy specials").

`botUse` tells the CPU what a special is for: `approach`, `zone`, `close`, `punish`, `defend`, `antiair`.

### Abilities (data; the engine only reads the numbers)

| `type` | `value` (default) | Effect |
|---|---|---|
| `none` | | nothing |
| `tripleJump` | 1 | extra air jumps |
| `wallJump` | | cling to and jump off walls |
| `glide` | 2.2 | max fall speed while holding Up with no jumps left |
| `airDash` | 1.7 | air dodge distance multiplier |
| `heavyArmor` | 9 | hits up to this damage do not interrupt the wind-up of hp, hk, b_hk, f_hp, cr_hp |
| `meterGain` | 1.3 | super meter multiplier |
| `extraAmmo` | 1.5 | bigger clip and faster refill |
| `regen` | 1 | HP per second after 3 s without a hit (Health mode, up to 60%) |
| `lightLanding` | 0.4 | landing lag multiplier |

### Finisher (comic, no gore)

`steps` play in order, each `{ ticks, winner?, loser?, prop?, propAt?, fx?, sfx?, shake? }`:
`winner` / `loser` are hero frames (`'victory_0'`, `'hurt_0'`, `'ko_0'`, `'throw_0'`... or `'hidden'`),
`prop` is a sprite drawn at `propAt` (`'loser'`, `'winner'`, `'above'` the loser), `fx` is a burst
preset (`dust`, `confetti`, `smoke`, `explosion`, `sparkle`...). Keep the whole gag 1-5 s.
`caption` is an i18n key `arena.gag.<hero>`; add its text to `src/games/action-arena/strings.ts`
(under `gag.<hero>`). Our own words only. Never use another fighting game's names or catchphrases.
Code-drawn props exist for `arena_prop_anvil`, `arena_prop_sack`, `arena_prop_elevator`,
`arena_prop_party_hat`; new props need a row in `ART_NEEDS.md` (a stand-in box shows until drawn).

### Combat frames

Phases may set `pose` (`'kick_0'`, `'kick_1'`, `'low_0'`, `'uppercut_0'`, `'crouch_0'`, `'throw_0'`).
These frames are optional per hero: the scene falls back to the closest base frame until they are
drawn, so set them freely.

### Derived kits (v1 heroes until rewritten)

`deriveV2` maps a v1 kit like this: neutral special → special 1 (`bf` + punch, Easy forward), down
special → special 2 (`db` + kick, Easy back), side special → special 3 (`df` + kick, Easy down), up
special → recovery, Heavy → signature, plus two generic strings ("One-Two-Three" X X Y, "Kick Combo"
A B), the default weapon (Sidearm, 6 shots), no ability, the "Big Finale" super and the default
"Curtain Call" finisher (`arena.gag.default`). A derived special that fires shots gets a cooldown of
at least 9 ticks per point of shot damage (`ZONING_CD_PER_DAMAGE`): in Health mode cheap shots plus
the weapon won every match.

## Templates (one per tag)

| Tag | Template | Key numbers |
|---|---|---|
| `proj` | `proj()` | sprite, size, `speed` (≤ 10), `life`, `shots` + `interval`, `gravity`, `pierce`, `maxPerOwner`, optional `explode` |
| `arc` | `arc()` | `vel`, `gravity`, `fuse`; `blast` on contact/landing/fuse; optional `linger` trap (stink cloud) |
| `dash` | `dash()` | `ticks`, `speed`, `vy`, `hit`/`box`, `armor`, `low` (ducks shots), `finisher`, `trail` trap |
| `slam` | `slam()` | `impact` + `impactBox`, `wave` (travels along the floor, stops at edges), `both` directions |
| `armor` | `armor()` | `ticks` of super armour, `power` = max damage per hit that causes no flinch |
| `counter` | `counter()` | `window`, `whiff` (long, so a read counter is punished), `teleport: 'behind'`, `retaliation` |
| `trap` | `trap()` | `effect` (mine, slip, burn, cloud, wall, beacon, roller), `life`, `delay` (arming), `vel` (rolling), `explode`, `growth`, `blocksProjectiles` |
| `grab` | `grab()` | `reachBox`, `active`, `whiff`, `hold`, `throwHit` — beats shields |
| `cone` | `cone()` | `ticks`, `box`, `damage` per tick, `rehit`, `push`, `status` (freeze, burn, stun, slow) |
| `tele` | `tele()` | `dist`, `dy`, `delay` (hit lands late along the path), `behindTarget` |
| `boom` | `boom()` | `speed`, `outTicks`, `returnSpeed` — hits going out and coming back |
| `pull` | `pull()` | `radius`, `strength`, then a `blast` |
| `reflect` | `reflect()` | `ticks`, `box`, `speedMul`; optional spin `hit` |
| `rec` | `rec()` | `style`: `burst`, `tether` (to the nearest ledge, `fallback` if none), `glide`, `thrust` (steerable), `pillar` (leaves a platform) |

Two tags on one move (`dash` + `armor`, `dash` + `trap`) = one template with the extra option, and
`tags: [...]` listing both. A `HitDef` is made with `hit(damage, kbBase, kbGrowth, angle, extra)`;
`extra` can set `dir: 'position'` (push away from the box centre, for blasts), `hitstop`, `rehit`
(multi-hit), `status`, `fixedKb` (pushes that ignore percent), `breaksShield` (crushes a guard),
and the v2 fields `level` (`'mid'` default, `'low'`, `'overhead'`, `'unblockable'`), `knockdown`
and `chip` (damage a blocker still takes; default 0 for normals, 20% for specials and shots).

## Example skeleton

```ts
import { dash, hit, proj, rec, slam, trap } from './templates';
import { buildKitV2, superRush } from './v2';

export const hero = buildKitV2({
  id: 'hero', name: 'Hero', weightClass: 'M', speed: 3,
  normals: { power: 1.05, reach: 4, lag: 1, names: { hp: 'Big Cross' } },
  signature: { name: 'Haymaker', startup: 9, active: 4, recovery: 20, box: { x: 8, y: -50, w: 46, h: 30 },
    damage: 15, kbBase: 38, kbGrowth: 90, angle: 40 },
  strings: [
    { name: 'One Two', buttons: ['lp', 'lp', 'hp'] },
    { name: 'Spin Finish', buttons: ['lk', 'hk'], ender: { name: 'Spin Kick', startup: 8, active: 4, recovery: 16,
      box: { x: 6, y: -54, w: 48, h: 28 }, hit: hit(8, 30, 50, 35), pose: ['kick_0', 'kick_1'] } },
  ],
  specials: [
    { built: proj({ /* ... */ }), motion: 'bf', button: 'p', easy: 'f', botUse: 'zone' },
    { built: trap({ /* ... */ }), motion: 'db', button: 'k', easy: 'b', botUse: 'close' },
    { built: dash({ /* ... */ }), motion: 'df', button: 'k', easy: 'd', botUse: 'approach' },
  ],
  recovery: rec({ name: 'Up and Away', style: 'burst', startup: 4, recovery: 14, ticks: 14, vel: { x: 2, y: -13 } }),
  weapon: { built: proj({ /* ... */ }), ammo: 6, refill: 75 },
  ability: { type: 'glide', name: 'Coat Tails' },
  super: superRush({ name: 'Big Night Out', speed: 8 }),
  finisher: { name: 'Curtain Drop', motion: 'df', button: 'hp', caption: 'arena.gag.hero', steps: [
    { ticks: 30, winner: 'victory_0', loser: 'hurt_0' },
    { ticks: 40, winner: 'victory_1', loser: 'ko_0', prop: 'arena_prop_anvil', propAt: 'loser', fx: 'dust', shake: true },
  ] },
  throwName: 'Toss',
});
```

Then register the kit in `kits/index.ts` (it replaces the v1 import), add `gag.hero` to `strings.ts`
and run the tests below.

## Balance budget

Checked by `tests/unit/action-arena/kits.test.ts`.

| Move | Damage | First active tick | Notes |
|---|---|---|---|
| `lp`, `cr_lp`, `j_lp`, `lk`, `cr_lk`, `j_lk` | ≤ 14 | 3-6 | the shared table already fits |
| `hp`, `hk`, `cr_hp`, `j_hp`, `j_hk` | ≤ 14 | 5-11 | |
| `b_hk`, `cr_hk` | ≤ 14 | 8-14 | |
| signature `f_hp` | 12-20 | wind-up 6 + `startup` | overhead, crushes a guard |
| specials, weapon (each hit) | ≤ 14 | wind-up phase 2-20 | whole move ≤ 150 ticks, cooldown ≥ 30 (or once per air time) |
| super (whole move) | 25-70 total | invulnerable start | |
| entities (each hit) | ≤ 16 | | projectile speed ≤ 10 px/tick, `maxPerOwner` 1-10 |

- Every hit: `kbBase` ≤ 55, `kbGrowth` ≤ 102.
- **Wind-up rule**: a strong special or weapon hit (damage ≥ 13, `kbBase` ≥ 45, or breaks shields)
  may not land before tick 14. Counters and grabs are exempt.
- Weapon: `ammo` 3-12, `refill` ≥ 30 ticks per shot.
- Finisher: 2+ steps, 60-300 ticks in total, caption key present in `strings.ts`.
- Status effects are capped by `STATUS_CAPS` (freeze 36, stun 45, slip 30, root 60, silence 120,
  slow and burn 180 ticks) and disabling ones chain at most twice.
- Weight class sets the weight; speed column sets run speed `2.6 + 0.5 * speed`. Do not override these.
  In Health mode the weight also scales damage taken (light x1.12, heavy x0.86).

## Checklist

- [ ] Names match the CHARACTERS.md kit table (signature, the three specials, recovery).
- [ ] Three specials: different motion+button pairs, Easy `f`, `b`, `d` once each, `botUse` set.
- [ ] Only animation names from ART_BIBLE section 5 (`idle, run, jump, fall, attack, special, hurt,
      guard, ko, victory, action`); exact frames go in `pose`.
- [ ] Sprite keys are lower snake_case, start with `arena_`, and are listed in `ART_NEEDS.md`.
- [ ] Cue names (`cue: 'hero_move'`) are unique per hero so the scene can attach bespoke FX.
- [ ] Finisher caption `arena.gag.<hero>` added to `strings.ts`; the gag is comic, no gore, our own words.
- [ ] `npx vitest run tests/unit/action-arena` passes. `botSpecials.test.ts` fails if the CPU never
      fires a special, the weapon or the recovery.
- [ ] `npx vitest run tests/unit/action-arena/winRates` (about 2 minutes): every kit 35-65% against
      the reference set, no pairing outside 25-75%. For the full matrix run
      `ARENA_FULL_MATRIX=1 npx vitest run tests/unit/action-arena/winRates`.
