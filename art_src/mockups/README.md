# Action Arcade screen references

These 960×540 images guide layout and mood. Keep them out of the game build.
Rectangles use `(left, top, width, height)` in logical pixels, measured from the top left.
Where a drawing conflicts with the rules, the rectangles below use the play area from the game data.
[Game design](../../GAME_DESIGN.md) sets the rules. [Art bible](../../ART_BIBLE.md) sets the colours and scale.
[Prompts and logo source](../prompts/mockups.md) cover the artwork.

## Shared rules

- Draw the studio skyline in muted `#323353` and `#484a77`. Keep the lights and trusses at the edges.
  Cut panel corners at 45°. Use `#2e222f` fill, a 2 px `#3e3546` inner line and 1 px `#18141f` outer line.
- Use the [bitmap fonts](../review/fonts_specimen.png) and translated strings. Give white headings an ink shadow.
  Use `#ffffff` and `#c7dcd0` for text. Keep essential text at least 12 px tall and tags at least 8 px.
  Ignore generated spelling, shading outside the palette and soft edges in every image.
- Give the active choice a 2 px `#fbff86` frame and arrow. Keep the arrow visible with motion reduced.
  Reserve the bottom strip for menu hints. Show neutral round button glyphs or the active keyboard's keycaps.
- Always pair a P-number with its shape and colour. P1 is a red circle `#e83b3b`, P2 a blue diamond `#4d9be6`,
  P3 a gold triangle `#f9c22b`, P4 a green square `#1ebc73`. Preserve seat identity when ranks change.
- Use actual roster art, a 160×160 bust or a 48×48 icon at integer scale. Clip art inside the frame.
  In play use 52–60 px standing heroes, tags above heads and rings at their feet. See [scale check](../review/tuxinator_mcpain_scale.png).
  Ignore any missing tags, rings, shapes, extra actors and sample scores. Let the match supply every count.
  During play the action takes focus. Keep controller hints on the intro and pause screens.

## Menus

### [Title](title.png)

- Centre the burst logo in `(240,0,480,206)` and the forward-running cast in `(100,166,760,270)`.
  Use the small logo at 2× (320×176) to keep the faces below the wordmark.
- Focus **Press Start** at `(230,434,490,62)`. Centre **A Start** in `(0,502,960,38)`.
  Ignore the painted logo and spacing of individual extras. Use the approved transparent logo.

### [Main menu](main_menu.png)

- Put the small logo at `(80,10,160,88)`. Stack six icon rows at `(50,116,350,348)` on a 58 px pitch.
  Leave 24 px to the left for the arrow. Start on **Quick Play**.
- Change the hero on the right `(420,80,510,407)` with focus. Keep dust and speed marks behind the menu.
  **A Select · B Back** at `(0,494,960,46)`. Ignore the illustrated logo size and fixed penguin pose.

### [Game select](game_select.png)

- Place the heading across the top 60 px. Use a 3×2 grid at `(36,106,648,372)`.
  Group preview and caption in one cut-corner card. Frame the whole focused card, including the caption.
- Update the right panel `(690,96,250,382)` with the game title in pale yellow, tagline, player range,
  mode, three rules and controls. **A Select · B Back** at `(0,494,960,46)`.
  Ignore the example selection and button mappings when a different game is active.

### [Lobby](lobby.png)

- Place four equal seats at `(40,110,880,340)`, about 214 px wide with 8 px gaps. Stack badge, device art,
  device name and state. The first two show a ready pad and a joined keyboard. P3 shows CPU difficulty.
  Focus the open P4 join prompt with the pale frame, arrow and plus sign.
- Put **A Join/Ready · B Leave · X Add CPU · Y CPU Level · Start Continue** in `(0,486,960,54)`.
  Ignore the CPU side arrows and sample device names. Show the real keyboard half and its bound ready key.
  Any free device can join. Keep ready and join legible without a pulse.

### [Character select](character_select.png)

- Centre **five columns × four rows** at `(275,92,410,328)` on an 82 px pitch. Fit the 20 heads in
  [roster order](../../CHARACTERS.md). Frame each active tile in its seat colour. Add the shaped P-tag
  at a corner. When cursors share a tile, give each tag a separate corner and keep the face visible.
- Put 250×196 panels at x=16 and 694, y=88 and 288. P1/P2 sit above P3/P4. Aim busts inward.
  Reserve the lower 46 px for name and title. Angle **READY!** across the shoulder once locked.
- For Action Arena show the inspected seat and its five moves at `(275,424,410,60)`. Allow more lines for
  long names. Keep the bar clear of the grid. The example uses P1. Show each player's own kit as they browse.
  **Move · A Lock In · B Unlock** at `(0,496,960,44)`.
- Ignore rectangular cursor labels, changed costumes and eye colours. Use the shared tags and the correct
  alternate palette on duplicate picks. Keep moves off the other five games.

### [Results](results.png)

- Frame the winner on a gold podium at `(42,100,326,370)`. Stack rank, hero, tag, name and score in
  `(390,110,536,278)`. Right-align scores. Put one icon and fun stat at `(390,402,536,58)`.
- Focus **A Rematch** in `(0,488,960,52)` alongside **X Heroes · Y Settings · B Games**.
  Ignore the extra arrow at first place. Use the trophy for rank. The pictured P3 face belongs to
  Jungle Governator, so pair the actual portrait and name by hero ID.

