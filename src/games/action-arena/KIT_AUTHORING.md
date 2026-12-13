# How to write an Action Arena kit

A kit is **pure data**: stats plus 11 moves. You never write engine code for a hero. You call the
templates in `kits/templates.ts`, which turn a few readable numbers into `MoveDef` / `EntityDef` data,
and `buildKit` puts them together. Units are pixels and ticks (60 per second). All boxes are authored
**facing right**, relative to the fighter's feet; `y` negative is up.

## What every kit has

| Slot | Input | Made by |
|---|---|---|
| `jab1`, `jab2`, `jab3` | X, X, X | `normals()` (shared, scaled by `power`, `reach`, `lag`) |
| `launcher` | Up + X | `normals()` |
| `nair`, `dive` | X / Down + X in the air | `normals()` |
| `heavy` | hold X | `heavy()` — the hero's signature hit, charges 3 levels, breaks shields |
| `nspec`, `sspec`, `uspec`, `dspec` | Y, Side + Y, Up + Y, Down + Y | one template per CHARACTERS.md tag |

`uspec` must be the hero's **one** recovery (`rec`). `buildKit` renames specials to their slot and
prefixes entity keys with the slot (`nspec_arena_proj_bullet`), so names never collide.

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
(multi-hit), `status`, `fixedKb` (pushes that ignore percent), `shieldDmg`, `breaksShield`.

## Fully commented example

```ts
/** John McPain — medium all-rounder: pistol zoning, a crawl under shots, an explosive office chair. */
import { buildKit, dash, hit, proj, rec, trap } from './templates';

export const mcpain = buildKit({
  id: 'mcpain',                 // hero id from CHARACTERS.md (also the atlas key)
  name: 'John McPain',
  weightClass: 'M',             // L / M / H -> weight 85 / 100 / 118, size and gravity
  speed: 3,                     // speed column 1-5 -> run, air speed and acceleration
  // stats: { airJumps: 2 },    // optional overrides of statsFor()
  normals: {
    power: 1.08,                // damage multiplier for jabs, launcher, air moves (1 = medium)
    reach: 4,                   // extra px on forward hitboxes
    lag: 1,                     // recovery multiplier (heavies use 1.15-1.2)
  },
  heavy: {
    name: 'Bad Day Haymaker',
    startup: 9,                 // wind-up after the 6-tick minimum charge: hit comes out on tick 15
    active: 4, recovery: 20,
    lunge: 2.5,                 // forward speed during the swing
    box: { x: 8, y: -50, w: 46, h: 30 },   // in front of the chest
    damage: 17, kbBase: 38, kbGrowth: 98, angle: 40,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'mcpain_haymaker' },  // scene hints
  },
  // Neutral special `proj`: three quick pistol shots. Weak, slow enough to shield on reaction.
  nspec: proj({
    name: 'Taped Backup', startup: 8, recovery: 14, cooldown: 70, cue: 'mcpain_pistol', sfx: 'shoot',
    sprite: 'arena_proj_bullet', w: 12, h: 6,   // sprite key and hit size (ART_NEEDS.md)
    speed: 7, life: 60,                      // px per tick, ticks alive
    shots: 3, interval: 8,                   // three shots 8 ticks apart
    maxPerOwner: 3,                          // never more than 3 on screen
    hit: hit(3, 14, 22, 20, { hitstop: 3 }),
  }),
  // Side special `dash`: low crawl (half-height hurtbox ducks shots), then a rising elbow.
  sspec: dash({
    name: 'Vent Crawl', startup: 6, recovery: 10, ticks: 24, speed: 5.5, low: true, cooldown: 60,
    cue: 'mcpain_crawl',
    finisher: { ticks: 6, vel: { x: 2, y: -3 }, box: { x: 4, y: -56, w: 34, h: 50 }, hit: hit(8, 32, 60, 70) },
  }),
  // Up special `rec`: swing to the nearest ledge corner within 190 px; plain jump if none.
  uspec: rec({
    name: 'Fire Hose Swing', style: 'tether', startup: 5, recovery: 18, ticks: 22, range: 190, speed: 11,
    fallback: { x: 2, y: -12 }, hit: hit(6, 26, 50, 70), box: { x: -10, y: -60, w: 44, h: 50 },
    cue: 'mcpain_hose',
  }),
  // Down special `trap`: a rolling chair that explodes on the first foe it touches.
  dspec: trap({
    name: 'Office Chair Express', startup: 12, recovery: 16, cooldown: 240, cue: 'mcpain_chair',
    sprite: 'arena_trap_chair', effect: 'roller', w: 28, h: 28, life: 150,
    delay: 6,                                // arming ticks: cannot hit before this
    once: true, vel: { x: 5, y: 0 }, offset: { x: 26, y: -16 },
    hit: hit(4, 20, 20, 50),                 // the bump
    explode: { sprite: 'arena_fx_explosion', w: 72, h: 64, hit: hit(13, 40, 75, 55) },  // then the blast
  }),
  // How the CPU uses the specials: 'near' / 'mid' / 'far' range, 'react' (counters), 'never'.
  botHints: { nspec: 'far', sspec: 'mid', dspec: 'mid' },
  // What the CPU uses each special FOR: approach | zone | punish | close | antiair | defend.
  botUse: { nspec: 'zone', sspec: 'approach', dspec: 'close' },
});
```

