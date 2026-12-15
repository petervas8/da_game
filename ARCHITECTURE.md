# ARCHITECTURE.md

## 1. Big picture

```
                 +-------------------- Phaser scenes (render + glue) --------------------+
 devices ->  input  ->  session/flow  ->  menu scenes  ->  MatchScene (per game)  ->  results
                              |                                  |
                         tournament                      pure sim (rules)  <- unit tests, bots
                              |                                  |
                    settings / i18n / audio / ui kit / fx  (shared services)
```

- **Rules are pure.** Each game has a deterministic simulation (`GameSim` in `src/core/contracts.ts`)
  with no Phaser or browser APIs. It steps at 60 Hz with seeded randomness.
- **Scenes render.** A game scene extends `MatchScene`, feeds inputs to the sim and draws the state.
- **Services are singletons** imported from `src/core/<name>`.
- **Everything is data-driven**: heroes, kits, levels, settings, strings, voice lines, music.

## 2. Folders and ownership

| Path | What | Owner |
|---|---|---|
| `src/core/contracts.ts` | shared types and constants | lead only |
| `src/core/rng.ts` | seeded RNG | lead only |
| `src/core/input/` | devices, key maps, gamepads, virtual pads, menu input | core-input |
| `src/core/settings/` | persistent preferences | core-input |
| `src/core/i18n/`, `src/data/strings.ts` | text lookup | core-input |
| `src/core/session/` | seats, join/leave, character picks, flow between scenes, heats | core-ui |
| `src/core/ui/` | bitmap text, panels, menus, button hints, player tags and badges, transitions | core-ui |
| `src/core/fx/` | shake, flash, hit-stop, particles, float text | core-ui |
| `src/core/characters/` | `CharacterSprite`, animation registration | core-ui |
| `src/core/game/` | `MatchScene`, pause overlay, countdown, `GameModule` | core-ui |
| `src/core/tournament/` | schedule, points, standings (pure) | core-ui (later: tournament) |
| `src/core/audio/` | music and SFX synth, voice player, subtitles | core-audio |
| `src/scenes/` | Boot, Preload, Title, MainMenu, GameSelect, Lobby, CharacterSelect, MatchSettings, Results, Tournament*, Gallery, Settings, Controls, Credits | core-ui |
| `src/data/characters.ts` | the 20 `CharacterDef`s | core-ui |
| `src/data/voices.ts` | voice line table (text, clip files) | audio / voice |
| `src/games/registry.ts` | list of the six `GameModule`s | core-ui |
| `src/games/<game-id>/` | one game: `sim/`, `scene/`, `data/`, `index.ts` | that game's agent |
| `tests/unit/<area>/` | unit tests, mirrors `src` | same owner as the code |
| `tests/e2e/` | Playwright journeys | qa |
| `tools/` | Python asset tools | art / tools |
| `public/assets/` | shipped assets (written by tools only) | art / tools |

## 3. Runtime loop

- Phaser runs at display rate. `input.update()` runs once per frame (a global `prestep` hook).
- `MatchScene.update()` keeps an accumulator and calls `fixedUpdate(inputs)` 0..5 times per frame
  (one call = one `SIM_DT` tick). Then `draw(alpha, dtMs)` once.
- Hit-stop freezes the sim for N ticks but keeps drawing.

## 4. Shared service APIs

These signatures are the contract between agents. Implementations may add private members, but must
not change these shapes without the lead.

### 4.1 Input — `import { input } from '@/core/input'`

