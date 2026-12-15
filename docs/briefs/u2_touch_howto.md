# Brief: touch controls + rules card (Update 2, sections 4 and 5)

Read `AGENTS.md`, then `docs/briefs/UPDATE_2.md` (all of it), then `ARCHITECTURE.md`.
You own sections **4 (rules card)** and **5 (phone and touch)**. E2E port: **5243**.

## Your files
- `src/core/input/**` (add the touch device), new `src/core/touch/**` (the HTML layer), `index.html`
  (viewport meta, CSS), `src/core/settings/index.ts` and `src/scenes/SettingsScene.ts` (two new settings),
  the rules card scene/widget (new file(s) under `src/scenes/` or `src/core/ui/`), `src/core/session/flow.ts`
  and `src/scenes/sceneKeys.ts` only for the hook that shows the card before a match,
  `src/scenes/NextUpScene.ts` (tournament: reuse the same card), each game's `def.ts` (**only** the new
  `howTo` field), `src/data/strings.ts` (new keys), your tests.
- You may adjust the `HowToItem` / `HowToCard` types in `src/core/contracts.ts`. Nothing else there.
- Another agent works at the same time on level ladders, `MatchSettingsScene`, `TournamentSetupScene`,
  `src/core/progress`, `src/core/fx/pop.ts` and the game scenes. Do not edit those.

## Done means
1. Rules card shows before the first level of every match (Quick Play + Tournament) for all 6 games,
   with real sprites as icons (look in each game's `assets.ts` / `public/assets/`). Trigger Frenzy first:
   DO hit raccoon bandits 3 times before they grab ammo, pop targets, shoot the ammo crate; DON'T hit the
   director, stunt double or cat (-100), don't waste shots (accuracy bonus). Ready ticks per player.
   Setting "Rules card: Always / First time / Off".
2. Touch: auto-detect + setting "Touch controls: Auto / On / Off", stick + A/B/X/Y + Start as an input
   device, auto-joins as P1, rotate hint in portrait, no scroll/zoom, full screen on first tap where allowed.
   Works in every menu, the lobby, character select, all 6 games and the tournament.
3. Tests: unit tests for detection logic and the virtual device; Playwright e2e with mobile emulation
   (`hasTouch`, `isMobile`, landscape ~844x390): controls appear, taps drive the menus into a match,
   setting Off hides them; e2e for the rules card (shows, ready ticks, setting Off skips it).
4. `npx tsc --noEmit` clean for your files; your unit tests and e2e pass; the existing
   `tests/e2e/smoke.spec.ts` and `tests/e2e/menus.spec.ts` still pass (fix them if your card is in the way,
   e.g. honour `?fast=1` or the setting).
5. Screenshots you looked at yourself: the Trigger Frenzy card, and a phone-size screen with the touch
   controls over a game. Save them to `art_src/review/u2/`.

Report: what you built, what you ran (with results), what you could not check (a real phone is not
available: say so), and decisions for `DECISIONS.md`.
