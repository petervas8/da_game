# GAME_DESIGN.md — Action Arcade

Six games, one cast, one couch. Up to four players on one screen. Controller first.

Units: the screen is 960x540 logical pixels. Time is in ticks (60 per second) unless seconds are named.
Buttons use the logical names from `src/core/contracts.ts`: **A** confirm/jump/primary, **B**
back/block/secondary, **X** attack/use, **Y** special, **Start** pause.

Status of the four classic games (1-4): rules follow `docs/research/GAMEBREAK_RESEARCH.md`. We keep the
original *mechanics* and make everything else new (names, art, levels, enemies, music).

## 0. Shared rules

- Every match: intro card (title, 3 rule lines, controls) -> 3-2-1-GO -> play -> FINISH banner -> Results.
- Start pauses. Pause menu: Resume, Restart, Quit.
- A match returns placements (rank 1..n and a score). Results shows ranks, scores and one fun stat.
- From Results: **A = Rematch** (instant, same seats, heroes, settings), **Y = change settings**,
  **X = change heroes**, **B = back to game select**.
- CPU players can fill seats in every game (levels Easy, Normal, Hard). A lone player always gets a CPU rival
  where the game is versus only.
- In games 1-5 heroes are cosmetic. Same speed, same hitbox, same abilities.
- Each player is always marked by P-number tag, colour and shape (see `ART_BIBLE.md`).
- Voice: heroes bark on select, match intro, big hits, pickups, wins and losses. The announcer calls the
  countdown, round results and winners.

---

## 1. Maze Mayhem (1-4 players, versus or solo) — after "Cub Chase"

**Fantasy:** heroes sneak through a guarded film set and stamp every corridor with their boot prints
while security chases them.

**Core loop (preserved, verified from footage):** one fixed top-down maze. Walk every path to stamp
it. Three chasers hunt you: two on foot, one flyer. You can never beat them up; you can only fool,
lure, scare or trap them. When every path is stamped, the exit opens. Walk out to clear the level.

- **Field:** 19x11 tiles of 48 px (912x528), fixed screen. Paths are 1 tile wide and flat and pale.
  Walls are chunky props by theme. Each player has a **start pen** in a corner (chasers cannot enter).
- **Movement:** free 4-way movement along corridors at 150 px/s with corner assist (turns are
  buffered for 8 ticks, the hero is nudged to the lane centre). Stopping is allowed.
- **Stamping:** the first hero to step on a path tile stamps it in their colour and pattern
  (+10 "track points"). A stamped tile stays stamped. HUD: a shared progress bar plus each
  player's share. *Most tracks wins a versus level* (as in the original).
- **Chasers (3), never defeated:**
  - *Guard "Bulldog"* (ground): goes for the nearest hero, re-plans at junctions.
  - *Guard "Ambusher"* (ground): aims a few tiles ahead of the hero with the most tracks.
  - *Drone "Hawk-Eye"* (flyer): **flies over walls and crates** in slow straight sweeps, then hovers 1.5 s.
  - Ground guards move at 85% / 95% / 103% of hero speed (Easy / Normal / Hard). The drone at 70%.
  - Each chaser shows a small icon of its target so players can read it.
- **Caught:** "Take five!" The hero poofs back to the start pen and waits 1.5 s.
  Solo: lose 1 of **3 lives**; at zero the run ends. Versus: no lives, but each capture lowers the
  hero's no-capture bonus.
- **The four tools (all preserved):**
  | Tool | Our version | Effect |
  |---|---|---|
  | Disguise (was mud) | **cardboard box** pickup | 5 s: chasers ignore you and walk past. +100 per chaser that passes within 1 tile ("fooled"). |
  | Lure (was bug hole) | **donut cart**: run over it | donuts spill; both ground guards go there and eat for 4 s. +100 per guard lured. Refills after 15 s. |
  | Scare (was mask) | **air horn** pickup, carried until used | touch a chaser while holding it: it flees to the far side for 5 s. +100. |
  | Trap (was log) | **prop crate** on a path | only heroes can push it one tile at a time. It blocks ground guards. The drone ignores it. |
- **Exit:** when all tiles are stamped the exit gate opens with a fanfare and an arrow. Solo: walk out
  to finish. Versus: the level ends when the first hero walks out (+150) or 10 s after the gate opens.
