# Action Arena — art needs

Everything the Action Arena scene needs to draw, besides the hero atlases (which already exist:
`public/assets/characters/<id>.png`, 18 frames, 96x96 cells, feet at (48, 88)).

Follow `ART_BIBLE.md`: Resurrect 64 palette, 1 px ink (`18141f`) outline on every **gameplay** sprite,
top-left light, nearest neighbour, never scale by a non-integer factor, **no sprite rotation** except
short FX and KO spins (spinning objects get spin frames). Backgrounds have no ink outline and are fogged.
Raw generator output goes to `art_src/raw/action_arena/…`; the tools write shipped files to
`public/assets/games/action-arena/` and `public/assets/env/<stage>/`, and update `ASSET_MANIFEST.json`.

Sizes are in logical px (w x h). "Hit size" is the sim's box for that object (`README.md`): the art
should fill it, with at most a few px of overhang. Frame keys below are the exact `sprite` strings used
in the sim data. The prefix is `arena_` (the shared core textures use `aa_`).

The camera is fixed at 1.0. Every arena must fit 960x540 exactly as laid out in `data/arenas.ts`.

## 1. Atlas `arena_sprites` (PNG + Phaser JSON hash), `public/assets/games/action-arena/`

Origin = centre unless noted. All transparent with a 1 px ink outline.

### Projectiles and thrown things

| Frame(s) | Size | Hit size | Notes |
|---|---|---|---|
| `arena_proj_shot_0`, `_1` | 14x10 | 14x10 | default kit shot: white-yellow energy pellet, 2-frame flicker |
| `arena_proj_bullet_0`, `_1` | 12x6 | 12x6 | McPain pistol bullet, brass with a short white streak |
| `arena_proj_minigun_0`, `_1` | 10x6 | 10x6 | Governator minigun tracer, orange-yellow |
| `arena_proj_bouquet_0` … `_3` | 18x18 | 18x18 | Bride bouquet (white/pink flowers, green stems), 4 spin frames |
| `arena_proj_chicken_0` … `_3` | 22x16 | 22x16 | DeadFool rubber chicken, yellow with red comb, 4 spin frames |

### Traps

| Frame(s) | Size | Hit size | Notes |
|---|---|---|---|
| `arena_trap_chair_0` … `_2` | 28x28 | 28x28 | McPain office chair with a lit fuse taped on, 3 roll frames (castor wheels turn) |
| `arena_trap_chair_arm` | 28x28 | | 1-frame red blink overlay for the 6 arming ticks |
| `arena_trap_peel_0` | 22x10 | 22x10 | DeadFool banana peel, bright yellow, origin bottom-centre |

### Floor waves (travel along the floor, 3-frame loop, origin bottom-centre)

| Frame(s) | Size | Hit size | Notes |
|---|---|---|---|
| `arena_wave_dust_0` … `_2` | 26x18 | 26x18 | default ground-pound wave: dust and pebbles |
| `arena_wave_kernel_0` … `_2` | 28x20 | 28x20 | Tuxinator Kernel Panic: blue-white glitch shockwave with pixel noise |
| `arena_wave_cake_0` … `_2` | 30x18 | 30x18 | Bride Cake Cutter: cream and pink frosting splash (it slows) |

### Blasts (sized to the exact danger area, ART_BIBLE 8 explosion ramp)

| Frame(s) | Size | Notes |
|---|---|---|
| `arena_fx_explosion_0` … `_4` | 84x76 | Prop Bomb blast. Frame 0 is a 2-tick white flash, then `fbff86` → `f79617` → `ea4f36` → smoke |
| `arena_fx_explosion_small_0` … `_4` | 72x64 | office chair blast, same recipe |
| `arena_fx_thorns_0` … `_3` | 56x48 | Bride bouquet burst: thorny vines and petals, lingers 20 ticks (multi-hit) |
| `arena_fx_confetti_0` … `_2` | 64x40 | DeadFool Confetti Cannon blast under his feet, origin top-centre |

