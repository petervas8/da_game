# Update 3 — shared spec for every agent in this round

Update 2 is done (ladders, story maps, rules card, touch, pop). The owner played it and asked for more.
Read `AGENTS.md` first, then this whole file, then your own section. Do not commit.

Owner's asks and the choices they made:
1. "In Chaos Crew the play area should be bigger, and the maps in Maze Mayhem should be bigger."
   **Chosen: smaller sprites in these two games only** (about 2/3 size), so more fits on the 960x540 screen.
   Guests stay the same size as heroes.
2. "Rework the maps in Maze Mayhem, they don't look that well ... a few levels like skyscraper floors."
   **Chosen: 5 buildings x 8 floors.** Each level is a real floor plan (rooms, doors, corridors,
   furniture), not plain blocks.
3. "Add 3 more characters": Kirk Lazarus and Les Grossman (Tropic Thunder) and the Santa from Violent
   Night. **Chosen: parody heroes like the other 20, our own lines, swearing bleeped** (`#@!%` in text).
   No real names, no copied film quotes, no actor likeness. **Never blackface and never slurs** (the
   source character wears blackface; ours does not, in any form).

## A. Three new heroes (roster 20 -> 23)

| id | Name | Title | Archetype | Weight | Speed | Voice in one line |
|---|---|---|---|---|---|---|
| `smirk` | Smirk Lazarus | Never Drops Character | award-hoarding method actor lost in his war-film role | M | 3 | overwrought, theatrical, drifts between made-up accents mid-sentence |
| `bossman` | Les Bossman | Head of Studio. Does Not Negotiate. | screaming movie-studio boss | H | 2 | rapid-fire shouting, bleeped threats, sudden joyful dance breaks |
| `slayclaus` | Slay Claus | Naughty List Enforcer | burned-out Santa turned action hero | H | 3 | gruff, weary, a jolly "ho ho" that turns into menace |

Visual designs (what the artist draws):
- `smirk`: lean man in an over-the-top war-movie costume: torn camo shirt with sleeves ripped off, a
  bandolier of rubber prop bullets, dented helmet with a "STAR" name strip, a big glued-on moustache
  that is half peeling off, tragic-actor eyebrows, script rolled in his belt. Signature prop: a golden
  acting-award statuette (our own design: a golden theatre mask on a plinth). Colours: olive, cream,
  gold. Skin tone: his own (fair). Nothing that suggests a disguise of another ethnicity.
- `bossman`: stocky bald man, thick black glasses, very hairy forearms and chest showing through an
  open dress shirt, gold chains, big gold watch, pleated brown slacks, hairy hands. Signature prop: a
  huge old brick mobile phone with a long antenna; stacks of cash. Colours: tan, brown, gold, black.
  A cartoon type, not any actor's face.
- `slayclaus`: big burly Santa, torn red coat with dirty fur trim, fingerless gloves, a black eye,
  messy white beard, belt with a candy-cane holster. Signature prop: a huge sledgehammer with a
  candy-stripe handle ("The Naughty Stick"), and a sack. Colours: red, white, black, candy stripes.
  A cartoon type, not any actor's face.

Action Arena kit ideas (the roster agent writes the real kits, data-driven, no per-hero `if`s):
- `smirk`: award statuette throw (neutral), slow-motion dramatic dive (side), stunt-wire swing (up),
  "stay in character" counter (down), heavy: prop-explosion "take two".
- `bossman`: speakerphone scream shockwave (neutral), money-stack throw (side), helicopter-call lift
  (up), "you're fired" command grab (down), heavy: dance-break spin.
- `slayclaus`: Naughty Stick overhead smash (heavy), coal lump throw (neutral), sleigh dash (side),
  chimney drop (down), sack pull random gift item (up or a special).

Voice lines: our own words in each hero's spirit, PG-13, swear words shown as `#@!%` (and a short
censor beep sound if the audio system plays one for subtitles). Examples of the bar:
- smirk: "I don't break character. I don't even know who I am anymore." / "Cut! Again, with feeling."
- bossman: "Get me my agent, my lawyer and a #@!% sandwich!" / "You're fired. Also, you're promoted. Also, fired."
- slayclaus: "Ho ho... no." / "You just made the list. Not the good one." / "I don't know how the magic works. I just hit things."

Story tie-ins: `slayclaus` belongs to the Nakatomato Christmas party floor; `smirk` and `bossman`
belong to the new Tropic Blunder film set (section C, act 5).

## B. Mini scale (Maze Mayhem and Chaos Crew only)

