# Trigger Frenzy — art needs

Follows `ART_BIBLE.md`: 960x540 logical, one pixel density, nearest neighbour, Resurrect 64 palette, 1 px
ink outline (`18141f`) on gameplay objects, none on decoration, light from the top-left, ground shadows drawn by
the engine. Files go to `art_src/raw/trigger_frenzy/...`, through `tools/`, to
`public/assets/games/trigger-frenzy/` (atlases: Phaser JSON hash). Names are lower snake case.
Sizes are the **sprite cell in px**. The hit circle (`r`) is centred on the cell centre unless noted.

**Lane sets.** Every thing that exists in more than one lane ships as three separate sprites (never scaled):
`_f` far (art scale 0.5), `_m` middle (0.75), `_n` near (1.0). Counts below are per lane unless stated.

## How things must read (visual hierarchy)

| Class | Look | Never |
|---|---|---|
| **Targets** (bullseye, gold, critters, drones) | round or compact, full saturation, ink outline, concentric rings or bright face, light top edge | tall human silhouette |
| **Threat** (raccoon bandit) | masked raccoon, ink outline; at the counter a pulsing red + white 1 px rim (hazard code) and a red/yellow stripe bag | looks like a critter target when sneaking (it wears a black mask and a striped bag) |
| **Friendlies** (director, stunt double, cat) | tall, human-shaped, a teal (`0eaf9b`) "CREW" lanyard badge 6x6 on the chest, calm blue-grey clothes, no rings, no round face, slower motion | red/white rings, gold, sparkles |
| **Refills** (crate, bucket, hose) | collectible code: warm bright centre, white 1 px sparkle, slow bob, `fbff86` glow ring 1 px | grey |
| **Not hittable** (flipped disc back, sinking things) | desaturated grey `625565`/`7f708a`, no rings | any red/white |
| **Decoration** (rails, set pieces, scenery) | no ink outline, lower contrast, fogged on far/mid | bullseye colours, round red-white shapes |

The flipped disc back must read as "off" in greyscale: dark, flat, no rings.

## 1. Targets  `targets.png|json`

| Sprite | Cell | Frames | Notes |
|---|---|---|---|
| `disc_{red,blue,green}_{f,m,n}` | f 24x40, m 34x56, n 48x76 | `up`, `turn`, `back`, `hit_0`, `hit_1`, `rise_0`, `rise_1` | stalk below the disc, face centre at (w/2, w/2); `turn` is edge-on (3 px thick); `back` grey; `hit` knocked backward |
| `disc_gold_{f,m,n}` | f 26x42, m 36x58, n 50x78 | `up`, `hit_0`, `hit_1`, `glint_0-2` (sparkle sweep) | collectible code: `fbff86` glow; slides fast |
| `critter_duck_{f,m,n}` | f 26x30, m 36x40, n 50x56 | `rise_0`, `up_0`, `up_1`, `hit_0`, `hit_1` | rubber duck, goggles; sits on a peg |
| `critter_robot_{f,m,n}` | f 26x32, m 36x44, n 50x60 | same | tin robot, antenna wobble |
| `critter_pinata_{f,m,n}` | f 26x30, m 36x40, n 50x56 | same + `hit_2` (burst, confetti) | donkey pinata, bright stripes |
| `drone_clay` | 32x32 (r 14) | `fly_0-3` (spin), `break_0-3` | orange clay disc, middle lane only |

Row stalks: `stalk_{f,m,n}` 4x16 tiling piece, 1 px ink outline.

## 2. Raccoon bandit  `bandit.png|json`

| Sprite | Cell | Frames |
|---|---|---|
| `bandit_sneak` (far lane) | 36x32 (r 15) | `walk_0-3` (crouch walk, 8 fps), `peek_0-1`, `duck_0` (head down behind rail), `hit_0-1` |
| `bandit_counter` | 112x112 (r 38, feet at (56,104)) | `pop_0-3` (jump onto the counter, 20 ticks), `idle_0-1`, `reach_0-3` (arm stretches toward the crates, matches `reach` 0..1 in four steps), `hit_0-2` (flinch per hit 1/2/3), `steal_0-1` (grabs the bag), `flee_0-3` (chased: tumbles away, 50 ticks), `escape_0-3` (runs off with the loot, 60 ticks) |
| `bandit_bag` | 24x24 | `idle`, `fly_0-1` (ammo bag arcing back when stolen) |
| `bandit_shadow_ring` | 80x24 | danger rim, 4 frames of red/white pulse (drawn under the counter bandit) |

Stage badge: `bandit_pips` 16x16, 3 frames (`hp3`, `hp2`, `hp1`) paw-print dots above its head.

## 3. Friendlies  `friendlies.png|json`  (three sets: `_f` 32x40, `_m` 48x60, `_n` 64x80)

| Sprite | Frames |
|---|---|
| `friendly_director_{f,m,n}` | `walk_0-3` (strolls, megaphone, canvas chair slung on back), `stun_0` (ouch, spins megaphone) |
| `friendly_stunt_{f,m,n}` | `glide_0-1` (hang-glider, bobs), `stun_0` |
| `friendly_cat_{f,m,n}` | `walk_0-3` (catering cat with a tray of snacks, apron), `stun_0` |
| `friendly_badge` | 8x8 teal CREW badge, `idle_0-1` (blink); `stun` shows a small sad-trombone icon `trombone` 16x16, 2 frames |

