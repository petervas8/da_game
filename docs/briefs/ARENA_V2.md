# Action Arena v2 — Mortal Kombat-style controls, Broforce-style heroes, Training

Shared spec for every agent on this rework. Read `AGENTS.md`, `GAME_DESIGN.md` section 6,
`CHARACTERS.md`, `src/games/action-arena/README.md` and `KIT_AUTHORING.md` first. Do not commit.

Owner's words: "each character should have their own special attacks and abilities (similar to
Broforce characters). Make sure there is a training arena where you can test characters' abilities.
I don't quite understand the controls there nor the choice of not using R1/R2 L1/L2. I would like more
Mortal Kombat-like attacks and also controls."
Owner's choices: **health bars are the default mode** (knock-off-stage stays as an option),
**special moves by motions plus an "Easy specials" setting**, **comic finishers** (no gore).
Never use Mortal Kombat names, logos or phrases ("Fatality", "Finish him", "Flawless Victory", etc.):
we say **"FINISH 'EM!"**, **"Finisher!"**, **"No Scratch!"**.

## 1. Controls (pad; Xbox / PlayStation names)

| Input | Action |
|---|---|
| Stick / D-pad | Move. **Up = jump** (up again in the air = double jump). Down = crouch (ground), fast fall (air); down twice = drop through a thin platform. |
| X / Square | Punch (fast) |
| Y / Triangle | Heavy punch |
| A / Cross | Kick (fast) |
| B / Circle | Heavy kick |
| **R2 / RT** | **Block** (hold). Block + left/right on the ground = roll; in the air = air dodge. |
| **L1 / LB** | **Throw** (close range, beats block). Press L1 as you are grabbed to break it. |
| **R1 / RB** | **Weapon**: the hero's own signature weapon (Broforce style), limited ammo that refills slowly. With "Easy specials" on: forward / back / down + R1 = special 1 / 2 / 3. |
| **L2 / LT** | **Super** when the super meter is full. |
| Start | Pause (with the hero's move list) |

Keyboard and touch get the same actions (the input agent picks the keys and the touch layout).
Menus and the other five games keep their current controls.

## 2. Combat systems

- **Health mode (default):** 150 HP (setting 100/150/200). Falling off costs 25 HP and you respawn with
  2 s of protection. 0 HP = out. Last hero standing wins. Knockout (damage %) mode stays as a setting.
- **Normals:** the four buttons standing, crouching and in the air, plus forward/back versions where
  useful. Down + heavy punch = uppercut launcher. Down + heavy kick = sweep (knockdown). Shared
  templates by weight class, flavoured per hero. Crouch-block blocks lows; overheads must be blocked
  standing; throws beat block.
- **Combo strings:** 2-3 named strings per hero (e.g. punch, punch, heavy punch), with cancel windows.
  Damage scaling in combos and a juggle limit. HUD shows "4 HIT COMBO".
- **Special moves:** 3 per hero, by short motions relative to facing: back-forward + button,
  down-back + button, down-forward + button (two-direction motions only, no half circles). Generous
  buffers. "Easy specials" setting (default On): forward / back / down + R1 does the same three.
- **Weapon (R1):** each hero's signature weapon with its own ammo count and refill rate (pistol,
  minigun, violin crossbow, whip, spray cannon, coal lumps, money stacks, award statuette...).
- **Ability:** one passive per hero, picked from a small set of data-driven ability types (triple jump,
  wall cling and wall jump, glide, air dash, armour on heavy attacks, faster meter, extra ammo, slow
  regen, lighter landing lag...). No per-hero `if`s in engine code.
- **Super (L2):** a meter fills from damage dealt and taken. Full = one big hero-specific move with a
  short freeze-frame and portrait slide.
- **Finishers:** when the last rival hits 0 HP in Health mode, the match pauses on "FINISH 'EM!" for
  about 3 s. The winner enters their finisher motion (shown on screen) or presses L2 → a short comic
  gag plays (per hero, data-driven: frames, props, FX, a caption; e.g. Slay Claus stuffs the loser in
  his sack). No gore. CPUs do it too. Then results.
- **Bots** use all of it (block, throws, specials, weapon, super, finisher) by difficulty. The
  existing fairness gates stay: no pairing outside 25-75% win rate in the soak.

## 3. Training mode

Reachable from Action Arena match settings (mode "Training") and from the pause menu of a match.
One human (or more) plus a dummy: stand / crouch / jump / block all / block after first hit / CPU easy,
normal, hard. Toggles: health refills, meter always full, ammo unlimited, hitbox overlay. Shows an
input display (last inputs as glyphs), combo counter and damage. Pause menu: full move list for the
hero (generated from kit data with button glyphs), switch hero, reset positions.

## 4. Art: combat sheet

Six new frames per hero, as a 4th six-pose sheet through the same pipeline: `crouch_0`, `low_0`
(crouching kick / sweep), `kick_0` (front kick), `kick_1` (heavy roundhouse), `uppercut_0`,
`throw_0`. Runtime falls back to the old frames when a hero has no combat sheet yet, so nothing breaks
while art is in progress. Mini atlases (Maze / Chaos) do not need them.

## 5. Work order (the lead launches these)

1. **Input L2/R2** (now): `l2`/`r2` buttons in `src/core/contracts.ts` and `src/core/input/**`,
   keyboard keys for both schemes, touch layer support, glyphs in `src/core/ui/glyphs.ts` /
   `ButtonHints.ts`, Controls / remap screens, tests. Other games unchanged.
2. **Combat frames**: contract + pipeline support for the optional 4th sheet and the runtime fallback.
   Then GPT art agents draw the combat sheet for all 23 heroes.
3. **Engine** (after the roster agent is done with `action-arena/kits`): the systems in section 2, the
   new kit schema, 3 pilot heroes converted (`mcpain`, `slayclaus`, `wuhoo`), bots, Health default,
   rules card and controls hints.
4. **Content** (2 agents): the other 20 kits with specials, strings, weapon, ability, super and finisher
   gag; balance soak.
5. **Training + move list + HUD** (1 agent).
