# Action Arcade mock-up and wordmark sources

All paths below start at the repository root. Generation date **2026-12-12**.
Tool **OpenAI image generation via Codex**. The earlier raw images match the saved generator outputs
byte for byte. Their original prompt text was unavailable. The descriptions marked as reconstructions
come from [the brief](../../docs/briefs/art_mockups.md) and the approved art.

## Shipped wordmark

- Original prompt **prompt not recorded**. Reconstructed request follows.
- Draw the exact words “ACTION ARCADE” in two tight stacked lines of heavy, slanted arcade pixel lettering.
  Give ACTION yellow-to-orange bands and ARCADE white-to-blue bands. Use red block depth, a thick ink
  outline, an orange comic burst and two small white glints. Isolate the complete logo on flat green.
  No other text or scenery.
- Raw image `art_src/raw/ui/logo.png`, made on 2026-12-12 with OpenAI image generation via Codex.
  SHA-256 `df3412c4f3ab95387bb1ed49782de40d6bf5c2b42f4edaf4afe6bdfe2bf3ad7f`.
- [build_logo.py](../mockups/build_logo.py) removes green, replaces spill with ink, crops, area-samples,
  applies binary alpha and snaps colours through `tools/palette.py`. It writes
  `public/assets/ui/logo.png` (480×263), `public/assets/ui/logo_small.png` (160×88)
  and [the dark-panel proof](../mockups/logo_proof.png).
- Both existing exports matched the 1× and 2× proof. Alpha was only 0 or 255. Every exposed edge pixel
  was ink `#18141f` and both images passed the master palette check. Neither export was changed.

## Earlier screen prompts, reconstructed

Shared direction from the brief was a 16:9 full-screen arcade screenshot with chunky comic heroes,
ink outlines, a quiet cool movie set, crisp pixel lettering and shape-coded player colours.
Use the approved hero sheet at `art_src/style/style_ref.png`. Menus use plum cut corners, a pale yellow
frame and arrow, and a bottom controller strip. In matches keep standing heroes about 56 px on a 540 px screen.

Each name maps to `art_src/raw/mockups/<name>.png` and `art_src/mockups/<name>.png`.

| Name | Original | Reconstructed scene request |
| --- | --- | --- |
| `title` | prompt not recorded | Fill the skyline with the burst logo. Send five heroes running toward the viewer through dust on the dusk studio lot. Focus PRESS START below them. |
| `main_menu` | prompt not recorded | Keep the skyline. Put the small logo over six icon rows on the left. Focus Quick Play with a big running Tuxinator to the right. |
| `game_select` | prompt not recorded | Show all six illustrated previews in three columns and two rows. Frame Bomb Squad, with its tagline, player count, mode, three rules and controls to the right. |
| `results` | prompt not recorded | Tuxinator flexes atop a gold podium in confetti. Show four ranked portrait rows with points and a donut stat. Focus Rematch beside Heroes, Settings and Games. |
| `game_maze_mayhem` | prompt not recorded | Show a jungle set maze from above with four pens, boot trails, two guards, a drone, four tools, a locked exit and a shared progress strip. |
| `game_bridge_brawl` | prompt not recorded | Two racers build toward a central trophy over a canyon. Below them put two shield paddles, two bright balls and a wall of wood, stone and special bricks. |
| `game_bridge_brawl_grid` | prompt not recorded | Keep the duel. Align the brick rows, leave gaps through the wall and separate the balls from the dim canyon. |
| `game_trigger_frenzy` | prompt not recorded | Stage a three-lane paint gallery. Show a raccoon at the counter, a friendly director, bullseyes, four shaped cursors, paint splats and score/ammo in the corners. |
| `game_chaos_crew` | prompt not recorded | Four heroes lead sash-coloured guest lines around a wedding cake. Include free dancers, sparkling disco pickups and a heart clock. |
| `game_bomb_squad` | prompt not recorded | Centre a bunker board with four heroes, steel, crates, two lit fuses, a bright plus blast and pickups. Keep the timer above and player cards at the sides. |
| `game_bomb_squad_grid` | prompt not recorded | Align the bunker tiles and pillars, show earned round stars under portraits and keep the blast and pickups legible. |
| `game_action_arena` | prompt not recorded | On a neon rooftop with three thin platforms, freeze a four-hero fight at the launch spark. Include overhead tags and a bottom row of portraits, damage and lives. |

