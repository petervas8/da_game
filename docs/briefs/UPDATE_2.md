# Update 2 — shared spec for every agent in this round

The game is finished and green (1011 unit + 24 e2e tests). The owner played it and asked for six
changes. This file is the shared spec. Your own brief names the sections you own. Read all of it once,
so you know what the other agents are doing at the same time.

Owner's words (verbatim, trimmed):
1. "The levels in each sub-game should progress from easiest - no enemies, to hardest. For the Maze
   Mayhem make there like 40 levels."
2. "Make it playable also on phone, autodetecting whether player plays on phone or PC/Console. The phone
   controls should be also manually possible to enable/disable via settings."
3. "Before playing Trigger Frenzy it would be useful if you show the player the rules, what to do and
   what not to do."
4. "It would be better if the player characters and enemies 'popped' more compared to the background."
5. Chaos Crew: "the NPCs should be dancing, and each type of NPC should have different dance moves. Make
   sure the player character is the same size as the NPCs. The NPCs are a little too small, and the
   controls are a little floaty."
6. "Add for each sub-game different maps with different obstacles ... maps based on the characters'
   story (from movies), e.g. the Nakatomi Plaza part from Die Hard, the wedding party from Ready or Not
   (connected with the bride)."

## 1. Level ladders (owner request 1)

Contract (already in `src/core/contracts.ts`): `MinigameDef.ladder?: LadderLevel[]`.

- Every game gets an ordered ladder. **Level 1 is gentle: no enemies and no hazards.** Each later level
  adds one thing at a time (an enemy, a tool, speed, a hazard, a bigger map). The last levels are the
  hardest. The level card says what is new (`intro`).
- Sizes: **Maze Mayhem 40.** Trigger Frenzy 15. Chaos Crew 12. Bridge Brawl 12. Bomb Squad 10.
  Action Arena 10.
- Games without natural enemies ramp hazards and map complexity instead. Where it fits the game, later
  levels may add one simple enemy (ideas: a Chaos Crew bouncer who cuts lines he walks through; a Bridge
  Brawl security drone that deflects balls). Rules stay in the pure sim, with tests.
- **No locks.** Every level can be picked. Match settings get **"Start at level"** (1..N, shows name and
  stars). Default = the level after the last one finished in this game (saved per game in
  `localStorage`). The existing "Levels" count setting stays: a match plays that many levels in a row
  from the start level (clamped at the end of the ladder).
- Difficulty (Easy / Normal / Hard) still scales speeds on top of the ladder.
- The existing theme / arena / set setting gets a first choice **"By level"** (default): the ladder picks
  the map. Other choices keep working.
- Tournament: Tournament setup gets **"Challenge: Gentle / Normal / Tough"** (default Normal) = start
  each game at level 1 / about one third in / about two thirds in.
- Core API (built by the framework agent in `src/core/progress/`): read the start level, record a
  finished level. Games call it; they do not touch `localStorage` themselves.

## 2. Story maps (owner request 6)

Movie places become **parody** places, like the heroes are parodies. **Never use the real names,
logos, posters, actor likenesses or creature designs.** Invent our own signage (for example a tomato
logo for Nakatomato). Each place has a hero it belongs to; that hero's portrait may appear on the level
card.

| id | Name | Hero | Parody of | Look and signature things |
|---|---|---|---|---|
| `nakatomato` | Nakatomato Plaza | `mcpain` | Die Hard tower | 30th-floor office Christmas party: cubicles, glass walls, copiers, a Christmas tree, air vents, elevator shaft, roof helipad, tomato logo. Night city outside. |
| `doomas_manor` | Le Doomas Manor | `bride` | Ready or Not mansion | Gothic family mansion on a wedding night: candles, portraits, hide-and-seek, dumbwaiter, secret bookcase doors, trophy room, wedding cake, a goat. |
| `nostromop` | Freighter Nostromop | `riley` | Alien freighter | Grimy space freighter: cargo bay, yellow power loader, steam pipes, crawl vents, airlock, blinking consoles, a ship cat. Strange slime pods (our own design, nothing like the film creature). |
| `incontinental` | The Incontinental Hotel | `yeti` | John Wick hotel | Neutral-ground assassin hotel: gold coin counter, marble lobby, neon nightclub, bathhouse, a puppy on a cushion. |
| `volcano_lair` | Dr. Nope's Volcano Lair | `ohno` | Bond villain lair | Lava, a shark tank, laser grids, a rocket in a silo, a casino gala floor, a white cat on a swivel chair. |
| `thunderdump` | Thunderdump Scrapyard | `maxine` | Mad Max wasteland | Desert scrapyard: war-rig trucks, oil drums, tyre walls, a cage dome, sandstorms, a guitar-flame truck. |