```ts
export interface InputDeviceInfo {
  id: string;                       // 'kb1', 'kb2', 'pad0'..'pad3', 'virt0'...
  kind: 'keyboard' | 'gamepad' | 'virtual';
  label: string;                    // "Keyboard (WASD)", "Xbox Controller 1"
  glyphs: 'kb1' | 'kb2' | 'xbox' | 'playstation' | 'generic';
  connected: boolean;
}
export interface MenuInput {        // true only on the frame it fires; directions auto-repeat
  up: boolean; down: boolean; left: boolean; right: boolean;
  confirm: boolean; back: boolean; x: boolean; y: boolean; start: boolean; l: boolean; r: boolean;
}
export interface InputManager {
  init(game: Phaser.Game): void;    // attach listeners once
  update(): void;                   // once per rendered frame, before scenes
  devices(): InputDeviceInfo[];
  device(id: string): InputDeviceInfo | undefined;
  /** Logical input for ONE sim tick. Presses since the last sample are latched, so no press is lost
   *  or seen twice. Unknown or disconnected device -> neutral frame. */
  sample(deviceId: string): InputFrame;
  /** Per-frame menu navigation for one device, or for every device with 'any'. */
  menu(deviceId: string | 'any'): MenuInput;
  /** Device that produced the most recent menu action (for 'any'), used to pick button glyphs. */
  lastActiveDevice(): string | null;
  /** Devices that pressed A or Start this frame. Lobby decides if they join. */
  joinPresses(): string[];
  on(event: 'connected' | 'disconnected', cb: (deviceId: string) => void): void;
  off(event: 'connected' | 'disconnected', cb: (deviceId: string) => void): void;
  /** Test / bot devices. */
  addVirtualDevice(id?: string): VirtualDevice;
  removeVirtualDevice(id: string): void;
  /** Keyboard remapping (schemes 'kb1' and 'kb2'). Values are KeyboardEvent.code strings. */
  getBindings(scheme: 'kb1' | 'kb2'): Record<ButtonId, string[]>;
  setBinding(scheme: 'kb1' | 'kb2', button: ButtonId, codes: string[]): void;
  resetBindings(): void;
  /** Vibrate if supported and enabled. Silent no-op otherwise. */
  rumble(deviceId: string, strength: number, ms: number): void;
}
export interface VirtualDevice {
  id: string;
  setButton(b: ButtonId, down: boolean): void;
  tap(b: ButtonId, frames?: number): void;      // press now, auto release after n frames (default 2)
  setMove(x: number, y: number): void;
  setAim(x: number, y: number): void;
  reset(): void;
}
```

Defaults: `kb1` = WASD move, `F` a, `G` x, `H` y, `R` b, `Q` l, `E` r, `Z` l2, `X` r2, `Escape` start, `Tab` select.
`kb2` = arrows move, `K` a, `L` x, `Semicolon` y, `O` b, `I` l, `P` r, `Comma` l2, `Period` r2, `Enter` start, `Backspace` select.
Numpad 1/2/3/0 are extra kb2 bindings for a/x/y/b. Gamepads use the standard mapping (A0 B1 X2 Y3 LB4
RB5 LT6 RT7 (triggers count from 0.35) Select8 Start9, d-pad 12-15, left stick axes 0/1, right stick 2/3) with a best-effort fallback.
Stick dead zone 0.25 (radial, rescaled). Digital direction threshold 0.5. Menu repeat: 350 ms, then 120 ms.

One physical device controls at most one seat. `window.__AA__` (dev and test builds) exposes
`input.addVirtualDevice` so Playwright can drive four players.

### 4.2 Settings — `import { settings } from '@/core/settings'`

```ts
export interface SettingsData {
  masterVolume: number; musicVolume: number; sfxVolume: number; voiceVolume: number;  // 0..1
  subtitles: boolean;
  screenShake: number;        // 0..1
  flashes: boolean;           // false = reduce flashing
  reducedMotion: boolean;
  highContrastTags: boolean;
  integerScaling: boolean;
  rumble: boolean;
  bindings: { kb1: Record<string, string[]>; kb2: Record<string, string[]> } | null;
  lastMatchSettings: Record<string, Record<string, SettingValue>>;  // by GameId
  lastCharacterByDevice: Record<string, string>;
}
settings.get<K extends keyof SettingsData>(key: K): SettingsData[K];
settings.set<K extends keyof SettingsData>(key: K, value: SettingsData[K]): void;  // saves to localStorage
settings.onChange(cb: (key: keyof SettingsData) => void): () => void;
settings.reset(): void;
```
Storage key `action-arcade.settings.v1`. Must work when `localStorage` is missing (tests, private mode).

