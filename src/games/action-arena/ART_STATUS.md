# Action Arena — art status

Every texture key the scene uses. `final-code`: the code-drawn version is good enough to ship.
`awaiting-art`: a code-drawn stand-in works now; real art replaces it automatically once the file exists
(atlas frames in `public/assets/games/action-arena/arena_sprites.png/.json`, platforms as single PNGs in
`public/assets/games/action-arena/<key>.png`, backdrops in `public/assets/env/<arena>/`).
Heroes come from the shared character sprites (`src/core/characters`), not from this list.
Hazards of the jungle, server and wedding arenas (swinging log, laser sweep, cork volley) are drawn in
code from hazard data and have no sprite key yet.
Update 2 adds four story stages (section at the end).

**95 keys + 36 Update 2 rows (below): the four story stages are fully final-art; steam and coins are drawn in code on purpose.**

## Atlas `arena_sprites`

| Frames | Status | Size | Frames | Description for the artist |
|---|---|---|---|---|
| `arena_proj_shot_0`…`_1` | final-code | 14x10 | 2 | default kit shot: white-yellow energy pellet, 2-frame flicker |
| `arena_proj_bullet_0`…`_1` | final-code | 12x6 | 2 | McPain pistol bullet, brass with a short white streak |
| `arena_proj_minigun_0`…`_1` | final-code | 10x6 | 2 | Governator minigun tracer, orange-yellow |
| `arena_proj_bouquet_0`…`_3` | final-art | 18x18 | 4 | Bride bouquet (white/pink flowers, green stems), 4 spin frames |
| `arena_proj_chicken_0`…`_3` | final-art | 22x16 | 4 | DeadFool rubber chicken, yellow with red comb, 4 spin frames |
| `arena_trap_chair_0`…`_2` | final-art | 28x28 | 3 | McPain office chair with a lit fuse taped on, 3 roll frames (castor wheels turn) |
| `arena_trap_chair_arm` | final-code | 28x28 | 1 | 1-frame red blink overlay for the 6 arming ticks |
| `arena_trap_peel` | final-art | 22x10 | 1 | DeadFool banana peel, bright yellow, origin bottom-centre |
| `arena_wave_dust_0`…`_2` | final-code | 26x18 | 3 | default ground-pound wave: dust and pebbles |
| `arena_wave_kernel_0`…`_2` | final-code | 28x20 | 3 | Tuxinator Kernel Panic: blue-white glitch shockwave with pixel noise |
| `arena_wave_cake_0`…`_2` | final-code | 30x18 | 3 | Bride Cake Cutter: cream and pink frosting splash (it slows) |
| `arena_fx_explosion_0`…`_4` | final-art | 84x76 | 5 | Prop Bomb blast. Frame 0 is a 2-tick white flash, then `fbff86` → `f79617` → `ea4f36` → smoke |
| `arena_fx_explosion_small_0`…`_4` | final-art | 72x64 | 5 | office chair blast, same recipe |
| `arena_fx_thorns_0`…`_3` | final-art | 56x48 | 4 | Bride bouquet burst: thorny vines and petals, lingers 20 ticks (multi-hit) |
| `arena_fx_confetti_0`…`_2` | final-art | 64x40 | 3 | DeadFool Confetti Cannon blast under his feet, origin top-centre |
| `arena_item_burger` | final-art | 20x20 | 1 | big burger; heals |
| `arena_item_bomb` | final-art | 20x20 | 1 | round prop bomb with a studio "PROP" stencil (no text: use a clapper stripe) |
| `arena_item_bomb_lit_0`…`_1` | final-art | 20x20 | 2 | lit fuse, 2-frame flicker; the scene blinks faster as `fuse` runs down |
| `arena_item_drink` | final-art | 20x20 | 1 | energy drink can, lightning mark |
| `arena_item_bubble` | final-art | 20x20 | 1 | soap-bubble orb with a shine |
| `arena_bubble_ring_0`…`_1` | final-code | 64x72 | 2 | ring drawn around a hero who carries a Bubble, 2 frames |
| `arena_item_sparkle_0`…`_3` | final-code | 8x8 | 4 | sparkle on items lying on the floor (they are collectibles, hierarchy level 2) |
| `arena_crane_trolley` | final-art | 32x16 | 1 | trolley that runs along the rail, origin bottom-centre |
| `arena_crane_cable` | final-code | 2x8 | 1 | vertical tile |
| `arena_crane_claw_0`…`_1` | final-art | 24x16 | 2 | closed / open claw, origin top-centre |
| `arena_fx_spark_l_0`…`_2` | final-code | 16x16 | 3 | light hit spark (white core, yellow, orange) |
| `arena_fx_spark_m_0`…`_2` | final-code | 24x24 | 3 | medium hit spark |
| `arena_fx_spark_h_0`…`_3` | final-code | 40x40 | 4 | heavy hit spark with a star burst |
| `arena_fx_clank_0`…`_1` | final-code | 20x20 | 2 | armoured hit (grey-white, no flinch) |
| `arena_fx_clash_0`…`_2` | final-code | 32x32 | 3 | two attacks cancelling: crossed streaks |
| `arena_shield_0`…`_4` | final-code | 80x80 | 5 | shield bubble at full size (radius 38); smaller sizes `arena_shield_1` … `_4` at 68, 56, 44, 32 px so the engine picks a size instead of scaling |
| `arena_fx_shield_crack_0`…`_3` | final-code | 80x80 | 4 | shield break glass burst |
| `arena_fx_dizzy_0`…`_3` | final-code | 24x12 | 4 | stars over the head (shield break, stun) |
| `arena_fx_status_slow` | final-code | 12x12 | 1 | status icons over the head; each a different shape, not just colour |
| `arena_fx_status_freeze` | final-code | 12x12 | 1 | code-drawn effect / overlay |
| `arena_fx_status_burn` | final-code | 12x12 | 1 | code-drawn effect / overlay |
| `arena_fx_status_root` | final-code | 12x12 | 1 | code-drawn effect / overlay |
| `arena_fx_status_slip` | final-code | 12x12 | 1 | code-drawn effect / overlay |
| `arena_fx_status_silence` | final-code | 12x12 | 1 | code-drawn effect / overlay |
| `arena_fx_status_stun` | final-code | 12x12 | 1 | code-drawn effect / overlay |
| `arena_fx_freeze_overlay` | final-code | 48x64 | 1 | ice block overlay for freeze |
| `arena_fx_charge_0`…`_2` | final-code | 32x32 | 3 | Heavy charge glow per level (pulse, origin at the fist) |
| `arena_fx_ko_0`…`_4` | final-code | 96x96 | 5 | KO burst at the screen edge (origin centre; the scene rotates it to face inward — allowed, it is FX) |
| `arena_fx_counter_0`…`_1` | final-code | 48x48 | 2 | counter flash |
| `arena_fx_reflect_0`…`_1` | final-code | 32x32 | 2 | reflect flash |
| `arena_respawn_pad_0`…`_1` | final-code | 56x12 | 2 | hover platform under a respawning hero, origin top-centre, 2-frame glow |
| `arena_hud_edge_arrow` | final-code | 16x16 | 1 | off-screen hero arrow (if the shared PlayerTag edge arrow is not used) |
| `arena_hazard_blimp_0`…`_1` | final-art | 130x52 | 2 | billboard blimp (hit size 130x52), 2-frame propeller; mirrored when it comes from the right |
| `arena_hazard_blimp_warn_0`…`_1` | final-code | 32x32 | 2 | blinking blimp icon at the screen edge where it will enter (shown for 120 ticks) |
| `arena_hazard_boulder_0`…`_3` | final-art | 44x44 | 4 | rolling boulder (hit size 44x44), 4 roll frames |
| `arena_hazard_door_glow_0`…`_1` | final-code | 24x32 | 2 | glowing eyes in the shrine door that will release the boulder (warning, 100 ticks) |
| `arena_fx_root_0`…`_3` | final-code | 64x72 | 4 | green terminal-glyph aura while `armorT > 0` (loop, dim, no full-body cover) |
| `arena_fx_sudo_0`…`_2` | final-code | 40x24 | 3 | fist impact with a "#" glyph spark |
| `arena_fx_ice_trail_0`…`_2` | final-code | 24x8 | 3 | icy streak behind the belly slide |
| `arena_fx_reboot_0`…`_2` | final-code | 48x24 | 3 | ring of pixels under the feet |
| `arena_fx_muzzle_0`…`_1` | final-code | 12x10 | 2 | muzzle flash, origin at the gun |
| `arena_fx_tape_0`…`_2` | final-code | 32x32 | 3 | duct-tape flutter on the fist |
| `arena_fx_hose_end` | final-code | 8x8 | 1 | hose drawn from hero to `tetherX, tetherY`: nozzle + tile |
| `arena_fx_hose_mid` | final-code | 4x4 | 1 | hose drawn from hero to `tetherX, tetherY`: nozzle + tile |
| `arena_fx_flame_0`…`_2` | final-code | 12x16 | 3 | candle flames on the swing |
| `arena_fx_veil_0`…`_2` | final-code | 48x24 | 3 | veil spread above the head while gliding |
| `arena_fx_spring_0`…`_2` | final-code | 90x28 | 3 | spring arm extension, origin at the hand (the hitbox reaches 90 px) |
| `arena_fx_plot_0`…`_1` | final-code | 40x40 | 2 | "?!" comic burst when the counter fires |
| `arena_fx_spinup_0`…`_3` | final-code | 32x20 | 4 | barrel spin-up during the 18-tick wind-up |
| `arena_fx_mud_0`…`_3` | final-code | 56x24 | 4 | mud pool while hidden, origin bottom-centre |
| `arena_fx_ladder_mid` | final-code | 12x8 | 1 | rope ladder from a helicopter off screen to the hero |
| `arena_fx_ladder_end` | final-code | 12x8 | 1 | rope ladder from a helicopter off screen to the hero |

