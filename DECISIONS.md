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
