# Bomb Squad — art needs

Everything the Bomb Squad scene needs to draw and play. Follow `ART_BIBLE.md`: Resurrect 64 palette, 1 px
ink (`18141f`) outline on every **gameplay** sprite, top-left light (3 tones per material), no sub-pixel
art, nearest neighbour, never scale by a non-integer factor. Backgrounds have no ink outline and are
fogged and quiet. Raw generator output goes to `art_src/raw/bomb_squad/…`; shipped files are written by
the tools to `public/assets/games/bomb-squad/` (lower snake_case, listed in `ASSET_MANIFEST.json`).
Geometry: `README.md` ("Coordinates"). The field is 15x11 tiles of **48x48 px** (720x528), drawn at
screen offset (120, 6); the side columns (x 0..120 and 840..960) hold the HUD badges.

**The grid must read in one glance, also in greyscale:**

| Kind | Look | Hierarchy |
|---|---|---|
| Floor (walkable) | lightest, flattest value of the arena, low-contrast texture, no outline | 3 |
| Hard wall / pillar (solid) | ink outline, clear light top face + darker front face (bottom ~12 px), tallest silhouette | 3 |
| Soft block (breakable) | full saturation, ink outline, light top edge, clearly a "crate", warmer than walls | 2 |
| Hazard ground (ice, mud) | a floor variant: same value band as floor, distinct pattern; ice = cool + glints, mud = dark + bubbles | 3 |
| Teleport pad | floor-level, bright animated ring, reads as "interactive" | 2 |
| Bombs, flames, steel shadow | danger look: dark bomb with bright fuse, red/yellow flames, red-white pulsing rim for the steel target | 1 |
| Power-ups | collectible look: bright warm centre, white sparkle, slow bob, `fbff86` glow ring | 2 |

Player identity (never colour alone): P1 red circle, P2 blue diamond, P3 yellow triangle, P4 green square
(`PLAYER_COLORS`, `PLAYER_SHAPES`). Flames and crates must not be pure player colours; keep flames
orange/yellow/white so a red P1 is not lost in fire.

## 1. Arena tilesets, one per arena (`<arena>` = `bunker`, `server_farm`, `ice_station`, `jungle_camp`)

One PNG strip per arena: `tiles_<arena>.png`, 48x48 cells, origin top-left. Walls and pillars include their
front face inside the 48x48 cell (no overhang), so collision equals the drawn box.

| Frame | Size | Frames | Notes |
|---|---|---|---|
| `floor_a`, `floor_b`, `floor_c` | 48x48 | 1 each | plain floor variants, mixed by a hash of the tile index (quiet!) |
| `floor_spawn` | 48x48 | 1 | floor with a faint corner marking; the scene tints a 1 px ring in the player colour |
| `wall_border_top`, `wall_border_bottom`, `wall_border_left`, `wall_border_right` | 48x48 | 1 each | outer wall pieces (right = flip X of left is fine) |
| `wall_border_corner_tl`, `_tr`, `_br`, `_bl` | 48x48 | 1 each | outer corners |
| `pillar` | 48x48 | 1 | inner hard wall, same material as the border, light top face, darker front |
| `pillar_b` | 48x48 | 1 | optional variant (Server Farm centre block row, Jungle Camp fewer pillars) |
| `crate` | 48x48 | 1 | soft block |
| `crate_burn_0` … `crate_burn_3` | 48x48 | 4 | crumbling, played over the 30 `burning` ticks (7-8 ticks each), last frame mostly debris |
| `floor_shadow_n` | 48x48 | 1 | optional: soft shadow strip cast on a floor tile below a wall (ink 25%, top 10 px) |

Arena specifics:

| Arena | Mood (ART_BIBLE section 6) | Hard walls | Crates | Special ground |
|---|---|---|---|---|
| `bunker` | underground bunker: browns, grey, red alarm light | concrete with rivets, blast-door border | sandbag stack / wooden ammo crate | none |
| `server_farm` | computer facility: teals, dark blue, white LEDs | server racks (blinking LED dots are decoration: 2-frame, slow, dim) | cardboard hardware boxes | `pad_0` … `pad_3` (48x48, 4 frames, glowing teal ring loop) + `pad_warp_0` … `pad_warp_4` (48x48, 5 frames, bright column on teleport) |
| `ice_station` | snow station: pale blues, white, orange gear | ice blocks / steel lockers with frost | orange supply crates with snow on top | `ice_a`, `ice_b` (48x48 floor variants with glints) + `ice_edge_*` optional 4 edge pieces where ice meets floor |
| `jungle_camp` | jungle: greens, moss, warm lamp yellow | log and stone posts | camo-net ammo crates | `mud_a`, `mud_b` (48x48 dark brown with 2-frame slow bubble) |