### [Tournament standings](tournament_standings.png)

- Centre title and games played in the top 66 px. Use four rows at `(36,128,604,334)`.
  Align rank, portrait, tag, name and total. Grow the seat-colour bars from x=304 across 312 px on one
  scale. Here the maximum after two games is 20. Show totals immediately with reduced motion.
- Put **Next up**, a preview and three rules in `(650,106,276,360)`. Focus **A Continue** in
  `(0,486,960,54)`. The gold trophy marks the leader. Ignore the bright first-row frame as a control.
  Use live points and schedule. After the last game, show the podium instead of another preview.

## Matches

### [Maze Mayhem](game_maze_mayhem.png)

- Centre the 19×11 board at `(24,6,912,528)`. Overlay player shares and the shared bar on the top wall
  at `(104,4,752,34)`. Keep pens in the four corners and the exit obvious even when shut.
- Use flat sand `#fbb954` with light path edges, muted moss `#374e4a` and patterned boot prints.
  Keep both guards, the drone and their target icons clear. Make the box, cart, horn and pushable crate distinct.
- Ignore the irregular corridor widths, rectangular tags and exact route. Each corridor is one 48 px tile wide.
  Avoid covering walkable cells with the bar.

### [Bridge Brawl](game_bridge_brawl.png)

- Use a warm canyon strip `(0,0,960,80)` over a cool `#323353` court `(0,80,960,460)`.
  Centre the trophy at x=480. Put scores in the outer 100 px of the strip and keep the two racers on their decks.
- Make the two balls and their matching shields stand out against the haze. Keep trails short.
  Use `#e6904e` wood for bridge bricks. Ignore the tall painted strip, oversized paddles and absent timer.
  Deck y=72, planks 36×8, shield centres x=24 and 936, normal shields 12×72.

### [Bridge Brawl grid variant](game_bridge_brawl_grid.png)

- Follow the same strip and rails. Use the clear gaps, plank grain, grey stone and distinct multiplier marks
  to show which bricks are gone and what each remaining brick does. Keep open lanes quiet.
- Ignore the illustrated five columns. The [brick area](../../src/games/bridge-brawl/data/tuning.ts)
  is `(192,90,576,440)`, 24×22 cells of 24×20. Draw each layout from data. Keep rings under both heroes.

### [Trigger Frenzy](game_trigger_frenzy.png)

- Layer the blue studio rails across the full width. Use the [lane bands](../../src/games/trigger-frenzy/data/themes.ts)
  at y=100–230, 215–340 and 345–475. Reserve the bottom centre `(156,476,648,64)` for the four player props.
  Fit score and ammo cards into the outer 144 px at y=0–44 and 488–540.
- Keep four open-centre shaped cursors and P-tags above splashes. Give the near raccoon and ammo priority.
  Hold back the `#484a77` set and light the gold target in `#f9c22b`. Keep the friendly director distinct.
  Ignore oversized cards, rail heights and sample hit values.

### [Chaos Crew](game_chaos_crew.png)

- Keep the playable floor at `(24,48,912,480)`. Centre the cake at (480,288) with a 44 px collision radius.
  Use low-contrast peach checks around `#fdcbb0`, plum scenery and bright patterned sashes.
  Keep leaders, free guests and sparkling disco pickups easy to separate.
- Place the heart timer at the left of `(0,0,960,48)` and the solo quota on the right.
  Ignore the centred short heart row, oversized cake, straight lines and loose spacing.
  Start level one with 30 hearts. Followers trace each curve 22 px apart.

### [Bomb Squad](game_bomb_squad.png)

- Centre the 15×11 arena in `(120,6,720,528)`. Place the timer over the top wall at `(418,6,124,40)`.
  Fit portrait, shaped tag and round wins in 108×150 badges at x=6 and 846, y=100 and 280.
- Keep flat floor, steel pillars `#625565`, warm crates `#cd683d` and dark side pipes visually separate.
  Lead with the players, lit fuses and white-hot cross of fire. Ignore the painted tile spacing and empty stars
  as fixed values. Round targets vary.

### [Bomb Squad grid variant](game_bomb_squad_grid.png)

- Use the same board and badge positions. Copy the readable earned stars in `#f9c22b`, dark empty slots,
  white pickup sparks and clear corridor edges. The outer walls belong inside the board.
- Ignore the apparent extra rows, sparse crates and exact flame length. Snap to 48 px cells.
  Fire stops before steel and includes the first crate. Align the bright arms to the affected tiles.

### [Action Arena](game_action_arena.png)

- Keep a long bright roof lip, three thinner ledges and quiet blue haze behind the fighters.
  Use the [Rooftop Rumble data](../../src/games/action-arena/data/arenas.ts) for the roof at
  `(130,420,700,160)` and 150×10 ledges at (220,320), (590,320) and (405,226).
- Give the hit a small white and orange `#f79617` spark below the tags. Fit four 224×64 badges across
  `(12,466,936,64)`. Make damage and lives prominent in Knockout. Use health in Deathmatch.
  Ignore the high painted platforms, large fighters and missing off-screen arrows.

## [Logo proof](logo_proof.png)

This 1000×899 sheet checks transparency on `#2e222f`. The top left shows the 480×263 logo at 1×.
The upper right shows the 160×88 version at 1× and 2×. The lower half shows the large logo at 2×.
Keep the dark ink edge and transparent space around the burst. The panel and margins are only for review.