- **Score card per level:** track points, fooled / lured / scared (+100 each), **"Can't Catch Me"
  bonus** (300, minus 100 per capture, minimum 0), exit bonus.
- **Match:** best total over N levels (setting 1/3/5). Each level is a new, larger maze with more tools
  and faster chasers.
- **Settings:** levels (1/3/5), difficulty (Easy/Normal/Hard), theme (Jungle Camp / Ancient Ruins /
  Snow Station / Random).
- **Levels:** at least 9 hand-made mazes (3 per theme, small to large).

## 2. Bridge Brawl (2 players, versus; heats for 3-4) — after "Paddle Bash"

**Fantasy:** two heroes stand on opposite cliffs of a canyon set. Smash the prop wall between the
paddles to lay your half of the bridge and reach the trophy in the middle first.

**Core loop (preserved, verified from footage):** a horizontal field. A vertical paddle on the far
left and one on the far right, each moving only up and down. **Each player owns one colour-coded
ball**, so two balls fly at once. A brick field sits in the middle. Breaking **plank bricks** moves
your racer one step along a strip at the top of the screen toward a prize in the centre. The first
racer to arrive ends the level.

- **Top strip (about 80 px):** a canyon. Left hero on the left cliff, right hero on the right cliff, the
  trophy on a rock in the centre. Each plank brick your ball breaks lays one bridge plank under your
  hero, who walks one step. **8 steps** reach the trophy (setting 6/8/10).
- **Play field:** paddles are riot shields (12x72 px) on rails. The ball starts stuck to its owner's
  paddle and launches with A (auto after 2 s).
- **Ball physics:** constant speed that rises 4% per paddle hit up to a cap, reset on relaunch. Bounce
  angle depends on where the ball meets the paddle (centre flat, edges up to 60 degrees); a moving
  paddle adds a little spin. Balls bounce off top and bottom walls, bricks, both paddles and each other.
- **A brick counts for the owner of the ball that broke it**, whoever touched the ball last.
- **Goals and lost balls (original values):** your ball passes the **rival's** paddle: **+100** to you.
  Your ball passes **your own** paddle: **-75** to you. There are no lives. The ball returns to its
  owner's paddle after 1 s.
- **Bricks:** colour bricks (+20), big bricks (2 hits, +50), **plank bricks** (wood look, +30 and one
  step), stone (unbreakable), and **special bricks**:
  - *x2* and *x3*: set your block multiplier for this level (the score card multiplies block points).
  - *Jinx*: sets your multiplier back to x1 (never x0; that was too cruel).
  - *Wide*: your paddle is longer for 10 s. *Twin*: you get a second ball for 10 s.
  - *TNT*: breaks its neighbours for you.
- **Level end:** the first racer to reach the trophy ends the level and gets the **+500 trophy bonus**.
  A 150 s timer is a safety net: then the racer further along gets +250.
- **Score card (original layout, both players side by side):** trophy bonus, block points, block
  multiplier, goal points, lost-ball penalty, level total, running total.
- **Match:** highest running total after N levels (setting 1/3/5, default 3; heats use 1). Each level
  has a new brick layout.
- **Controls:** Move up/down = paddle. A = launch ball. X = quick paddle dash (20 tick cooldown).
- **Arenas:** Canyon Outpost, Rooftop Gap, Mansion Hall. At least 9 brick layouts, roughly symmetric.
- **Solo:** versus CPU (3 levels).

## 3. Trigger Frenzy (1-4 players, versus) — after "Swampberry Sling"

**Fantasy:** a paintball gallery on the studio back-lot. Stop the snack bandits, pop the targets,
spare the film crew.

**Core loop (preserved, verified from footage):** one fixed scene with far, middle and near layers.
A free crosshair. The **main threat** patrols the far layer, then pops up right in front of you, needs
several hits and steals your ammo if ignored. Rows of sliding and flipping bullseyes and pop-up
critters are side targets. Friendly characters cross the scene and cost 100 if hit. Accuracy pays a
bonus. Clear the bandit wave to win the level.

- **Field:** fixed screen, three depth lanes (far skyline rail, middle set pieces, near counter).
  The players' paintball launchers sit along the bottom edge, one per player.
