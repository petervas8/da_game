# GameBreak! mini-game mechanics research

Status: **verified in part from gameplay footage** (Dec 2026 pass), on top of an earlier text-only pass.
- I downloaded five YouTube videos at 360p. I pulled frames with ffmpeg, made contact sheets, and looked at them. I also read the auto-captions of the official in-game tutorial video.
- I did **not** run the game, read the manual, or hear the audio (captions only).
- **All footage is single-player.** No 2-player match was seen in any video I studied. 2P facts come from the tutorial captions and the setup menu only.
- Nothing from the original (art, frames, audio) was copied into this repo. Temp files were deleted.

Confidence tags:
- **Seen** = I saw it in footage myself (timestamp given).
- **Seen+inferred** = footage strongly suggests it, but I did not see the exact moment.
- **High** = two or more independent text sources agree. **Medium** = one source, or partly agree. **Low** = weak source or guess.
- **Tutorial** = said by the narrators in the official in-game tutorial video (captions).

## Footage used

| Video | What it is | Used for |
|---|---|---|
| https://www.youtube.com/watch?v=K7sNtvlRUAc | "Lion King II – Gamebreak (The 4 games Tutorials)", 4:56. The game's own attract/tutorial demos with narration. | All four games. Captions transcribed. |
| https://www.youtube.com/watch?v=Hi7T0ESkO3E | "[Part 3] GAMEBREAK! … Paddle BASH! (No Commentary)", 38:08, 1P vs CPU, levels 1–21. | Paddle Bash |
| https://www.youtube.com/watch?v=UU4p6MeqO7s | "[Part 2] … Swampberry SLING! (No Commentary)", 34:50, 1P, levels 1–20. | Swampberry Sling |
| https://www.youtube.com/watch?v=9SdkqDPl_W8 | "[Part 1] … Conga Longa (No Commentary)", 36:16, 1P, to game over (~level 25). | Conga Longa, setup menu |
| https://www.youtube.com/watch?v=1FvaXMExR8o | "[Part 4 – Final] … Cub Chase! (No Commentary)", 75:25, 1P, game over at level 18 then more. | Cub Chase |

Other videos found but not studied (useful for a later pass, e.g. for 2P): full longplays drYs5SZ1weM, OnfcQGheLg8 (6 h, "every level"), 1ZlcPjDLM-w, Y_RmGejEl7E, 9WLeTjp_gFg, hmAYF2AWCGQ; Cub Chase eDHP-PD_YLw, GvLbd1TDJFU; Hot Shots versions oHrPogV7QR4, 3dAvm8UNNZ4 (Cub Chase), AbJWuBSo9xI, yNPXod0GHrs (Swampberry); Paddle Bash parts BmDVoP3u0zo, JZIleH78z7Q, _EWw5bZOjG0, To5pAmMI3ic, 7K6MkZIsh_0.

### Tutorial captions (cleaned, K7sNtvlRUAc)
- Cub Chase (0:00–1:50): "Sneak through the termite maze leaving tracks wherever you go, but be sure not to get caught by one of those babysitters or you'll have to take a break. The babysitters are easy to distract: you can disguise yourself with a mud splash, or if you run over one of these termite holes a whole bunch of bugs will run out, and Timon and Pumbaa can't resist the bug buffet. And if you find the hyena mask, tag the babysitters and watch them totally freak out. Only cubs can move these logs, so use them to trap the babysitters. But remember, that won't fool Zazu for long: he can fly over those logs. When the whole maze is covered with tracks, head for the door and on to the next maze. And if it's a two-player Cub Chase, the cub with the most tracks wins."
- Swampberry Sling (1:57–3:05): "Sling the swamp berries at the crocodiles and the other swamp animals that pop up. … Make sure the crocs don't get down, 'cause they love to munch those berries. … Whatever you do, don't hit Timon, Pumbaa or Zazu. … When you clear out all those crocs, you conquered the swamp."
- Paddle Bash (3:10–3:52): "Just use your paddle to hit the puck into the blocks. If you break a plank block, Timon or Pumbaa will move one step closer to a snack. Watch out for special blocks: they can cause all kinds of weird things to happen. … If you get your babysitter to the bug or score the most points, you win the battle."
- Conga Longa (3:55–4:45): "The key to the conga is to add animals to your line. A speedy or dancing animal gets you bonus points. If you make a special combination of animals you'll get extra bonus points. Pounce on this speed-up flower so the line moves faster, or this slow-down flower to slow down for a bit. Be careful not to bump into the rocks and trees, and be extra careful not to run over your own line or you'll lose the animals on the end. And if it's a two-cub Conga party, the cub with the most points wins."

