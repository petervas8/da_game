# Action Arcade: build six party games, 20 heroes, one shared core

## TL;DR

- **Goal:** a polished browser party game: six minigames, 20 parody heroes, 4 local players, pads first.
- **Approach:** one shared core (input, flow, UI kit, audio), pure rule engines per game with tests, then
  scenes, then mass art and voices once the look is approved on a small slice.
- **Done means:** every box in section "Definition of done" is ticked and honestly reported.

## Needs your decision

- **Voices** — **add credit to the Gemini project (or give a key with credit)** — the current key returns
  HTTP 402 "prepayment credits depleted"; $0 spent so far, cap is 5 USD.
- **Commits** — **none made so far** — say the word and work gets committed in phases.

## Change map

| Area | Files | What changes |
|---|---|---|
| Contracts | `src/core/contracts.ts`, `src/core/rng.ts` | shared types, seeded RNG |
| Core services | `src/core/{input,settings,i18n,audio,session,ui,fx,characters,game,tournament}/` | input, flow, UI kit, audio, match base class |
| Menus | `src/scenes/` | title, menu, game select, lobby, hero select, settings, results, tournament |
| Games | `src/games/<id>/{sim,scene,data}/` | six games: pure rules + scene |
| Data | `src/data/` | heroes, strings, voices, music |
| Art | `art_src/`, `tools/`, `public/assets/` | raw AI art, pipeline, shipped sprites |
| Audio | `public/assets/audio/voice/`, `tools/tts_*.py` | generated voice clips, budget guard |
| Tests | `tests/unit/`, `tests/e2e/` | Vitest rule tests, Playwright journeys |
| Docs | root `*.md`, `ASSET_MANIFEST.json` | design, art, voice, architecture, tests |

## Steps

1. **Research and design** (done)
   - Mechanics of the four classic games verified from real footage: `docs/research/GAMEBREAK_RESEARCH.md`.
   - Design, art bible, roster, architecture and contracts written.
2. **Build the core** (running)
   - Input, settings, text: done. Audio engine, UI kit, match base class, flow: in progress.
   - Bitmap fonts and placeholder heroes so everything runs before final art.
3. **Build the six rule engines with tests and CPU players** (running, in parallel)
   - Pure TypeScript, 60 ticks per second, seeded, no rendering.
4. **Vertical slice: menus + Bomb Squad with final-quality art**
   - Art pilot: style sheet, two finished heroes, sprite pipeline (running).
   - Menu screens from mock-ups, then one full game end to end with four players.
   - **Gate:** screenshots reviewed against `ART_BIBLE.md` before any mass art.
5. **Scenes for the other five games**
   - One agent per game, on the shared kit. Each ships with screenshots and a bot match test.
6. **Mass art and voices**
   - Remaining 18 heroes, portraits, stages, game sprites, previews, logo.
   - Voice sample batch (cost check), then all lines, with a hard spend guard at 4 USD.
7. **Tournament and integration**
   - Tournament setup, heats for 2-player games, standings, podium. All Action Arena kits.
8. **QA and polish**
   - Unit tests, full Playwright journeys with four virtual pads, visual checks (greyscale and
     colour-blind sims), performance check, independent review, docs synced.

## Diagram

```mermaid
flowchart LR
  A[Contracts + docs] --> B[Core services]
  A --> C[Six rule engines]
  A --> D[Art pilot]
  B --> E[Menus]
  B --> F[Game scenes]
  C --> F
  D --> G[Mass art + voices]
  E --> H[Tournament]
  F --> H
  G --> I[QA + polish]
  H --> I
```

## Risks

| Risk | Mitigation |
|---|---|
| AI sprites drift between frames or heroes | style sheet attached to every prompt, one pipeline, contact-sheet review per hero, engine adds motion |
| Agents break each other's code in one checkout | strict file ownership, contracts file owned by the lead, pure sims testable alone |
| Voices: no API key, weak quality or cost | key asked early, sample batch first, spend guard, local Zonos3 fallback noted |
| Real controllers not available on this machine | full virtual-pad tests; real-pad status reported as unverified |
| Scope: 20 fighter kits and balance | data-driven move templates, bot-vs-bot win-rate matrix, default kit fallback |

## Verification

- `npm run check` (typecheck + unit tests), `npm run e2e`, `npm run build`.
- Playwright journeys: quick play in every game with 4 virtual pads, a full tournament, rematch, pause,
  disconnect and reconnect.
- Screenshot review per game: normal, half size, greyscale, three colour-blind sims (`tools/vision_check.py`).
- Frame-time sample in Chromium during a 4-player peak moment in each game.

## Details

### Phase status

| Phase | Status |
|---|---|
| 1 Research and design | done |
| 2 Vertical slice (core, menus, Bomb Squad, art pilot) | done; voice sample blocked (no Gemini credit) |
| 3 Classic minigames (Maze Mayhem, Bridge Brawl, Trigger Frenzy, Chaos Crew) | done: rules, scenes, e2e |
| 4 Bomb Squad | done: rules, scene, e2e |
| 5 Action Arena | done: engine, scene, 20 kits, 5 arenas, bot balance tests |
| 6 Production art and audio | done except voices: 20 heroes, all game props, backdrops, previews; music and SFX synthesised; voices blocked (no Gemini credit) |
| 7 Tournament and integration | done: tournament mode, full e2e journey |
| 8 QA and polish | polish list closed; not done: real controllers, real-GPU frame times, TV readability |
| Update 2 (ladders, touch, rules card, pop, story maps) | done; full run 2026-12-15 green |
| Update 3 (mini sprites, Chaos v2, Maze v2 skyscrapers, 3 new heroes = 23) | done |
| Arena v2 (MK-style controls, 23 full kits, Training, move list, finishers) | done; kit projectiles and props drawn; about 50 small FX keys still code shapes |

Last full check (2026-12-15): `tsc` clean, `vite build` ok, vitest 1554 passed / 1 skipped,
Playwright 83/83 (`E2E_PORT=5270 --workers=1`). Not checked by a human: real pads, real phone, real GPU,
fight feel.

The slice game is Bomb Squad (not the first classic game) because it is the best early test of four
players, grid readability, explosions and round flow. See `DECISIONS.md`.

### Definition of done

See section 14 of the brief. The final report lists each item as done, partly done or not done.
