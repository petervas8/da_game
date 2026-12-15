# Level ladder core (`src/core/progress`)

Shared part of UPDATE_2 section 1. Games own their ladders (`def.ladder`); this module owns where a
match starts and what the player has finished.

## The start level

- Key: **`settings.startLevel`** (`START_LEVEL_KEY`), a whole number, **1-based**: level 1 is
  `def.ladder[0]`.
- It is only present for games whose `def.ladder` is not empty. A game must still treat a missing or
  bad value as level 1: use `startLevelFrom(settings, ladder.length)`, never read it raw.
- Who sets it:
  - Quick Play: Match settings, row "Start at level" (default = the level after the last one finished,
    from `progress.defaultStartLevel`). L / R jump 5 levels.
  - Tournament: `TournamentSetup.challenge` (Gentle / Normal / Tough) via `challengeStartLevel`:
    level 1, about one third in, about two thirds in. Filled in by `loadMatchSettings` in
    `src/core/session/index.ts`.
  - `flow.launch(id, settings)` (dev, e2e): whatever you pass; nothing = level 1.
- `resolveSettings` (`src/core/game/catalog.ts`) keeps a valid `startLevel` and drops a bad one.
- The existing "Levels" setting is the count: play that many levels in a row from the start level,
  stopping at the end of the ladder (`levelsToPlay`).

## How a game uses this

```ts
import { levelsToPlay, progress, startLevelFrom } from '@/core/progress';

// in the sim factory or scene buildMatch(): which ladder levels this match plays
const ladder = def.ladder!;
const start = startLevelFrom(config.settings, ladder.length);          // 1..N
const plan = levelsToPlay(ladder, start, Number(config.settings.levels)); // LadderLevel[]
// sim: build level plan[i] from your own level table by plan[i].id (pure data, no storage here)

// in the SCENE (never the sim), when the sim reports a level cleared:
progress.recordFinished(def.id, ladder, plan[i].id);
```

Rules: sims never import `progress` (it touches storage); pass the plan in. Record a level as
finished when the level is completed, not when the match is quit. Saved progress refers to level ids,
so keep ids stable when you reorder or add levels.
