import type { Placement } from '@/core/contracts';
import type { Difficulty } from '../data/tuning';

/** The five buildings of Maze v2 (UPDATE_3 section C, parody places), in ladder order. */
export type MazeTheme = 'nakatomato' | 'doomas_manor' | 'nostromop' | 'incontinental' | 'tropic_blunder';
export type Dir = 'up' | 'down' | 'left' | 'right';
/** `secret` = bookcase door: heroes walk through it, guards treat it as wall, it is never stamped. */
export type TileKind = 'wall' | 'path' | 'pen' | 'exit' | 'secret';

export interface Tile {
  c: number;
  r: number;
}

/** A parsed maze. `tiles` and `penOwner` are row-major, index = r * cols + c. */
export interface MazeGrid {
  id: string;
  name: string;
  theme: MazeTheme;
  tier: number;
  cols: number;
  rows: number;
  tiles: TileKind[];
  /** Player index (0..3) for pen tiles, -1 elsewhere. */
  penOwner: number[];
  /** pens[i] = pen of player i (all four exist in every map; unused pens are drawn closed). */
  pens: Tile[];
  /** The path tile right outside each pen. */
  penMouths: Tile[];
  exit: Tile;
  /** Path tile next to the exit. */
  exitMouth: Tile;
  chaserSpawn: Tile;
  boxes: Tile[];
  horns: Tile[];
  carts: Tile[];
  crates: Tile[];
  /**
   * Signature tiles (row-major, one entry per tile). `ventPair[i]` = tile index of the partner vent,
   * -1 elsewhere. `slow[i]` = slime (everyone on foot walks slower). `safe[i]` = gold coin floor
   * (heroes standing on it cannot be hunted or caught).
   */
  ventPair: number[];
  slow: boolean[];
  safe: boolean[];
  /** Vent tiles in reading order: vents[0] <-> vents[1], vents[2] <-> vents[3] ... */
  vents: Tile[];
  /** Bookcase doors (`secret` tiles). */
  secrets: Tile[];
  /** Tropic Blunder smoke machines (walkable floor foggers), in reading order. */
  smokers: Tile[];
  /** Per tile: index of the smoke machine whose cloud covers it, -1 for none. */
  smokeZone: number[];
  /**
   * Look only (the sim never reads these). `furn[i]` = furniture slot letter on a wall tile ('' for
   * none or a plain wall), see data/furniture.ts. `door[i]` = doorway decor on a path tile.
   */
  furn: string[];
  door: boolean[];
}

export interface HeroState {
  /** Sim player index (== position in MatchConfig.players). */
  index: number;
  /** Centre position in field pixels (field origin is the top-left of tile 0,0). */
  x: number;
  y: number;
  /** Facing. Kept while standing still. */
  dir: Dir;
  moving: boolean;
  /** Buffered turn and ticks left on it. */
  bufDir: Dir | null;
  bufTicks: number;
  /** active: playing. caught: waiting in the pen. out: walked out of the exit. */
  status: 'active' | 'caught' | 'out';
  waitTicks: number;
  /** Invulnerable after leaving the pen (draw blinking). */
  graceTicks: number;
  /** Cardboard box disguise ticks left (0 = none). */
  disguiseTicks: number;
  /** Bitmask of chaser indices already counted as fooled during this disguise. */
  fooledMask: number;
  hasHorn: boolean;
  /** True while standing on the own pen tile (safe from everything). */
  inPen: boolean;
  pushCooldown: number;
  /** Crate id the hero last bumped without success (so 'crateBlocked' fires once per bump). */
  blockedCrate: number;
  /** Vent tile the hero just came out of (-1 none). Must step off it before a vent works again. */
  ventLock: number;
  /** Standing on gold coin floor: cannot be hunted or caught. */
  safe: boolean;
  /** Standing in live smoke: cannot be hunted, but a guard that bumps into the hero still catches. */
  hidden: boolean;
  // --- This level ---
  tracks: number;
  fooled: number;
  lured: number;
  scared: number;
  captures: number;
  exited: boolean;
  exitBonus: number;
  // --- Whole match ---
  total: number;
  totalTracks: number;
  totalCaptures: number;
}

export type ChaserId = 'bulldog' | 'ambusher' | 'hawkeye';
export type ChaserMode =
  | 'waiting' // not released yet, sits at the spawn
  | 'chase'
  | 'patrol' // taking a break, no target, or sent away from a pen mouth
  | 'lured' // walking to a donut cart
  | 'eating'
  | 'scared'
  | 'hover' // drone only: standing still in the air
  | 'sweep'; // drone only: straight flight to its target point

export interface ChaserState {
  index: number;
  id: ChaserId;
  kind: 'ground' | 'air';
  x: number;
  y: number;
  /** Ground: direction of travel (null = standing). Air: rough heading for the sprite. */
  dir: Dir | null;
  mode: ChaserMode;
  /** Ticks left in the current timed mode (release wait, patrol, eating, scared, hover, sweep). */
  modeTicks: number;
  /** Hero being hunted, -1 for none. Show its tag/icon over the chaser. */
  targetPlayer: number;
  /** Tile the chaser is heading for (ground), or tile under the drone's aim point. */
  targetTile: Tile | null;
  /** Drone only: exact aim point of the current sweep in px. */
  aimX: number;
  aimY: number;
  /** Cart index while lured/eating, else -1. */
  cartIndex: number;
  /** Hero who triggered the lure or scare (for scoring), else -1. */
  causedBy: number;
  /** Ticks spent near an occupied pen mouth (anti-camping leash). */
  penTicks: number;
  /** Set when the next decision may reverse (after a mode change). */
  mayReverse: boolean;
  /** Patrol destination. */
  patrolTile: Tile | null;
  /** Ticks spent walking while lured. */
  lureWalkTicks: number;
  /** Ground guards: ticks hunted since the last break. */
  huntTicks: number;
}