### 4.3 Text — `import { t, registerStrings } from '@/core/i18n'`

`t('menu.quickplay')`, `t('results.wins', { name })`. Missing key returns the key. Games call
`registerStrings('bomb', {...})` from their `index.ts` and use `t('bomb.sudden_death')`.

### 4.4 Audio — `import { audio } from '@/core/audio'`

```ts
audio.init(): void;                      // create context lazily; safe before user gesture
audio.unlock(): void;                    // call on first key/button press
audio.sfx(id: string, opts?: { volume?: number; rate?: number; pan?: number }): void;
audio.registerSfx(id: string, def: SfxDef): void;      // games add their own synth recipes
audio.music(trackId: string | null, opts?: { fadeMs?: number }): void;  // null stops
audio.voice(characterId: string, event: VoiceEvent,
            opts?: { priority?: 0 | 1 | 2; playerIndex?: number; force?: boolean }): boolean;
audio.announce(key: string, opts?: { priority?: 0 | 1 | 2 }): boolean;  // 'three','two','one','go',...
audio.onSubtitle(cb: (line: { speaker: string; text: string; playerIndex?: number; ms: number } | null) => void): () => void;
audio.duckMusic(ms: number): void;
```
Music and SFX are synthesised at runtime with Web Audio (original chiptune engine, no sample files).
Voices and the announcer are static `.ogg` clips listed in `src/data/voices.ts`; a missing clip is not
an error: the subtitle still shows. Voice rules: one voice line at a time per speaker, at most two
voices overall, per-event cooldowns, priority can cut lower priority lines.

Common SFX ids (always available): `ui_move ui_confirm ui_back ui_error ui_tick join leave ready
countdown go pause step jump land dash whoosh hit_light hit_heavy block shoot explosion pickup powerup
coin bounce break freeze alarm splash ko win lose cheer drumroll`.

### 4.5 Session and flow — `import { session, flow } from '@/core/session'`

```ts
session.seats: PlayerSlot[];                       // joined players, sorted by index
session.join(deviceId: string): PlayerSlot | null; // first free seat; null if full or already joined
session.addBot(level?: 1 | 2 | 3): PlayerSlot | null;
session.leave(index: number): void;
session.setCharacter(index: number, id: CharacterId): void;  // variants auto-assigned on duplicates
session.inputFor(slot: PlayerSlot): InputFrame;    // samples the device; neutral if bot/disconnected

flow.mode: 'quickplay' | 'tournament';
flow.gameId: GameId | null;
flow.startQuickPlay(): void;        // -> GameSelect
flow.startTournament(): void;       // -> TournamentSetup
flow.chooseGame(id: GameId): void;  // -> Lobby
flow.lobbyDone(): void;             // -> CharacterSelect
flow.charactersDone(): void;        // -> MatchSettings
flow.settingsDone(settings): void;  // -> gameplay scene (or first heat)
flow.matchFinished(result: MatchResult): void;   // called by MatchScene -> Results / next heat / standings
flow.rematch(): void;               // same game, seats, heroes and settings, new seed
flow.back(): void;                  // one step back in the flow
flow.toMainMenu(): void;
```
Match flow: Main Menu -> Game Select -> Lobby -> Character Select -> Match Settings -> Gameplay ->
Results -> Rematch or Return. Rematch is one button press from Results.

**Heats.** If more players are seated than the game allows (Bridge Brawl is 2 players), `flow` runs a
heat schedule from `src/core/tournament/heats.ts` and merges the heat results into one `MatchResult`:
3 players = round robin (3 duels, everyone plays 2); 4 players = two semi-finals, a final and a
third-place duel (everyone plays 2). Rank comes from wins, then head-to-head, then points scored.

### 4.6 Match scene — `import { MatchScene } from '@/core/game/MatchScene'`