### Items (hit size 20x20 each, origin centre)

| Frame(s) | Size | Notes |
|---|---|---|
| `arena_item_burger_0` | 20x20 | big burger; heals |
| `arena_item_bomb_0` | 20x20 | round prop bomb with a studio "PROP" stencil (no text: use a clapper stripe) |
| `arena_item_bomb_lit_0`, `_1` | 20x20 | lit fuse, 2-frame flicker; the scene blinks faster as `fuse` runs down |
| `arena_item_drink_0` | 20x20 | energy drink can, lightning mark |
| `arena_item_bubble_0` | 20x20 | soap-bubble orb with a shine |
| `arena_bubble_ring_0`, `_1` | 64x72 | ring drawn around a hero who carries a Bubble, 2 frames |
| `arena_item_sparkle_0` … `_3` | 8x8 | sparkle on items lying on the floor (they are collectibles, hierarchy level 2) |

### Crane (studio crane that drops items, rail at `itemZone.y = 30`)

| Frame(s) | Size | Notes |
|---|---|---|
| `arena_crane_trolley` | 32x16 | trolley that runs along the rail, origin bottom-centre |
| `arena_crane_cable` | 2x8 | vertical tile |
| `arena_crane_claw_0`, `_1` | 24x16 | closed / open claw, origin top-centre |

The rail itself is part of each arena's `mid` layer (a dim girder at y 22-30).

### Hero-specific FX (bespoke `cue` names)

Small overlay frames, origin at the hero's feet unless noted. 2-4 frames each.

| Cue | Frames | Size | Notes |
|---|---|---|---|
| `tux_root_access` | `arena_fx_root_0` … `_3` | 64x72 | green terminal-glyph aura while `armorT > 0` (loop, dim, no full-body cover) |
| `tux_sudo_punch` | `arena_fx_sudo_0` … `_2` | 40x24 | fist impact with a "#" glyph spark |
| `tux_slide` | `arena_fx_ice_trail_0` … `_2` | 24x8 | icy streak behind the belly slide |
| `tux_reboot` | `arena_fx_reboot_0` … `_2` | 48x24 | ring of pixels under the feet |
| `tux_kernel_panic` | (uses the `quake` FX + `arena_wave_kernel`) | | |
| `mcpain_pistol` | `arena_fx_muzzle_0`, `_1` | 12x10 | muzzle flash, origin at the gun |
| `mcpain_haymaker` | `arena_fx_tape_0` … `_2` | 32x32 | duct-tape flutter on the fist |
| `mcpain_crawl` | (dust FX) | | |
| `mcpain_hose` | `arena_fx_hose_end`, `arena_fx_hose_mid` | 8x8 / 4x4 | hose drawn from hero to `tetherX, tetherY`: nozzle + tile |
| `bride_candelabra` | `arena_fx_flame_0` … `_2` | 12x16 | candle flames on the swing |
| `bride_glide` | `arena_fx_veil_0` … `_2` | 48x24 | veil spread above the head while gliding |
| `deadfool_spring_glove` | `arena_fx_spring_0` … `_2` | 90x28 | spring arm extension, origin at the hand (the hitbox reaches 90 px) |
| `deadfool_plot_armor` | `arena_fx_plot_0`, `_1` | 40x40 | "?!" comic burst when the counter fires |
| `gov_minigun` | `arena_fx_spinup_0` … `_3` | 32x20 | barrel spin-up during the 18-tick wind-up |
| `gov_mud_camo` | `arena_fx_mud_0` … `_3` | 56x24 | mud pool while hidden, origin bottom-centre |
| `gov_ladder` | `arena_fx_ladder_mid`, `arena_fx_ladder_end` | 12x8 / 12x8 | rope ladder from a helicopter off screen to the hero |
| `gov_charge`, `gov_veto_slam`, `bride_cold_feet`, `bride_cake`, `bride_bouquet`, `mcpain_chair`, `deadfool_chicken`, `deadfool_pratfall`, `deadfool_confetti` | shared FX | | dust, whoosh, quake |

