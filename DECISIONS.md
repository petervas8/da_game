# DECISIONS.md

Short records of important, non-obvious choices.

## 1. Logical resolution 960x540, hero cell 96x96 (2026-12-12)

**What:** The game is authored at 960x540 (x2 on 1080p). Heroes are about 56 px tall in a 96 px cell.
Grid tiles are 48 px.
**Why:** AI-made "pixel art" has about 60-70 real pixels of detail per hero. At this size the faces and
props survive, and one sprite set fits all six games (grid games and the fighter).
**Rejected:** 480x270 with 32 px heroes (too little detail for 20 distinct heroes); 640x360 (heroes
would need a second, smaller sprite set for grid games).

## 2. One master palette: Resurrect 64 + one ink colour

**What:** Every asset is quantised to Resurrect 64 (by Kerrie Lake) plus ink `18141f`.
**Why:** It forces art from many AI batches into one family and gives crisp pixel edges.
**Rejected:** free colours per asset (drifts); a home-made palette (higher risk, no gain).
**Note:** The palette page has no formal licence text. The author said "Absolutely!" to commercial use
in a comment. Colour lists are generally not protected, but this is listed for the IP review.

## 3. Rules live in pure simulations, scenes only draw

**What:** Each game has a deterministic 60 Hz rule engine with no Phaser code, plus a thin scene.
**Why:** Rules can be unit tested and played by bots in milliseconds, and six games can be built in
parallel without a running UI.
**Rejected:** Phaser Arcade Physics as the rule layer (not deterministic enough, hard to test).

## 4. Music and sound effects are synthesised at runtime

**What:** A small Web Audio chiptune sequencer and sfxr-style recipes. No audio sample files except voices.
**Why:** Fully original, no licence risk, tiny download, fits the arcade identity.
**Rejected:** AI-generated or library music (licence checks, large files, weaker identity).

## 5. Side-view hero sprites in top-down games

**What:** Heroes face left or right only, even in the maze and bomb games.
**Why:** One 18-frame set per hero instead of three or four direction sets, so 20 heroes stay
consistent and affordable. Many top-down indie games use this look.
**Rejected:** 4-direction sprites (triples art and review work).

## 6. Bomb Squad is the vertical-slice game

**What:** The first fully finished game is Bomb Squad, not Maze Mayhem.
**Why:** It tests four players, grid readability, explosions and fast rematches earliest.

## 7. Classic games keep verified mechanics, change everything else

**What:** Games 1-4 follow mechanics confirmed from real gameplay footage. Names, art, levels, enemies,
music and characters are new. Changes from the originals: up to four players at once, per-player HUD
cards, and no "x0" score multiplier in Bridge Brawl.
**Why:** The brief asks for the original loops, and the project must not copy protected content.

## 8. Two-player games in bigger groups use heats

**What:** Bridge Brawl with 3 players is a round robin. With 4 players: two semi-finals, a final and a
third-place duel. Everyone plays two duels. Ranks convert to the normal 10/6/3/1 tournament points.
**Why:** Equal play time and the same point scale as the other games.
**Rejected:** winner-stays-on (unequal play time); full round robin for 4 (six duels is too long).

## 9. Parody heroes avoid real-person references

**What:** Hero names parody film characters and archetypes. Designs avoid actor likeness and film
costumes. Voice lines avoid film quotes. "Jungle Governator" is kept because the brief requires it.
**Why:** Lower legal risk. A human IP review is still needed before any commercial release.

## 10. Phaser's own keyboard, gamepad and audio are switched off

**What:** `src/main.ts` starts Phaser with `keyboard: false, gamepad: false` and `noAudio: true`. Our own
`core/input` and `core/audio` services do that work.
**Why:** One place reads devices, so four pads, keyboard halves and rebinding work the same in every
scene. One Web Audio graph carries the runtime synth, voices and volume settings.
**Rejected:** Phaser's input and sound plugins (per-scene state, no seat model, a second audio context).

## 11. Pulse waves are not volume-normalised

**What:** The chiptune synth builds pulse waves without Web Audio's normalisation.
**Why:** Normalised, a narrow pulse is about 8 dB quieter, and the melody got buried under the bass.

## 12. Announcer keys use underscores

**What:** `announceKey()` turns dashes into underscores, so the voice line for `maze-mayhem` is
`game_maze_mayhem`.
**Why:** Voice file names and line ids stay snake_case like every other asset name.