Which game gets which place (4-5 new maps per game, 24 in total):

| Game | New maps | Map ideas (the game agent decides the details) |
|---|---|---|
| Maze Mayhem | nakatomato, doomas_manor, nostromop, incontinental | cubicle maze; mansion hide-and-seek; ship vents; hotel corridors |
| Bomb Squad | nakatomato, nostromop, volcano_lair, thunderdump | glass walls as soft blocks, elevator teleports; airlock vents push bombs; lava cracks and conveyors; oil slick like ice |
| Chaos Crew | doomas_manor, nakatomato, incontinental, volcano_lair | wedding night party; office Christmas party; nightclub; casino gala |
| Trigger Frenzy | nakatomato, doomas_manor, volcano_lair, thunderdump | office windows; manor hall; lair control room; convoy |
| Bridge Brawl | nakatomato, nostromop, volcano_lair, thunderdump | gap between two tower roofs; airlock gangway in space; lava gap; wreck canyon |
| Action Arena | doomas_manor, nostromop, incontinental, thunderdump | manor stairs and dumbwaiter; cargo bay with loader; nightclub; a moving war rig |

Art rule: for each game, **mirror the asset set of one existing theme of that game** (same kinds of
files, same sizes, same key pattern with the place id swapped in), plus the signature props the map
needs. Art agents write the exact keys they made into `art_src/specs/story_kits_a.md` or `_b.md`. Game
agents use those keys and fall back to code-drawn placeholders for any key that is missing (the
optional-asset pattern every game already uses), and mark rows in their `ART_STATUS.md`.

## 3. Pop (owner request 4)

Heroes, enemies, pickups and anything you must react to must stand out from the backdrop at a glance,
also on a phone screen. Built once in `src/core/fx/pop.ts` and used by all six games:
- quieter backdrops (a dim and slightly desaturated layer between the backdrop and the play layer,
  tuned per game), and
- stronger actors (a crisp outline or rim plus a soft ground shadow).
Prefer cheap methods that run on a phone (for example outline textures baked once at load) over
per-sprite shader filters. Honour the accessibility settings. Keep pixels crisp (no blur on actors).

## 4. Rules card (owner request 3)

Contract: `MinigameDef.howTo?: HowToCard` (goal + "Do" list + "Don't" list, each line with a real game
sprite as the icon). Shown before the first level of every match, in Quick Play and Tournament, for
**all six games** (the owner named Trigger Frenzy; it must be the best one). Big pictures, few words,
green "DO" and red "DON'T" columns, the controls row from `def.controls`. Each human presses A to say
ready (a tick on their badge); CPUs are ready at once. Setting **"Rules card: Always / First time /
Off"**, default Always.

## 5. Phone and touch (owner request 2)

- Auto-detect a touch phone or tablet (coarse pointer, touch points, no fine pointer). Setting
  **"Touch controls: Auto / On / Off"**, default Auto.
- On-screen controls as an HTML layer over the canvas, so they work on every screen: a floating stick in
  the left half, A / B / X / Y on the right (at least 56 CSS px), a pause / Start button, shoulders only if
  a game uses them. Multi-touch.
- The touch layer is one more input device inside `src/core/input`, so menus, lobby and games work
  unchanged. On a touch device it joins as P1 automatically. Bluetooth pads still work next to it.
- One phone = one human player (plus CPUs and any pads). No split-screen touch.
- Portrait: show "Turn your phone sideways". Ask for full screen and landscape lock on the first tap
  where the browser allows it. No page scroll, zoom or double-tap zoom.

## 6. Chaos Crew (owner request 5)

- **Same size:** guests must read as the same size as the heroes (hero figure about 56 px tall). The
  guest atlas is redrawn at hero scale (a dog and a kid may be a bit smaller, not half size). Line
  spacing, hit circles and guest counts are retuned so the floor is not crowded.
- **Dancing:** free guests dance while they wander. Each guest type has its own dance (for example
  waiter: tray spin; granny: twist; DJ: headphone pump; flower kid: hop and throw petals; dog: spin on
  hind legs). Followers in a conga line keep a shared conga step.
- **Not floaty:** the leader turns much faster toward the stick (near-instant on a big stick change),
  with a little more speed. Keep "never stops". Test the feel numbers in the sim.

## Shared rules for this round

- `AGENTS.md` still applies (file ownership, pure sims, honest reports, `t()` for text).
- Each agent has a private e2e port: run Playwright with `E2E_PORT=<your port>`.
- Art tools must run under the lock: `flock art_src/.pipeline.lock <command>`.
- Do not commit. Report to the lead: what you did, what you ran, what you could not check, and any
  decision worth a `DECISIONS.md` entry.
