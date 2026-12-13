/**
 * Action Arcade — shared contracts.
 *
 * This file is the single source of truth for types that cross module borders.
 * It has NO imports and NO runtime dependencies besides plain constants, so pure
 * simulation code and unit tests (node environment) can import it freely.
 *
 * Rule: change this file only with the lead's approval. Add game-specific types
 * inside your own game folder instead.
 */

// ---------------------------------------------------------------------------
// Screen and time
// ---------------------------------------------------------------------------

/** Logical resolution. All gameplay and UI are authored in these pixels (x2 = 1080p). */
export const GAME_W = 960;
export const GAME_H = 540;

/** Fixed simulation rate. Every game sim advances in ticks of SIM_DT seconds. */
export const SIM_HZ = 60;
export const SIM_DT = 1 / SIM_HZ;

export const MAX_PLAYERS = 4;

// ---------------------------------------------------------------------------
// Games
// ---------------------------------------------------------------------------

export type GameId =
  | 'maze-mayhem'
  | 'bridge-brawl'
  | 'trigger-frenzy'
  | 'chaos-crew'
  | 'bomb-squad'
  | 'action-arena';

export const GAME_IDS: readonly GameId[] = [
  'maze-mayhem',
  'bridge-brawl',
  'trigger-frenzy',
  'chaos-crew',
  'bomb-squad',
  'action-arena',
];

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

/**
 * Logical buttons. Meaning is the same in every game and menu:
 *  a      confirm / jump / primary action
 *  b      back / block-dodge / secondary action
 *  x      attack / use
 *  y      special
 *  l, r   shoulder buttons (game specific, always optional)
 *  start  pause
 *  select reserved (unused in gameplay)
 *  up/down/left/right  digital directions (d-pad, keys, or stick past 0.5)
 */
export type ButtonId =
  | 'a' | 'b' | 'x' | 'y' | 'l' | 'r' | 'start' | 'select'
  | 'up' | 'down' | 'left' | 'right';

export const BUTTON_IDS: readonly ButtonId[] = [
  'a', 'b', 'x', 'y', 'l', 'r', 'start', 'select', 'up', 'down', 'left', 'right',
];

export type ButtonMap = Record<ButtonId, boolean>;

/** One player's logical input for exactly one simulation tick. */
export interface InputFrame {
  /** Move vector after dead zone, length <= 1. +x is right, +y is DOWN. */
  moveX: number;
  moveY: number;
  /** Right-stick vector after dead zone (0,0 when the device has none). */
  aimX: number;
  aimY: number;
  /** Buttons held during this tick. */
  held: ButtonMap;
  /** True only on the tick the button went down. */
  pressed: ButtonMap;
  /** True only on the tick the button went up. */
  released: ButtonMap;
}

export function emptyButtons(): ButtonMap {
  return {
    a: false, b: false, x: false, y: false, l: false, r: false,
    start: false, select: false, up: false, down: false, left: false, right: false,
  };
}

/** A fresh neutral frame (no movement, nothing held). */
export function neutralInput(): InputFrame {
  return {
    moveX: 0, moveY: 0, aimX: 0, aimY: 0,
    held: emptyButtons(), pressed: emptyButtons(), released: emptyButtons(),
  };
}

// ---------------------------------------------------------------------------
// Players
// ---------------------------------------------------------------------------

export type CharacterId = string;

/** A seat in the current session. index 0..3 is P1..P4 and never changes mid-session. */
export interface PlayerSlot {
  index: number;
  /** Input device id, or null for a CPU player. */
  deviceId: string | null;
  characterId: CharacterId;
  /** 0 = default palette, 1..3 = alternative palettes (auto-assigned on duplicate picks). */
  variant: number;
  isBot: boolean;
  /** 1 easy, 2 normal, 3 hard. */
  botLevel: 1 | 2 | 3;
  /** False while the player's controller is unplugged. */
  connected: boolean;
}

/**
 * Player identity colours (Resurrect 64). Never rely on colour alone:
 * always pair with the P-number label and the player shape.
 */
