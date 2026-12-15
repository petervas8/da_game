# Chaos Crew — art needs

> **Update 3:** the game now loads the 2/3-size `_mini` atlases (guests 48 px cell, props x 2/3). The sizes in this file are the
> original full-size spec; the mini sizes, anchors and sash glyph patch are in `ART_STATUS.md` ("Mini sprites").

Follows `ART_BIBLE.md`: Resurrect 64 palette plus ink `18141f`, closed 1 px ink outline on every
gameplay sprite (guests, props the player must avoid, pickups, hero), no outline on floors and
decoration, one pixel density, nearest neighbour, no non-integer scaling. Gameplay objects full
saturation, floors quiet and dim. Raw art goes to `art_src/raw/chaos-crew/`, the tools write
`public/assets/games/chaos-crew/` and update `ASSET_MANIFEST.json`. Names are lower-case snake_case.

The sim uses a **top-down 3/4 view**: sprites show their front, props show a clear top face and a
darker front face. Collision shapes are listed so art matches what hurts.

## 1. Guests (5 types) — `guests.png` + `guests.json` (Phaser JSON hash)

Cell **32 x 32**, feet anchor **(16, 28)**, 4 px empty under the feet for the shadow (the engine
draws the shadow). Body about 18 px wide, 24-26 px tall (dog: 24 wide, 18 tall, drawn side on).
Side views face **right** (the engine flips). Big readable silhouettes: they are seen at 1x among
many others.

| type id | who | silhouette / colour idea |
|---|---|---|
| `waiter` | tuxedo waiter with a tray | black and white, tall hat-less head, silver tray |
| `granny` | wedding granny with a handbag | lilac dress, white bun, round glasses, hunched |
| `dj` | DJ with headphones | neon green jacket, big headphones, cap |
| `flower_kid` | flower kid with a basket | pink dress, yellow bow, wide basket |
| `dog` | wedding dog with a bow tie | brown, drawn side on, red bow tie, tail wags |

The five must differ by SILHOUETTE and by dominant colour (checked in greyscale). None may use the
player colours (red, blue, yellow, green) as the main body colour: sashes need to stand out.

Frames per guest, name = `<type>_<anim>_<n>`:

| anim | frames | fps | use |
|---|---|---|---|
| `walk` | 4 | 6 | free guest wandering (side view) |
| `run` | 4 | 12 | speedy guest (leaning, arms pumping) |
| `dance` | 4 | 6 | dancing guest, front view, spin in place (frame 0 facing front, 1 left, 2 back, 3 right) |
| `conga` | 4 | 8 | guest in a line: side view, hand on the guest in front, kick step. Loops. |
| `dazed` | 2 | 4 | freed by a crash: wobbling, eyes spirals |
| `pose` | 1 | - | Freeze Frame: a flashy disco pose |

That is 19 frames x 5 = **95 frames**; atlas 256 x 384 or similar.

**Trait badges** (separate, `fx_chaos.png`, below): speedy and dancing guests are the same sprites
plus a badge floating above. They never get recoloured bodies.

### Sash overlay (player colour and pattern)

A line must always show whose it is, by colour AND shape (never colour alone).

* `guest_sash.png` + `.json`: for every guest type and every `conga` frame one overlay frame
  `<type>_sash_<n>` (4 per type, **20 frames**), 32 x 32, same cell and anchor as the guest.
* The overlay is **pure white / light grey** only (sash across the chest; dog: a collar and bow
  tie ribbon; granny: shawl band; flower kid: waist ribbon; DJ: crossbody strap; waiter: cummerbund).
  1 px ink outline. Two grey levels for fold shading. The engine tints it with the player colour
  (`PLAYER_COLORS`).
* `guest_sash_anchors.json`: per overlay frame, the pixel `{x, y}` of a **9 x 9** area on the sash
  where the engine draws the player's shape glyph (circle, diamond, triangle, square from the ui
  kit). Keep that area flat (no folds) so the glyph reads.
* Sash overlay is drawn for `conga` frames only. Free guests wear no sash.

### Trait and state effects — `fx_chaos.png`

