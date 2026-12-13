# Bridge Brawl — art needs

Everything the Bridge Brawl scene needs to draw. Follow `ART_BIBLE.md`: Resurrect 64 palette, 1 px ink
(`18141f`) outline on every **gameplay** sprite, top-left light, no sub-pixel art, nearest neighbour, never
scale by a non-integer factor. Backgrounds have no ink outline and are fogged and quiet.
Raw generator output goes to `art_src/raw/bridge_brawl/…`; shipped files are written by the tools to
`public/assets/games/bridge-brawl/` (names are lower snake_case, listed in `ASSET_MANIFEST.json`).
Geometry and screen positions: `README.md` ("Coordinates", "Drawing the bridge strip").

Player identity (never colour alone): **P1 = red + circle mark**, **P2 = blue + diamond mark**
(`PLAYER_COLORS`, `PLAYER_SHAPES`). Brick colours must not be red or blue so balls and shields stand out
(use teal, orange, violet, wood, grey, gold).

## 1. Atlas `bb_sprites` (PNG + Phaser JSON hash)

All frame sizes in px (w x h). Origin = centre unless noted. Every frame is transparent, 1 px ink outline.

### Shields (riot shields on rails), per player `p1`, `p2`

Built from three tiles so Wide (108 px) needs no extra art: normal = cap + 4 mid + cap (72), Wide = cap +
7 mid + cap (108).

| Frame | Size | Notes |
|---|---|---|
| `shield_p1_cap_top`, `shield_p1_mid`, `shield_p1_cap_bottom` | 12x12 each | `mid` tiles vertically. Player colour body, white shape mark on `mid` repeated every 24 px |
| `shield_p2_cap_top`, `shield_p2_mid`, `shield_p2_cap_bottom` | 12x12 each | same, blue + diamond |
| `shield_flash_mid` | 12x12 | solid white mask for the 2-tick hit flash (also used on caps) |
| `shield_wide_glow_cap` | 12x12 | 1 px `fbff86` rim variant of the caps while Wide is active (top, bottom: flip Y) |
| `launch_arrow_0`, `launch_arrow_1` | 16x8 | small chevron over a stuck ball, 2-frame pulse (white/`fbff86`) |

### Balls (12x12), per player

| Frame | Size | Notes |
|---|---|---|
| `ball_p1_0` | 12x12 | normal, red, white cross mark |
| `ball_p1_1` | 12x12 | fast (speed > 450 px/s): bright rim, streak implied by the engine trail |
| `ball_p1_2`, `ball_p1_3` | 12x12 | stuck/ready pulse (outline `fbff86` / white) |
| `ball_p2_0` ... `ball_p2_3` | 12x12 | blue, white diamond mark, same four states |
| `ball_twin_ring_0`, `ball_twin_ring_1` | 20x20 | thin ring drawn around a Twin ball (2-frame rotate) |
| `trail_p1`, `trail_p2` | 4x4 | trail dots in player colour (square) |

### Bricks (cell = 24x20, origin top-left)

Breakable bricks: full saturation, ink outline, 1 px light top edge.

| Frame | Size | Notes |
|---|---|---|
| `brick_color_a_0`, `brick_color_b_0`, `brick_color_c_0` | 24x20 | teal / orange / violet toy-block look, +20 |
| `brick_big_0` | 24x20 | big brick, thicker plate and rivets (2 hits, +50) |
| `brick_big_1` | 24x20 | big brick, cracked (1 hit left) |
| `brick_plank_0` | 24x20 | wooden plank with nails, warm brown: the objective brick, must read first |
| `brick_plank_sparkle_0` ... `_3` | 8x8 | 4-frame white sparkle overlay for plank bricks (slow, 1 plank at a time, staggered by the engine) |
| `brick_stone_0` | 24x20 | grey stone/steel with rivets, no top highlight, clearly NOT breakable |
| `brick_stone_spark_0` | 24x20 | white flash for stone hits |
| `brick_x2_0` | 24x20 | gold plate, big "2" |
| `brick_x3_0` | 24x20 | gold plate, big "3", brighter |
| `brick_jinx_0` | 24x20 | purple plate, black cat-skull mark, jagged edge |
| `brick_wide_0` | 24x20 | teal plate, two outward arrows |
| `brick_twin_0` | 24x20 | white plate, two small balls |
| `brick_tnt_0`, `brick_tnt_1` | 24x20 | red dynamite bundle, lit fuse, 2-frame flicker |
| `brick_flash_0` | 24x20 | solid white mask for the hit flash (all bricks) |
| `brick_poof_0` ... `_3` | 24x20 | 4-frame smoke poof used when planks respawn |
| `brick_crack_0` | 24x20 | optional extra: crack overlay for big bricks |

Specials must read in greyscale by silhouette: "2"/"3" numerals, skull, arrows, two circles, bundle.

### Special icons (HUD and pop-up banners)

`icon_x2`, `icon_x3`, `icon_jinx`, `icon_wide`, `icon_twin`, `icon_tnt` — 16x16 each, 1 px ink, 2-3 colours.

### Bumpers (Rooftop Gap)

| Frame | Size | Notes |
|---|---|---|
| `bumper_0`, `bumper_1` | 20x20 | round pinball bumper, 2-frame idle (r = 10 in the sim), pink/yellow, ink outline |
| `bumper_hit` | 20x20 | squashed flash frame |
| `bumper_rail_cap` | 6x6 | top/bottom end of the rail (flip Y for the bottom) |
| `bumper_rail_mid` | 6x8 | vertical tile, dark, no outline (decoration) |

