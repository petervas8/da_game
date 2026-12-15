# Action Arcade

A local-multiplayer party game for the browser. Up to four players on one screen. Six arcade
minigames. Twenty-three parody action heroes. Pixel art, chiptune music, controller first.

**Play it:** https://petervas8.github.io/da_game/ (updates on every push to `main`).

> Status: in development. See `IMPLEMENTATION_PLAN.md` for what is done and what is next.

## The games

| Game | Players | In one line |
|---|---|---|
| Maze Mayhem | 1-4 | Stamp every path of the maze while guards chase you. |
| Bridge Brawl | 1-2 (heats for 3-4) | Breakout duel: smash plank bricks to build your bridge to the trophy. |
| Trigger Frenzy | 1-4 | Paint-ball shooting gallery. Hit targets, spare the crew, stop the bandits. |
| Chaos Crew | 1-4 | Lead a conga line through a wedding hall. Don't crash. |
| Bomb Squad | 2-4 | Grid arena. Drop bombs, grab power-ups, be the last hero standing. |
| Action Arena | 2-4 | Platform fighter. Knockout (stocks) or Deathmatch (timed KOs). |

Play one game in **Quick Play**, or a **Party Tournament** of several games with points 10/6/3/1.

## Run it

Needs Node 22.

```bash
npm install
npm run dev
```

Open http://localhost:5173 in Chrome, Edge or Firefox. Press F11 (or the fullscreen option) for TV play.

Browsers start sound only after a click or key press. If a controller-only player hears nothing,
press any key or click once.

## Controls

Plug in up to four gamepads (Xbox, PlayStation, Switch Pro and most generic pads). Press **A** on a pad
to join. Two players can also share one keyboard.

| Button | Pad | Keyboard left (KB1) | Keyboard right (KB2) |
|---|---|---|---|
| Move | Left stick / d-pad | W A S D | Arrow keys |
| A (confirm, jump) | A / Cross | F | K or Numpad 1 |
| B (back) | B / Circle | R | O or Numpad 0 |
| X (attack, action) | X / Square | G | L or Numpad 2 |
| Y (special) | Y / Triangle | H | ; or Numpad 3 |
| L1 / R1 | LB / RB (L1 / R1) | Q / E | I / P |
| L2 / R2 (triggers) | LT / RT (L2 / R2) | Z / X | , / . |
| Start (pause) | Start / Options | Esc | Enter |

Keys can be changed in Settings > Controls. Each game shows its own controls before it starts.
L2 / R2 are only used by games that list them (Action Arena v2). On a phone, the on-screen L2 / R2 buttons appear only in those games.

## Develop

```bash
npm run dev          # dev server, http://localhost:5173
npm run typecheck    # TypeScript check
npm run test         # unit tests (Vitest)
npm run e2e          # browser tests (Playwright)
npm run build        # typecheck + production build into dist/
npm run preview      # serve dist/ on http://localhost:4173
```

URL flags for testing: `?seed=123` (fixed random seed), `?mute=1`, `?fast=1` (short intros and
countdowns), `?dev=1` (opens the developer launcher first).

Read `AGENTS.md` before changing code. It links every design doc:

- `GAME_DESIGN.md` - rules of all six games, menus, tournament
- `ARCHITECTURE.md` - code layout and shared services
- `ART_BIBLE.md` - visual rules and the asset pipeline
- `CHARACTERS.md` - the 20 heroes and their Action Arena moves
- `VOICE_BIBLE.md` - voices and voice lines
- `TEST_PLAN.md` - what is tested and how
- `DECISIONS.md` - why things are the way they are

## Assets

All game assets are static files in `public/assets/`. The game makes no network or AI calls while
you play. Art was made with AI image tools and then cleaned up, palette-matched and checked by the
tools in `tools/`. Music and sound effects are synthesised in the browser at runtime. See
`ASSET_MANIFEST.json` for where every file came from.

Voice lines are generated offline with `tools/tts_generate.py`. That tool reads an API key from `.env`
(never committed) and has a hard spending cap.

Fonts: Jersey 10, Jersey 15 and Micro 5 (SIL Open Font License). Palette: Resurrect 64 by Kerrie Lake.

## Legal note

The heroes are original parody characters. They do not use real actors' likenesses, film costumes,
logos or film dialogue. Get a human IP review before any commercial release.