## 4. Refills and hose  `props.png|json`

| Sprite | Cell | Frames |
|---|---|---|
| `crate_crane` | 48x56 incl. rope and hook (r 22 around the crate body at (24,38)) | `swing_0-1`, `hit_0-2` (breaks open, paintballs fall) |
| `crane_rail` | 960x16 strip, decoration (no ink) | static; the hook rides on it |
| `bucket` | 36x36 (r 16) | `rise_0`, `idle_0-1`, `hit_0-2` (splash) |
| `hose_reel` | 44x44 (r 20) | `rise_0`, `idle_0-1`, `hit_0-1` |
| `refill_glow` | 56x56 | 4-frame slow pulse ring, additive `fbff86` |
| `shelf_{studio,desert,city}` | 56x16 | decoration shelf the bucket and hose sit on |

## 5. Crosshairs, launchers, paint  `player.png|json`

One crosshair per player. Colour AND shape (ART_BIBLE section 3): P1 red circle, P2 blue diamond,
P3 yellow triangle, P4 green square.

| Sprite | Cell | Frames |
|---|---|---|
| `xhair_p{1-4}` | 33x33, centre pixel (16,16) | `idle`, `fire_0-1` (flash), `precise` (B held: inner ring closes), `dry` (grey X), `hose_0-1` (spinning ring) |
| `xhair_p{1-4}_hc` | 41x41 | high-contrast tag version (thicker rim) |
| `launcher_p{1-4}` | 72x56 (feet y 52) | `idle`, `recoil_0-2`, `dry_0` (shake), `hose_0-1` (constant spray), `empty_0` |
| `splat_mask_{f,m,n}_{0-2}` | f 16x16, m 24x24, n 32x32 | white mask, 3 shapes per size; tinted with `PLAYER_COLORS` at runtime |
| `splat_mark_{circle,diamond,triangle,square}` | 8x8 | centre stamp so a splat names its shooter without colour |
| `muzzle_puff` | 24x24 | `0-3` |
| `fizzle_puff` | 16x16 | `0-2` (dry click) |
| `hose_spray` | 32x32 | `0-3` |

## 6. HUD and cards  `hud.png|json`

| Sprite | Cell | Notes |
|---|---|---|
| `card_p{1-4}` | 176x40, 9-slice panel with 45 degree cuts (`2e222f` fill, `3e3546` border) | corner cards: P-number tag, shape, score text, ammo icon + number |
| `icon_paintball` | 12x12 | `full`, `low` (flashes at <= 5), `empty` |
| `icon_hose` | 16x16 | with a 5 s drain bar `hose_bar` 40x4 |
| `icon_coin_pop` | 16x16 | dot used behind score pop-ups |
| `banner_full_row` | 144x28 | star-burst plate behind the "FULL ROW!" bitmap text |
| `banner_level` | 192x48 | "LEVEL n" plate (text is bitmap font) |
| `raccoon_pip` | 16x16 | `empty`, `chased`, `stole` for the level's bandit counter |
| `medal_{bronze,silver,gold}` | 24x24 | solo score card |
| `card_panel` | 640x300, 9-slice | score card plate |
| `accuracy_star` | 16x16 | `0-1` for the accuracy line |

Text (scores, `+20`, `-100`, card numbers) uses the shared bitmap fonts, not sprites.

## 7. Lane scenery per theme  `public/assets/env/<stage>/...`

Stages (ART_BIBLE section 6): `studio` = industrial military complex (greys, olive, hazard yellow, target
rails), `desert` = desert outpost (browns, sand, teal sky, watchtowers, barrels, canyon), `city` = action-movie
city street (warm dusk orange, greys, wrecked cars, hydrants, neon diner).
Per stage, all 960x540, no gameplay colours, fogged by the pipeline (`--depth far|mid`):

| File | Content |
|---|---|
| `far.png` | sky and skyline, nearly still |
| `mid.png` | set pieces behind the rails (low contrast); keep y 100-230 quiet, detail at the edges |
| `play.png` | floor and rail posts: rails at the y values of `data/themes.ts` (flat, 2 px light top edge), burrows and shelves, the counter back wall |
| `front.png` | 960x120 counter front, drawn over the raccoon's feet; crate stacks at each counter slot |

Rail art (decoration, no ink): `rail_{f,m,n}` 16 px repeating tile, heights 8 / 12 / 16, plus end posts.
Burrow / peg for pop-ups: `spot_{f,m,n}` 32x14, 44x18, 60x24. Counter slot marker: `slot_crate` 56x40 (the
crates the raccoon reaches for; shows 3 `ammo_stack` states 0..2 stolen).
Two or three slow loops per stage (blinking lamp, drifting flag, neon flicker), dimmer than gameplay.

Slot x for the rails/spots/counter differ per theme; take them from `THEMES` in `data/themes.ts`.

## 8. Preview and icons

* `public/assets/ui/preview_trigger_frenzy.png` 480x270: the far-lane raccoon, a bullseye row and a crosshair.
* Game icon 48x48 for the select card.

## Sizes check

Smallest hittable thing is a far disc: face 24 px wide, hit diameter 24 + 10 (aim slop). Smallest readable
detail on a far target: a 3 px ring step. Check every far sprite at 480x270 and in greyscale.