- **Crosshair:** one per player, with shape, colour and P-tag. Stick moves it (speed ramps up from
  precise to fast; hold B to slow down). **A or X fires** (4 shots/s). Shots land where the crosshair is.
- **Main threat - raccoon bandits (were crocodiles):** each wave has a set number. A bandit first
  sneaks along the far lane (hit = +30, it ducks). Then it pops up at the **near counter** by the ammo
  crates and reaches for them over 4 s. It needs **3 hits** to chase off (+20, +20, +60). If it is not
  chased off it grabs **4 ammo from every player** and escapes to come back later.
- **Side targets:** bullseye discs on rails in **rows of 2-3** that slide or flip (+20 front, +30
  middle, +50 far; gold disc +100; one player popping a whole row: "FULL ROW!" +100), pop-up critters
  (rubber duck, tin robot, piñata: +10 to +40), fast clay drones (+80).
- **Friendlies:** the director, the stunt double and the catering cat stroll or fly across the scene.
  Hitting one: **-100** and a sad trombone.
- **Ammo:** 20 paintballs each (the original showed no counter; older sources say ammo was limited, so
  ours is generous). Refills: shoot the *ammo crate* that swings by on a crane (+10), or the *paint
  bucket* (+5). Empty: you fire dry clicks until you refill; an emergency +5 drips in after 4 s.
- **Hose:** a *paint hose* target gives 5 s of hold-to-fire with no ammo cost.
- **HUD:** kept light, as in the original: scores pop up where you hit. A small card per player in the
  corners shows score and ammo.
- **Level end:** all bandits of the wave are chased off (or 75 s safety timer). Score card: critter
  points, target points, friendly penalty, **accuracy bonus** (hits / shots x 500), level total.
- **Match:** total over N levels (3/5/7). Each level adds bandits, speed, friendlies and flippers.
- **Settings:** levels, difficulty, theme (Studio Range / Desert Outpost / City Street).
- **Solo:** score attack with bronze, silver and gold thresholds per level, or versus CPU.

## 4. Chaos Crew (1-4 players, versus) — after "Conga Longa"

**Fantasy:** every hero wants the longest entourage at the wedding after-party. Dance past guests to
pull them into your conga line.

**Core loop (preserved, verified from footage):** one fixed top-down floor with obstacles. The leader
**never stops**; the player only steers, smoothly, no grid. The tail follows the head's exact path. Free
dancers wander in and out by themselves; touch one with the head to add it to the tail. Crashing into
your own line cuts it and the cut-off dancers become free again. A row of hearts is the timer.

- **Field:** about 912x480 playable, HUD strip on top. Obstacles by arena: tables, cake, speakers,
  pillars, fountain. Screen edges are walls.
- **Movement:** constant 150 px/s. The stick sets the heading (the hero turns toward it at a capped
  turn rate, so the line draws arcs). No stopping, no reversing.
- **Line:** followers copy the leader's path at fixed spacing (22 px). Each follower wears a sash in
  the leader's colour and pattern so lines never get mixed up.
- **Free dancers:** five guest types (waiter, granny, DJ, flower kid, dog) wander slowly and walk in
  and out at the edges. Special ones: **speedy** guests (fast, +100 when caught) and **dancing** guests
  (spin in place, +25).
- **VIP:** each level names one guest type as the VIP, shown big before play (as the original showed its
  bonus animal). Each VIP in your line at the end: +25. A run of 3 or more of the same type: +25 per
  dancer in the run.
- **Crashes:**
  - Leader hits **own line**: the line is cut at that point; everything behind becomes free again.
  - Leader hits **an obstacle or wall**: bounce away, the last 2 followers become free.
  - Leader hits **another player's line**: **your own** line breaks (you keep one third).
  - Leader hits another leader: both bounce and lose 1 follower.
  - After any crash the leader blinks for 1.5 s and cannot crash again.
- **Hearts = time:** one heart per 2 s. 30 hearts at level 1 (60 s), more on later levels.
- **Power-ups (flowers in the original, disco pickups here):** *Hot Sauce* (red, speed up 6 s),
  *Syrup* (blue, slow down 6 s), *Freeze Frame* (yellow, free dancers stop and pose 6 s).
- **Level end:** hearts run out. **25 points per dancer in your line**, plus speedy, dancing and VIP
  rows. Versus: most points wins. Solo: you also need **line length >= quota** (4 at level 1, rising),
  shown top-right as "line • quota"; under quota ends the run.