## 0. The title, shell and shared features

- Full name: *GameBreak! The Lion King II: Simba's Pride*. Disney Interactive, Windows 95/98 CD-ROM. **High**
- Year: 1998 in most listings; some say 1999. **Medium**
- The four games: Cub Chase, Paddle Bash, Swampberry Sling, Conga Longa. **High**, and all four **Seen**.
- "Disney's Active Play" is a different product (separate videos exist for it). **High**
- Players are the cubs Kiara and Kovu. Babysitters are Timon, Pumbaa and Zazu. **High**, **Seen**.
- **Hub:** a painted scene with the two cubs and four signposts, one per game. **Seen** (Conga video 2:25–3:10; Cub Chase video 0:09).
- **Setup card (same for every game):** **Seen** (Swampberry 0:20, Conga 3:55, Cub Chase 0:18).
  - "Number of players": 1 or 2.
  - "Left player" and "Right player", each picking a cub portrait.
  - "Difficulty" chosen **separately per player**: Kitten / Cub / Lion.
  - "Level" slider: you can **start at any level** (the Cub Chase player restarted at level 18 after a game over).
- **Between levels:** a green score card titled with the game name and "Level N", rows of score categories, "Level total" and running "Total". **Seen** in all four.
- **Short cartoon interstitials** of Timon/Pumbaa/Zazu (jeep ride, cage, map, Zazu reacting) play between some levels. **Seen** (Paddle Bash 12:00, Cub Chase ~5:00).
- **Game over** goes to a "Hall of Fame" table per game: rank, name, difficulty, level, score. **Seen** (Cub Chase ~18:00, Conga ~35:40).
- 50 levels per game (box copy). Not checked; the videos reach level 18–25. **High** (text).

---

## 1. Cub Chase

**Resembles:** Pac-Man / Amidar "cover every path" maze, with traps and decoys instead of power pills. **Seen**.

### Verified from footage
- Tutorial K7sNtvlRUAc 0:00–1:52 (demo maze, captions).
- 1FvaXMExR8o: 0:15–1:33 (levels 1–2, every 3 s), 0:30–74:30 (every 75 s), 5:00–5:44 (every 1–1.5 s), 5:36–5:40 (2× zoom crop), 10:30 (full frame), all level-end score cards, Hall of Fame ~18:00.

### Layout and camera
- **Fixed single screen**, straight top-down. No scrolling. **Seen**
- A border of rock frames the screen. Inside: **grass** background, **walls made of round red-brown boulders**, and **sandy dirt paths**. **Seen**
- Paths run between wall lines. Some paths lead to the screen edge. A new maze layout every level. **Seen**
- HUD: only **one icon, top-right**: a blue paw with a number = **lives left**. It starts at **3**. It showed 2 after a capture. **Seen**
- No timer on screen. **Seen** (none visible).

### Core loop
- The cub walks the paths. Each stretch of dirt it walks gets **blue paw prints** stamped on it, in discrete stamps. Covered and uncovered dirt are easy to tell apart. **Seen**
- When **all dirt is covered**, "head for the door" to go to the next maze. **Tutorial**. Level 1 took about 25 s. **Seen**
- The door/exit appears to be where a path leaves the maze at the screen edge (a black spiky termite mound sits at the bottom-centre path end in many mazes). **Seen+inferred**
- Getting caught = "take a break": you lose a life (paw counter drops) and restart. **Seen** (counter 3→2) + **Tutorial**. Earlier sources said you go back to the start pen; consistent but the reset itself was not clearly seen.
- 0 lives = Game Over, then Hall of Fame. **Seen** (Hall of Fame after level 18).