## 13. Four players in a two-seat game play a bracket

**What:** Semi-finals, then a final (decides 1st/2nd) and a third-place duel (decides 3rd/4th).
**Why:** Clear ranks from duels alone. Refines decision 8.
**Rejected:** ranking by wins, then head-to-head, then points (ties are common with 2 duels each).

## 14. Player tags and button icons use the body font

**What:** Tags like "P1" and button glyphs use the body font, not the small font.
**Why:** The small font's capitals are 5 px tall, below our 8 px readability minimum on a TV.

## 15. Trigger Frenzy: same-tick hits all count

**What:** All shots in one tick are checked against the same world. If two players hit one target in the
same tick, both get full points. Event order rotates each tick.
**Why:** No seat wins ties by its slot number. Same-tick hits are rare, so the extra points do not matter.
**Rejected:** first-seat-wins (unfair) and splitting points (confusing pop-ups).

## 16. Sound needs one key press or click first

**What:** Browsers only start audio after a user gesture. Chrome may not count a gamepad press. The title
screen shows a hint to press a key or click once if sound is off.
**Why:** A controller-only player could otherwise sit in silence with no idea why.

## 17. Action Arena fair-play rules

**What:** A hero's recovery move comes back when they are hit, so a juggled hero can always try to get
back. A KO counts for the last hitter for 10 s. Sudden death lasts at most 60 s; then the player who
dealt the most damage wins. Action Arena texture keys use the `arena_` prefix (`aa_` is taken by core).
**Why:** No inescapable combos, no stolen or orphan KOs, and no endless sudden death on a TV night.

## 18. Tournament simplifications

**What:** Manual order means the order games were switched on in Setup. A tournament has no Match
Settings screen: each game uses its last-used settings. The tournament lobby needs 2-4 seats; CPUs may
fill them. Quitting a match from the pause menu ends the tournament.
**Why:** Fewer screens between games keeps a party night moving. A separate reorder screen added little.
**Rejected:** per-game settings inside a tournament (too many menus for a group on a couch).

## 19. In-match subtitles are one slim line at the bottom edge

**What:** During matches, voice subtitles show as one see-through line flush with the bottom edge.
A game with a bottom HUD moves it with `subtitleBottom` in its MatchScene.
**Why:** The menu-style subtitle panel covered the middle of the playfield.

## 20. Action Arena balance is tested by bots, against a reference set

**What:** The default test plays every kit against four reference kits (default, McPain, Governator,
DeadFool) on every arena with hazards on, and fails a kit outside 35-65% overall or a pairing outside
25-75%. The full 21x21 matrix runs only with `ARENA_FULL_MATRIX=1` (about 8 min). CPU fighters choose
specials by a per-move purpose tag (`botUse`: approach, anti-air, escape, recovery, zone, close), then range.
**Why:** The full matrix is too slow for every test run. Purpose tags keep bot logic data-driven, with no
per-hero code. Bot balance is only a proxy; real players will still find strong and weak heroes.