- **Bonus round:** every third level floods the floor with one guest type and has no quota.
- **Match:** total over N levels (1/3/5). New arena each level.
- **Arenas:** Wedding Hall (cake centre), Rooftop Party (pool = obstacle), Street Parade (moving floats).

---

## 5. Bomb Squad (2-4 players, versus) — classic grid bombing

- **Field:** 15x11 tiles of 48 px (720x528), centred, HUD badges in the side columns. Border and a
  pillar grid of hard walls; soft blocks fill 75% of the free tiles except near the four spawn corners.
- **Movement:** grid-aligned free movement, 132 px/s base. Hitbox 30x30. Corner assist slides the hero
  around pillar corners (up to 14 px). Two players can share a tile.
- **Bombs:** A or X drops a bomb on the hero's tile (one per tile). Start with 1 bomb, blast range 2.
  Fuse 150 ticks (2.5 s). The bomb becomes solid when its owner steps off.
- **Blast:** a plus shape. Each arm stops at a hard wall, and stops **at** the first soft block (which
  is destroyed). Flames stay 30 ticks and are lethal the whole time. Flames set off other bombs after
  6 ticks (chain reactions) and burn exposed power-ups.
- **Power-ups** (35% of soft blocks, setting Low 20% / Normal 35% / High 50%):
  | Pickup | Effect | Cap |
  |---|---|---|
  | Extra Bomb | +1 bomb at a time | 8 |
  | Blast Up | +1 range | 8 |
  | Speed Up | +18 px/s | 3 steps |
  | Kick | walk into a bomb to slide it until it hits something | - |
  | Shield | blocks one blast, or lasts 20 s | 1 |
- **Round end:** last hero standing wins the round. Everyone gone in the same blast = draw, no point.
- **Timer:** default 2:00. In the last 30 s the music speeds up. At 0:00 **Sudden Death**: steel blocks
  drop in a spiral from the outside every 24 ticks and crush anything under them.
- **Match:** first to N round wins (1/2/3/5, default 3). Fast rematch: next round starts in 3 s.
- **Fair start:** identical stats. Spawns rotate each round.
- **Arenas:** *Bunker* (classic), *Server Farm* (two teleport pads; bombs and heroes can use them),
  *Ice Station* (ice patches: heroes and kicked bombs slide across), *Jungle Camp* (fewer pillars,
  mud tiles slow heroes 30%).
- **Settings:** wins, round time (1:00/2:00/3:00), arena (or Random), power-up amount, sudden death on/off.
- **Out players:** watch for the rest of the round (short rounds keep it fun).
- **Ranking:** round wins, then total KOs, then least self-KOs.

---

## 6. Action Arena (2-4 players, versus) — platform fighter

The only game where heroes differ. Kits are in `CHARACTERS.md`.

### 6.1 Modes

- **Knockout:** damage is a percentage that only goes up. More damage = you fly further. Leave the
  blast zone and you lose a life (default 3; setting 1-5). Last hero standing wins.
- **Deathmatch:** each hero has a health bar (150 HP; setting 100/150/200). Knockback is fixed
  (as at 60%). At 0 HP you are out. Falling off the stage is **not** instant defeat: you respawn on a
  platform with -25 HP and 2 s of blinking protection. Last hero standing wins.
- Optional time limit (Off/2:00/3:00/5:00). At time-up the leader wins (most lives, then least damage /
  most HP); a tie starts **Sudden Death** (everyone at 300% / 1 HP).

### 6.2 Movement

- Run with acceleration, air control, **double jump**, fast fall (hold down in the air), drop through
  thin platforms (down + A or hold down), ledge-friendly recovery (up specials).
- Forgiving inputs: jump buffer 6 ticks, coyote time 5 ticks, attack buffer 6 ticks.
- Three weight classes. Light: fast, weight 85. Medium: weight 100. Heavy: slow, weight 118.

### 6.3 Combat

- **X**: 3-hit ground combo, Up+X launcher, air attack, Down+X dive. **Hold X**: charged Heavy.
- **Y**: four specials by direction (neutral, side, up = recovery, down).
- **B / L / R**: shield while held (blocks everything in front and behind, shrinks as it absorbs hits,
  breaks into a long stun if emptied). Shield + direction = dodge roll with invulnerable frames. In the
  air: one air dodge per jump.