```ts
export abstract class MatchScene extends Phaser.Scene {
  protected matchConfig: MatchConfig;     // set from scene data in init()
  protected def: MinigameDef;
  protected phase: 'intro' | 'countdown' | 'playing' | 'paused' | 'finished';
  protected tick: number;                 // sim ticks played
  protected fx: Fx;                       // see 4.8
  protected abstract buildMatch(): void;                    // create sim + world, called in create()
  protected abstract fixedUpdate(inputs: InputFrame[]): void;  // one tick, only while 'playing'
  protected abstract draw(alpha: number, dtMs: number): void;  // every frame, every phase
  protected botInput(simPlayer: number, level: 1 | 2 | 3): InputFrame;  // override for CPU players
  protected finishMatch(placements: Placement[]): void;     // call once when the sim is over
  protected hitStop(ticks: number): void;
}
```
The base class owns: intro card (title + rules), "3-2-1-GO" with the announcer, pause (Start button:
Resume / Restart / Quit, shows who paused), auto-pause when a seated controller disconnects with a
clear "P2 controller disconnected - reconnect or press Start" panel, input sampling for every seat
(bots call `botInput`), the fixed-step loop, the finish banner, music start/stop, and the hand-over to
`flow.matchFinished`. Game scenes never start other scenes themselves.

`GameModule` (`src/core/game/GameModule.ts`) is what each game exports from `src/games/<id>/index.ts`
under the fixed name **`gameModule`**:

```ts
export interface GameModule {
  def: MinigameDef;
  scenes: (new () => Phaser.Scene)[];               // first one must have key def.sceneKey
  preload(scene: Phaser.Scene): void;               // queue this game's assets on scene.load
}
export const gameModule: GameModule = { def, scenes: [MyScene], preload };
```
`src/games/registry.ts` finds `gameModule` by itself (glob import) and uses a stub while a game has
none. **Nobody edits the registry.**

Note for scenes: a sim's `placements()` uses sim seat numbers (0..n-1). The scene must map them to
`matchConfig.players[i].index` before calling `finishMatch`.

### 4.7 UI kit — `import { ui } from '@/core/ui'`

```ts
ui.text(scene, x, y, text, style?: 'display' | 'title' | 'body' | 'small', opts?: { color?: number; align?: 'left'|'center'|'right'; maxWidth?: number; shadow?: boolean }): Phaser.GameObjects.BitmapText;
ui.panel(scene, x, y, w, h, opts?: { fill?: number; border?: number; cut?: number }): Phaser.GameObjects.Container;
ui.menu(scene, x, y, items: { id: string; label: string; disabled?: boolean }[], opts): MenuList;  // focus, wrap, onSelect, onBack
ui.hints(scene, hints: ControlHint[]): ButtonHints;          // bottom bar; glyphs follow last active device
ui.playerTag(scene, playerIndex: number, opts?): PlayerTag;  // head tag: P-number, colour, shape
ui.playerBadge(scene, x, y, slot: PlayerSlot, opts?): PlayerBadge;  // HUD card: icon, tag, name, value text
ui.transition(scene, toKey: string, data?: object): void;    // iris wipe; respects reduced motion
ui.toast(scene, text, ms?): void;
ui.subtitleBar(scene): void;                                 // shows audio subtitles when enabled
```
Fonts: bitmap fonts `display` (large titles), `title`, `body`, `small`, built by `tools/build_fonts.py`
into `public/assets/fonts/`.

### 4.8 FX — `this.fx` in a `MatchScene`, or `new Fx(scene)`

```ts
fx.shake(px: number, ms?: number): void;            // scaled by settings.screenShake, off in reduced motion
fx.flash(color?: number, ms?: number): void;        // removed when settings.flashes is false
fx.burst(x, y, preset: 'hit' | 'spark' | 'dust' | 'smoke' | 'explosion' | 'confetti' | 'sparkle' | 'splash' | 'debris', opts?: { tint?: number; count?: number; angle?: number }): void;
fx.floatText(x, y, text: string, color?: number): void;   // "+100" style pop
fx.squash(obj, sx: number, sy: number, ms?: number): void;  // squash and stretch then ease back
fx.ring(x, y, color: number, radius: number, ms?: number): void;   // expanding ring
```

