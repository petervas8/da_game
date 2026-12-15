# Story art B

All paths start at `public/assets/`. An atlas is a PNG and same-name JSON hash. Frame sizes below are logical pixels. Each listed key or frame is one image unless a sequence is shown. Load only what the map uses. These are art files. The game modules own registration, map layout and motion.

## Maze Mayhem

For `nostromop` and `incontinental`, use one PNG per key in `games/maze-mayhem/`. Remove `mm_` for its filename. The board and pens stay map-generated. The gate directions use the same clockwise turns as `ensureGate`.

| Texture | Size | Frames | Use |
|---|---|---|---|
| `mm_bg_{place}` | 960×540 | 1 | Dim plate behind the board |
| `mm_cart_full_{place}`, `mm_cart_empty_{place}` | 48×48 | 1 each | Donut cart before and after collection |
| `mm_crate_{place}` | 48×48 | 1 | Pushable case |
| `mm_gate_{place}_{dir}_{f}` | 48×48 | 5 per direction | Use `up`, `right`, `down`, `left` and integers 0 through 4 from locked to open |
| `mm_vent_nostromop`, `mm_airlock_nostromop` | 48×48 | 1 each | Grille and exit into space |
| `mm_slime_pod_nostromop`, `mm_ship_cat_nostromop` | 48×48 | 1 each | Fizzy cube and ship cat |
| `mm_puppy_incontinental`, `mm_coin_counter_incontinental` | 48×48 | 1 each | Puppy and front desk |
| `mm_bath_incontinental`, `mm_elevator_incontinental` | 48×48 | 1 each | Bathhouse and lift tiles |

## Bomb Squad

Use `nostromop`, `volcano_lair` and `thunderdump`. Load `bs_bg_{place}_far` and `bs_bg_{place}_mid` from `games/bomb-squad/bg_{place}_far.png` and `bg_{place}_mid.png`. Both are 960×540 single images. Draw the transparent side scenery over the far plate.

Each `bs_tiles_{place}` atlas lives at `games/bomb-squad/tiles_{place}.png` and `.json`. All frames are 48×48, origin top left.

| Place | Frames | Count | Use |
|---|---|---|---|
| All three | `floor_a`, `floor_b`, `floor_c`, `floor_spawn` | 4 | Walkable slabs and spawn |
| All three | `wall_border`, `pillar` | 2 | Outer wall and solid block |
| All three | `crate`, `crate_burn_0` through `crate_burn_3` | 1 + 4 | Breakable crate and destruction |
| nostromop | `pad_0` through `pad_3` | 4 | Teleport loop |
| nostromop | `vent`, `airlock`, `slime_pod` | 3 | Vent, hatch and pod overlays |
| volcano_lair | `lava_crack`, `laser_grid` | 2 | Hot rock and laser barrier |
| volcano_lair | `conveyor_right`, `conveyor_down`, `conveyor_left`, `conveyor_up` | 4 | Belt direction |
| thunderdump | `ice_a`, `ice_b` | 2 | Oil with two different glints for the slide mechanic |
| thunderdump | `oil_slick`, `oil_drum`, `tyre_wall` | 3 | Draw oil over a slab, drum and tyre stack as obstacles |

## Bridge Brawl

Use `nostromop`, `volcano_lair` and `thunderdump`. Paths start at `games/bridge-brawl/` except for the shared fallback.

| Texture | File | Size | Frames | Use |
|---|---|---|---|---|
| `bb_bg_{place}_far` | `bg_{place}_far.png` | 960×540 | 1 | Back wall |
| `bb_bg_{place}_mid` | `bg_{place}_mid.png` | 960×540 | 1 | Transparent side scenery |
| `bb_env_{place}_far` | `env/{place}/far.png` | 960×540 | 1 | Fallback, set ARENA_ENV to the place id |
| `bb_strip_{place}_bg` | `strip_{place}_bg.png` | 960×80 | 1 | Race strip, scene draws deck edge |
| `bb_floor_{place}` | `floor_{place}.png` | 960×460 | 1 | Edge and pit trim at y 80, clear middle for scenery and code brick panel |
| `bb_strip_{place}` | `strip_{place}.png` and `.json` | mixed | 3 | Per-place strip atlas |

The strip atlas holds `strip_{place}_ledge` (36×8 tile), `strip_{place}_ledge_end` (12×16 bridge post) and `strip_{place}_rock` (48×24 trophy base). Register each with `loadAtlasIfPresent` and use the per-place texture for these three frames in the frame lookup. Keep the shared `bb_sprites` atlas for common frames.

## Trigger Frenzy

Use `volcano_lair` and `thunderdump`. Each key loads one PNG at `env/{place}/{layer}.png`.

| Texture | Size | Frames | Use |
|---|---|---|---|
| `tf_bg_{place}_far` | 960×540 | 1 | Distant set |
| `tf_bg_{place}_mid` | 960×540 | 1 | Side props |
| `tf_bg_{place}_play` | 960×540 | 1 | Rails, ledges and pop-up slots |
| `tf_bg_{place}_front` | 960×120 | 1 | Counter at y 420 with top edge at y 462 |

The counter follows `FRONT_Y` and `FRONT_H` in `scene/art/stage.ts`. The 86 px note in the asset list is stale. The play art matches the **studio** rails and spots for Volcano Lair (rows at 132, 170, 262, 300, 376) and **desert** for Thunderdump (140, 270, 366, 404). If the layout changes, use the scene painter for the play layer so targets still line up.

