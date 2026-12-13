# Chaos Crew — art status

All keys are drawn in code today (`src/games/chaos-crew/scene/*Art.ts`). Painted files in
`public/assets/games/chaos-crew/<key>.png` (+ atlas json) replace them automatically. Frame names stay
as in `ART_NEEDS.md`. Status: `final-code` = good enough to ship, `awaiting-art` = stand-in, wants paint.

| key | size / frames | status | note for the artist |
|---|---|---|---|
| `guests` | atlas, 5 types x (walk 4, run 4, dance 4, conga 4, dazed 2, pose 1), 32x32 each | final-art | Waiter, granny, DJ, flower kid, dog. Silhouette must differ without colour. |
| `guest_sash` | atlas, 5 types x 4 conga frames, same size as `guests` | final-art | White sash overlay, tinted at runtime in the player colour. Optional `guest_sash_anchors.json` places the shape badge. |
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

Awaiting art: 7 of 14 rows (guests, guest_sash, vip portraits, three obstacle atlases and the preview emblem). The rest are final in code.
