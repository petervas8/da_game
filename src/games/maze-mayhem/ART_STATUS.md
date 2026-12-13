# Maze Mayhem art status

13 keys await art. The 120 remaining entries use final code art, including one board template. All keys have working fallbacks.

Each row describes one texture. Numbered keys are individual animation frames.
Replace a sprite with a transparent PNG in `public/assets/games/maze-mayhem/`.
Drop the `mm_` prefix, for example `bulldog_0.png`. The loader checks for each file separately.
Keep a 1 px ink rim, light from the upper left and no baked shadow.
The board is generated for each maze and occupied seat list. Shared hero atlases, badges, fonts and effects belong to core.

| Texture key | Pixels | Frames | Status | Artist notes |
|---|---|---:|---|---|
| `mm_board_{maze}_{slots}` | 912×528 | 1 | final-code | Whole maze (floor, hedge/stone/ice walls, pens, hatch) painted per maze in code |
| `mm_bg_jungle` | 960×540 | 1 | final-code | Dim, cool backdrop behind the field (jungle) |
| `mm_bg_ruins` | 960×540 | 1 | final-code | Dim, cool backdrop behind the field (ruins) |
| `mm_bg_snow` | 960×540 | 1 | final-code | Dim, cool backdrop behind the field (snow) |
| `mm_stamp_p1_h` | 48×48 | 1 | final-code | Stamped tile for P1: tinted wash + pattern + boot print pair (walking sideways) |
| `mm_stamp_p1_v` | 48×48 | 1 | final-code | Stamped tile for P1: tinted wash + pattern + boot print pair (walking up/down) |
| `mm_stamp_p2_h` | 48×48 | 1 | final-code | Stamped tile for P2: tinted wash + pattern + boot print pair (walking sideways) |
| `mm_stamp_p2_v` | 48×48 | 1 | final-code | Stamped tile for P2: tinted wash + pattern + boot print pair (walking up/down) |
| `mm_stamp_p3_h` | 48×48 | 1 | final-code | Stamped tile for P3: tinted wash + pattern + boot print pair (walking sideways) |
| `mm_stamp_p3_v` | 48×48 | 1 | final-code | Stamped tile for P3: tinted wash + pattern + boot print pair (walking up/down) |
| `mm_stamp_p4_h` | 48×48 | 1 | final-code | Stamped tile for P4: tinted wash + pattern + boot print pair (walking sideways) |
| `mm_stamp_p4_v` | 48×48 | 1 | final-code | Stamped tile for P4: tinted wash + pattern + boot print pair (walking up/down) |
| `mm_pickup_box` | 48×48 | 1 | final-code | Cardboard box pickup with eye slits, bobbed by the scene |
| `mm_pickup_horn` | 48×48 | 1 | final-code | Red air horn pickup with sound lines |
| `mm_pickup_glow` | 44×18 | 1 | final-code | Soft fbff86 glow ellipse under a pickup |
| `mm_horn_carried` | 16×16 | 1 | final-code | Air horn icon over a hero that carries one |
| `mm_cart_full_jungle` | 48×48 | 1 | final-code | Donut cart with donuts, awning tinted for jungle |
| `mm_cart_empty_jungle` | 48×48 | 1 | final-code | Same cart, empty tray, greyed |
| `mm_crate_jungle` | 48×48 | 1 | final-code | Pushable prop crate (light lid, dark front, PROPS stencil) |
| `mm_cart_full_ruins` | 48×48 | 1 | final-code | Donut cart with donuts, awning tinted for ruins |
| `mm_cart_empty_ruins` | 48×48 | 1 | final-code | Same cart, empty tray, greyed |
| `mm_crate_ruins` | 48×48 | 1 | final-code | Pushable prop crate (light lid, dark front, PROPS stencil) |
| `mm_cart_full_snow` | 48×48 | 1 | final-code | Donut cart with donuts, awning tinted for snow |
| `mm_cart_empty_snow` | 48×48 | 1 | final-code | Same cart, empty tray, greyed |
| `mm_crate_snow` | 48×48 | 1 | final-code | Pushable prop crate (light lid, dark front, PROPS stencil) |
| `mm_gate_jungle_up_0` | 48×48 | 1 | final-code | Gate facing up in jungle, from locked red lamp to open green lamp (frame 1 of 5) |
| `mm_gate_jungle_up_1` | 48×48 | 1 | final-code | Gate facing up in jungle, from locked red lamp to open green lamp (frame 2 of 5) |
| `mm_gate_jungle_up_2` | 48×48 | 1 | final-code | Gate facing up in jungle, from locked red lamp to open green lamp (frame 3 of 5) |
| `mm_gate_jungle_up_3` | 48×48 | 1 | final-code | Gate facing up in jungle, from locked red lamp to open green lamp (frame 4 of 5) |
| `mm_gate_jungle_up_4` | 48×48 | 1 | final-code | Gate facing up in jungle, from locked red lamp to open green lamp (frame 5 of 5) |
| `mm_gate_jungle_right_0` | 48×48 | 1 | final-code | Gate facing right in jungle, from locked red lamp to open green lamp (frame 1 of 5) |
| `mm_gate_jungle_right_1` | 48×48 | 1 | final-code | Gate facing right in jungle, from locked red lamp to open green lamp (frame 2 of 5) |
| `mm_gate_jungle_right_2` | 48×48 | 1 | final-code | Gate facing right in jungle, from locked red lamp to open green lamp (frame 3 of 5) |
| `mm_gate_jungle_right_3` | 48×48 | 1 | final-code | Gate facing right in jungle, from locked red lamp to open green lamp (frame 4 of 5) |
| `mm_gate_jungle_right_4` | 48×48 | 1 | final-code | Gate facing right in jungle, from locked red lamp to open green lamp (frame 5 of 5) |
| `mm_gate_jungle_down_0` | 48×48 | 1 | final-code | Gate facing down in jungle, from locked red lamp to open green lamp (frame 1 of 5) |
| `mm_gate_jungle_down_1` | 48×48 | 1 | final-code | Gate facing down in jungle, from locked red lamp to open green lamp (frame 2 of 5) |
| `mm_gate_jungle_down_2` | 48×48 | 1 | final-code | Gate facing down in jungle, from locked red lamp to open green lamp (frame 3 of 5) |
| `mm_gate_jungle_down_3` | 48×48 | 1 | final-code | Gate facing down in jungle, from locked red lamp to open green lamp (frame 4 of 5) |
| `mm_gate_jungle_down_4` | 48×48 | 1 | final-code | Gate facing down in jungle, from locked red lamp to open green lamp (frame 5 of 5) |
| `mm_gate_jungle_left_0` | 48×48 | 1 | final-code | Gate facing left in jungle, from locked red lamp to open green lamp (frame 1 of 5) |
| `mm_gate_jungle_left_1` | 48×48 | 1 | final-code | Gate facing left in jungle, from locked red lamp to open green lamp (frame 2 of 5) |
| `mm_gate_jungle_left_2` | 48×48 | 1 | final-code | Gate facing left in jungle, from locked red lamp to open green lamp (frame 3 of 5) |
| `mm_gate_jungle_left_3` | 48×48 | 1 | final-code | Gate facing left in jungle, from locked red lamp to open green lamp (frame 4 of 5) |
| `mm_gate_jungle_left_4` | 48×48 | 1 | final-code | Gate facing left in jungle, from locked red lamp to open green lamp (frame 5 of 5) |
| `mm_gate_ruins_up_0` | 48×48 | 1 | final-code | Gate facing up in ruins, from locked red lamp to open green lamp (frame 1 of 5) |
| `mm_gate_ruins_up_1` | 48×48 | 1 | final-code | Gate facing up in ruins, from locked red lamp to open green lamp (frame 2 of 5) |
| `mm_gate_ruins_up_2` | 48×48 | 1 | final-code | Gate facing up in ruins, from locked red lamp to open green lamp (frame 3 of 5) |
| `mm_gate_ruins_up_3` | 48×48 | 1 | final-code | Gate facing up in ruins, from locked red lamp to open green lamp (frame 4 of 5) |
| `mm_gate_ruins_up_4` | 48×48 | 1 | final-code | Gate facing up in ruins, from locked red lamp to open green lamp (frame 5 of 5) |
| `mm_gate_ruins_right_0` | 48×48 | 1 | final-code | Gate facing right in ruins, from locked red lamp to open green lamp (frame 1 of 5) |
| `mm_gate_ruins_right_1` | 48×48 | 1 | final-code | Gate facing right in ruins, from locked red lamp to open green lamp (frame 2 of 5) |
| `mm_gate_ruins_right_2` | 48×48 | 1 | final-code | Gate facing right in ruins, from locked red lamp to open green lamp (frame 3 of 5) |
| `mm_gate_ruins_right_3` | 48×48 | 1 | final-code | Gate facing right in ruins, from locked red lamp to open green lamp (frame 4 of 5) |
| `mm_gate_ruins_right_4` | 48×48 | 1 | final-code | Gate facing right in ruins, from locked red lamp to open green lamp (frame 5 of 5) |
| `mm_gate_ruins_down_0` | 48×48 | 1 | final-code | Gate facing down in ruins, from locked red lamp to open green lamp (frame 1 of 5) |
| `mm_gate_ruins_down_1` | 48×48 | 1 | final-code | Gate facing down in ruins, from locked red lamp to open green lamp (frame 2 of 5) |
| `mm_gate_ruins_down_2` | 48×48 | 1 | final-code | Gate facing down in ruins, from locked red lamp to open green lamp (frame 3 of 5) |
| `mm_gate_ruins_down_3` | 48×48 | 1 | final-code | Gate facing down in ruins, from locked red lamp to open green lamp (frame 4 of 5) |
| `mm_gate_ruins_down_4` | 48×48 | 1 | final-code | Gate facing down in ruins, from locked red lamp to open green lamp (frame 5 of 5) |
| `mm_gate_ruins_left_0` | 48×48 | 1 | final-code | Gate facing left in ruins, from locked red lamp to open green lamp (frame 1 of 5) |
| `mm_gate_ruins_left_1` | 48×48 | 1 | final-code | Gate facing left in ruins, from locked red lamp to open green lamp (frame 2 of 5) |
| `mm_gate_ruins_left_2` | 48×48 | 1 | final-code | Gate facing left in ruins, from locked red lamp to open green lamp (frame 3 of 5) |
| `mm_gate_ruins_left_3` | 48×48 | 1 | final-code | Gate facing left in ruins, from locked red lamp to open green lamp (frame 4 of 5) |
| `mm_gate_ruins_left_4` | 48×48 | 1 | final-code | Gate facing left in ruins, from locked red lamp to open green lamp (frame 5 of 5) |
| `mm_gate_snow_up_0` | 48×48 | 1 | final-code | Gate facing up in snow, from locked red lamp to open green lamp (frame 1 of 5) |
| `mm_gate_snow_up_1` | 48×48 | 1 | final-code | Gate facing up in snow, from locked red lamp to open green lamp (frame 2 of 5) |
| `mm_gate_snow_up_2` | 48×48 | 1 | final-code | Gate facing up in snow, from locked red lamp to open green lamp (frame 3 of 5) |
| `mm_gate_snow_up_3` | 48×48 | 1 | final-code | Gate facing up in snow, from locked red lamp to open green lamp (frame 4 of 5) |
| `mm_gate_snow_up_4` | 48×48 | 1 | final-code | Gate facing up in snow, from locked red lamp to open green lamp (frame 5 of 5) |
| `mm_gate_snow_right_0` | 48×48 | 1 | final-code | Gate facing right in snow, from locked red lamp to open green lamp (frame 1 of 5) |
| `mm_gate_snow_right_1` | 48×48 | 1 | final-code | Gate facing right in snow, from locked red lamp to open green lamp (frame 2 of 5) |
| `mm_gate_snow_right_2` | 48×48 | 1 | final-code | Gate facing right in snow, from locked red lamp to open green lamp (frame 3 of 5) |
| `mm_gate_snow_right_3` | 48×48 | 1 | final-code | Gate facing right in snow, from locked red lamp to open green lamp (frame 4 of 5) |
| `mm_gate_snow_right_4` | 48×48 | 1 | final-code | Gate facing right in snow, from locked red lamp to open green lamp (frame 5 of 5) |
| `mm_gate_snow_down_0` | 48×48 | 1 | final-code | Gate facing down in snow, from locked red lamp to open green lamp (frame 1 of 5) |
| `mm_gate_snow_down_1` | 48×48 | 1 | final-code | Gate facing down in snow, from locked red lamp to open green lamp (frame 2 of 5) |
| `mm_gate_snow_down_2` | 48×48 | 1 | final-code | Gate facing down in snow, from locked red lamp to open green lamp (frame 3 of 5) |
| `mm_gate_snow_down_3` | 48×48 | 1 | final-code | Gate facing down in snow, from locked red lamp to open green lamp (frame 4 of 5) |
| `mm_gate_snow_down_4` | 48×48 | 1 | final-code | Gate facing down in snow, from locked red lamp to open green lamp (frame 5 of 5) |
| `mm_gate_snow_left_0` | 48×48 | 1 | final-code | Gate facing left in snow, from locked red lamp to open green lamp (frame 1 of 5) |
| `mm_gate_snow_left_1` | 48×48 | 1 | final-code | Gate facing left in snow, from locked red lamp to open green lamp (frame 2 of 5) |
| `mm_gate_snow_left_2` | 48×48 | 1 | final-code | Gate facing left in snow, from locked red lamp to open green lamp (frame 3 of 5) |
| `mm_gate_snow_left_3` | 48×48 | 1 | final-code | Gate facing left in snow, from locked red lamp to open green lamp (frame 4 of 5) |
| `mm_gate_snow_left_4` | 48×48 | 1 | final-code | Gate facing left in snow, from locked red lamp to open green lamp (frame 5 of 5) |
| `mm_exit_arrow_up` | 24×24 | 1 | final-code | Bouncing arrow pointing up into the exit |
| `mm_exit_arrow_right` | 24×24 | 1 | final-code | Bouncing arrow pointing right into the exit |
| `mm_exit_arrow_down` | 24×24 | 1 | final-code | Bouncing arrow pointing down into the exit |
| `mm_exit_arrow_left` | 24×24 | 1 | final-code | Bouncing arrow pointing left into the exit |
| `mm_pendoor_right` | 48×48 | 1 | final-code | Pen gate on the right side of a pen tile |
| `mm_pendoor_down` | 48×48 | 1 | final-code | Pen gate on the down side of a pen tile |
| `mm_pendoor_left` | 48×48 | 1 | final-code | Pen gate on the left side of a pen tile |
| `mm_pendoor_up` | 48×48 | 1 | final-code | Pen gate on the up side of a pen tile |
| `mm_bulldog_0` | 48×56 | 1 | final-art | Stocky guard with cap and flashlight, walking right, feet at (24, 55) (frame 1 of 2) |
| `mm_bulldog_1` | 48×56 | 1 | final-art | Stocky guard with cap and flashlight, walking right, feet at (24, 55) (frame 2 of 2) |
| `mm_ambusher_0` | 48×56 | 1 | final-art | Tall guard in shades and long coat, walking right, feet at (24, 55) (frame 1 of 2) |
| `mm_ambusher_1` | 48×56 | 1 | final-art | Tall guard in shades and long coat, walking right, feet at (24, 55) (frame 2 of 2) |
| `mm_hawk_0` | 48×56 | 1 | final-art | Camera drone with red lens, alternating rotors, centred at (24, 30) (frame 1 of 2) |
| `mm_hawk_1` | 48×56 | 1 | final-art | Camera drone with red lens, alternating rotors, centred at (24, 30) (frame 2 of 2) |
| `mm_hawk_lock_0` | 48×56 | 1 | final-art | Same drone with white-hot lens during lock-on (frame 1 of 2) |
| `mm_hawk_lock_1` | 48×56 | 1 | final-art | Same drone with white-hot lens during lock-on (frame 2 of 2) |
| `mm_shadow` | 34×12 | 1 | final-code | Flat ink ellipse shadow, 40% alpha |
| `mm_danger_ring` | 46×20 | 1 | final-code | Red and yellow dashes under a hunting chaser |
| `mm_calm_ring` | 46×20 | 1 | final-code | Grey dashes under a harmless chaser |
| `mm_chev_right` | 16×16 | 1 | final-code | Red facing chevron on the floor, pointing right |
| `mm_chev_down` | 16×16 | 1 | final-code | Red facing chevron on the floor, pointing down |
| `mm_chev_left` | 16×16 | 1 | final-code | Red facing chevron on the floor, pointing left |
| `mm_chev_up` | 16×16 | 1 | final-code | Red facing chevron on the floor, pointing up |
| `mm_mark_alert` | 16×16 | 1 | final-code | Marker over a chaser: alert |
| `mm_mark_question` | 16×16 | 1 | final-code | Marker over a chaser: question |
| `mm_mark_heart` | 16×16 | 1 | final-code | Marker over a chaser: heart |
| `mm_mark_zzz` | 16×16 | 1 | final-code | Marker over a chaser: zzz |
| `mm_mark_star` | 9×9 | 1 | final-code | Stun star (orbits a scared chaser) |
| `mm_target_p1` | 24×26 | 1 | final-code | Speech bubble with P1's shape: who a chaser is hunting |
| `mm_target_p2` | 24×26 | 1 | final-code | Speech bubble with P2's shape: who a chaser is hunting |
| `mm_target_p3` | 24×26 | 1 | final-code | Speech bubble with P3's shape: who a chaser is hunting |
| `mm_target_p4` | 24×26 | 1 | final-code | Speech bubble with P4's shape: who a chaser is hunting |
| `mm_box_p1` | 48×48 | 1 | final-art | Cardboard box worn by P1 (eye slit, shape on the side), feet at (24, 44) |
| `mm_box_p2` | 48×48 | 1 | final-art | Cardboard box worn by P2 (eye slit, shape on the side), feet at (24, 44) |
| `mm_box_p3` | 48×48 | 1 | final-art | Cardboard box worn by P3 (eye slit, shape on the side), feet at (24, 44) |
| `mm_box_p4` | 48×48 | 1 | final-art | Cardboard box worn by P4 (eye slit, shape on the side), feet at (24, 44) |
| `mm_crosshair_0` | 48×48 | 1 | final-code | Drone target with sharp red and white brackets (frame 1 of 2) |
| `mm_crosshair_1` | 48×48 | 1 | final-code | Drone target with sharp red and white brackets (frame 2 of 2) |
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
