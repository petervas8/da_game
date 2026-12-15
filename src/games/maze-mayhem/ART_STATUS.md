# Maze Mayhem art status

0 keys await art, 64 use shipped art and 60 use final code art (one is the board template). All keys have working fallbacks.
Maze v2 uses 32 px tiles. Each of the five buildings has a kit of atlases (`mz2_<building>_<part>`) from `art_src/specs/maze_v2_kits.md`.
Heroes are the shared 64 px mini atlases from core.

Each row describes one texture. Numbered keys are individual animation frames; atlases list their frame count.
Replace a sprite with a transparent PNG in `public/assets/games/maze-mayhem/`.
Drop the `mm_` prefix, for example `bulldog_mini_0.png`. An atlas also needs its `.json` (JSON hash, same frame names).
The loader checks for each file separately. Keep a 1 px ink rim, light from the upper left and no baked shadow.
The board is composed for each floor, building and occupied seat list. Shared hero atlases, badges, fonts and effects belong to core.

| Texture key | Pixels | Frames | Status | Artist notes |
|---|---|---:|---|---|
| `mm_board_{maze}_{theme}_{slots}` | 928×480 | 1 | final-code | Whole floor (floor, walls, furniture, doors, pens, hatch, slime and coin floor) composed per floor from the kit atlases |
| `mm_bg_nakatomato` | 960×540 | 1 | final-art | Dim, cool backdrop behind the field and HUD bands (nakatomato) |
| `mm_bg_doomas_manor` | 960×540 | 1 | final-art | Dim, cool backdrop behind the field and HUD bands (doomas_manor) |
| `mm_bg_nostromop` | 960×540 | 1 | final-art | Dim, cool backdrop behind the field and HUD bands (nostromop) |
| `mm_bg_incontinental` | 960×540 | 1 | final-art | Dim, cool backdrop behind the field and HUD bands (incontinental) |
| `mm_bg_tropic_blunder` | 960×540 | 1 | final-code | Dim, cool backdrop behind the field and HUD bands (tropic_blunder) |
| `mz2_nakatomato_floor` | 32×32 | 4 | final-art | Floor: floor_0 rooms, floor_1 wear, floor_2 corridors, floor_3 accent |
| `mz2_nakatomato_wall` | 32×32 | 16 | final-art | Structural wall by neighbour mask (N1 E2 S4 W8), front face south |
| `mz2_nakatomato_furn` | 32×32 | 12 | final-art | Furniture (walls to the sim): 8 at 32x32, 3 at 64x32, 1 at 32x64 (data/furniture.ts) |
| `mz2_nakatomato_door` | 32×32 | 2 | final-art | Doorway decor: ns in a horizontal wall, ew in a vertical one |
| `mz2_nakatomato_exit` | 32×32 | 2 | final-art | Exit gate: closed, open |
| `mz2_nakatomato_pen` | 32×32 | 1 | final-art | Start pen pad (player shape and gate added in code) |
| `mz2_nakatomato_trick` | 32×32 | 1 | final-art | Trick sprites: vent |
| `mz2_doomas_manor_floor` | 32×32 | 4 | final-art | Floor: floor_0 rooms, floor_1 wear, floor_2 corridors, floor_3 accent |
| `mz2_doomas_manor_wall` | 32×32 | 16 | final-art | Structural wall by neighbour mask (N1 E2 S4 W8), front face south |
| `mz2_doomas_manor_furn` | 32×32 | 12 | final-art | Furniture (walls to the sim): 8 at 32x32, 3 at 64x32, 1 at 32x64 (data/furniture.ts) |
| `mz2_doomas_manor_door` | 32×32 | 2 | final-art | Doorway decor: ns in a horizontal wall, ew in a vertical one |
| `mz2_doomas_manor_exit` | 32×32 | 2 | final-art | Exit gate: closed, open |
| `mz2_doomas_manor_pen` | 32×32 | 1 | final-art | Start pen pad (player shape and gate added in code) |
| `mz2_doomas_manor_trick` | 32×32 | 1 | final-art | Trick sprites: bookcase |
| `mz2_nostromop_floor` | 32×32 | 4 | final-art | Floor: floor_0 rooms, floor_1 wear, floor_2 corridors, floor_3 accent |
| `mz2_nostromop_wall` | 32×32 | 16 | final-art | Structural wall by neighbour mask (N1 E2 S4 W8), front face south |
| `mz2_nostromop_furn` | 32×32 | 12 | final-art | Furniture (walls to the sim): 8 at 32x32, 3 at 64x32, 1 at 32x64 (data/furniture.ts) |
| `mz2_nostromop_door` | 32×32 | 2 | final-art | Doorway decor: ns in a horizontal wall, ew in a vertical one |
| `mz2_nostromop_exit` | 32×32 | 2 | final-art | Exit gate: closed, open |
| `mz2_nostromop_pen` | 32×32 | 1 | final-art | Start pen pad (player shape and gate added in code) |
| `mz2_nostromop_trick` | 32×32 | 1 | final-art | Trick sprites: slime |
| `mz2_incontinental_floor` | 32×32 | 4 | final-art | Floor: floor_0 rooms, floor_1 wear, floor_2 corridors, floor_3 accent |
| `mz2_incontinental_wall` | 32×32 | 16 | final-art | Structural wall by neighbour mask (N1 E2 S4 W8), front face south |
| `mz2_incontinental_furn` | 32×32 | 12 | final-art | Furniture (walls to the sim): 8 at 32x32, 3 at 64x32, 1 at 32x64 (data/furniture.ts) |
| `mz2_incontinental_door` | 32×32 | 2 | final-art | Doorway decor: ns in a horizontal wall, ew in a vertical one |
| `mz2_incontinental_exit` | 32×32 | 2 | final-art | Exit gate: closed, open |
| `mz2_incontinental_pen` | 32×32 | 1 | final-art | Start pen pad (player shape and gate added in code) |
| `mz2_incontinental_trick` | 32×32 | 1 | final-art | Trick sprites: coin |
| `mz2_tropic_blunder_floor` | 32×32 | 4 | final-art | Floor: floor_0 rooms, floor_1 wear, floor_2 corridors, floor_3 accent |
| `mz2_tropic_blunder_wall` | 32×32 | 16 | final-art | Structural wall by neighbour mask (N1 E2 S4 W8), front face south |
| `mz2_tropic_blunder_furn` | 32×32 | 12 | final-art | Furniture (walls to the sim): 8 at 32x32, 3 at 64x32, 1 at 32x64 (data/furniture.ts) |
| `mz2_tropic_blunder_door` | 32×32 | 2 | final-art | Doorway decor: ns in a horizontal wall, ew in a vertical one |
| `mz2_tropic_blunder_exit` | 32×32 | 2 | final-art | Exit gate: closed, open |
| `mz2_tropic_blunder_pen` | 32×32 | 1 | final-art | Start pen pad (player shape and gate added in code) |
| `mz2_tropic_blunder_trick` | 32×32 | 4 | final-art | Trick sprites: smoke, cart_full, cart_empty, crate |
| `mm_stamp_p1_h` | 32×32 | 1 | final-code | Stamped tile for P1: tinted wash + pattern + boot print pair (walking sideways) |
| `mm_stamp_p1_v` | 32×32 | 1 | final-code | Stamped tile for P1: tinted wash + pattern + boot print pair (walking up/down) |
| `mm_stamp_p2_h` | 32×32 | 1 | final-code | Stamped tile for P2: tinted wash + pattern + boot print pair (walking sideways) |
| `mm_stamp_p2_v` | 32×32 | 1 | final-code | Stamped tile for P2: tinted wash + pattern + boot print pair (walking up/down) |
| `mm_stamp_p3_h` | 32×32 | 1 | final-code | Stamped tile for P3: tinted wash + pattern + boot print pair (walking sideways) |
| `mm_stamp_p3_v` | 32×32 | 1 | final-code | Stamped tile for P3: tinted wash + pattern + boot print pair (walking up/down) |
| `mm_stamp_p4_h` | 32×32 | 1 | final-code | Stamped tile for P4: tinted wash + pattern + boot print pair (walking sideways) |
| `mm_stamp_p4_v` | 32×32 | 1 | final-code | Stamped tile for P4: tinted wash + pattern + boot print pair (walking up/down) |
| `mm_penmark_p1` | 32×32 | 1 | final-code | P1 shape painted on its pen pad |
| `mm_penmark_p2` | 32×32 | 1 | final-code | P2 shape painted on its pen pad |
| `mm_penmark_p3` | 32×32 | 1 | final-code | P3 shape painted on its pen pad |
| `mm_penmark_p4` | 32×32 | 1 | final-code | P4 shape painted on its pen pad |
| `mm_pen_shut` | 32×32 | 1 | final-code | Hazard stripes over the pen pad of an empty seat |
| `mm_hatch` | 32×32 | 1 | final-code | Chaser hatch in the floor (walkable, kept flat) |
| `mm_pickup_box` | 32×32 | 1 | final-code | Cardboard box pickup with eye slits, bobbed by the scene |
| `mm_pickup_horn` | 32×32 | 1 | final-code | Red air horn pickup with sound lines |
| `mm_pickup_glow` | 30×12 | 1 | final-code | Soft fbff86 glow ellipse under a pickup |
| `mm_horn_carried` | 16×16 | 1 | final-code | Air horn icon over a hero that carries one |
| `mm_cart_full_nakatomato_mini` | 32×32 | 1 | final-art | Donut cart with donuts (nakatomato) |
| `mm_cart_empty_nakatomato_mini` | 32×32 | 1 | final-art | Same cart, empty tray |
| `mm_crate_nakatomato_mini` | 32×32 | 1 | final-art | Pushable prop crate |
| `mm_cart_full_doomas_manor_mini` | 32×32 | 1 | final-art | Donut cart with donuts (doomas_manor) |
| `mm_cart_empty_doomas_manor_mini` | 32×32 | 1 | final-art | Same cart, empty tray |
| `mm_crate_doomas_manor_mini` | 32×32 | 1 | final-art | Pushable prop crate |
| `mm_cart_full_nostromop_mini` | 32×32 | 1 | final-art | Donut cart with donuts (nostromop) |
| `mm_cart_empty_nostromop_mini` | 32×32 | 1 | final-art | Same cart, empty tray |
| `mm_crate_nostromop_mini` | 32×32 | 1 | final-art | Pushable prop crate |
| `mm_cart_full_incontinental_mini` | 32×32 | 1 | final-art | Donut cart with donuts (incontinental) |
| `mm_cart_empty_incontinental_mini` | 32×32 | 1 | final-art | Same cart, empty tray |
| `mm_crate_incontinental_mini` | 32×32 | 1 | final-art | Pushable prop crate |
| `mm_smoke_puff` | 24×16 | 1 | final-code | One soft puff of the smoke machine cloud (Tropic Blunder) |
| `mm_vent_tag_0` | 11×11 | 1 | final-code | Coloured diamond on vent pair 1: same colour = linked vents |
| `mm_vent_tag_1` | 11×11 | 1 | final-code | Coloured diamond on vent pair 2: same colour = linked vents |
| `mm_vent_tag_2` | 11×11 | 1 | final-code | Coloured diamond on vent pair 3: same colour = linked vents |
| `mm_vent_tag_3` | 11×11 | 1 | final-code | Coloured diamond on vent pair 4: same colour = linked vents |
| `mm_exit_arrow_up` | 20×20 | 1 | final-code | Bouncing arrow pointing up into the exit |
| `mm_exit_arrow_right` | 20×20 | 1 | final-code | Bouncing arrow pointing right into the exit |
| `mm_exit_arrow_down` | 20×20 | 1 | final-code | Bouncing arrow pointing down into the exit |
| `mm_exit_arrow_left` | 20×20 | 1 | final-code | Bouncing arrow pointing left into the exit |
| `mm_pendoor_right` | 32×32 | 1 | final-code | Pen gate on the right side of a pen tile |
| `mm_pendoor_down` | 32×32 | 1 | final-code | Pen gate on the down side of a pen tile |
| `mm_pendoor_left` | 32×32 | 1 | final-code | Pen gate on the left side of a pen tile |
| `mm_pendoor_up` | 32×32 | 1 | final-code | Pen gate on the up side of a pen tile |
| `mm_bulldog_mini_0` | 32×37 | 1 | final-art | Stocky guard with cap and flashlight, walking right, feet at (16, 36) (frame 1 of 2) |
| `mm_bulldog_mini_1` | 32×37 | 1 | final-art | Stocky guard with cap and flashlight, walking right, feet at (16, 36) (frame 2 of 2) |
| `mm_ambusher_mini_0` | 32×37 | 1 | final-art | Tall guard in shades and long coat, walking right, feet at (16, 36) (frame 1 of 2) |
| `mm_ambusher_mini_1` | 32×37 | 1 | final-art | Tall guard in shades and long coat, walking right, feet at (16, 36) (frame 2 of 2) |
| `mm_hawk_mini_0` | 32×37 | 1 | final-art | Camera drone with red lens, alternating rotors, centred at (16, 20) (frame 1 of 2) |
| `mm_hawk_mini_1` | 32×37 | 1 | final-art | Camera drone with red lens, alternating rotors, centred at (16, 20) (frame 2 of 2) |
| `mm_hawk_lock_mini_0` | 32×37 | 1 | final-art | Same drone with white-hot lens during lock-on (frame 1 of 2) |
| `mm_hawk_lock_mini_1` | 32×37 | 1 | final-art | Same drone with white-hot lens during lock-on (frame 2 of 2) |
| `mm_shadow` | 22×8 | 1 | final-code | Flat ink ellipse shadow, 40% alpha |
| `mm_danger_ring` | 30×13 | 1 | final-code | Red and yellow dashes under a hunting chaser |
| `mm_calm_ring` | 30×13 | 1 | final-code | Grey dashes under a harmless chaser |
| `mm_chev_right` | 12×12 | 1 | final-code | Red facing chevron on the floor, pointing right |
| `mm_chev_down` | 12×12 | 1 | final-code | Red facing chevron on the floor, pointing down |
| `mm_chev_left` | 12×12 | 1 | final-code | Red facing chevron on the floor, pointing left |
| `mm_chev_up` | 12×12 | 1 | final-code | Red facing chevron on the floor, pointing up |
| `mm_mark_alert` | 16×16 | 1 | final-code | Marker over a chaser: alert |
| `mm_mark_question` | 16×16 | 1 | final-code | Marker over a chaser: question |
| `mm_mark_heart` | 16×16 | 1 | final-code | Marker over a chaser: heart |
| `mm_mark_zzz` | 16×16 | 1 | final-code | Marker over a chaser: zzz |
| `mm_mark_star` | 9×9 | 1 | final-code | Stun star (orbits a scared chaser) |
| `mm_target_p1` | 20×22 | 1 | final-code | Speech bubble with P1's shape: who a chaser is hunting |
| `mm_target_p2` | 20×22 | 1 | final-code | Speech bubble with P2's shape: who a chaser is hunting |
| `mm_target_p3` | 20×22 | 1 | final-code | Speech bubble with P3's shape: who a chaser is hunting |
| `mm_target_p4` | 20×22 | 1 | final-code | Speech bubble with P4's shape: who a chaser is hunting |
| `mm_box_p1_mini` | 32×32 | 1 | final-art | Cardboard box worn by P1 (eye slit, shape on the side), feet at (16, 30) |
| `mm_box_p2_mini` | 32×32 | 1 | final-art | Cardboard box worn by P2 (eye slit, shape on the side), feet at (16, 30) |
| `mm_box_p3_mini` | 32×32 | 1 | final-art | Cardboard box worn by P3 (eye slit, shape on the side), feet at (16, 30) |
| `mm_box_p4_mini` | 32×32 | 1 | final-art | Cardboard box worn by P4 (eye slit, shape on the side), feet at (16, 30) |
| `mm_crosshair_0` | 32×32 | 1 | final-code | Drone target with sharp red and white brackets (frame 1 of 2) |
| `mm_crosshair_1` | 32×32 | 1 | final-code | Drone target with sharp red and white brackets (frame 2 of 2) |
| `mm_icon_box` | 16×16 | 1 | final-code | HUD box icon |
| `mm_icon_horn` | 16×16 | 1 | final-code | HUD horn icon |
| `mm_icon_donut` | 16×16 | 1 | final-code | HUD donut icon |
| `mm_life` | 16×16 | 1 | final-code | Solo life clapper |
| `mm_life_lost` | 16×16 | 1 | final-code | Greyed out clapper |
| `mm_clock` | 16×16 | 1 | final-code | Gate countdown clock |
| `mm_poof` | 64×64 | 1 | final-art | "Take five!" cloud where a hero was caught (code version is a plain puff) |
| `mm_donut` | 9×9 | 1 | final-code | Single donut for the spill |
| `mm_dust` | 16×12 | 1 | final-code | Crate scrape dust |
| `mm_crate_x` | 16×16 | 1 | final-code | Red X when a crate cannot move |