### FX frames

| Frame | Size | Notes |
|---|---|---|
| `fx_tnt_0` ... `fx_tnt_4` | 72x60 | 5-frame explosion centred on the TNT cell, covers the 3x3 neighbourhood; follow the explosion recipe in ART_BIBLE section 8; frame 0 is a 2-tick white flash |
| `fx_goal_stripe` | 18x20 | vertical tile for the goal flash column behind a shield (additive, 4 tiles per 80 px); hazard-yellow/white stripes |
| `fx_dash_0` ... `fx_dash_2` | 12x24 | speed streak behind a dashing shield, 3 frames, white to `9babb2` |
| `fx_plank_dust_0` ... `_3` | 36x12 | dust puff when a plank lands on the bridge strip |
| `fx_trophy_shine_0` ... `_3` | 40x40 | star shine around the trophy, 4 frames (also the win glint) |
| `fx_plus_0` | 7x7 | small plus spark, white (extra to the shared hit sparks) |

### HUD and score card pieces

The score card itself uses the shared `ui.panel`, bitmap fonts and button hints. Only icons and badges are specific.

| Frame | Size | Notes |
|---|---|---|
| `hud_mult_x1`, `hud_mult_x2`, `hud_mult_x3` | 24x16 | multiplier badge next to the hero; x1 dim, x2 gold, x3 bright gold. Shown when x > 1 |
| `hud_timer_wide`, `hud_timer_twin` | 16x16 | small icon at the head of a 24x4 bar (the bar is drawn by code) |
| `hud_safety_clock_0`, `hud_safety_clock_1` | 24x24 | clock with a red rim, shown in the last 15 s of the level, 2-frame pulse |
| `card_icon_trophy`, `card_icon_block`, `card_icon_mult`, `card_icon_goal`, `card_icon_lost`, `card_icon_total` | 16x16 each | one per score card row (trophy bonus, block points, multiplier, goals, lost balls, total) |
| `card_crown` | 24x24 | crown over the level winner's column |
| `card_stamp_plate` | 80x28 | plate behind the "TROPHY!" / "TIME UP" stamp text |

## 2. Bridge strip (top 80 px), per arena `canyon`, `rooftop`, `mansion`

Positions come from `data/strip.ts`: deck line `y = 72`, planks 36x8, rock at x 456..504.
Heroes (96x96 cells, standing height 56) stand with their feet on `y = 72`, so their heads reach about y 16.
Keep the strip **quiet**: heroes and the trophy must pop.

| File / frame | Size | Notes |
|---|---|---|
| `strip_<arena>_bg.png` | 960x80 | static strip background: `canyon` canyon walls and sky, `rooftop` neon city gap between two roofs, `mansion` balcony over a chandelier ballroom. No ink outline, fogged. The last 2 rows form a light edge (the top wall of the field) |
| `strip_<arena>_ledge` | 36x8 | cliff / roof / balcony top surface, tiles horizontally to the left of the bridge start (right side: flip X) |
| `strip_<arena>_ledge_end` | 12x16 | the post/edge where the first plank attaches (right side: flip X) |
| `strip_<arena>_rock` | 48x24 | trophy plinth at x 456..504, y 56..80 (rock / AC unit with a neon sign / marble pedestal) |
| `strip_plank_a`, `strip_plank_b` | 36x8 | shared wooden bridge plank, 2 variants alternated for rhythm. Same wood as `brick_plank_0` so players link the two |
| `strip_trophy_0`, `strip_trophy_1` | 32x32 | trophy sitting on the plinth (x 464..496, y 24..56), 2-frame glint |
| `strip_rope_post` | 4x20 | optional rope post every 4th plank (decoration, no outline) |

The racers are the existing hero atlases (`idle`, `run`, `victory`, `hurt`, `ko`); no new hero art is needed.

## 3. Arena field art (960x540, per arena)

| File | Size | Notes |
|---|---|---|
| `bg_<arena>_far.png` | 960x540 | far layer, fogged (`depth far`): canyon sky and mesa, neon skyline, mansion hall windows |
| `bg_<arena>_mid.png` | 960x540 | mid layer set dressing (props at the edges, quiet centre), transparent play area |
| `floor_<arena>.png` | 960x460 | the play surface (y 80..540): lightest, flattest area, 2 px highlight at the edges, nothing busy behind the bricks. Includes the dim rails at x 16..32 and x 928..944 and the dark goal pits behind the shields (x 0..18, 942..960) |
| `goalpit_tile` | 18x20 | optional tile for the goal pit if it is drawn by code (right side: flip X) |

Rooftop gap walls and Mansion stone bricks use the same `brick_stone_0`; nothing extra is needed for them.

## 4. Preview

`preview_bridge_brawl` 480x270 (`public/assets/ui/preview_bridge_brawl.png`): two heroes on opposite
cliffs over a canyon, the bridge half built, a brick wall between two shields with two balls in flight
(one red, one blue), trophy on a rock in the middle.

## 5. Count

About 100 atlas frames (shields 7, balls 14, bricks 25, icons 6, bumpers 5, FX 22, HUD 14), 3 strip
backgrounds + 3 ledge sets + 3 plinths, 3 far + 3 mid + 3 floor plates, 1 preview.