## 2. Atlas `bs_sprites` (shared by all arenas, PNG + Phaser JSON hash)

Origin = centre of a 48x48 tile unless noted. Every frame transparent, 1 px ink outline.

### Bombs

| Frame | Size | Frames | Notes |
|---|---|---|---|
| `bomb_0` … `bomb_2` | 48x48 | 3 | round black bomb (~34 px body), lit fuse spark flicker, squash/pulse is done by tween |
| `bomb_band_p1` … `bomb_band_p4` | 48x48 | 1 each | overlay: owner band in player colour with the player's shape mark (who dropped it) |
| `bomb_flash` | 48x48 | 1 | white silhouette, alternated fast when `chained` or `fuse < 30` |
| `bomb_slide_streak` | 24x16 | 1 | short speed lines behind a kicked bomb (flip for direction) |

### Flames (exact per-tile danger; must cover the full 48x48 tile edge to edge)

Shape comes from `flameShape` bits (see README). 4 frames each over the 30 flame ticks: burst, full,
full flicker, dying (thinner, smoke edge).

| Frame | Size | Frames | Notes |
|---|---|---|---|
| `flame_center_0` … `_3` | 48x48 | 4 | centre ball, connects on all 4 sides (the scene masks nothing: unconnected sides simply end round) |
| `flame_mid_h_0` … `_3` | 48x48 | 4 | horizontal segment (vertical = rotate 90°: allowed, no scaling) |
| `flame_tip_0` … `_3` | 48x48 | 4 | arm tip pointing right (rotate for the other three) |
| `fx_explode_flash` | 48x48 | 1 | white flash on every flame tile for 2 ticks (removed by Reduce Flashing) |
| `fx_smoke_0` … `_3` | 32x32 | 4 | smoke puff left on tiles as flames die (`625565`) |

### Power-ups (40x40 icon on a 48x48 cell, collectible look)

| Frame | Size | Frames | Notes |
|---|---|---|---|
| `pu_bomb` | 48x48 | 1 | Extra Bomb: bomb with a "+" |
| `pu_range` | 48x48 | 1 | Blast Up: flame burst with an arrow |
| `pu_speed` | 48x48 | 1 | Speed Up: winged boot / roller skate |
| `pu_kick` | 48x48 | 1 | Kick: boot kicking a bomb |
| `pu_shield` | 48x48 | 1 | Shield: hex bubble |
| `pu_glow_0`, `pu_glow_1` | 48x48 | 2 | `fbff86` glow ring under every power-up, slow pulse (bob is a tween) |
| `pu_sparkle_0` … `_3` | 16x16 | 4 | white sparkle, staggered by tile |
| `pu_burn_0` … `_3` | 48x48 | 4 | icon sizzles into ash (`powerup_burned`) |

Icons must differ by silhouette (bomb, flame, boot/wing, boot+bomb, hexagon), not only colour.

### Hero extras (heroes are the shared 96x96 atlases; draw feet at the hitbox centre + 14 px)

| Frame | Size | Frames | Notes |
|---|---|---|---|
| `shield_bubble_0` … `_2` | 64x64 | 3 | translucent hex bubble around a shielded hero, slow shimmer; last 3 s: blink (scene) |
| `shield_pop_0` … `_3` | 64x64 | 4 | bubble shatters (`shield_popped`) |
| `fx_kick_0` … `_2` | 32x32 | 3 | impact star at the bomb's near edge (`kick`) |
| `fx_ice_glint_0`, `_1` | 16x16 | 2 | little skid sparks under a sliding hero (`p.sliding`) |
| `fx_mud_splat_0` … `_2` | 24x16 | 3 | mud flecks on steps in mud |
| `ko_ghost_0`, `ko_ghost_1` | 48x48 | 2 | optional: small "out" marker (X eyes cloud) where a hero died |

### Sudden death