Then add `mcpain` to `KITS` in `kits/index.ts`.

## Balance budget

Checked by `tests/unit/action-arena/kits.test.ts`. Damage is uncharged; the charged Heavy does x1.25
(level 2) and x1.5 (level 3).

| Move | Damage | First active tick | Notes |
|---|---|---|---|
| `jab1`, `jab2` | 2-5 | 2-5 | weak, tiny knockback, chain on hit or whiff |
| `jab3` | 4-8 | 4-8 | the combo ender, small launch |
| `launcher` | 6-11 | 5-9 | straight up |
| `nair` | 5-9 | 3-7 | |
| `dive` | 7-11 | 6-12 | long landing lag |
| `heavy` | 14-20 | 14-22 | breaks shields, wind-up ≥ 14 |
| specials (each hit) | ≤ 14 | wind-up phase 2-20 | whole move ≤ 150 ticks |
| entities (each hit) | ≤ 16 | | projectile speed ≤ 10 px/tick, `maxPerOwner` 1-10 |

- Every hit: `kbBase` ≤ 55, `kbGrowth` ≤ 102. Kill moves live around base 38-42 / growth 95-100.
- **Wind-up rule**: a strong hit (damage ≥ 13, `kbBase` ≥ 45, or breaks shields) may not land before
  tick 14 of its move. Counter follow-ups and throws are exempt (the counter window is the read).
- Specials other than the recovery need a cooldown ≥ 30 ticks. Big tools (armour buff, slam, trap) use
  150-600.
- Status effects are capped by `STATUS_CAPS` (freeze 36, stun 45, slip 30, root 60, silence 120,
  slow and burn 180 ticks) and disabling ones chain at most twice.
- Weight class sets the weight; speed column sets run speed `2.6 + 0.5 * speed`. Do not override these.
- Every hero needs an answer to projectiles: speed ≥ 4, or a projectile, reflect, armour or counter.

## Checklist

- [ ] Names and tags match the CHARACTERS.md kit table exactly.
- [ ] `uspec` is a `rec`; no other move has `recovery: true`.
- [ ] Every strong move has a 14+ tick wind-up with an `anim: 'special'` pose 0 (the templates do this).
- [ ] Only animation names from ART_BIBLE section 5 (`idle, run, jump, fall, attack, special, hurt,
      guard, ko, victory, action`).
- [ ] Sprite keys are lower snake_case, start with `arena_` (`aa_` belongs to shared core textures), and are listed in `ART_NEEDS.md`.
- [ ] Cue names (`cue: 'hero_move'`) are unique per hero so the scene can attach bespoke FX.
- [ ] `botHints` and `botUse` set for each special (`tests/unit/action-arena/botSpecials.test.ts` fails if the CPU never fires one).
- [ ] Menus read the five move names from `kitMoveNames(id)` in `kits/index.ts`.
- [ ] `npx vitest run tests/unit/action-arena` passes, and the win-rate matrix printed by
      `winRates.test.ts` keeps the new kit within 35-65% overall against the reference kits. Before you finish, run
      `ARENA_FULL_MATRIX=1 npx vitest run tests/unit/action-arena/winRates` (about 15 minutes): no pairing
      may fall outside 25-75%.