### Chasers
- Timon and Pumbaa walk on the ground. Zazu **flies over logs** (and so ignores log traps). **Tutorial**
- Pumbaa was seen walking across **grass areas** inside the wall frame, not only on dirt. So walls (boulders) block; grass may be walkable for chasers. **Seen** (5:36–5:41), meaning unclear for the cub. Treat as **Seen+inferred**.
- Chasers are never killed. They are only distracted, scared, fooled or trapped. **Tutorial**
- Chaser speed vs cub: roughly similar walking speed in the footage. Exact AI not determined. **Low**

### Interactive objects (all **Tutorial**, appearance **Seen**)
| Object | Look (in original) | Effect |
|---|---|---|
| Mud splash | not clearly seen | Disguise: babysitters do not recognise you for a while. |
| Termite hole | black spiky mound on a path | Run over it: bugs pour out; Timon and Pumbaa stop to eat them. |
| Hyena mask | grey pointed head shape lying on the map | Pick up, then "tag" a babysitter: it panics/flees. |
| Log | pale fallen log lying across a path | Only cubs can push it. Use it to block (trap) Timon and Pumbaa. Zazu flies over. |
- Durations of mud, mask and bug effects: **not determined**.

### Scoring (score card, **Seen**)
- Rows: "Paw track points", "Babysitters scared by mask", "Babysitters fooled by mud", "Babysitters distracted by bugs", "Can't catch me bonus", "Level total", "Total".
- Paw track points grow with maze size: 430 (L1), 640 (L4), 1230–1260 (L18–19).
- Mask, mud and bug rows: **100 per babysitter** (seen 0, 100, 200).
- "Can't catch me bonus": seen 300, 200, 100. Likely **300 minus 100 per capture**. **Seen+inferred**
- No penalty row. Being caught costs the bonus and a life, not points directly.

### Multiplayer
- "If it's a two-player Cub Chase, the cub with the most tracks wins." **Tutorial**. So 2P is a **race on one shared maze**, scored on tracks. Simultaneous play is very likely (left/right players in setup) but **not seen**.

### Difficulty
- Mazes get larger and more complex; more objects (logs, masks, holes) appear in later mazes. **Seen**
- Whether chasers speed up: **not determined**.

---

## 2. Paddle Bash

**Resembles:** Breakout + Pong, two paddles facing each other across a brick field, with a race meter on top. **Seen**.

### Verified from footage
- Tutorial K7sNtvlRUAc 3:10–3:58.
- Hi7T0ESkO3E: every 30 s for the whole video, 0:20–0:31 every 0.5 s, 0:40–1:03 every 1 s (full size), 5:30–5:42 every 0.33 s (left side crop), all 21 score cards.

### Layout and camera
- **Fixed screen, horizontal: left vs right.** **Seen** (resolves the old open question).
- **Top strip (~15% of the screen):** a jungle banner with a rope line. **Pumbaa stands at the left end, Timon at the right end, a rock with a bug on it in the centre.** **Seen**
- **Play field below:** a wooden board. A **vertical paddle at the far left edge** and **one at the far right edge**. Each paddle only moves **up and down**. **Seen**
- Just inside each paddle is a decorative vertical band (patterned stripe or ladder, changes by level). Pucks pass over it. Purely visual as far as I saw. **Seen**
- **Brick field in the middle**, roughly symmetric, a new pattern every level. **Seen**
- No score/timer HUD during play. **Seen**

### Pucks and paddles
- **Each side has its own puck**, colour-matched to its paddle (left = red marks, right = blue marks). So **two pucks are in play at once**. **Seen**
- A puck starts **stuck to its paddle**, then is launched. After it is lost, it comes back stuck to its owner's paddle. **Seen** (5:30–5:42)
- The paddles are abstract wooden/stone paddles, **not** characters. The cubs are the players; Timon and Pumbaa are the racers you help. **Seen** + **Tutorial**. (Resolves "who are the paddles".)

### Blocks
- Small oval tiles in red, blue, green; large square tiles (red/blue/green); **wooden plank blocks**; grey stone ovals; brown square blocks. **Seen**
- **Plank block** broken by your puck → **your babysitter moves one step** along the top strip toward the bug. A wooden bridge section appears under him as he goes. **Tutorial** + **Seen** (bridge pieces appear under Pumbaa/Timon as planks break).
- **Special blocks** "cause weird things to happen". **Tutorial**. Their effects were not identified. The score card shows a **block multiplier** of ×0, ×1, ×2 or ×3, so some special block sets your multiplier. **Seen** (×0 at L11, ×2 and ×3 at L14).
- Some blocks seem to take more than one hit or be unbreakable (brown squares and grey ovals often outlast everything). **Seen+inferred**