| Frame | Size | Frames | Notes |
|---|---|---|---|
| `steel_block` | 48x48 | 1 | heavy riveted steel crate, ink outline, hazard stripes on the front face; clearly different from every arena's walls |
| `steel_target_0`, `_1` | 48x48 | 2 | red-white pulsing rim on `sdNext` (danger look) |
| `steel_shadow` | 48x48 | 1 | ink ellipse, the scene scales its alpha (not its size) as `sdTimer` runs down |
| `fx_slam_dust_0` … `_3` | 96x48 | 4 | dust burst on landing (`sd_block`), origin bottom-centre |

### Teleport

| Frame | Size | Frames | Notes |
|---|---|---|---|
| `fx_warp_0` … `_4` | 48x96 | 5 | vertical beam at the source and the destination pad (`teleport`), origin bottom-centre |

## 3. HUD (side columns, 120 px wide; frame and text come from the shared HUD badge)

| Frame | Size | Notes |
|---|---|---|
| `hud_bomb`, `hud_range`, `hud_speed`, `hud_kick`, `hud_shield` | 16x16 | stat icons next to the numbers (2-3 colours, 1 px ink) |
| `hud_trophy`, `hud_trophy_empty` | 16x16 | round wins pips (filled / empty), one per win needed |
| `hud_skull` | 16x16 | KO count |
| `hud_out` | 16x16 | "out this round" stamp over a dimmed badge |
| `hud_clock` | 16x16 | timer icon; the timer turns red with `hurry` |
| `banner_hurry`, `banner_sudden_death` | 240x48 | optional plates behind the "HURRY UP!" / "SUDDEN DEATH!" text (text is a bitmap font via `t()`) |

## 4. Backgrounds (behind and around the field, per arena)

| File | Size | Notes |
|---|---|---|
| `bg_<arena>_far.png` | 960x540 | far layer, fogged (`--depth far`): bunker corridor, server hall, snowy antenna field, jungle canopy |
| `bg_<arena>_mid.png` | 960x540 | edge set dressing around the field (sandbags, cable trays, snowmobiles, camo nets); centre 720x528 stays empty (the field covers it) |

Slow life (dimmer and slower than gameplay): bunker red alarm light sweep, server LED blink, drifting snow,
swaying leaves. Must turn off with Reduced Motion.

## 5. SFX (synthesised, `audio.registerSfx` in the scene; no sample files)

Shared ids already exist for `explosion`, `break`, `powerup`, `pickup`, `ko`, `alarm`, `win`, `whoosh`.
New recipes:

| Id | Event | Notes |
|---|---|---|
| `bomb_drop` | `bomb_placed` | short low thud + fuse light tick |
| `bomb_fuse` | while bombs are on the field | very quiet hiss blip every 20 ticks, rate up when `fuse < 30` (optional) |
| `bomb_boom` | `bomb_exploded` | bigger than `explosion`; pitch down a little for range >= 5; `chained` = slightly higher pitch so chains "ripple" |
| `crate_break` | `block_destroyed` | wood crack (can reuse `break` with rate 0.9) |
| `pu_capped` | `powerup_collected` with `capped` | dull blip |
| `pu_burn` | `powerup_burned` | sizzle |
| `kick` | `kick` | thump + slide |
| `bomb_stop` | `bomb_stopped` | small clack |
| `teleport` | `teleport` | rising zap |
| `shield_up`, `shield_pop` | shield pickup / `shield_popped` | glassy chime / shatter |
| `steel_slam` | `sd_block` | heavy metal slam |
| `sudden_death` | `sudden_death` | siren sting (then `alarm` every few seconds is optional) |
| `ice_skid` | hero `sliding` starts | short squeak |

Music: track `bomb` (def `musicKey`); `hurry_up` asks for the faster variant.

## 6. Preview

`preview_bomb_squad` 480x270 (`public/assets/ui/preview_bomb_squad.png`): top-down-ish grid arena, two or
three heroes in corners, crates, a big plus-shaped blast in the middle catching a rival, a power-up
glowing nearby.

## 7. Count

4 arena tilesets (~18-26 frames each), ~95 shared atlas frames (bombs 8, flames 16, FX ~25, power-ups 15,
hero extras ~17, sudden death 8, warp 5), 12 HUD icons + 2 banners, 4 far + 4 mid backgrounds, 1 preview,
~14 SFX recipes.