The earlier `bomb_guide.png`, `bridge_guide.png` and `maze_guide.png` in the raw folder are layout guides.
Their use in individual calls was not recorded.

## New screens, recorded prompts

The three initial calls used these references in this order.

1. `art_src/mockups/game_select.png`
2. `art_src/mockups/results.png`
3. `art_src/style/style_ref.png`

Join this shared opening to each screen request with one space. Each selected raw PNG is untouched.
The 960×540 copies use Pillow BOX area sampling. The first standings draft is retained only as an edit source.

### Shared opening

```text
Use case: ui-mockup. Make a new 16:9 landscape pixel art game screen by adapting the attached game menu reference images. One edge-to-edge 960x540 logical screen. Reproduce the exact same dim violet-blue dusk movie studio lot, skyline, searchlights and side trusses as image 1 behind the new UI. Use the same chunky white pixel heading with thick black ink drop shadow flanked by pairs of small yellow speed streaks, same 45-degree cut-corner plum panels (#2e222f, inner bevel #3e3546, outer line #18141f), near-white bitmap text with dark shadow, same full-width dark bottom strip with round white controller button glyphs as image 1. Image 2 gives the exact player badge shapes and UI style. Image 3 is our character style sheet, ignore its green backdrop. Crisp deliberate pixel clusters, hard edges, bold and funny. No logo, watermark, extra labels or frame.
```

### lobby.png

```text
Replace the old interface completely. Heading "LOBBY". Four equal tall seat cards in one perfectly aligned horizontal row across the middle, with breathing room between them. The lobby is before character selection, so use large playful detailed pixel art DEVICE icons instead of heroes. Each card has one large colored player badge at the top, then the illustrated icon with a soft pixel shadow, then device name, then a thin divider and status. From left to right:
1. Bright red circle containing "P1", large chunky white and red twin-stick gamepad, "Gamepad 1", mint check mark "READY!".
2. Bright blue diamond containing "P2", large chunky blue and white pixel keyboard with left keys lit, "Keyboard L", white "(A) Ready".
3. Golden yellow upright triangle containing "P3", cute chunky yellow retro robot head with antenna and lit eyes, "CPU", "Normal" between two small arrows.
4. Green square containing "P4", a big dotted plus symbol, text "PRESS (A) TO JOIN" in two lines, this whole card is in focus with a luminous pale yellow border and small yellow arrow pointing at it.
Full width bottom bar shows just "(A) Join / Ready    (B) Leave    (X) Add CPU    (Y) CPU Level    (START) Continue". Use round white button icons. Keep all words clear and correctly spelled. One cohesive, polished arcade game screenshot.
```

### character_select.png