## 21. Story maps use parody names (Update 2)
Movie places become parody places (Nakatomato Plaza, Le Doomas Manor, Freighter Nostromop, The
Incontinental Hotel, Dr. Nope's Volcano Lair, Thunderdump Scrapyard), each tied to one hero. Why: the
heroes are parodies and the spec bans copied names, logos and likenesses. Rejected: real names like
"Nakatomi Plaza" (legal risk, off-style). Each game gets 4-5 of the 6 places, not all 6, to keep art cost sane.

## 22. Level ladders with no locks (Update 2)
Every game has an ordered ladder from gentle (no enemies) to hardest. Any level can be picked; the
default start is the level after the last one finished. Why: a party game must not hide content from
guests. Rejected: unlock gates (frustrating for a group), per-level save slots (overkill).

## 23. One phone = one player (Update 2)
Touch controls are one more input device and join as P1. Others join with pads or play as CPUs.
Rejected: split-screen touch on one phone (too cramped at 960x540 on a phone).

## 24. Rules card is its own flow step (Update 2)
The rules card is a scene (`Rules`) shown after match settings (Quick Play) or after Next Up
(tournament), not inside each game scene, and not again on a rematch. Why: one place, no edits to six
game scenes. `?fast=1` skips it for tests. Rejected: drawing it inside `MatchScene`.

## 25. Touch auto-detect needs "no fine pointer" (Update 2)
Touch controls turn on only when the device has touch and no mouse or trackpad (`any-pointer: fine`
is false). Why: touch laptops would otherwise show the controls. The fullscreen target is `#game`, so the
HTML touch layer stays visible in fullscreen.

## 26. Pop = baked white rim + one flat dim layer (Update 2)
Actors get a 1 px white rim (an outline texture made once on the CPU) outside their dark ink line, plus
a ground shadow; backdrops get one flat dark grey-violet rectangle that dims and desaturates. Chaos Crew
guests get a 55% rim so heroes stay first. Why: cheap on phones, crisp pixels. Rejected: per-sprite
shader glow (an extra pass per sprite) and player-colour rims (weak for yellow P3). Risk: a one-off stall
the first time a code-drawn texture is read (up to 3.4 s in software rendering); if real phones show it,
bake rims at build time.

## 27. Start level travels as settings.startLevel (Update 2)
1-based, never a `SettingDef`; kept by `resolveSettings`, filled by the `loadMatchSettings` hook from saved
progress (Quick Play) or the tournament Challenge. Progress is saved by level id, so ladders can be
reordered later.

## 28. Per-game ladder choices (Update 2)
- Maze Mayhem: 15 hand-made + 25 generated mazes, frozen into data (`mazesGen.ts`, a test fails if it
  drifts), so level ids stay valid. Solo is one run up the ladder until lives run out.
- Trigger Frenzy: levels with no raccoons end on a shared target count or a 50 s timer.
- Chaos Crew: two turn rates (5.6 rad/s small, 11 rad/s for 90+ degree changes) instead of an instant
  flip, which would crash the line into itself. Free guests stop to dance, not while walking. One
  conga clock for the whole line.
- Story maps get one small signature mechanic each, kept to that place, not a full new system each.

## 29. Mini sprites for Maze Mayhem and Chaos Crew (Update 3)
The owner wanted bigger maps in both games. The 960x540 screen was full, so these two games use a
2/3-size sprite set (hero cell 64, maze tile 32, guest cell 48), made offline from the same raw art.
Rejected: a scrolling camera (bad with 4 players on one screen) and runtime scaling (blurry pixels).

## 30. Maze Mayhem v2 = 5 buildings x 8 floors (Update 3)
Levels are real floor plans on a ~29x15 grid: Nakatomato Plaza, Le Doomas Manor, Freighter Nostromop,
The Incontinental Hotel and the new Tropic Blunder film set. Owner's choice over "one 40-floor
skyscraper" (less variety) and "keep the mix" (still looked like blocks).

## 31. Three more parody heroes, bleeped (Update 3)
Smirk Lazarus, Les Bossman and Slay Claus (from requests for Tropic Thunder and Violent Night
characters). Our own lines, swears shown as #@!%. No copied quotes, no actor likeness, and never
blackface or slurs, which the source material has. Owner chose bleeped over clean or mild swearing.

## 32. Action Arena v2: MK-style controls, Broforce-style heroes (Update 3)
Four attack buttons (punch, heavy punch, kick, heavy kick), R2 block, L1 throw, R1 the hero's own
weapon with ammo, L2 super, stick-up jump, two-direction motion specials plus an "Easy specials"
setting (direction + R1). Health bars are the default mode; knock-off-stage stays as an option. Comic
finishers with our own words ("FINISH 'EM!"), no gore, no Mortal Kombat names or phrases. A Training
mode with a dummy, move list and input display. Why: the owner found the old 4-button Smash layout
unclear and wanted Mortal Kombat feel. Rejected: a flat 1v1 lane fighter (breaks 4-player parties)
and motions only (too hard for party guests and on a phone). Triggers were unused before because the
input contract had no l2/r2.

## 33. Combat frames are an optional 4th atlas row (Arena v2)
Six combat frames (crouch, low, kick, heavy kick, uppercut, throw) come from an optional
`<id>_combat.png` raw sheet and pack into a 4th row of the same atlas. Heroes without it keep their old
atlas byte for byte; code asks for frames through `resolveCharacterFrame`, which falls back to base
frames. Rejected: a separate combat atlas (second texture setup) and padding all heroes now.

## 34. Chaos Crew mini tuning (Update 3)
Speed 165 -> 120 (0.73x, not 2/3) so heroes still cross about 3 body lengths a second; guests 1.6x the
old count, not 2.25x, so lines don't crowd again. Mini files load under the old texture keys, so scene
code did not change. Rejected: keeping 165 (twitchy at the small size) and 110 (slow to cross the floor).

## 35. Roster of 23 (Update 3)
Character select is a 6x4 grid with one dim spare cell. Rejected: 8x3 (tiles too small). Hero loading
only requests files that exist (`hasAsset`), so heroes without art show stand-ins with no 404s.
`slayclaus` lost the "random gift from the sack" idea because it would need hero-specific engine code.

## 36. Maze Mayhem v2 tuning (Update 3)
The 29x15 floor plans have about twice the tiles of the old mazes, so heroes are exposed twice as
long. Chaser speed now ramps smoothly from -0.30 (L2) to -0.03 (L40) instead of ending at +0.08.
Fairness is checked on the real ladder (Normal solo loses under 35% of runs, Hard under 65%), not on
test maps with every chaser at full speed. Tropic Blunder's trick is smoke machines (guards can't hunt
a hero in smoke, but still catch one they bump into). Jungle, ruins and snow are removed from Maze.
In-match subtitles sit on the map's bottom wall because the bottom bar is HUD.