## Chaos Crew

Use `volcano_lair` and `incontinental`. Load `floor_{place}` (960×540, 1) and atlas `obs_{place}` under the same names in `games/chaos-crew/`. The clear field starts at (24,48) and is 912×480. Floor and obstacles follow the wedding hall size pattern.

| Atlas | Frame | Size | Frames | Use |
|---|---|---|---|---|
| `obs_volcano_lair` | `obs_shark_tank` | 96×112 | 1 | Tall centrepiece |
| `obs_volcano_lair` | `obs_roulette` | 56×64 | 1 | Round table |
| `obs_volcano_lair` | `obs_speaker_stack`, `obs_cat_chair` | 64×56 | 1 each | Side obstacles |
| `obs_incontinental` | `obs_chandelier` | 96×112 | 1 | Crystal centrepiece |
| `obs_incontinental` | `obs_cocktail` | 56×64 | 1 | Round table |
| `obs_incontinental` | `obs_speaker_stack` | 64×56 | 1 | Neon speakers |
| `obs_incontinental` | `obs_coin_counter` | 80×60 | 1 | Reception desk |
| `obs_incontinental` | `obs_puppy` | 48×48 | 1 | Puppy on cushion |
| `obs_incontinental` | `obs_bath` | 72×72 | 1 | Spa tub |

Suggested footprints match the wedding hall. Use radius 44 at (48,68) for tall centrepieces, radius 24 at (28,36) for tables and a 64×28 box at (32,42) for speakers or chair. Use a 76×32 box at (40,44) for the desk, radius 20 at (24,28) for the puppy and radius 32 at (36,40) for the tub.

## Action Arena

Use `nostromop`, `incontinental` and `thunderdump`. `arena_bg_{place}_far` and `arena_bg_{place}_mid` are single 960×540 layers in `env/{place}/far.png` and `mid.png`. Each platform below loads from `games/action-arena/{key}.png`. Use the listed size for the collision box.

| Texture | Size | Frames | Use |
|---|---|---|---|
| `arena_nostromop_floor` | 840×150 | 1 | Cargo floor |
| `arena_nostromop_rack` | 40×100 | 1 | Side rack |
| `arena_nostromop_lift` | 100×12 | 1 | Lift |
| `arena_nostromop_shelf` | 140×10 | 1 | Thin shelf |
| `arena_thunderdump_roof` | 700×160 | 1 | War rig deck |
| `arena_thunderdump_ledge` | 150×10 | 1 | Thin ledge |
| `arena_incontinental_floor` | 860×140 | 1 | Marble club floor |
| `arena_incontinental_chandelier` | 120×12 | 1 | Hanging platform |
| `arena_incontinental_stage` | 150×10 | 1 | Thin stage |

## Extra props for each game

Each place has a shared atlas called `story_{place}`. Use `loadAtlasIfPresent(scene, 'story_nostromop', 'env/nostromop/props.png', 'env/nostromop/props.json')` with the matching place id. Register the atlas only once across games. Use these when an object needs to move or sit outside the painted set. The playfield-specific keys above work independently.

| Atlas | Frame | Size | Frames | Use |
|---|---|---|---|---|
| `story_nostromop` | `power_loader` | 96×88 | 1 | Tracked yellow loader |
| `story_nostromop` | `ship_cat`, `slime_pod`, `airlock`, `crawl_vent`, `steam_pipe` | 48×48 | 1 each | Ship mascot, bubble cube, exit, vent and pipe |
| `story_nostromop` | `console`, `console_lit` | 48×48 | 2 | Dim and lit console for a slow blink |
| `story_volcano_lair` | `cat_chair` | 72×64 | 1 | White cat in a swivel chair |
| `story_volcano_lair` | `shark_tank`, `rocket_silo` | 96×112 | 1 each | Aquarium and launch tower |
| `story_volcano_lair` | `laser_grid`, `lava_crack`, `conveyor_right` | 48×48 | 1 each | Barrier, hot rock and belt |
| `story_volcano_lair` | `roulette` | 72×60 | 1 | Casino table |
| `story_thunderdump` | `war_rig` | 112×92 | 1 | Heavy truck |
| `story_thunderdump` | `guitar_truck` | 112×104 | 1 | Concert truck |
| `story_thunderdump` | `tyre_wall`, `oil_drum`, `oil_slick`, `dust_devil`, `loose_tyre` | 48×48 | 1 each | Tyres, oil and sandstorm props |
| `story_thunderdump` | `cage_dome` | 96×80 | 1 | Steel cage |
| `story_thunderdump` | `wrecks` | 96×72 | 1 | Stack of cars |
| `story_incontinental` | `puppy` | 48×48 | 1 | Hotel mascot on cushion |
| `story_incontinental` | `coin_counter` | 80×60 | 1 | Marble desk with service bell and gold coins |
| `story_incontinental` | `bath` | 72×72 | 1 | Steaming plunge pool |
| `story_incontinental` | `elevator` | 64×72 | 1 | Brass lift doors |
| `story_incontinental` | `speakers` | 64×56 | 1 | Neon club speakers |
| `story_incontinental` | `chandelier` | 72×96 | 1 | Crystal lamp |
| `story_incontinental` | `cocktail` | 56×64 | 1 | Cocktail table |