- Every attack has **startup, active and recovery** frames and a **cooldown** for specials.
- Knockback (Knockout mode): `kb = (base + growth * damage% / 100) * 200 / (weight + 100)`.
  Hit-stun = `0.4 * kb` ticks, capped at 45. Holding a direction bends the launch angle by up to 12 degrees.
- **Hit-stop** on contact (3-8 ticks by strength), screen shake on strong hits, hit sparks, a white flash
  on the victim, and a clear KO burst at the blast zone.
- **Fair play rules:** strong moves show a wind-up of 14+ ticks. Stun never chains more than twice.
  Getting up is safe (invulnerable 20 ticks). Projectiles are slow enough to react to, limited per hero,
  and die on shields. Counters only work in a short window and whiff badly.

### 6.4 Items and hazards (optional, default: items Low, hazards On)

- Items drop from a studio crane: *Burger* (heal 25% / 25 HP), *Prop Bomb* (pick up with X, throw),
  *Energy Drink* (speed and jump up for 8 s), *Bubble* (blocks one hit).
- Each arena has one telegraphed hazard that can be turned off.

### 6.5 Arenas

| Arena | Layout | Hazard |
|---|---|---|
| Rooftop Rumble (neon city) | one long roof, three thin platforms in a triangle | a billboard blimp crosses and bumps |
| Jungle Canopy | two tree-top halves with a gap, rope bridge thin platform | swinging log |
| Server Room (computer facility) | flat floor with walls far apart, a moving lift platform | laser sweep with warning line |
| Lost Temple (ruins) | stepped pyramid, two crumbling side platforms that fall and regrow | rolling boulder from a side door |
| Wedding Crashers (mansion) | wide ballroom floor, two chandeliers as swinging platforms | champagne cork volley |

### 6.6 Results

Placement by order of elimination. Stats: KOs, falls, damage dealt, longest combo.

---

## 7. Menus and flow

Main Menu: **Quick Play, Party Tournament, Character Gallery, Settings, Controls, Credits**.

- **Game Select:** six big cards. Each shows an illustrated preview, tagline, players (e.g. "2-4"),
  versus/co-op badge, 3 rule bullets and controls.
- **Lobby:** four seats. "Press A to join" on any controller or keyboard half. B leaves. X adds a CPU
  player, Y changes its level. Shows which device drives which seat. Start (or all ready) continues.
- **Character Select:** fighting-game grid, 5 columns x 4 rows, one cursor per player in the player's
  colour and shape. Big animated portrait and name per player. A locks in (hero speaks a line), B
  unlocks. Same hero twice is allowed: the second pick gets an alternative palette automatically.
  For Action Arena the panel also shows the hero's five moves. CPU heroes are picked by the seat that
  added them or randomly.
- **Match Settings:** short list of options with left/right. Remembered per game.
- **Results:** ranks with hero victory/defeat poses, scores, fun stat. A = rematch.
- **Character Gallery:** all heroes with portrait, bio, voice samples and Action Arena moves.
- **Settings:** volumes (master, music, SFX, voice), subtitles, screen shake, reduce flashing, reduced
  motion, high-contrast player tags, integer scaling, fullscreen, rumble.
- **Controls:** shows pad and keyboard layouts, lets players remap keyboard keys.

## 8. Party Tournament

1. Lobby and Character Select once. Heroes stay for the whole tournament.
2. Setup: which games (all six by default), order (Random or Manual), length (3, 6 or 9 games).
3. Before each game: a "Next up" card with rules and the current standings.
4. Points per game: **1st 10, 2nd 6, 3rd 3, 4th 1** (ties share the higher value).
5. **Fairness for Bridge Brawl (2 players):** 3 players play a round robin (3 duels, everyone plays 2).
   4 players play two semi-finals, a final and a third-place duel (everyone plays 2). Duels are short
   (single round). Ranks from the heats convert to the same 10/6/3/1 points as any other game.
6. With 2 players, every game is head to head. With 1 player, CPU rivals fill seats (at least 1).
7. After each game: standings screen with point bars that grow.
8. End: podium with victory and defeat poses, confetti, the announcer and the podium theme.
   Tie-break: more 1st places, then more 2nd places, then the last game's result.