## 37. Arena v2 engine rules (Arena v2)
Health is the default mode but keeps the internal id `deathmatch` (saved settings, ladder and tests use
it). Chip damage never finishes anyone, normal attacks do no chip, and blocking never runs out: in
Health mode, holding block or forcing chip decided too many fights; rejected a block meter. The
finisher window opens only when the loser is over the stage (a 0 HP launch off the side is a plain KO).
Heroes not yet rewritten run on an automatic v2 kit (`deriveV2`); their shooting specials get a
damage-based cooldown because cheap repeated shots plus the weapon won every Health match.

## 38. Arena Training mode (Arena v2)
Training is a Mode choice that runs on plain Health mode (no clock, items, hazards or finisher); the sim
got no new mode. Reset and hero switch rebuild the sim and its views instead of adding a reset call to
the engine. Training rows go into the shared pause menu through a generic hook (`pauseItems` /
`onPauseItem` on `MatchScene`), so any game can add rows; rejected a separate training-only pause
screen. Meter-full and unlimited ammo apply to humans only, since a CPU dummy with full meter spams
supers.

## 39. Arena v2 kit balance (Arena v2)
All 23 heroes now have hand-written v2 kits. The gate is bot-vs-bot win rates, 40 games per pairing:
each hero's total must sit in 35-65% and no pairing outside 25-75% (30-70% only warns). Some old
specials became R1 weapons (Bookmarks, Stapler Cannon, Golden Statuette); Major's Field Strip became
Drill Charge because Major lost 82% to Governator. Bot balance is not human feel; playtests may still
move numbers. The kit files and the in-game move list are the source of truth, not the CHARACTERS.md
kit table.

## 40. Public repo + GitHub Pages
The game is hosted at https://petervas8.github.io/da_game/ by `.github/workflows/pages.yml` (build on
every push to `main`). Pages on the free plan needs a public repo, so `da_game` was made public after a
secrets scan of files and history found nothing. Rejected: a separate public repo with only the built
game (more setup) and paying for GitHub Pro. Old commits show the owner's email; accepted.

## 42. HD heroes graphics mode
Settings → Graphics: Pixel (default) or HD. In HD the canvas renders at a whole-number multiple of
960x540 (2x at 1080p, up to 4x) with one shared camera zoom, so game code keeps logical coordinates.
Heroes then use atlases built from the raw drawings at 3x (`--hd` in the sprite pipeline): smooth
filtering, rim baked offline. HD textures carry resolution 3 and a logical 96 px frame, so games keep
`setScale(1)`. AGENTS.md rule 8 (integer scaling) is waived for HD hero sprites only. Maps, props and
menus stay pixel art. Rejected: turning off pixelArt (blurs, does not sharpen) and HD for everything
(maps' raw art is only ~1.7x, small gain for the cost). H=3, not 4: 1:1 at 1440p, ~1.8x smaller files.
HD files are WebP (~1.4 MB per hero, 32 MB for 23 vs ~130 MB as PNG) because the game is served from
GitHub Pages and phones. Portrait crops in HD use a trimmed frame (`hdPortrait.ts`) since `setCrop`
works in texture pixels.