### Level end, win and lose
- A level ends when **one babysitter reaches the bug**. That side gets the **500 "bug bonus"**. **Seen** + **Tutorial**
- Solo vs CPU: after each level the card shows both totals.
  - Level 1: CPU took the bug, CPU total 1160 vs player 585 → **GAME OVER**. **Seen**
  - Levels 4, 9, 12, 15: CPU took the bug, but the player's running total was higher → the game **continued**. **Seen**
  - So the likely rule: **you lose if your running total is below the CPU's at the end of a level**. **Seen+inferred**
- There are no lives. Lost pucks only cost points. **Seen** (up to 20 lost pucks in one level with no game over).

### Scoring (score card, **Seen**; columns "Opponent" and "1 Player")
- "Bug bonus": 500 to whoever reaches the bug.
- "Block points": points for blocks your puck broke (≈300–2000 per level).
- "Block multiplier": ×0 to ×3, applied to block points.
- "Goal points": **100 per goal**. A goal = your puck gets past the other paddle.
- "Lost pucks penalty": **−75 per lost puck** (seen −75 … −1500). A lost puck = your own puck gets past your own paddle. **Seen+inferred** (who is charged for which edge)
- Level total = bug + block × multiplier + goals − lost pucks. Checked against several cards (e.g. L2: 500 + 1100 + 0 − 0 = 1600). **Seen**

### Multiplayer
- 1P plays a CPU on the other side. **Seen**
- 2P: two humans, left vs right, same rules. **Tutorial**/setup. **Not seen.**
- Which side the 1P controls: **not determined** (the card lists the player in the right column).

### Difficulty
- Brick layouts change every level; the reviewer called it the hardest game. Exact difficulty curve: **not determined**.

---

## 3. Swampberry Sling

**Resembles:** a pop-up shooting gallery with depth layers. Not a slingshot-physics game. **Seen**.

### Verified from footage
- Tutorial K7sNtvlRUAc 1:56–3:08 (every 1 s for 2:30–3:05).
- UU4p6MeqO7s: 0:20 setup card; 0:20–2:07 level 1 every 1–1.5 s; every 40 s for the whole video; 1:32–2:07 level end; crops of the top-left corner (0:28–2:06) and the right-hand tree (0:22–2:06, 26:20–27:56); all 20 score cards.

### Layout and camera
- **One fixed painted swamp scene. No scrolling.** **Seen** (same background all 20 levels).
- The scene has **depth layers**: far water and banks at the top, a log and middle bank, a near pool at the bottom. **Seen**
- A **slingshot** sits at the bottom centre. **Seen**
- A bunch of purple berries hangs on the tree on the right. It appears when play starts. **Seen**. It did not visibly shrink as shots were fired, so I could **not** confirm it is an ammo gauge.
- Aim with an **orange crosshair** cursor that moves freely over the whole screen. **Seen**
- **No HUD at all** during play: no score, ammo or timer. Point values pop up where you hit ("10", "100"). **Seen**

### Targets and characters (**Seen** unless noted)
- **Bullseye targets** on stalks: red/white, blue/white, green and gold. They pop up **in rows of 2–3** and slide sideways, or flip. Gold ones showed "100".
- **Crocodiles:** they swim along the far water first. Then they come up in the **near pool right next to the slingshot**, rear up and open their jaws. They take **several hits** and splash away, and can come back. **Seen** (tutorial 2:39–2:50). "Don't let the crocs get down, they munch the berries." **Tutorial** → a croc that reaches you eats ammo/berries.
- **Other swamp animals:** frogs, a big blue snake rising from the water, fish, toucans and other birds, a lizard climbing the right-hand tree.
- **Do-not-hit:** Timon, Pumbaa (seen riding through the scene, e.g. on a hang-glider and on the water) and Zazu flying across. Hitting one costs **−100**. **Seen** (score card) + **Tutorial**.
- A small brown animal (meerkat/monkey-like) climbs the berry tree on the right now and then. It may be the "berry thief" from the earlier sources. **Seen+inferred**, behaviour not confirmed.

