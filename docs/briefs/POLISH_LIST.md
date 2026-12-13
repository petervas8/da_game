# Polish list (lead's notes from agent reports and screenshot reviews)

Fix these in the polish pass after all scenes are done.

## Core
- [x] FIXED: `PlayerBadge` CPU is now a chip on the icon corner; long names drop to the small font, then drop trailing words ("Runaway"), then ellipsis.
- [x] FIXED: Bomb Squad side badge names enlarged (Bomb scene run).

## Bridge Brawl
- [x] FIXED: planks fill the whole cell (pale timber, big nails, static shine + glint).
- [x] FIXED: plain bricks are orange, red and yellow.

## Trigger Frenzy
- [x] FIXED: gold "LEAD" chip replaces the `*`.
- 21 sprites await art (critters x9, bandit x3, friendlies x9).

## Action Arena
- [x] BY DESIGN: heroes are ~56 px per ART_BIBLE; the AI mock-up drew them bigger.
- [x] FIXED: wall strip, big pulsing burst, arrows and the two cork arcs (code: `StageView.ts`).
- [x] FIXED: painted platform art replaced the code ground (env pilot).
- [x] FIXED: all Action Arena awaiting-art rows painted.
- [x] FIXED: `_diag.test.ts` deleted by the content engineer.

## Menus
- [x] FIXED: lobby toasts pin to the top-left corner (`ui.toast(..., corner)`).
- [x] BY DESIGN: title cast hops and cheers in turn (reduced motion: still).

## Everywhere
- [x] FIXED: six illustrated game-select previews.
- [x] FIXED: painted menu backdrops (env pilot).
