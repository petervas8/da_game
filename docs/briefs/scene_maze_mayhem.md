You are the game-scene engineer for "Maze Mayhem" (id `maze-mayhem`) in Action Arcade, a Phaser 4.3 + TypeScript browser party game, 960x540 pixel art, controller-first (repo: /home/cloud-desktop/code/da_game).

Read `docs/briefs/SCENE_BRIEF.md` first and follow it exactly (`<id>` = `maze-mayhem`). Private e2e port: **5229**. Visual target: `art_src/mockups/game_maze_mayhem.png`; `art_src/mockups/README.md` lists what to copy and what to ignore (its board size is not exact: follow the sim's grid). Finished scenes to copy structure from: `src/games/trigger-frenzy/` and `src/games/bridge-brawl/` (index.ts, scene/, assets.ts, ART_STATUS.md, e2e spec).

Rules: GAME_DESIGN.md section 1. Sim API, grid and units, phases, state and event shapes: `src/games/maze-mayhem/README.md`; sprites: `ART_NEEDS.md`. 71 unit tests exist.

Game-specific requirements:
- Top-down maze; heroes are `CharacterSprite`s (side view in a top-down game, DECISIONS entry 5): `run` while moving, facing by x direction (keep last facing on vertical moves), `hurt`/`ko` when caught (with the hero's voice line), `victory` at the level end. Tags always visible.
- Stamping is the core feedback: every path segment a player stamps fills with boot prints in that player's colour AND a pattern per player (so it reads without colour), with a small stamp puff and a soft tick sound. Unstamped path is plain pale floor. Walls are solid set pieces with a top face and ink outline, clearly not walkable.
- Chasers (guards, the drone, whatever the sim defines) are threats: danger styling, clear facing, an alert "!" when they lock on, readable at a glance and never confused with heroes. Stunned/fooled chasers show it (stars, "?").
- Tools (cardboard box, donut cart, air horn, pushable crate) are bright, bobbing pickups with icons that differ by shape; using one gives strong feedback (box: the hero hides under a box that shuffles; donut cart: guards drift to it; air horn: a shock ring + stun; crate: pushes with dust).
- Start pens, the exit gate (closed until the sim opens it, then a big open moment), the shared progress bar (percent stamped) and per-player badges with stamp counts. "Can't Catch Me" bonus banner when the sim awards it. Level intro (level number, maze name), the score card the sim provides with rows counting up, intermission, results.
- A jungle-camp film-set theme as in ART_BIBLE section 6: calm pale floor, dim quiet surroundings, props on the border only.
- Movement must feel great on pads and keys: grid-aligned with corner assist and input buffering so turns into side paths never get missed. Tune the sim if needed and keep its tests green.