export interface CrateState {
  id: number;
  c: number;
  r: number;
  /** Previous tile and slide ticks left, for drawing a short slide. */
  fromC: number;
  fromR: number;
  slideTicks: number;
}

export interface PickupState {
  id: number;
  kind: 'box' | 'horn';
  c: number;
  r: number;
  present: boolean;
  respawnTicks: number;
}

export interface CartState {
  id: number;
  c: number;
  r: number;
  full: boolean;
  refillTicks: number;
}

export interface ScoreCard {
  player: number;
  tracks: number;
  trackPoints: number;
  fooled: number;
  fooledPoints: number;
  lured: number;
  luredPoints: number;
  scared: number;
  scaredPoints: number;
  captures: number;
  cantCatchBonus: number;
  exitBonus: number;
  levelTotal: number;
  /** Running total after this level. */
  total: number;
}

export type LevelEndReason = 'exit' | 'gateTimer' | 'outOfLives';

export interface MazeState {
  mode: 'solo' | 'versus';
  difficulty: Difficulty;
  phase: 'ready' | 'play' | 'intermission' | 'over';
  /** Ticks left in 'ready' or 'intermission'. */
  phaseTicks: number;
  /** Ticks since the match started / since this level started (play only). */
  tick: number;
  levelTick: number;
  /** 0-based level number and the planned level count. */
  level: number;
  levelCount: number;
  /** Ladder level id ('maze_12') and its 1-based number on the ladder; null / 0 for test mazes. */
  levelId: string | null;
  ladderNo: number;
  /** Ladder length (40), 0 for test mazes. HUD: "LEVEL 12/40". */
  ladderTotal: number;
  maze: MazeGrid;
  /** Stamp owner per tile (-1 = none), row-major. */
  stamps: number[];
  /** Path tiles that still need a stamp (tiles under crates do not count). */
  tilesLeft: number;
  tilesTotal: number;
  heroes: HeroState[];
  chasers: ChaserState[];
  crates: CrateState[];
  pickups: PickupState[];
  carts: CartState[];
  /** Per smoke machine of the maze: fogging right now. */
  smokeOn: boolean[];
  gateOpen: boolean;
  /** Versus: ticks until the level ends after the gate opened (-1 = not counting). */
  gateTicks: number;
  /** Solo lives left; null in versus. */
  lives: number | null;
  /** Current per-tick chaser speeds (px/tick), for display and bots. */
  guardSpeed: number;
  droneSpeed: number;
  /** Score cards of the level that just ended (shown during intermission). */
  lastCards: ScoreCard[] | null;
  lastReason: LevelEndReason | null;
  /** Every finished level's cards. */
  history: ScoreCard[][];
}

export type MazeEvent =
  | { type: 'levelStart'; level: number; mazeId: string; theme: MazeTheme }
  | { type: 'go' }
  /** A smoke machine starts or stops fogging. */
  | { type: 'smoke'; machine: number; on: boolean }
  /** A hero crawled into a vent and popped out of its partner. */
  | { type: 'vent'; player: number; fromC: number; fromR: number; toC: number; toR: number }
  | { type: 'stamp'; player: number; c: number; r: number; tilesLeft: number }
  | { type: 'release'; chaser: number }
  | { type: 'capture'; player: number; chaser: number; x: number; y: number; livesLeft: number | null }
  | { type: 'penRelease'; player: number }
  | { type: 'pickup'; player: number; kind: 'box' | 'horn'; pickup: number; c: number; r: number }
  | { type: 'pickupRespawn'; pickup: number; kind: 'box' | 'horn' }
  | { type: 'disguiseEnd'; player: number }
  | { type: 'fooled'; player: number; chaser: number }
  | { type: 'lureSpill'; player: number; cart: number; c: number; r: number }
  | { type: 'lured'; player: number; chaser: number; cart: number }
  | { type: 'eatStart'; chaser: number; cart: number }
  | { type: 'eatEnd'; chaser: number }
  | { type: 'cartRefill'; cart: number }
  | { type: 'scared'; player: number; chaser: number }
  | { type: 'scareEnd'; chaser: number }
  | { type: 'patrol'; chaser: number }
  /** A roaming ground guard noticed a hero and starts hunting it (show a "!" over the guard). */
  | { type: 'spotted'; chaser: number; player: number }
  | {
      type: 'cratePush';
      player: number;
      crate: number;
      fromC: number;
      fromR: number;
      toC: number;
      toR: number;
    }
  | {
      type: 'crateBlocked';
      player: number;
      crate: number;
      reason: 'wall' | 'crate' | 'occupied' | 'item' | 'wouldSplit' | 'gateOpen';
    }
  | { type: 'gateOpen'; c: number; r: number }
  | { type: 'gateCountdown'; secondsLeft: number }
  | { type: 'exit'; player: number; bonus: number }
  | {
      type: 'levelEnd';
      level: number;
      reason: LevelEndReason;
      cards: ScoreCard[];
      /** Sim players with the most tracks this level (versus winner rule). */
      mostTracks: number[];
      lastLevel: boolean;
    }
  | { type: 'matchEnd'; placements: Placement[] };