### 4.9 Characters — `import { CharacterSprite } from '@/core/characters'`

```ts
new CharacterSprite(scene, slotOrCharacter: PlayerSlot | { characterId: string; variant?: number },
                    opts?: { tag?: boolean; shadow?: boolean; ring?: boolean });
sprite.setPos(x, y);            // feet position, whole pixels
sprite.setFacing(dir: 1 | -1);
sprite.play(anim: keyof typeof CHARACTER_ANIMS, restart?: boolean);
sprite.hitFlash(); sprite.setGhost(alpha); sprite.setDepthByY();
```
It draws the ground shadow, player ring and head tag, and applies the idle bob. Every game uses it so
heroes look and move the same everywhere.

### 4.10 Optional assets — `import { hasAsset, loadImageIfPresent, ... } from '@/core/assets'`

```ts
hasAsset(path: string): boolean;                 // path relative to public/assets/
assetUrl(path: string): string;
listAssets(prefix: string): string[];
loadImageIfPresent(scene, key, path): boolean;
loadSheetIfPresent(scene, key, path, frameWidth, frameHeight): boolean;
loadAtlasIfPresent(scene, key, pngPath, jsonPath?): boolean;
```
Art arrives in batches. The list of shipped files comes from a Vite virtual module
(`virtual:asset-index`), so code never requests a file that is not there. Pattern for every game:

1. `src/games/<id>/assets.ts` lists every texture key with its file path and size.
2. `preload` queues the files that exist.
3. On scene start, any key that is still missing gets a **code-drawn texture** (palette colours, ink
   outline, whole pixels) from `ui`'s pixel-texture helpers.
4. `ART_STATUS.md` in the game folder says, per key: `final-code` (code-drawn on purpose: flat
   floors, flames, bricks, crosshairs, HUD pieces), `final-art` (shipped file) or `awaiting-art`.

## 5. A game folder

```
src/games/bomb-squad/
  index.ts            exports `bombSquad: GameModule`
  sim/                pure rules: state.ts, step.ts, bot.ts, levels or arenas data
  scene/              BombSquadScene (extends MatchScene), view helpers
  data/               maps, tuning tables, strings
tests/unit/bomb-squad/*.test.ts
```

Sim rules:
- `createXSim(config: { players: number; settings: Record<string, SettingValue>; seed: number }): GameSim<State, Event>`
- No `characterId` in games 1-5. Action Arena receives kit ids per player.
- Events are plain objects (`{ type: 'explode', x, y, ... }`) that the scene maps to FX, SFX and voices.
- State is plain data (numbers, arrays). Scenes may read it but never write it.

## 6. Tournament (pure logic in `src/core/tournament/`)

- Setup: games on/off, order random or manual, length (number of games).
- Each game yields placements. Points per game: **1st 10, 2nd 6, 3rd 3, 4th 1**. Ties share the higher
  value. 2-player-only games use heats (4.5) so every player plays the same number of duels.
- Standings after every game, final podium at the end. Tie-break: more 1st places, then more 2nd
  places, then the result of the last game.

## 7. Rendering

- Phaser config: 960x540, `pixelArt: true`, `roundPixels: true`, WebGL with canvas fallback.
- The canvas is scaled by CSS. With "Integer scaling" on, the factor is floored to a whole number.
- Texture atlases for heroes and per-game sprites. Bitmap fonts for all text.
- Depth convention inside a match: 0-9 background, 10-19 floor/play surface, 20-59 world objects
  (y-sorted), 60-69 FX, 70-79 player tags, 80-89 HUD, 90+ overlays.

## 8. Testing hooks

- `window.__AA__` (always present; cheap): `{ input, session, flow, settings, audio, game, scene(): string }`.
- URL flags: `?seed=123` fixes seeds, `?mute=1` mutes audio, `?fast=1` shortens intros and countdowns,
  `?scene=<key>` is not supported on purpose (tests drive the real flow).
- Unit tests run sims for thousands of ticks with scripted or bot inputs.
- Playwright drives virtual devices through `window.__AA__.input.addVirtualDevice()`.