```text
Replace the old interface completely. A spectacular, balanced fighting-game character select screen. Center title "CHOOSE YOUR HERO" at the very top. Exact layout: left 24% two stacked large player panels, middle 50% is a neat matrix of 20 square portrait tiles over a compact moves strip, right 24% two stacked large player panels. Each side panel is a big colorful close up action bust looking inward with expressive face and chunky silhouette against subtle speed lines in that player's shade, a player badge at the upper outside corner and a black plum nameplate at bottom with TWO lines: large bold white name, then smaller subtitle. Left top red circle P1 muscular penguin with red bandana and sunglasses "TUXINATOR" / "Open-Source Muscle". Right top blue diamond P2 grinning brunette bride "RUNAWAY BRIDE" / "Not Today, Darling" with a slanted bright yellow READY! stamp by her shoulder. Left bottom yellow triangle P3 smiling skull in brown fedora with glasses "MONTANA BONES" / "Professor of Getting Out Alive" and READY! stamp. Right bottom green square P4 massive white shaggy yeti, blue face and black tie "BABA YETI" / "The Abominable Hitman".
PRIORITY: center grid must have FIVE columns across, FOUR rows down, exactly 20 different large cropped expressive faces with dark outlines in tight even frames and narrow gutters, no captions. Four colored selection frames with tiny matching P-tags in tile corners.
Row 1: bandaged stubbly cop, flat-top jungle man, bride (blue P2), purple teal jester, penguin (red P1). These five are exactly image 3 in order.
Row 2: white wig musician, bald white-bearded monk, chrome surgical robot, woman with welding goggles, fedora skull (yellow P3).
Row 3: tuxedo spy, red mohawk woman, black hat hacker, white yeti in suit (green P4), steel blue visor cyborg.
Row 4: ginger bearded barbarian, female ninja in glasses, granny, teal alien, female drill sergeant.
Directly under the grid between the two bottom panels is one short wide plum move list panel for P1 only. Put a tiny red P1 badge then five moves in two tidy lines using button glyphs "Hold X Sudo Punch    Y Root Access" and "→Y Penguin Slide   ↑Y Reboot   ↓Y Kernel Panic". Bottom full width hint bar "✚ Move     (A) Lock In     (B) Unlock" with the A action highlighted by a pale yellow frame and arrow. Keep EVERYTHING readable, sharp, and aligned.
```

### tournament_standings_draft.png

```text
Replace the old interface completely. Heading "TOURNAMENT STANDINGS". Small line below title "2 OF 6 GAMES PLAYED". Left two thirds of the screen: a beautiful clear four-row vertically stacked score table. Each wide dark plum row has rank, a chunky pixel hero head portrait, one colored P badge, hero name, a LARGE right aligned white point total and below the name a recessed horizontal track with a bright growing bar in the player color. Tracks have same width and same starting point. Use a little gold trophy for rank 1, silver 2, bronze 3, steel 4. Top to bottom:
1. Penguin with dark sunglasses and red headband, red circle P1, "TUXINATOR" 16, red bar 80% full.
2. Brunette bride, blue diamond P2, "RUNAWAY BRIDE" 13, blue bar 65% full.
3. Stubbly bald cop with bandage on forehead, yellow triangle P3, "JOHN McPAIN" 9, yellow bar 45% full.
4. Purple and teal jester, green square P4, "DEADFOOL" 2, green bar 10% full.
Right third: one tall dark plum card, same height as the table. Top in yellow "NEXT UP:" and below it "BOMB SQUAD" in white. A big rectangular illustration of the very same cartoon round black bomb mascot with feet and orange explosion with wooden crates as on the bottom middle card of image 1. Three short icon and rule rows beneath, "Drop bombs", "Break crates", "Dodge the blast". No other cards, no extra characters. Leave a little dusk background visible in the gutters. Bottom full width dark bar with a single centered "(A) Continue" in pale yellow cut-corner focus frame with a small yellow arrow pointing at it, same style as Rematch in image 2.
```

### tournament_standings.png

This edit used the unscaled `art_src/raw/mockups/tournament_standings_draft.png`, then
`art_src/mockups/results.png` and `art_src/style/style_ref.png`. The prompt below stands alone.

```text
Use case: precise-object-edit. Make one tiny correction to the first image, a finished 16:9 pixel-art video game screenshot. Change ONLY the three trophy symbols below the first gold cup, at the left of the second, third and fourth row. Replace the second row's silver trophy with a bold white pixel numeral "2", replace the third row's bronze trophy with a bold white pixel numeral "3", and replace the fourth row's silver trophy with a bold white pixel numeral "4", using the exact same style as the left rank numbers in image 2. First row keeps the gold cup. Keep every other element of image 1 completely identical, including the proportions, all the player heads, badges, text, scores 16 13 9 2, bars, right card, background, and footer. Image 3 is the hero style reference, ignore the green backdrop. Output an edge-to-edge 16:9 screen, no new elements.
```