### Level end
- "When you clear out all those crocs, you conquered the swamp." **Tutorial**
- Level lengths in the video are steady: about **90 s of play** per level (score cards ~100 s apart). This fits a **set wave of crocodiles per level**. A fixed timer is also possible. **Seen+inferred**
- Game over condition: **not seen** (the video ends at level 20 with no game over).

### Scoring (score card, **Seen**; "1 Player")
- "Swamp critter points": hitting animals (≈235–890 per level).
- "Babysitters hit penalty": **−100 per babysitter hit**.
- "[target icon] points": bullseye targets (0 on levels 1–3, then 20–1440). Targets seem to start at level 4.
- "[target icon] penalty": rare, seen −50 once. Possibly a target that escapes, or hitting a wrong target. **Not determined**.
- "Accuracy points": about 400–770 per level. Clearly a **hits ÷ shots** bonus, so wasted shots matter. **Seen+inferred**

### Ammo
- No ammo counter on screen. The player never visibly ran out in 20 levels. **Seen**
- Old text claims (limited ammo, refill by hitting open-mouth toucans/hippos or a berry bunch, rapid fire): **still unverified**. The accuracy bonus and croc "munch the berries" line suggest berries are a resource. Treat limited ammo as **Medium**.

### Multiplayer
- **Not seen.** Earlier sources say turns alternate. **Medium**

---

## 4. Conga Longa

**Resembles:** Snake / Nibbles: free-roaming dancers join the tail of your line. **Seen**.

### Verified from footage
- Tutorial K7sNtvlRUAc 3:58–4:55 (captions).
- 9SdkqDPl_W8: 3:55 setup card; every 45 s for the whole video; HUD strip every 4–5 s (4:22–6:12, 9:20–10:10, 34:40–35:40); 5:18–5:52 every 1.5 s; 5:45–5:48 every 0.25 s; 5:51–5:59 every 0.5 s; all score cards; Hall of Fame ~35:40.

### Layout and camera
- **Fixed single screen**, straight top-down, bright green meadow. No scrolling. **Seen**
- **Obstacles:** rock clusters, bushes/trees, tree stumps, small rock pairs, palm plants, and small ponds. Few in early levels, many in later ones. **Seen** + **Tutorial** ("don't bump into the rocks and trees").
- **HUD:** **Seen**
  - **Top-left:** a row of red **hearts = time left**. Level 1 had 20 hearts. They drain at about **one heart per 2 s**. Later levels have a longer row (~29 hearts at the final level).
  - **Top-right:** two numbers "A • B". **A = animals in your line now** (it climbs as you collect and drops on a crash). **B = the quota for this level** (4 at level 1, 13 at the last level seen). The colour of A changes (red vs white), meaning not determined.
- **Level intro:** before play, the level's **bonus animal** is shown spinning at the top centre for a moment. **Seen** (4:42–5:12, before the counter appears). Hearts stayed full during this; the timer seemed to start once play began.

### Movement
- **The line never stops.** The leader keeps moving at a steady speed and the player steers. **Seen**
- **Free, smooth movement**, not a grid. The line draws curves and arcs. **Seen**
- Speed: the head crossed about 1/8 of the screen width per second in level 1. **Seen** (rough)
- The tail follows the exact path of the head. **Seen**
- Steering style (turn left/right vs 8 directions) and edge behaviour (wrap vs block): **not determined**.

### Free animals
- Many small animals of several kinds (lizards, fish-like, pink, blue, purple hippos …) **wander around on their own**, walking in and out at the screen edges. **Seen**
- Touch one with the head → it joins **the end of your line**. **Seen**
- **"Speedy" animals** (fast movers) and **"dancing" animals** give bonus points. **Tutorial** + score card.

### Crashes
- Running over your own line cuts it: **everything behind the crash point drops off**. Seen 10 → 2 in one hit. **Seen** + **Tutorial**
- **Dropped animals become free dancers again** and can be picked up straight away (2 → 3 → 4 within a second). **Seen**
- Crashing into rocks/trees is bad (**Tutorial**). What exactly happens (lose the tail, lose one, or stop) was **not isolated** in footage.