| id | size | frames | note |
|---|---|---|---|
| `badge_speedy` | 12 x 12 | 2 | lightning bolt, yellow, bobs above a speedy guest |
| `badge_dancing` | 12 x 12 | 2 | music note, pink, bobs above a dancing guest |
| `badge_vip` | 12 x 12 | 2 | gold star, shown on guests of the level's VIP type |
| `fx_dazed_stars` | 20 x 10 | 3 | three stars circling (over `dazed` heads) |
| `fx_ice_sparkle` | 16 x 16 | 3 | frozen guests (Freeze Frame), cold blue glints |
| `fx_poof` | 32 x 32 | 5 | crash / catch dust cloud |
| `fx_bonk` | 24 x 24 | 3 | star burst for wall / prop crashes |
| `fx_snip` | 24 x 24 | 4 | scissor snip for a cut line (own line, rival line) |
| `fx_speed_streak` | 24 x 8 | 3 | Hot Sauce streaks behind the leader |
| `fx_syrup_drip` | 12 x 16 | 3 | Syrup drips on the leader |

## 2. VIP announcement — `vip_<type>.png`

For the level-intro card: five **64 x 64** native-art illustrations (one per type), the guest
striking a proud pose with a gold frame and sparkle. One frame each, plus `vip_sparkle` 64 x 64,
4 frames to loop over it. (No 2x scaling of the 32 px sprites: one density.)

## 3. Obstacles

Collision is the **footprint** (what the sim uses). Art is the footprint plus the visible front
face. "Anchor" = the pixel of the sprite that sits on the sim centre `(x, y)`.

### Wedding Hall (`obs_wedding.png`)

| sprite | footprint (sim) | art size | anchor | notes |
|---|---|---|---|---|
| `obs_cake` | circle r 44 (88 px) | 96 x 112 | (48, 68) | four-tier wedding cake, cherry on top; tiers only decoration |
| `obs_table_round` | circle r 24 | 56 x 64 | (28, 36) | round table, cloth, candles (x4 in the arena) |
| `obs_speaker_stack` | rect 64 x 28 | 64 x 56 | (32, 42) | PA speakers, sits flush against the top and bottom wall |

### Rooftop Party (`obs_rooftop.png`)

| sprite | footprint (sim) | art size | anchor | notes |
|---|---|---|---|---|
| `obs_pool` | rect 220 x 120 | 228 x 128 | (114, 64) | flat pool: bright rim (clear 2 px light edge), shimmering water, 3 frames, 4 fps. Must read as "do not touch". |
| `obs_water_tank` | circle r 30 | 64 x 88 | (32, 58) | wooden water tower tank |
| `obs_ac_unit` | rect 56 x 40 | 56 x 56 | (28, 36) | air-conditioner box with a fan, 2 frames |
| `obs_speaker_stack` | rect 36 x 36 | reuse, 40 x 60 | (20, 42) | smaller stack (own sprite `obs_speaker_small`) |
| `obs_planter` | circle r 18 | 40 x 52 | (20, 32) | planter with a small tree |

### Street Parade (`obs_street.png`)

| sprite | footprint (sim) | art size | anchor | notes |
|---|---|---|---|---|
| `obs_float_a` | rect 104 x 46, MOVES | 112 x 84 | (56, 60) | parade float 1, wheels turn, 2 frames |
| `obs_float_b` | rect 104 x 46, MOVES | 112 x 84 | (56, 60) | parade float 2 (different theme and colours) |
| `obs_float_c` | rect 104 x 46, MOVES | 112 x 84 | (56, 60) | parade float 3 |
| `obs_hydrant` | circle r 12 | 24 x 36 | (12, 24) | fire hydrant |
| `lane_marker` | 112 x 8 | 1 | - | hazard-stripe lane strip drawn under a moving float's lane ends |
| `lane_arrow` | 16 x 12 | 2 | - | small travel arrow shown while a float moves, hidden while it pauses |

Floats are the most dangerous props: strong ink outline, full saturation, a warning stripe along
the bottom edge. The lane strip and arrow are decoration without outline.

## 4. Floors — `floor_<arena>.png`, each **960 x 540**