## Platforms (by arena data `sprite` key; drawn at the platform's size)

| Key | Status | Size | Frames | Description |
|---|---|---|---|---|
| `arena_rooftop_roof` | final-art | 700x160 | 1 | solid (rooftop): solid ground block, pale flat top face, darker body, ink outline |
| `arena_rooftop_ledge` | final-code | 150x10 | 1 | thin (rooftop): thin platform, 2-3 px bright top face, slats below |
| `arena_temple_base` | final-art | 660x140 | 1 | solid (temple): solid ground block, pale flat top face, darker body, ink outline |
| `arena_temple_step` | final-art | 460x32 | 1 | solid (temple): solid ground block, pale flat top face, darker body, ink outline |
| `arena_temple_shrine` | final-art | 220x32 | 1 | solid (temple): solid ground block, pale flat top face, darker body, ink outline |
| `arena_temple_ledge` | final-code | 120x10 | 1 | thin (temple): thin platform, 2-3 px bright top face, slats below |
| `arena_temple_crumble` | final-code | 120x12 | 1 (+`_0`,`_1` crack stages) | thin crumble (temple): thin platform, 2-3 px bright top face, slats below |
| `arena_jungle_tree_l` | final-art | 310x160 | 1 | solid (jungle): solid ground block, pale flat top face, darker body, ink outline |
| `arena_jungle_tree_r` | final-art | 310x160 | 1 | solid (jungle): solid ground block, pale flat top face, darker body, ink outline |
| `arena_jungle_bridge` | final-code | 120x10 | 1 | thin (jungle): thin platform, 2-3 px bright top face, slats below |
| `arena_jungle_branch` | final-code | 150x10 | 1 | thin (jungle): thin platform, 2-3 px bright top face, slats below |
| `arena_server_floor` | final-art | 840x150 | 1 | solid (server): solid ground block, pale flat top face, darker body, ink outline |
| `arena_server_rack` | final-art | 40x100 | 1 | solid (server): solid ground block, pale flat top face, darker body, ink outline |
| `arena_server_shelf` | final-code | 140x10 | 1 | thin (server): thin platform, 2-3 px bright top face, slats below |
| `arena_server_lift` | final-code | 100x12 | 1 | thin (server): thin platform, 2-3 px bright top face, slats below |
| `arena_wedding_floor` | final-art | 860x140 | 1 | solid (wedding): solid ground block, pale flat top face, darker body, ink outline |
| `arena_wedding_chandelier` | final-code | 120x12 | 1 | thin (wedding): thin platform, 2-3 px bright top face, slats below |
| `arena_wedding_stage` | final-code | 150x10 | 1 | thin (wedding): thin platform, 2-3 px bright top face, slats below |

