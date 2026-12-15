# Maze Mayhem — art needs (v1, historical)

> Out of date since Maze v2 (UPDATE_3): 32 px tiles, five building kits, no jungle / ruins / snow.
> The current list is `ART_STATUS.md`; the kit keys are in `art_src/specs/maze_v2_kits.md`.

Everything the Maze Mayhem scene needs to draw. Follow `ART_BIBLE.md`: Resurrect 64 palette, 1 px ink
(`18141f`) outline on every **gameplay** sprite, top-left light, nearest neighbour, never scale by a
non-integer factor. Raw generator output goes to `art_src/raw/maze_mayhem/…`; shipped files are written
by the tools to `public/assets/games/maze-mayhem/` (lower snake_case, listed in `ASSET_MANIFEST.json`).
Geometry: `README.md` ("Coordinates", "MazeGrid").

Readability first (ART_BIBLE section 7, visual hierarchy):

1. Heroes and chasers: ink outline, full saturation, biggest motion.
2. Pickups, carts, crates, exit gate: outline plus bob or sparkle.
3. **Paths are flat and pale**, one quiet texture, so boot prints read on top. **Walls are chunky**:
   ink outline, clear light top face, darker front face, 2 px light edge where they meet the floor.
4. Decoration (vines, snow drifts, cracks) only on wall tops, never on the floor, no outline.

Player identity is never colour alone: P1 red circle, P2 blue diamond, P3 yellow triangle, P4 green
square (`PLAYER_COLORS`, `PLAYER_SHAPES`). Floors and walls must not use those four hues at full
saturation.

Grid: tiles are **48 x 48**, origin top-left; the field is 19 x 11 tiles (912 x 528).

## 1. Tiles, per theme `jungle`, `ruins`, `snow` (atlas `mm_tiles_<theme>`)

| Frame | Size | Notes |
|---|---|---|
| `floor_<theme>_0` ... `_3` | 48x48 | path floor, 4 quiet variants (engine picks by tile hash). Pale, low contrast: jungle = trodden sand, ruins = pale flagstone, snow = packed snow. No outline |
| `wall_<theme>_<mask>` | 48x48 | 16 autotile frames, `mask` 0-15 = which neighbours are walls (bit 1 up, 2 right, 4 down, 8 left). Ink outline only on edges facing a path. Top face light, 10-12 px darker front face on the bottom edge when the tile below is a path. Jungle = camo-net hedge / sandbags, ruins = mossy stone blocks with gold inlay, snow = ice blocks with orange marker poles |
| `wall_<theme>_deco_0` ... `_3` | 48x48 | optional overlays on wall tops (vines, broken column, snow cap). No outline, low contrast |
| `pen_<theme>_floor` | 48x48 | start pen floor: a film-set "start mark" pad, neutral grey with a frame; the player colour + shape is drawn by the engine on top |
| `pen_door_0`, `pen_door_1` | 48x48 | pen gate on the mouth side: open / closed (unused pens stay closed). Ship `_up`, `_down`, `_left`, `_right` versions (no sprite rotation, ART_BIBLE section 2) |
| `spawn_<theme>` | 48x48 | chaser spawn decal on the floor (doghouse hatch / stone trapdoor / snow hut door). No outline, darker than floor but clearly not a wall |
| `exit_<theme>_closed` | 48x48 | exit gate in the border wall: same wall material with a big shut gate and a red light |
| `exit_<theme>_open_0` ... `_3` | 48x48 | gate opening (4 frames), last frame open with a green light and a bright floor beyond |
| `exit_arrow_0`, `exit_arrow_1` | 24x24 | bouncing arrow pointing into the open exit (2 frames, `fbff86`/white) |

Background behind the field (only the 6 px top and bottom bands and the 24 px sides show):
`bg_<theme>.png` 960x540, fogged, no outline.

## 2. Boot prints (atlas `mm_sprites`)

| Frame | Size | Notes |
|---|---|---|
| `print_p1` ... `print_p4` | 32x32 | boot print pair in the player colour with the player shape stamped in the heel. Drawn centred on the tile. Ship two versions, `_h` (walking sideways) and `_v` (walking up/down); flip for the reverse. Must read on all three floors |
| `print_poof_0` ... `_2` | 24x24 | tiny dust puff when a stamp lands (3 frames) |

## 3. Heroes

Heroes are the shared 96x96 character atlases (walk, idle). Draw the feet at the hero centre + 14 px so
the body stands in its lane. Extras for this game:

| Frame | Size | Frames | Notes |
|---|---|---|---|
| `box_disguise_0` ... `_3` | 48x48 | 4 | cardboard box worn over the hero (walk bob, 4 frames). Small eye slit, player shape drawn on the side by the engine. Blink in the last second (engine) |
| `horn_carried` | 16x16 | 1 | air horn floating over a hero that has one (`hasHorn`) |
| `caught_ring_0` ... `_7` | 40x40 | 8 | "Take five!" pen timer ring filling over 1.5 s (`waitTicks`) |
| `take_five_poof_0` ... `_4` | 64x64 | 5 | poof cloud where the hero was caught (`capture` x, y) |