Made offline by the pipelines from the same raw art. **Never** by scaling at runtime.
- Heroes: atlas `<id>_mini` for every hero, cell **64x64**, feet at about **(32, 59)**, figure about
  **38 px** tall, same 18 frame names, same 3 palettes. Add the mini constants next to the hero ones in
  `src/core/contracts.ts` and a helper in `src/core/characters` so a game can ask for the mini sprite.
- Chaos guests: `guests_mini` + `guest_sash_mini`, cell **48x48**, figures about 36 px (dog and kid a
  bit smaller), same frame names as `guests`.
- Chaos obstacle atlases: `_mini` copies at 2/3 size.
- Maze: tile **32 px** (was 48). Chasers (both guards, the drone) and tools (box, donut cart, air horn,
  crate) as `_mini` / 32 px versions.

## C. Maze Mayhem v2: 5 buildings x 8 floors

- Grid: as big as fits with the HUD on a 960x540 screen at 32 px tiles (about **29x15** = 928x480).
  Every level uses the full grid. Floor plans: rooms, doors, corridors and furniture that act as walls.
  Paths still 1 tile wide where heroes walk; rooms may have furniture islands so there are loops.
- Acts (the ladder order; difficulty ramps across all 40):
  1. **Nakatomato Plaza** (L1-8): parking garage, lobby, mail room, cubicle farm, server room,
     Christmas party (floor 30), executive suite, roof helipad. Trick: air vents.
  2. **Le Doomas Manor** (L9-16): wine cellar, kitchen, servants' passage, ballroom, library, trophy
     room, bridal suite, attic. Trick: bookcase doors.
  3. **Freighter Nostromop** (L17-24): cargo bay, mess hall, med bay, crew quarters, engine room,
     crawl vents, cryo deck, bridge. Trick: slime floor.
  4. **The Incontinental Hotel** (L25-32): marble lobby, coin counter, bar, laundry, bathhouse,
     nightclub, tailor's, penthouse. Trick: coin floor.
  5. **Tropic Blunder film set** (L33-40, new place; a parody war-movie shoot in a fake jungle):
     base camp, prop tent, river set, village set, temple set, chopper pad, special-effects range,
     wrap party. Trick: the game agent picks one (idea: smoke machines that hide heroes from guards).
- L1 still has no chasers. The old jungle / ruins / snow maze themes leave the ladder (they may stay
  as hand-picked sets if cheap; otherwise remove them cleanly).
- Art kit per building `B` (32 px, top-down 3/4 view, same style as the game):
  `mz2_<B>_floor` (4 variants), `mz2_<B>_wall` (16 frames by neighbour mask N=1 E=2 S=4 W=8, with a
  visible front face), `mz2_<B>_furn` (10-12 furniture pieces that act as walls: 32x32, some 64x32 /
  32x64), `mz2_<B>_door` (doorway decor), `mz2_<B>_exit` (closed, open), `mz2_<B>_pen` (start pen
  floor), plus the building's trick sprites. The art agent writes the exact keys in
  `art_src/specs/maze_v2_kits.md`. The game agent uses placeholders for anything missing.

## D. Chaos Crew v2: more room

Switch heroes, guests and obstacles to the mini sprites (section B). Keep the play field rectangle;
re-lay every arena for the smaller obstacles; retune speed, line spacing, hit circles, catch radius and
guest counts so the floor feels about twice as roomy and the steering stays tight. Ladder, story maps,
dances, conga step and the bouncer all stay.

## E. Agents, files and ports

| Agent | Owns | E2E port |
|---|---|---|
| Art: new heroes (GPT) | the 3 new heroes' art: `art_src/**` for those ids, `public/assets/characters|portraits|icons/` for those ids, appends to `art_src/prompts/characters.md` | 5256 |
| Art: maze kits (GPT) | the 5 building kits: `art_src/**` for `mz2_*`, `public/assets/` for `mz2_*`, `art_src/specs/maze_v2_kits.md` | 5257 |
| Roster code (Claude) | `src/data/characters.ts`, `src/data/voices.ts`, `src/data/strings.ts` (new keys), character select / gallery / any roster-size layout in `src/scenes/**`, `src/games/action-arena/kits/**` + its tests, `CHARACTERS.md`, `VOICE_BIBLE.md`, tests that assume 20 heroes | 5254 |
| Mini pipeline (Claude) | `tools/**` (mini export modes), `public/assets/**` for `*_mini` files, the mini constants in `src/core/contracts.ts`, `src/core/characters/**`, `tools/README*.md` | 5255 |
| Maze v2 (Claude, later) | `src/games/maze-mayhem/**`, its tests | 5258 |
| Chaos v2 (Claude, later) | `src/games/chaos-crew/**`, its tests | 5259 |

All pipeline runs under the lock: `flock art_src/.pipeline.lock <command>`. Report what you ran, what
you looked at yourself, and what you could not check.