## Backdrops (dim, cool, quiet; ART_BIBLE 6)

| File (texture key) | Status | Size | Frames | Description |
|---|---|---|---|---|
| `env/rooftop/far.png` (`arena_bg_rooftop_far`) | final-art | 960x540 | 1 | rooftop: sky and far skyline, dim and cool |
| `env/rooftop/mid.png` (`arena_bg_rooftop_mid`) | final-art | 960x540 | 1 | rooftop: mid layer, slow parallax, low contrast |
| `env/temple/far.png` (`arena_bg_temple_far`) | final-art | 960x540 | 1 | temple: sky and far skyline, dim and cool |
| `env/temple/mid.png` (`arena_bg_temple_mid`) | final-art | 960x540 | 1 | temple: mid layer, slow parallax, low contrast |
| `env/jungle/far.png` (`arena_bg_jungle_far`) | final-art | 960x540 | 1 | jungle: sky and far skyline, dim and cool |
| `env/jungle/mid.png` (`arena_bg_jungle_mid`) | final-art | 960x540 | 1 | jungle: mid layer, slow parallax, low contrast |
| `env/server/far.png` (`arena_bg_server_far`) | final-art | 960x540 | 1 | server: sky and far skyline, dim and cool |
| `env/server/mid.png` (`arena_bg_server_mid`) | final-art | 960x540 | 1 | server: mid layer, slow parallax, low contrast |
| `env/wedding/far.png` (`arena_bg_wedding_far`) | final-art | 960x540 | 1 | wedding: sky and far skyline, dim and cool |
| `env/wedding/mid.png` (`arena_bg_wedding_mid`) | final-art | 960x540 | 1 | wedding: mid layer, slow parallax, low contrast |