export const PLAYER_COLORS: readonly number[] = [0xe83b3b, 0x4d9be6, 0xf9c22b, 0x1ebc73];
export const PLAYER_COLORS_DARK: readonly number[] = [0x6e2727, 0x323353, 0x9e4539, 0x165a4c];
export const PLAYER_COLOR_NAMES: readonly string[] = ['Red', 'Blue', 'Yellow', 'Green'];
export const PLAYER_SHAPES: readonly ('circle' | 'diamond' | 'triangle' | 'square')[] = [
  'circle', 'diamond', 'triangle', 'square',
];
export const PLAYER_LABELS: readonly string[] = ['P1', 'P2', 'P3', 'P4'];

// ---------------------------------------------------------------------------
// Matches
// ---------------------------------------------------------------------------

export type SettingValue = string | number | boolean;

/** A data-driven match option, shown on the Match Settings screen. */
export interface SettingDef {
  id: string;
  label: string;
  choices: { value: SettingValue; label: string }[];
  default: SettingValue;
  /** One short sentence shown when the option has focus. */
  help?: string;
}

export interface MatchConfig {
  gameId: GameId;
  /** Participants of THIS match, in seat order. Sim player i == players[i]. */
  players: PlayerSlot[];
  /** Resolved settings: every SettingDef id of the game is present. */
  settings: Record<string, SettingValue>;
  /** Seed for the game's deterministic RNG. */
  seed: number;
  context: 'quickplay' | 'tournament';
  /** Optional label such as "Semi-final 1" when the match is part of a heat schedule. */
  heatLabel?: string;
}

/** Final standing of one participant. */
export interface Placement {
  /** PlayerSlot.index (0..3), NOT the position inside MatchConfig.players. */
  playerIndex: number;
  /** 1 = winner. Ties share a rank. */
  rank: number;
  /** Game-specific score used for display and tie-breaks (higher is better). */
  score: number;
  /** Optional short text for the results screen, e.g. "3 KOs" or "41 tiles". */
  detail?: string;
}

export interface MatchResult {
  gameId: GameId;
  placements: Placement[];
  durationMs: number;
  /** True when the match was quit from the pause menu. */
  aborted?: boolean;
}

export interface ControlHint {
  button: ButtonId | 'move' | 'aim';
  label: string;
}

/** Static description of a minigame, registered in src/games/registry.ts. */
export interface MinigameDef {
  id: GameId;
  title: string;
  /** Five words or fewer, shown under the title. */
  tagline: string;
  /** One or two short sentences. */
  description: string;
  /** Three to five short rule bullets shown before the match. */
  rules: string[];
  controls: ControlHint[];
  /** Simultaneous participants supported by one match. */
  minPlayers: number;
  maxPlayers: number;
  kind: 'versus' | 'co-op' | 'versus/co-op';
  settings: SettingDef[];
  /** Phaser scene key of the gameplay scene (a MatchScene subclass). */
  sceneKey: string;
  /** Texture key of the illustrated preview (480x270). */
  previewKey: string;
  /** Music track id played during the match. */
  musicKey: string;
  /** True if CPU players can fill empty seats. */
  supportsBots: boolean;
  /** Levels from gentle (no enemies) to hardest. See docs/briefs/UPDATE_2.md section 1. */
  ladder?: LadderLevel[];
  /** The rules card shown before a match. See docs/briefs/UPDATE_2.md section 4. */
  howTo?: HowToCard;
}

/** One step on a game's difficulty ladder. Pure data. */
export interface LadderLevel {
  /** Stable id, e.g. 'maze_07'. Saved progress refers to it. */
  id: string;
  /** Short display name, e.g. 'Night Shift'. */
  name: string;
  /** Location (theme / arena / set) id the level uses, e.g. 'nakatomato'. */
  location: string;
  /** 1 = gentle, no enemies or hazards. 5 = hardest. */
  stars: 1 | 2 | 3 | 4 | 5;
  /** Optional one line about what is new, shown on the level card. */
  intro?: string;
}