### Generic fight FX (frames, used with the shared particle presets in `src/core/fx`)

| Frame(s) | Size | Notes |
|---|---|---|
| `arena_fx_spark_l_0` … `_2` | 16x16 | light hit spark (white core, yellow, orange) |
| `arena_fx_spark_m_0` … `_2` | 24x24 | medium hit spark |
| `arena_fx_spark_h_0` … `_3` | 40x40 | heavy hit spark with a star burst |
| `arena_fx_clank_0`, `_1` | 20x20 | armoured hit (grey-white, no flinch) |
| `arena_fx_clash_0` … `_2` | 32x32 | two attacks cancelling: crossed streaks |
| `arena_shield_0` | 80x80 | shield bubble at full size (radius 38); smaller sizes `arena_shield_1` … `_4` at 68, 56, 44, 32 px so the engine picks a size instead of scaling |
| `arena_fx_shield_crack_0` … `_3` | 80x80 | shield break glass burst |
| `arena_fx_dizzy_0` … `_3` | 24x12 | stars over the head (shield break, stun) |
| `arena_fx_status_slow`, `_freeze`, `_burn`, `_root`, `_slip`, `_silence`, `_stun` | 12x12 each | status icons over the head; each a different shape, not just colour |
| `arena_fx_freeze_overlay` | 48x64 | ice block overlay for freeze |
| `arena_fx_charge_1` … `_3` | 32x32 | Heavy charge glow per level (pulse, origin at the fist) |
| `arena_fx_ko_0` … `_4` | 96x96 | KO burst at the screen edge (origin centre; the scene rotates it to face inward — allowed, it is FX) |
| `arena_fx_counter_0`, `_1` | 48x48 | counter flash |
| `arena_fx_reflect_0`, `_1` | 32x32 | reflect flash |
| `arena_respawn_pad_0`, `_1` | 56x12 | hover platform under a respawning hero, origin top-centre, 2-frame glow |

## 2. Arena pieces and backgrounds

Pieces are drawn at the exact platform rectangle from `data/arenas.ts` (origin top-left). Solid pieces
reach below the screen; only the visible part is needed. Thin platforms are drawn `w` x 16: the top
2 rows are the light standing edge, the rest is underside detail (not solid).

### Rooftop Rumble (`rooftop`, neon city at night)

| File / frame | Size | Notes |
|---|---|---|
| `env/rooftop/far.png` | 960x540 | skyline, purple sky, distant billboards. Fogged (`--depth far`) |
| `env/rooftop/mid.png` | 960x540 | water towers and AC units at the edges, crane rail at the top, quiet centre, transparent where the play layer sits |
| `arena_rooftop_roof` | 700x120 | the main roof (x 130..830, y 420..540): tar roof top with a clear 2 px light edge, brick parapet face below |
| `arena_rooftop_ledge` | 150x16 | thin neon-sign scaffold platform, used 3 times |
| `arena_hazard_blimp_0`, `_1` | 130x52 | billboard blimp (hit size 130x52), 2-frame propeller; mirrored when it comes from the right |
| `arena_hazard_blimp_warn_0`, `_1` | 32x32 | blinking blimp icon at the screen edge where it will enter (shown for 120 ticks) |

### Lost Temple (`temple`, jungle ruins)