## Update 2: story stages (`doomas_manor`, `nostromop`, `incontinental`, `thunderdump`)

Keys come from `art_src/specs/story_kits_a.md` (Le Doomas Manor) and `story_kits_b.md` (the rest). All
files exist and are checked in. Platform sizes equal the collision box in `data/arenas.ts`; a unit test
(`storyStages.test.ts`) compares the PNG sizes with the data.

| Key / file | Status | Size | Use |
|---|---|---|---|
| `env/<place>/far.png`, `mid.png` (`arena_bg_<place>_far`, `_mid`) for the four places | final-art | 960x540 | backdrops |
| `arena_doomas_manor_floor` | final-art | 860x140 | solid hall |
| `arena_doomas_manor_step` | final-art | 150x10 | thin staircase steps (4) |
| `arena_doomas_manor_lift` | final-art | 100x12 | moving dumbwaiter |
| `arena_doomas_manor_chandelier` | final-art | 120x12 | thin hanging platform |
| `arena_nostromop_floor` / `_rack` / `_shelf` / `_lift` | final-art | 840x150 / 40x100 / 140x10 / 100x12 | deck, racks, shelves, the moving loader cage |
| `arena_incontinental_floor` / `_stage` / `_chandelier` | final-art | 860x140 / 150x10 / 120x12 | lobby floor, thin stages, the two winch chandeliers |
| `arena_thunderdump_roof` / `_ledge` | final-art | 700x160 / 150x10 | war-rig deck, ledges and the driving trailer |
| `story_doomas_manor` frame `goat` (`arena_hazard_goat`) | final-art | 48x48 | the charging goat; mirrored when it runs left |
| `story_thunderdump` frame `guitar_truck` (`arena_hazard_truck`) | final-art | 112x104 | the concert truck (hit box 112x90); mirrored |
| `story_nostromop` frame `steam_pipe` (`arena_prop_steam_pipe`) | final-art | 48x48 | pipe stub at each vent |
| steam column (`jet` hazard) | final-code | 40x120 | white puffs drawn each frame; the warning is the red/yellow column frame |
| gold coins (`arena_hazard_coin`) | final-code | 14x14 | stand-in projectile from the entity renderer: yellow-brown disc |

Loaded through `assets.ts`: `story_<place>` atlas from `env/<place>/props.png|json`, mapped by
`STORY_FRAMES`. If a file is missing the code-drawn stand-ins are used (hazard box, flat stage pieces).