/** One picture-and-words line on the rules card. `icon` is a texture key (plus frame). */
export interface HowToItem {
  icon: string;
  frame?: string | number;
  text: string;
}

/** The rules card: one goal line, then what to do and what not to do. */
export interface HowToCard {
  goal: string;
  do: HowToItem[];
  dont: HowToItem[];
}

// ---------------------------------------------------------------------------
// Simulation convention
// ---------------------------------------------------------------------------

/**
 * Every game keeps its rules in a pure, deterministic simulation with no Phaser
 * imports. The scene only renders `state` and reacts to events.
 */
export interface GameSim<TState, TEvent> {
  readonly state: TState;
  /** Advance exactly one tick (SIM_DT). inputs[i] belongs to MatchConfig.players[i]. */
  step(inputs: readonly InputFrame[]): TEvent[];
  /** True once the match is decided. */
  readonly over: boolean;
  /** Final standings. Only valid once `over` is true. */
  placements(): Placement[];
}

/** A CPU player: reads the state, returns the input it wants for the next tick. */
export type BotFn<TState> = (state: TState, simPlayer: number, level: 1 | 2 | 3) => InputFrame;

// ---------------------------------------------------------------------------
// Characters (data shape only; the roster lives in src/data/characters.ts)
// ---------------------------------------------------------------------------

/** Frame names every character atlas must contain. Cell 96x96, feet at (48, 88), facing RIGHT. */
export const CHARACTER_FRAMES = [
  'idle_0', 'idle_1',
  'run_0', 'run_1', 'run_2', 'run_3',
  'jump_0', 'fall_0',
  'attack_0', 'attack_1',
  'special_0', 'special_1',
  'hurt_0', 'guard_0', 'ko_0',
  'victory_0', 'victory_1',
  'action_0',
] as const;
export type CharacterFrame = (typeof CHARACTER_FRAMES)[number];

export const CHAR_CELL = 96;
export const CHAR_FEET_X = 48;
export const CHAR_FEET_Y = 88;

/** Shared animation table: name -> frames, fps, loop. Registered once per character atlas. */
export const CHARACTER_ANIMS: Record<
  string,
  { frames: CharacterFrame[]; fps: number; loop: boolean }
> = {
  idle: { frames: ['idle_0', 'idle_1'], fps: 3, loop: true },
  run: { frames: ['run_0', 'run_1', 'run_2', 'run_3'], fps: 10, loop: true },
  jump: { frames: ['jump_0'], fps: 1, loop: false },
  fall: { frames: ['fall_0'], fps: 1, loop: false },
  attack: { frames: ['attack_0', 'attack_1'], fps: 12, loop: false },
  special: { frames: ['special_0', 'special_1'], fps: 8, loop: false },
  hurt: { frames: ['hurt_0'], fps: 1, loop: false },
  guard: { frames: ['guard_0'], fps: 1, loop: false },
  ko: { frames: ['ko_0'], fps: 1, loop: false },
  victory: { frames: ['victory_0', 'victory_1'], fps: 4, loop: true },
  action: { frames: ['action_0'], fps: 1, loop: false },
};

/** Events a character can speak on. Voice clips are grouped by these keys. */
export type VoiceEvent =
  | 'select' | 'intro' | 'attack' | 'special' | 'hurt' | 'nearmiss'
  | 'ko' | 'victory' | 'defeat' | 'pickup' | 'taunt'
  | 'laugh' | 'grunt' | 'battlecry' | 'surprise' | 'cheer';

export interface CharacterDef {
  id: CharacterId;
  name: string;
  /** Short title under the name, e.g. "Worn-out Super Cop". */
  title: string;
  /** One-line bio for the gallery. */
  bio: string;
  /** Texture atlas key (== id). Variant atlases are `${id}_v1`..`${id}_v3`. */
  atlasKey: string;
  portraitKey: string;
  iconKey: string;
  /** Main costume colour, used for UI accents. */
  accent: number;
  /** Id of the Action Arena kit in src/games/action-arena/kits. */
  arenaKitId: string;
}
