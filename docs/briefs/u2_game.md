# Brief: one game's Update 2 pass (ladder + story maps + game fixes)

Read `AGENTS.md`, then `docs/briefs/UPDATE_2.md` (all of it), then `GAME_DESIGN.md` for your game, your
game's `README.md` / `ART_STATUS.md`, `src/core/progress/README.md` (the ladder API) and the story art
index `art_src/specs/story_kits_a.md` + `story_kits_b.md` (keys the art agents made; some may still be
missing: use the optional-asset placeholder pattern and mark the row "awaiting-art" in `ART_STATUS.md`).
Your task text names your game, your e2e port and your extra section below.

## Your files
Everything under `src/games/<your-game>/**`, `tests/unit/<your-game>/**`, `tests/e2e/<your-game>.spec.ts`,
new keys in `src/data/strings.ts`. Nothing else. Other game agents work at the same time.
Earlier agents already added the rules card (`def.howTo`) and pop (`src/core/fx/pop.ts`) to your game:
keep both working; apply pop to anything new you add (new enemies, new props the player must react to).

## Every game
1. **Ladder** (`def.ladder`, size from UPDATE_2 section 1): level 1 has no enemies and no hazards; each
   level adds one thing; the end is the hardest. Every level sets its map/location. Short names, honest
   `intro` lines. The sim reads the level from config (start level + level index), never from the scene.
2. **Story maps** (UPDATE_2 section 2): add your game's new places as real maps with their own layouts,
   obstacles and one signature mechanic each where it fits, placed through the ladder (not all at the
   end). Put the theme/arena setting's "By level" choice first and default. Keep old maps.
3. Use the ladder API: start level from config, record each finished level.
4. Data validation tests for every level and map (reachable, fair spawns, no overlap, etc. as your game
   already does), sim tests for each new mechanic or enemy, bot soak over the whole ladder (CPUs must be
   able to play every level without getting stuck).
5. `npx tsc --noEmit` clean for your files; `npx vitest run tests/unit/<your-game>` passes; your e2e
   passes with `E2E_PORT=<port> npx playwright test tests/e2e/<your-game>.spec.ts --workers=1`
   (add a test that starts at a late level).
6. Screenshots you looked at yourself: level 1 and the last level, and each new map, saved to
   `art_src/review/u2/<your-game>/`.

## Extra by game
- **maze-mayhem**: 40 levels. Keep the hand-made mazes; add the rest (a seeded generator whose output is
  frozen into data and checked by the validator is fine; it must not feel samey: vary size, loops, tool
  placement, symmetry). Ramp: L1 small maze, no chasers. Then one slow guard, then tools one by one, the
  second guard, the drone, bigger mazes, faster chasers. Solo run keeps going level after level until
  lives run out (show "Level 12/40").
- **chaos-crew**: UPDATE_2 section 6 in full (guest size parity with the new atlas from art set A, a
  distinct dance per guest type, conga step for followers, much snappier steering). Retune line spacing,
  hit circles and guest counts for the bigger guests; keep the sim deterministic. Later ladder levels may
  add the bouncer enemy (cuts lines he walks through).
- **trigger-frenzy**: L1 = targets only (no bandits, no friendlies), ending on a timer or when all
  targets are popped; then friendlies; then bandits; then flippers, speed, more bandits.
- **bridge-brawl**: ramp brick layouts (L1 plain, wide paddles, few specials); later stone mazes, moving
  bricks, maybe the security drone that deflects balls.
- **bomb-squad**: a match is rounds; the ladder sets the arena and hazards per round. L1 an open
  arena with no hazards. New mechanics per place (UPDATE_2 table). Bots must handle every hazard.
- **action-arena**: a match is one stage; the ladder is stage + hazard level + items. L1 a plain stage,
  hazards off. Re-run the balance soak (`ARENA_FULL_MATRIX` is optional; the normal win-rate tests must
  pass) on the new stages. The existing `rooftop` may be renamed "Nakatomato Roof" if its art fits.

Report: what you built, what you ran (with results), what you could not check, decisions for
`DECISIONS.md`. Do not commit.
