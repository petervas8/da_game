# Trigger Frenzy: art status

Source of truth for keys and sizes: `assets.ts` (`TF_ATLASES`). Every sprite is an atlas frame. If
`public/assets/games/trigger-frenzy/<atlas>.png` + `.json` exist, the atlas is loaded; otherwise the
scene paints the same frame names in code (`scene/art/*`). Frame names: `<sprite>_<frame>`.
Lanes: `f` far, `m` mid, `n` near.

Status: `final-code` = good enough to ship. `awaiting-art` = code stand-in, replace with painted art.

## Atlas `tf_targets` (`targets.png/json`)

| Sprite | Size (px) | Status | Note |
|---|---|---|---|
| `disc_red_{f,m,n}` | 26x34, 36x48, 50x66 | final-code | Red bullseye on a stand, 1 px ink outline |
| `disc_blue_{f,m,n}` | 26x34, 36x48, 50x66 | final-code | Blue bullseye |
| `disc_green_{f,m,n}` | 26x34, 36x48, 50x66 | final-code | Green bullseye |
| `disc_gold_{f,m,n}` | 30x38, 40x52, 54x70 | final-code | Gold star disc, sparkle added by scene |
| `drone_clay` | 32x32 | final-code | Clay disc / drone |
| `critter_duck_{f,m,n}` | 26x30, 36x40, 50x56 | final-art | Rubber duck pop-up, cheeky, yellow |
| `critter_robot_{f,m,n}` | 26x32, 36x44, 50x60 | final-art | Toy tin robot pop-up |
| `critter_pinata_{f,m,n}` | 26x30, 36x40, 50x56 | final-art | Party pinata donkey pop-up |

## Atlas `tf_bandit` (`bandit.png/json`)

| Sprite | Size (px) | Status | Note |
|---|---|---|---|
| `bandit_sneak` | 36x32 | final-art | Raccoon bandit sneaking along the rail, danger colours |
| `bandit_counter` (+ `_reach_N` frames) | 112x112 | final-art | Raccoon at the counter reaching into the ammo crate, red bandana |
| `bandit_bag` | 24x24 | final-art | Loot bag of stolen paintballs |

## Atlas `tf_friendlies` (`friendlies.png/json`)

All "do not shoot": calm colours, green tick or clapperboard frame, different silhouette from targets.

| Sprite | Size (px) | Status | Note |
|---|---|---|---|
| `friendly_director_{f,m,n}` | 32x40, 48x60, 64x80 | final-art | Director with megaphone and beret |
| `friendly_stunt_{f,m,n}` | 32x40, 48x60, 64x80 | final-art | Stunt double on a parachute |
| `friendly_cat_{f,m,n}` | 32x40, 48x60, 64x80 | final-art | Catering cat with a tray |

## Atlas `tf_props` (`props.png/json`)

| Sprite | Size (px) | Status | Note |
|---|---|---|---|
| `crate_crane` | 48x56 | final-code | Ammo crate on the crane |
| `bucket` | 36x36 | final-code | Paint bucket pickup |
| `hose_reel` | 44x44 | final-code | Hose reel pickup |
| `refill_glow` | 56x56 | final-code | Glow ring around a pickup |

## Atlas `tf_player` (`player.png/json`)

| Sprite | Size (px) | Status | Note |
|---|---|---|---|
| `xhair_p1..p4` | 33x33 | final-code | Circle, diamond, triangle, square crosshairs in seat colours |
| `launcher_p1..p4` | 72x56 | final-code | Paintball launcher with hopper in seat colour |
| `splat_{f,m,n}` | 16, 24, 32 square | final-code | Paint splat, tinted per shooter |
| `splat_mark` | 9x9 | final-code | Tiny splat dot |

## Atlas `tf_hud` (`hud.png/json`)

| Sprite | Size (px) | Status | Note |
|---|---|---|---|
| `pip` | 7x7 | final-code | Ammo pip |
| `alarm` | 25x19 | final-code | Bandit alarm light |
| `crew_sign` | 22x18 | final-code | Green tick "crew" sign |
| `red_x` | 22x22 | final-code | Friendly-hit red X |
| `paw` | 12x10 | final-code | Bandit paw icon (level pips) |
| `banner_full_row` | 144x36 | final-code | "FULL ROW!" banner plate |
| `icon_hose` | 16x16 | final-code | Hose state icon |
| `slot_crate` | 44x33 | final-code | Ammo shelf crate |

## Backdrop (`public/assets/env/<theme>/{far,mid,play,front}.png`, key `tf_bg_<theme>_<layer>`)

| Layer | Size (px) | Status | Note |
|---|---|---|---|
| `far`, `mid`, `play` | 960x540 | final-code | Dim, cool studio paint range: skyline, lights, rails, catwalks |
| `front` | 960x86 (drawn at y 454) | final-code | Counter, launcher bay |

### Story maps (Update 2)

Art keys come from `art_src/specs/story_kits_a.md` (`tf_bg_P_{far,mid,play,front}`, `front` 960x120 at `FRONT_Y`). The code
loads whatever file exists and paints the rest with the placeholder look of the nearest original set (`LOOK` in `scene/art/stage.ts`).

| Place (`P`) | Status | Note |
|---|---|---|
| `nakatomato` | final-art | all four layers shipped |
| `volcano_lair` | final-art | all four layers shipped |
| `thunderdump` | final-art | all four layers shipped |
| `doomas_manor` | awaiting-art | no files yet: code-drawn placeholder (studio look, purple/gold palette). Drops in with no code change |

## Summary

- Awaiting art: **21 sprites** in 3 families (critters x9, bandit x3, friendlies x9).
- Everything else is `final-code`. No painted files shipped yet, so all atlases are code-drawn.