Full-screen play layer, no ink outline, low contrast (background value range well under the
props'). The playable rectangle is x 24..936, y 48..528; the HUD strip (0..48) is part of the same
plate, plain and calm so hearts and counters read. Floor pattern must not look like a walkable
path vs a wall. Keep detail to the edges and corners; the middle is quiet.

| file | arena | look |
|---|---|---|
| `floor_wedding_hall.png` | Wedding Hall | pink and cream parquet, central dance-floor circle under the cake, deep red carpet border, hanging flower arches at the edges |
| `floor_rooftop_party.png` | Rooftop Party | blue-grey tiles with string-light shadows, neon pink edge trim, city skyline strip beyond the top HUD area |
| `floor_street_parade.png` | Street Parade | warm dusk asphalt with painted lane lines (matching the float lanes y 150 / 288 / 426), kerb and shop fronts at the edges |

Optional ambient loops (2 frames, subtle): `floor_wedding_hall_glow` (chandelier light),
`floor_rooftop_party_lights` (blinking string lights), `floor_street_parade_neon` (neon sign flicker).

## 5. Power-ups — `powerups.png`

| sprite | size | frames | notes |
|---|---|---|---|
| `pickup_hot_sauce` | 24 x 24 | 2 (bob) | red hot-sauce bottle with flames |
| `pickup_syrup` | 24 x 24 | 2 (bob) | blue syrup jug dripping |
| `pickup_freeze_frame` | 24 x 24 | 2 (bob) | yellow clapperboard with a snowflake |
| `pickup_glow` | 40 x 40 | 4 | pulsing ring under each pickup, tinted by the pickup colour |
| `icon_hot_sauce`, `icon_syrup`, `icon_freeze_frame` | 16 x 16 | 1 | HUD icons while the effect runs |

Each has a full-saturation body, ink outline and a sparkle: collectible level of the hierarchy.
Colours: Hot Sauce red `e83b3b`, Syrup blue `4d9be6`, Freeze Frame yellow `f9c22b`.

## 6. HUD — `hud_chaos.png`

| sprite | size | frames | notes |
|---|---|---|---|
| `heart_full` | 16 x 16 | 1 | red heart, light top edge |
| `heart_empty` | 16 x 16 | 1 | dark outline heart |
| `heart_pop` | 16 x 16 | 4 | heart bursting when a heart is lost |
| `icon_line` | 16 x 16 | 1 | tiny conga line, shown before the `line . quota` numbers |
| `icon_quota` | 16 x 16 | 1 | flag, shown before the quota number |
| `icon_vip_small` | 16 x 16 | 1 | VIP star badge in the top bar (reminder of the level's VIP type) |
| `freeze_border` | 960 x 540 | 1 | thin ice-blue screen border for Freeze Frame (9-slice friendly) |

Hearts: 16 px with a 2 px gap is 18 px each, so even 44 hearts are 792 px and fit the HUD strip's left
side; the scene may wrap to two rows if the per-player counters need the room.
Numbers and labels use the shared bitmap fonts, no art needed.

## 7. Score card

Uses the shared ui kit panels and bitmap fonts. Needs only:

| sprite | size | frames |
|---|---|---|
| `card_row_icon_dancers` | 16 x 16 | 1 |
| `card_row_icon_speedy` | 16 x 16 | 1 |
| `card_row_icon_dancing` | 16 x 16 | 1 |
| `card_row_icon_vip` | 16 x 16 | 1 |
| `card_row_icon_runs` | 16 x 16 | 1 |

## 8. Other

* `preview_chaos_crew.png`, 480 x 270 game preview (key `preview_chaos_crew`): a long conga line of
  mixed guests in sashes snaking round the wedding cake, a hero leading, confetti.
* Leader sprite: the seat's hero from the shared roster (`run` anim). No Chaos Crew specific hero art.
* Sound is synthesised at run time (no art deliverable). Hooks are listed in `README.md`.

## Counts for planning

95 guest frames, 20 sash frames + anchors, 5 VIP cards, ~14 obstacle sprites, 3 floors (+3 optional
loops), 3 pickups + glow + 3 icons, ~10 FX, ~10 HUD sprites, 5 card icons, 1 preview.