| File / frame | Size | Notes |
|---|---|---|
| `env/temple/far.png` | 960x540 | jungle canopy and a misty sky, fogged |
| `env/temple/mid.png` | 960x540 | vines, broken pillars and torches at the edges, crane rail at the top |
| `arena_temple_base` | 660x100 | lowest stone tier (x 150..810, y 440..540) |
| `arena_temple_step` | 460x32 | middle tier (x 250..710, y 408) |
| `arena_temple_shrine` | 220x32 | top tier (x 370..590, y 376) with two dark doors at its sides (boulder exits at x 392 and 568) |
| `arena_temple_ledge` | 120x16 | thin stone slab over the shrine |
| `arena_temple_crumble_0` | 120x16 | crumbling side platform, intact |
| `arena_temple_crumble_1` | 120x16 | cracked (shown during `shake`; the engine jitters it 1 px) |
| `arena_temple_rubble_0` … `_3` | 16x16 | falling chunks when it goes `gone`; `arena_temple_regrow_0` … `_2` (120x16) vines that rebuild it on `back` |
| `arena_hazard_boulder_0` … `_3` | 44x44 | rolling boulder (hit size 44x44), 4 roll frames |
| `arena_hazard_door_glow_0`, `_1` | 24x32 | glowing eyes in the shrine door that will release the boulder (warning, 100 ticks) |

### Jungle Canopy (`jungle`, treetops)

| File / frame | Size | Notes |
|---|---|---|
| `env/jungle/far.png`, `env/jungle/mid.png` | 960x540 | misty canopy far plate; hanging vines and giant leaves at the edges, quiet centre |
| `arena_jungle_tree_l` | 310x160 | left tree top (x 110..420, y 400): mossy trunk top with a 2 px light edge |
| `arena_jungle_tree_r` | 310x160 | right tree top (x 540..850, y 400) |
| `arena_jungle_bridge` | 120x16 | thin rope bridge over the gap (x 420..540, y 408), planks sag a little |
| `arena_jungle_branch` | 130x16 | thin branch platform, used 3 times (the top one is 150 wide: stretch the tile, do not scale) |
| `arena_hazard_log` | 96x30 | swinging log on two vines (hit size 96x30); twitching vines are the 100-tick warning |

### Server Room (`server`, flat floor and a lift)

| File / frame | Size | Notes |
|---|---|---|
| `env/server/far.png`, `env/server/mid.png` | 960x540 | rows of dim blinking racks; cable trays at the edges, quiet centre |
| `arena_server_floor` | 840x110 | raised-tile floor (x 60..900, y 430) |
| `arena_server_rack` | 40x100 | rack wall at each end (solid) |
| `arena_server_shelf` | 140x16 | thin cable shelf, used twice |
| `arena_server_lift` | 100x16 | moving maintenance lift (thin), hazard stripes underneath |
| `arena_hazard_laser` | 12x140 | red laser beam, sweeps left and right; 2-frame flicker |
| `arena_hazard_laser_warn` | 12x140 | optional (if the scene draws it as art): thin dashed red line at the start edge for the 120-tick warning |

### Wedding Crashers (`wedding`, ballroom)

| File / frame | Size | Notes |
|---|---|---|
| `env/wedding/far.png`, `env/wedding/mid.png` | 960x540 | candle-lit ballroom, tall windows, tables at the edges, quiet centre |
| `arena_wedding_floor` | 860x120 | polished ballroom floor (x 50..910, y 420) |
| `arena_wedding_chandelier` | 120x28 | chandelier on a chain, used twice; the chain is drawn by code from the pivot; standing edge is the top 2 rows |
| `arena_wedding_stage` | 150x16 | thin band stage |
| `arena_hazard_cork` | 14x14 | flying champagne cork |
| `arena_hazard_cork_warn` | 32x32 | optional: popping bottle icon at the edge where the volley comes from (90 ticks) |

### Hero kit sprites (the other 15 heroes; hit size = sprite size, origin centre unless noted)

Projectiles and thrown things:

| Frame | Size | Notes |
|---|---|---|
| `arena_proj_bowarrow` | 20x8 | Wolfgang arrow with a musical-note fletching; bursts into `arena_fx_sonata_blast` |
| `arena_proj_boulder` | 30x30 | Bones' rolled boulder, 4 roll frames; bursts into `arena_fx_rubble` |
| `arena_proj_whip` | 28x8 | Bones' whip tip, 9-tick streak |
| `arena_proj_pen` | 14x14 | Oh-No's thrown pen, 4 spin frames; bursts into `arena_fx_pen_blast` |
| `arena_proj_dart` | 14x8 | RoboChop tranquilliser dart |
| `arena_proj_fist` | 26x22 | Major's rocket fist, trailing sparks |
| `arena_proj_hubcap` | 20x20 | Maxine's hubcap, 4 spin frames (it bounces) |
| `arena_proj_garlic` | 16x16 | Gran's garlic bulb, 4 spin frames; pops into `arena_fx_garlic_pop` |
| `arena_proj_needle` | 16x5 | Gran's knitting needle |
| `arena_proj_net` | 30x26 | Creditor's debt net, spread open |
| `arena_proj_staple` | 14x6 | Creditor's staple |
| `arena_proj_pixelcube` | 16x16 | Juan's pixel cube, glitchy 2-frame flicker |
| `arena_proj_snowball` | 28x28 | Yeti's snowball, 4 roll frames |
| `arena_proj_bookmark` | 12x8 | Shhnobi's thrown bookmark, 2 spin frames |

Traps, pillars and clouds:

| Frame | Size | Notes |
|---|---|---|
| `arena_trap_metronome` | 20x26 | Wolfgang's metronome, 2-frame tick-tock; blasts into `arena_fx_metronome_blast` |
| `arena_trap_oil` | 60x8 | Oh-No's oil slick on the floor, origin bottom-centre (makes foes slip) |
| `arena_trap_fuel` | 70x10 | Maxine's fuel trail, floor, origin bottom-centre |
| `arena_trap_puddle` | 46x8 | Germinator's puddle, floor, origin bottom-centre (slip) |
| `arena_trap_hairspray` | 80x70 | Ian's sticky cloud, 3-frame loop, soft edges (slows) |
| `arena_trap_icepillar` | 36x80 | Yeti's ice pillar, origin bottom-centre |
| `arena_trap_riotwall` | 16x70 | RoboChop's riot shield wall, origin bottom-centre |
| `arena_trap_beacon` | 28x28 | Creditor's beacon, blinking; blasts into `arena_fx_beacon_blast` |
| `arena_trap_stink` | 76x60 | Gran's stink cloud, 3-frame loop |

Waves and blasts:

| Frame | Size | Notes |
|---|---|---|
| `arena_wave_shhh` | 24x18 | Shhnobi's "shhh" soundwave along the floor, 3 frames, origin bottom-centre |
| `arena_wave_spark` | 20x14 | Major's spark crawl along the floor, 3 frames, origin bottom-centre |
| `arena_fx_sonata_blast` | 56x52 | Wolfgang arrow burst, notes and sparks |
| `arena_fx_metronome_blast` | 76x60 | metronome burst, ring of notes |
| `arena_fx_high_c` | 56x40 | Wolfgang's high-C shout ring |
| `arena_fx_rubble` | 52x44 | boulder burst, stones and dust |
| `arena_fx_pen_blast` | 52x48 | ink splat |
| `arena_fx_garlic_pop` | 44x40 | garlic cloud puff |
| `arena_fx_beacon_blast` | 96x84 | Creditor's beacon blast, red-white repo-man flare |
| `arena_fx_steam` | 44x44 | Germinator Steam Jet blast, white steam |
| `arena_fx_silent_step` | 40x36 | Shhnobi's vanish/appear puff |
| `arena_fx_lag` | kit-set | Juan's Lag Spike burst (see `kits/juan.ts` for the box) |
| `arena_fx_upload` | kit-set | Juan's Upload recovery flash (see `kits/juan.ts`) |

## 3. HUD (drawn with shared UI widgets where possible)

