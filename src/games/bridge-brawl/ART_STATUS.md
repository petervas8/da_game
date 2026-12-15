# Bridge Brawl art status (Update 2)

| Asset | File / key | Status |
|---|---|---|
| Nakatomato Plaza plates | `bg_nakatomato_far/mid`, `floor_nakatomato`, `strip_nakatomato_bg` | painted, wired |
| Nakatomato strip atlas | `strip_nakatomato` (ledge, ledge_end, rock) | painted, wired through `scene/frames.ts` |
| Freighter Nostromop plates + atlas | `*_nostromop*` | painted, wired |
| Dr. Nope's Volcano Lair plates + atlas | `*_volcano_lair*` | painted, wired |
| Thunderdump Scrapyard plates + atlas | `*_thunderdump*` | painted, wired |
| Security drone | frames `drone_0`, `drone_1`, `drone_hit` (24x24) | **code-drawn only** (`scene/art.ts`). awaiting-art for a painted version; a painted frame of the same name in `bb_sprites` replaces it automatically |
| Sliding bricks | same brick frames as every other brick | no extra art needed |
| Code fallbacks for the four story maps | `scene/backdrop.ts` (`STORY`), `scene/art.ts` (`STYLE`) | quiet stand-ins, used only when a painted plate is missing |

The ladder level card has no hero portrait yet (the brief says "may"): awaiting a decision.
