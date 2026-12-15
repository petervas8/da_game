# Chaos Crew — art status

Fallback art is drawn in code (`src/games/chaos-crew/scene/*Art.ts`). Painted files in
`public/assets/games/chaos-crew/<key>.png` (+ atlas json) replace them automatically. Frame names stay
as in `ART_NEEDS.md`. Status: `final-code` = good enough to ship, `awaiting-art` = stand-in, wants paint.

| key | size / frames | status | note for the artist |
|---|---|---|---|
| `guests` | atlas, 5 types x (walk 4, run 4, dance 8, conga 4, dazed 2, pose 1), 64x64 each | final-art | Waiter, granny, DJ, flower kid, dog. Silhouette must differ without colour. |
| `guest_sash` | atlas, 5 types x 4 conga frames, same size as `guests` | final-art | White sash overlay, tinted at runtime in the player colour. Use the badge offsets below. |
| `vip_<type>` (x5) | 64x64 | final-art | VIP announcement portrait on the level intro card. |
| `vip_sparkle` | 4 frames, 64x64 | final-code | Sparkle sheet over the VIP portrait. |
| `fx_chaos` | atlas, badges 12x12 x2, dazed stars 20x10 x3, ice sparkle 16x16 x3, poof, bonk, snip, streak, drip | final-code | Small FX read well in code. |
| `hud_chaos` | atlas, hearts 16x15 (full, empty, pop x4), line/quota/VIP icons, card row icons | final-code | |
| `powerups` | atlas, 3 pickups x 2 frames, glow x4, badge icons | final-code | Hot Sauce, Syrup, Freeze Frame. |
| `chaos_accents` | atlas, shadow, catch ring, line glow, tail marker, flame x3, notes x3, heads, tick, warn heart | final-code | Local-only frames. Never replaced by painted atlases. |
| `obs_wedding` | atlas: cake 96x112, round table 56x64, speaker stack 64x56 | final-art | Top face plus ink outline. |
| `obs_rooftop` | atlas: pool 228x128 x3, water tank 64x88, AC unit 56x56 x2, small speaker 40x60, planter 40x52 | final-art | |
| `obs_street` | atlas: floats 112x84 x2 frames, lane markers and arrows, hydrant | final-art | |
| `floor_wedding_hall`, `floor_rooftop_party`, `floor_street_parade` | 960x540 each | final-code | Flat, pale, clear edges. A painted backdrop may replace the dim surroundings. |
| `freeze_border` | 960x540 | final-code | Frame shown while Freeze Frame is active. |
| `preview_chaos_crew` | Game Select emblem | final-art | |
| `floor_nakatomato`, `floor_doomas_manor`, `floor_incontinental`, `floor_volcano_lair` | 960x540 each | final-art | Story map floors (art_src/specs/story_kits_a.md, _b.md). |
| `obs_nakatomato` | atlas: tree, copier, cubicle, gifts | final-art | Footprints in `data/arenas.ts`, anchors in `scene/FloorView.ts`. |
| `obs_doomas_manor` | atlas: cake, candles, bookcase, goat | final-art | Candles also light holes in the lights-out shade. |
| `obs_incontinental` | atlas: chandelier, cocktail, speaker stack, coin counter, puppy, bath | final-art | `obs_chandelier` is in the atlas but not placed (no room for a second centrepiece). |
| `obs_volcano_lair` | atlas: shark tank, roulette, speaker stack, cat chair | final-art | |
| `cc_bouncer` | atlas, `bouncer_walk_0..3`, 64x64, feet at (32, 56) | awaiting-art | Code stand-in (suit and shades). A painted atlas with the same frame names wins. Gets the full hero rim. |
| `chaos_story` | `laser_0..1` 16x132, `elevator_0..1` 12x72 | final-code | Local-only: laser fence (rimmed, a hazard) and elevator doors. Never replaced by a painted atlas. |

## Mini sprites (Update 3)

The game loads the `_mini` files and ignores the full-size ones (they stay on disk; `ASSET_MANIFEST.json` still
lists them). Texture keys are unchanged: `guests` is `guests_mini.png`, `guest_sash` is `guest_sash_mini.png`,
`obs_wedding` is `obs_wedding_mini.png`, and so on (`isMini` in `assets.ts`). Heroes are the `<id>_mini` atlases
(`loadMiniCharacterAssets`, `CharacterSprite` with `scale: 'mini'`).

| key | mini file | cell / size | note |
|---|---|---|---|
| `guests` | `guests_mini` | 48x48, feet (24, 40), figures about 36 px | same 115 frame names |
| `guest_sash` | `guest_sash_mini` | 48x48 | flat sash patch only 6x6, so the glyph is a 5x5 ink shape |
| `obs_*` | `obs_*_mini` | 2/3 of the old frames (cake 64x75, speaker stack 43x37, pool 152x85, floats 75x56) | anchors in `scene/FloorView.ts` are the old ones x 2/3 |
| `cc_bouncer`, `chaos_story` | code-drawn | bouncer 48x48 feet (24, 40); laser 12x88; elevator 8x48 | stand-ins at mini scale |

If a `_mini` file is missing the code stand-ins (shrunk to the same size) are used. The `vip_<type>` portraits,
`fx_chaos`, `hud_chaos` and `powerups` are unchanged (they are cards and small FX, not floor actors).

## Guest frames for Update 2 (full size, no longer loaded)

Both atlases use 64×64 cells. Place feet at (32, 56), or draw a centred sprite 24 px above its floor point.
Each of `waiter`, `granny`, `dj`, `flower_kid`, `dog` has the following frame suffixes after its type and underscore.

- `guests` has `walk_0..3`, `run_0..3`, `dance_0..7`, `conga_0..3`, `dazed_0..1`, `pose_0` (115 frames).
- `guest_sash` has `sash_0..3` (20 frames). Match the conga index and mirror both sprites together.

These are the OLD 64x64 values (9x9 patch). The mini values in `SASH_ANCHORS` are measured on `guest_sash_mini`:
top-left of a flat 5x5 glyph in the 48x48 cell; mirror x as `43 - x`. The optional anchors JSON is absent.

| Type | Dance | Sash 0 and 2 | Sash 1 and 3 |
|---|---|---|---|
| waiter | Tray spin | (22, 32) | (22, 31) |
| granny | Twist | (24, 33) | (24, 32) |
| dj | Headphone pump | (24, 31) | (24, 30) |
| flower_kid | Hop and scatter petals | (25, 35) | (25, 34) |
| dog | Spin on hind legs | (30, 35) | (30, 34) |