| Frame | Size | Notes |
|---|---|---|
| `arena_hud_plate` | 160x40 | per-player plate along the bottom edge: slot for the shared 48x48 hero icon (`icons/<id>`, drawn at 1x, overhanging the plate's left end), P-tag slot, damage % or HP bar |
| `arena_hud_stock` | 8x8 | one life (stock) pip, player colour comes from a tint of a white pip |
| `arena_hud_hp_frame` | 100x8 | Deathmatch HP bar frame (the fill is drawn by code) |
| `arena_hud_timer` | 64x20 | timer plate at the top centre |
| `arena_hud_edge_arrow` | 16x16 | off-screen hero arrow (if the shared PlayerTag edge arrow is not used) |

Damage % colour ramps from white (0%) through yellow and orange to red (150%+), with the number size
fixed so it never jitters.

## 4. Preview

`preview_action_arena` 480x270 (`public/assets/ui/preview_action_arena.png`): Tuxinator mid Sudo Punch
sending McPain flying off the neon rooftop, Bride gliding above, the blimp in the background.

## 5. Count

About 150 atlas frames (projectiles 14, traps 5, waves 9, blasts 17, items 10, crane 4, hero FX ~40,
generic FX ~45), 2 arenas x (2 background plates + 4-7 pieces + hazard frames), 1 preview.

## 6. Update 3 hero kit sprites (`smirk`, `bossman`, `slayclaus`)

Not drawn yet. The scene paints a code stand-in sized to the hit box for any key a sheet lacks, so these work now.

| Frame | Size | Notes |
|---|---|---|
| `arena_proj_statuette` | 14x22 | Smirk's thrown golden award: a golden theatre mask on a plinth, gold and cream, tumbling |
| `arena_proj_cash` | 18x14 | Bossman's lobbed stack of cash, green notes with a gold band; bursts into `arena_fx_cash_burst` |
| `arena_proj_coal` | 14x14 | Slay Claus's lump of coal, black with a glowing red crack, 2-frame flicker |
| `arena_fx_cash_burst` | 56x44 | burst of flying notes and gold coins, 8 ticks |
| `arena_fx_rotor` | 64x36 | rotor wash under Bossman's feet: swirling dust ring, origin top-centre |
| `arena_wave_soot` | 24x16 | Slay Claus's chimney-soot wave along the floor, 3 frames, origin bottom-centre |

## 7. Arena v2 kit art (stand-ins until drawn)
- Projectiles: `arena_proj_forkbomb`, `arena_proj_bolt`, `arena_proj_foam`, `arena_proj_loader_fist`,
  `arena_proj_dart`, `arena_proj_scrap`.
- Finisher props: `arena_prop_server_rack`, `arena_prop_piano`, `arena_prop_bucket`, `arena_prop_crate`,
  `arena_prop_boulder_big`, `arena_prop_tyre` (reused, check they exist: `arena_prop_stamp`,
  `arena_prop_cake`, `arena_prop_chicken_big`).
- Projectiles from content B: `arena_proj_codecube`, `arena_proj_codecube_big`, `arena_proj_pencil`,
  `arena_proj_scissors`, `arena_proj_bookstack`, `arena_proj_holywater`, `arena_proj_holywater_big`,
  `arena_proj_prop_bomb`, `arena_proj_cash_bundle`, `arena_proj_cash_bundle_big` (`arena_proj_bolt` is above).
- Finisher props from content B: `arena_prop_bluescreen`, `arena_prop_snowball_big`, `arena_prop_ticket_big`,
  `arena_prop_barber_chair`, `arena_prop_bookshelf`, `arena_prop_handbag_big`, `arena_prop_stamp_big`,
  `arena_prop_whistle_big`, `arena_prop_clapper_big`, `arena_prop_pink_slip`.
- Size: match the hit box the kit gives each key (the stand-in box drawn today shows it). `_big` props are
  finisher drops, about 48-96 px. Find the hero and use in `src/games/action-arena/kits/`.
