# Bomb Squad — art status

Optional-asset pattern (ARCHITECTURE 4.10). `assets.ts` queues shipped files; anything missing is
painted in code (`scene/art/*.ts`) under the **same texture key and frame names**, so a shipped
atlas (Phaser JSON hash) replaces the code art with no code change. All sizes are logical px.

Status: `final-code` = code-drawn on purpose and good enough to ship. `awaiting-art` = code stand-in,
a painted file should replace it. `final-art` = shipped file (none yet).

## Arena tilesets — `bs_tiles_<arena>` from `games/bomb-squad/tiles_<arena>.png/.json`

Arenas: `bunker`, `server_farm`, `ice_station`, `jungle_camp`. 48x48 frames, origin top-left.

| Frame | Size | Frames | Status | For the artist |
|---|---|---|---|---|
| `floor_a`, `floor_b`, `floor_c` | 48x48 | 1 each | final-code | pale bevelled slab, quiet flecks / hairline crack |
| `floor_spawn` | 48x48 | 1 | final-code | floor with faint corner brackets (scene adds the player-colour ring) |
| `wall_border` | 48x48 | 1 | final-art | outer wall block, same material as pillar, light top face + dark 11 px front, ink outline |
| `pillar` | 48x48 | 1 | final-art | inner hard wall: bunker riveted concrete, server rack, frosted locker, mossy stone post |
| `crate` | 48x48 | 1 | final-art | warm planked crate with X brace; per arena: ammo crate, cardboard box, snowy supply crate, camo-strapped crate |
| `crate_burn_0` … `_3` | 48x48 | 4 | final-art | glowing cracks, split, debris, small debris (30 ticks) |
| `ice_a`, `ice_b` (ice_station) | 48x48 | 1 each | final-code | pale blue sheen bands + glints |
| `mud_a`, `mud_b` (jungle_camp) | 48x48 | 1 each | final-art | dark mud with bubbles (static; a 2-frame bubble loop would be nice) |
| `pad_0` … `_3` (server_farm) | 48x48 | 4 | final-code | teal teleport ring with a chasing bright arc |

ART_NEEDS also lists split border pieces (`wall_border_top/_left/…`, corners) and `pillar_b`,
`floor_shadow_n`: not used by the scene yet (one `wall_border` frame for all edges; the floor
shadow under walls is painted by the scene).

## Story places (Update 2) — `bs_tiles_<place>`, `bs_bg_<place>_far/_mid`

Places: `nakatomato`, `nostromop`, `thunderdump`, `volcano_lair`. All four atlases and backgrounds are
shipped (see `art_src/specs/story_kits_a.md` / `_b.md`). The scene checks every optional frame and
falls back to a plain floor or crate when one is missing; `scene/art/tiles.ts` has code stand-ins.

| Place | Frame | Status | Used for |
|---|---|---|---|
| nakatomato | `pad_0..3`, `elevator` | final-art | lift stops; `elevator` is the floor under a stop. The second lift shaft is tinted orange in code |
| nakatomato | `crate` (glass) | final-art | breakable glass block |
| nostromop | `vent` | final-art | air vent floor; the scene draws a pixel arrow over it for the push direction |
| nostromop | `pad_0..3`, `airlock`, `slime_pod` | awaiting-use | not used: Airlock Run has vents only (one new thing per level) |
| thunderdump | `ice_a`, `ice_b` | final-art | oil slick (slippery, same rules as ice) |
| thunderdump | `oil_drum` | final-art | explosive drum |
| thunderdump | `tyre_wall` | final-art | the pillars |
| thunderdump | `oil_slick` | awaiting-use | not used: `ice_a/b` already draw the slick |
| volcano_lair | `lava_crack` | final-art | lava crack floor; the scene adds an orange warning glow (code) |
| volcano_lair | `conveyor_right/down/left/up` | final-art | belt floor |
| volcano_lair | `laser_grid` | awaiting-use | not used |

## Sprites — `bs_sprites` from `games/bomb-squad/bs_sprites.png/.json`