## 4. Chasers (atlas `mm_chasers`, cell 64x64, feet at (32, 56), facing right)

Clear hazards: ink outline, sharp shapes, red/yellow accents. Each must be told apart by silhouette.

| Frame | Frames | Notes |
|---|---|---|
| `bulldog_walk_0` ... `_3` | 4 | stocky security guard with a bulldog face/cap, flashlight. Up and down need own frames: `bulldog_walk_up_0..3`, `bulldog_walk_down_0..3` (left = flip X) |
| `ambusher_walk_*` | 4 x 3 dirs | lanky guard in a long coat and shades, crouched posture, sneaky. Same direction set |
| `<guard>_eat_0` ... `_3` | 4 | munching donuts (lured/eating) |
| `<guard>_scared_0` ... `_3` | 4 | running with hands up, sweat drops (scared) |
| `<guard>_idle_0`, `_1` | 2 | waiting at spawn / looking around (patrol), drawn dimmer by the engine while `waiting` |
| `hawkeye_fly_0` ... `_3` | 4 | camera drone with a single big red lens and rotors, top-down-ish; drawn 16 px above its shadow |
| `hawkeye_lock_0`, `_1` | 2 | lens flaring red: hover warning in the last ~20 ticks |
| `hawkeye_scared_0`, `_1` | 2 | wobbling, sparks |
| `chaser_shadow` | 1 (32x12) | flat ink ellipse, 35% alpha (all three; drone shadow sits on the floor) |

Markers over chasers:

| Frame | Size | Notes |
|---|---|---|
| `target_bubble` | 24x24 | speech-bubble frame; the engine puts the target player's shape + colour inside (`targetPlayer`) |
| `mark_alert` | 16x16 | "!" when a guard spots someone (`spotted`) |
| `mark_question` | 16x16 | "?" when fooled or on patrol |
| `mark_heart` | 16x16 | lured by donuts |
| `crosshair_0`, `crosshair_1` | 48x48 | drone sweep target on `aimX, aimY` (2-frame pulse, red/white). Hazard look: sharp corners |

## 5. Tools and props (atlas `mm_sprites`)

| Frame | Size | Frames | Notes |
|---|---|---|---|
| `pickup_box_0` ... `_3` | 48x48 | 4 | folded cardboard box on the floor, gentle bob + sparkle |
| `pickup_horn_0` ... `_3` | 48x48 | 4 | red air horn can, bob + sparkle |
| `pickup_respawn_0` ... `_2` | 48x48 | 3 | pop-in sparkle |
| `cart_full_<theme>` | 48x48 | 1 | donut cart (striped awning; theme tint: jungle green, ruins gold, snow orange) |
| `cart_empty_<theme>` | 48x48 | 1 | same cart, empty tray, duller |
| `donut_spill_0` ... `_3` | 48x48 | 4 | donuts bursting out (`lureSpill`), then a small pile frame |
| `crate_<theme>` | 48x48 | 1 | prop crate: solid obstacle look (ink outline, light top face, dark front face), "PROPS" stencil. Must look pushable, unlike walls |
| `crate_dust_0` ... `_2` | 48x24 | 3 | scrape dust behind a sliding crate (`cratePush`) |
| `crate_blocked` | 16x16 | 1 | small red "X" pop over a crate that will not move (`crateBlocked`) |

## 6. FX

| Frame | Size | Frames | Notes |
|---|---|---|---|
| `fx_horn_blast_0` ... `_4` | 96x96 | 5 | expanding sound rings (`scared`) |
| `fx_fooled_0` ... `_2` | 32x32 | 3 | swirl over a fooled chaser |
| `fx_gate_burst_0` ... `_4` | 96x96 | 5 | light burst when the exit opens (`gateOpen`). Respect reduced flashes (engine) |
| `fx_exit_dash_0` ... `_2` | 48x48 | 3 | speed streaks as a hero runs out |
| `fx_plus100` | 32x16 | 1 | "+100" pop for fooled / lured / scared (numbers may instead use the shared bitmap font) |

## 7. HUD and score card

| Frame | Size | Notes |
|---|---|---|
| `hud_progress_frame` | 160x16 | frame for the stamp progress bar (fill drawn by code) |
| `hud_life` | 16x16 | solo life icon (film clapper), plus `hud_life_lost` greyed |
| `hud_tool_box`, `hud_tool_horn`, `hud_tool_cart` | 16x16 each | tool icons for player badges and the help card |
| `hud_gate_clock` | 24x24 | versus gate countdown clock |
| `card_icon_tracks`, `card_icon_fooled`, `card_icon_lured`, `card_icon_scared`, `card_icon_cantcatch`, `card_icon_exit`, `card_icon_total` | 16x16 each | one per score card row |
| `card_stamp_plate` | 80x28 | plate behind "ESCAPED!" / "GATE SHUT" / "OUT OF TAKES" |
| `preview_maze_mayhem` | 480x270 | menu preview illustration (ART_BIBLE game preview) |