### Power-ups (**Tutorial**)
- **Speed-up flower**: the line moves faster. **Slow-down flower**: slower "for a bit". Durations **not determined**.
- The older claim of a yellow "freeze" flower is **not confirmed**.

### Level end, win and lose
- A level ends when the **hearts run out**. **Seen**
- Single player: you must have **at least the quota (B)** in your line at that moment. Level 1 ended at exactly 4 of 4 and passed. The last level ended at 6 of 13 → **Hall of Fame (game over)**. **Seen**
- **Bonus rounds:** some levels show "0 • 0" (no quota) and flood the screen with one kind of animal (purple hippos) to grab freely. **Seen** (9:28–10:08)
- Two players: "the cub with the most points wins". **Tutorial**. Earlier sources say there is no quota in 2P and that hitting the other line breaks yours. **Medium**, not seen.

### Scoring (score card, **Seen**)
- "Total animal points": **25 per animal in the line at the end** (level 1: 4 animals → 100; a 84-long line → 2100).
- "Dancing animal points": steps of 25.
- "Speedy animal points": steps of 100.
- "Bonus animal points": steps of 25 (e.g. 100–425). Tied to the level's bonus animal and "special combinations" (**Tutorial**). The older claim of a bonus for runs of the same animal fits here. **Medium**
- The level total is the sum of these rows. There are no penalty rows.

### Difficulty
- Quota rises (4 → 13), time bar gets longer, and there are more obstacles. **Seen**

---

## Essential mechanics to preserve

These are for building **original** games in the same genres. Numbers marked (orig.) are what the original used. Feel free to retune them.

### Cub Chase (maze cover + decoys)
- One fixed top-down screen. Boulder walls, grass, and dirt paths. A new maze every level.
- The cub **stamps visible prints** on every bit of path it walks. Win = cover all path, then **walk out of the exit**.
- **Three chasers**: two ground walkers that walls and pushed logs block, and **one flyer that ignores logs**.
- **Lives: 3** (orig.), shown as one icon with a number. Caught = lose a life and restart the run. 0 = game over.
- **Never kill chasers.** Instead use four tools:
  - **disguise** (mud): chasers ignore you for a while;
  - **lure** (termite hole): ground chasers stop to eat;
  - **scare** (mask): tag a chaser to make it flee;
  - **trap** (pushable log): block a corridor; only the player can push it.
- Score: points per path covered, **+100 per chaser fooled/scared/lured** (orig.), and a **no-capture bonus** (300 minus 100 per capture, orig.).
- 2P: both cubs in one maze; most prints wins.

### Paddle Bash (two-sided breakout race)
- Horizontal field. **Left paddle vs right paddle**, vertical movement only. A brick field in the middle.
- **Each player owns one puck** (colour-coded). Two pucks fly at once. A puck relaunches from its owner's paddle after it is lost.
- **Plank blocks** move **your racer one step** along a top-of-screen track toward a **central prize**. First racer to arrive ends the level.
- Score: prize bonus **500**, block points × **multiplier (×0–×3) from special blocks**, **+100 per goal** past the rival, **−75 per lost puck** (orig.).
- **No lives.** Solo vs CPU: lose when your running total is behind the CPU after a level.
- "Special blocks" with surprise effects (ours to design).
- A between-level score card listing both players side by side.

### Swampberry Sling (layered shooting gallery)
- One fixed scene with **depth layers** (far / middle / near). The launcher is at the bottom centre. Free crosshair, mouse aim. **No HUD during play**; score pops up where you hit.
- **Main threat: crocodiles.** They patrol the far layer, then surface in the **near pool by the launcher**. They need **several hits** and can return. If one gets through, it **eats your ammo**. Clear the croc wave to win the level.
- Side targets: **sliding/flipping bullseye rows of 2–3**, and animals that pop up (frogs, snake, fish, birds).
- **Friendlies cross the scene. Hitting one = −100** (orig.).
- **Accuracy bonus** at level end (hits ÷ shots).
- Score card rows: critters, friendly penalty, targets, target penalty, accuracy.
- Optional (unverified in footage): limited ammo with refills from special targets, and an ammo-stealing climber on the berry tree.