| Frame | Size | Frames | Status | For the artist |
|---|---|---|---|---|
| `bomb_0` … `_2` | 48x48 | 3 | final-code | round ink-outlined bomb (~28 px body at 24,28), fuse spark flicker |
| `bomb_band_p1` … `_p4` | 48x48 | 1 each | final-code | owner band in player colour with the player's shape mark |
| `bomb_flash` | 48x48 | 1 | final-code | white silhouette for the last 30 ticks / chain-lit |
| `flame_center_0` … `_3` | 48x48 | 4 | final-code | plus-shaped fire ball, edge to edge, white core |
| `flame_mid_h_0` … `_3` | 48x48 | 4 | final-code | horizontal segment (rotated for vertical) |
| `flame_tip_0` … `_3` | 48x48 | 4 | final-code | arm tip pointing right (rotated) |
| `fx_explode_flash` | 48x48 | 1 | final-code | soft gold light under the flame for two ticks, off with Reduce flashing |
| `pu_bomb`, `pu_range`, `pu_speed`, `pu_kick`, `pu_shield` | 48x48 | 1 each | final-art | gold token + symbol (bomb+plus, flame+arrow, winged boot, boot kicking bomb, hex shield) |
| `pu_glow_0`, `pu_glow_1` | 48x48 | 2 | final-code | `fbff86` glow ring, slow pulse |
| `pu_sparkle_0` … `_3` | 16x16 | 4 | final-code | white 4-point sparkle |
| `shield_bubble_0` … `_2` | 64x64 | 3 | final-code | translucent hex bubble with moving glint |
| `steel_block` | 48x48 | 1 | final-art | riveted steel crate with hazard-striped front |
| `steel_target_0`, `_1` | 48x48 | 2 | final-code | red/white dashed rim + corner brackets |
| `steel_shadow` | 48x48 | 1 | final-code | ink ellipse, alpha set by the scene |
| `fx_warp` | 48x96 | 1 | final-code | teal light column (scene fades and narrows it) |

Not used yet from ART_NEEDS: `bomb_slide_streak`, `fx_smoke_*`, `pu_burn_*`, `shield_pop_*`,
`fx_kick_*`, `fx_ice_glint_*`, `fx_mud_splat_*`, `ko_ghost_*`, `fx_slam_dust_*`, `fx_warp_1…4`
(the scene uses core particle bursts and tweens for these).

## HUD — `bs_hud` from `games/bomb-squad/hud.png/.json`

| Frame | Size | Status | For the artist |
|---|---|---|---|
| `hud_bomb`, `hud_range`, `hud_speed`, `hud_kick`, `hud_shield` | 16x16 | final-code | stat icons, same symbols as the power-ups |
| `hud_trophy`, `hud_trophy_empty` | 16x16 | final-code | gold star / dark empty star (round wins) |
| `hud_skull` | 16x16 | final-code | KO count |
| `hud_out` | 16x16 | final-code | red X on an out hero's badge |
| `hud_clock` | 16x16 | final-code | timer icon |

## Backdrops — `bs_bg_<arena>_far` / `_mid` from `games/bomb-squad/bg_<arena>_far.png` / `_mid.png`

| Key | Size | Status | For the artist |
|---|---|---|---|
| `bs_bg_<arena>_far` (x4) | 960x540 | final-art | dim wall plates, edge pipe, vent; bunker sandbags, server racks, ice drift + window, jungle leaves |
| `bs_bg_<arena>_mid` (x4) | 960x540 | final-art | optional set dressing in the side columns; drawn only when shipped |

Slow life: blinking lamps (bunker red alarm, server LEDs, ice orange beacon, jungle lamp) are scene
objects, static with Reduced Motion.

## Summary

Of 14 texture keys, 13 still need art. The four arena atlases and shared sprite atlas have
36 frames awaiting art (28 wall and crate frames, two mud tiles, five pickup icons and one steel block).
All eight backdrop layers also await art. The other 66 atlas frames, including the full HUD, are final in code.