### Conga Longa (snake with wandering pickups)
- One fixed top-down meadow with obstacles (rocks, trees, stumps, ponds).
- The **leader always moves**; the player steers smoothly (no grid). The tail follows the exact path.
- **Free animals roam by themselves.** Touch one to add it to your tail. Some kinds are **speedy** or **dancing** and worth more.
- **Self-crash cuts the line** at the crash point. **Cut-off animals become free again** and can be re-collected.
- **Hearts = time bar**, about 1 heart per 2 s (orig.). At time-out you need **line length ≥ quota** (4 at level 1, rising) or it is game over.
- HUD: hearts top-left; "line • quota" top-right.
- Level intro shows the **bonus animal**. Bonus for that animal and for special combos (e.g. same-kind runs).
- **Speed-up and slow-down flowers.**
- Occasional **bonus round** with no quota and a flood of one animal.
- Score: **25 per animal in line at the end**, plus dancing, speedy and bonus rows (orig.).

---

## Still unverified / open

- **All 2-player modes.** No 2P footage studied. Simultaneous vs alternating, and how players interact, are still from text sources or the tutorial only. The 6-hour longplay (OnfcQGheLg8) might include some 2P; I did not check.
- **Controls / key bindings** for every game. Footage cannot show input. Paddle Bash and Conga are surely keys (2P needs two sets); Swampberry is a mouse crosshair.
- **Cub Chase:** effect durations, chaser AI and speed-ups, whether the cub can walk on grass, the start position and exact exit, what the mud splash looks like.
- **Paddle Bash:** which special blocks exist and what they do; which edge charges which player; which side 1P controls; what happens if all planks are gone and nobody has reached the bug.
- **Swampberry Sling:** whether ammo is limited and how it refills; what the "target penalty" is; the exact level-end rule (croc count vs timer); the game over condition; the brown climber's role.
- **Conga Longa:** what an obstacle hit does; edge wrap vs wall; steering style; flower durations; what "special combination" means exactly; the meaning of the counter colour and the icons at the ends of the heart bar in late levels.
- Release year (1998 vs 1999). Standalone Conga Longa "Hot Shots" release.

## Text sources (from the earlier pass)

- Seattle Times (Newsday), 23 May 1999: https://archive.seattletimes.com/archive/19990523/cdromrev/cd-rom----gamebreak-the-lion-king-ii-simbas-pride
- Collection Chamber (box copy + review): https://collectionchamber.blogspot.com/p/disneys-lion-king-2-simbas-pride-game.html
- Backloggd: https://backloggd.com/games/disneys-the-lion-king-ii-simbas-pride
- gamecompanies.com: https://gamecompanies.com/games/the-lion-king-2-simbas-pride
- Fan wikis (search summaries only): https://stinkeksdumpster.fandom.com/wiki/The_Lion_King_2:_Simba's_Pride_GameBreak_(1998), https://disney.fandom.com/wiki/The_Lion_King_2:_Simba's_Pride_GameBreak, https://lionking.fandom.com/wiki/The_Lion_King_II:_Simba's_Pride:_GameBreak, https://forgottendisneyprincess.fandom.com/wiki/Cub_Chase (and /Paddle_Bash, /Swampberry_Sling)
- MobyGames Hot Shots: https://www.mobygames.com/game/35603/disneys-hot-shots-cub-chase/ , https://www.mobygames.com/game/35580/disneys-hot-shots-swampberry-sling/ , https://www.mobygames.com/game/234318/disneys-hot-shots-paddle-bash/
- NeverDie Media: https://www.neverdiemedia.com/products/disneys-the-lion-king-simbas-pride-gamebreak-2 , https://www.neverdiemedia.com/products/disneys-hot-shots-paddle-bash
- Spanish Wikipedia: https://es.wikipedia.org/wiki/Disney's_GameBreak:_The_Lion_King_II:_Simba's_Pride
- Spanish Fandom (Conga Longa): https://videojuegos.fandom.com/es/wiki/Conga_Longa
- Retro Replay (Cub Chase): https://retro-replay.com/db/windows/disneys-hot-shots-cub-chase/
