import type { ArenaId, ArenaSetting, BrickType } from '../data/types';

export type { ArenaId, ArenaSetting, BrickType };

/** Sim player index: 0 = left paddle, 1 = right paddle. */
export type Side = 0 | 1;

export interface Brick {
  type: BrickType;
  /** Hits left. Colour, plank and special bricks have 1, big bricks 2, stone is never reduced. */
  hp: number;
  maxHp: number;
  /** Colour index (0..2) for colour bricks, 0 otherwise. */
  variant: number;
}

export interface Bumper {
  x: number;
  /** Current centre y (updated every tick). */
  y: number;
  r: number;
  baseY: number;
  amp: number;
  period: number;
  phase: number;
}

/** The security drone: a round enemy that patrols and bounces balls. Position is updated every tick. */
export interface Drone {
  x: number;
  y: number;
  r: number;
  baseX: number;
  baseY: number;
  ampX: number;
  ampY: number;
  periodX: number;
  periodY: number;
  phase: number;
}

/** A sliding band of bricks (see `MoverDef`). `timer` counts ticks since the last shift. */
export interface Mover {
  row: number;
  c0: number;
  c1: number;
  dir: 1 | -1;
  every: number;
  timer: number;
}

export interface Paddle {
  /** Centre x (fixed). */
  x: number;
  /** Centre y. */
  y: number;
  vy: number;
  w: number;
  /** Current height (grows while Wide is active). */
  h: number;
  /** Height without the Wide brick: 72 normally, 108 on gentle ladder levels. */
  baseH: number;
  /** Ticks of Wide left. */
  wideTimer: number;
  /** Ticks of dash left, and the dash cooldown. */
  dashTimer: number;
  dashCooldown: number;
  dashDir: number;
  /** Last non-zero move direction (-1 up, +1 down); dash falls back to it. */
  lastDir: number;
}

export type BallMode = 'stuck' | 'live' | 'gone';

export interface Ball {
  id: number;
  /** Side that owns the ball. Bricks it breaks and goals it scores count for this player. */
  owner: number;
  /** A Twin ball is the bonus second ball; it vanishes when it leaves play or Twin expires. */
  twin: boolean;
  mode: BallMode;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Current speed in px/s (|v|). Grows per paddle hit, resets on relaunch. */
  speed: number;
  /** Paddle hits since the last launch. */
  hits: number;
  /** stuck: ticks stuck. gone: ticks until it returns. live: unused. */
  timer: number;
  /** Anti-stall bookkeeping. */
  anchorX: number;
  anchorTick: number;
}

export interface Blast {
  col: number;
  row: number;
  owner: number;
  fuse: number;
  chain: boolean;
}

export interface PlayerState {
  steps: number;
  /** Raw block points of this level (before the multiplier). */
  blockPoints: number;
  /** Block multiplier of this level: 1, 2 or 3. */
  multiplier: number;
  goals: number;
  lostBalls: number;
  bricksBroken: number;
  planksBroken: number;
  twinTimer: number;
  paddle: Paddle;
  /** Sum of the level totals of finished levels. */
  runningTotal: number;
  /** Levels this player won with the trophy. */
  trophies: number;
}

export interface ScoreColumn {
  player: number;
  /** 500 for the trophy, 250 for leading at the safety timer, else 0. */
  trophyBonus: number;
  bonusKind: 'trophy' | 'timeout' | null;
  blockPoints: number;
  multiplier: number;
  /** blockPoints * multiplier */
  blockTotal: number;
  goals: number;
  goalPoints: number;
  lostBalls: number;
  /** Positive number that is subtracted. */
  lostPenalty: number;
  levelTotal: number;
  runningTotal: number;
}

export type LevelEndReason = 'trophy' | 'timeout' | 'timeout_tie';

export interface ScoreCard {
  level: number;
  reason: LevelEndReason;
  winner: number | null;
  /** Length of the level in ticks. */
  ticks: number;
  columns: [ScoreColumn, ScoreColumn];
}

/**
 * playing   : the rally
 * levelEnd  : short freeze after the trophy / timer, balls stop
 * card      : score card on screen; A (or a timer) goes on
 * matchEnd  : final, `over` is true
 */
export type BridgePhase = 'playing' | 'levelEnd' | 'card' | 'matchEnd';

export interface BridgeState {
  /** Ticks since the match started (all phases). */
  tick: number;
  /** Ticks since the current level started (only counts while playing). */
  levelTick: number;
  phase: BridgePhase;
  /** Ticks spent in the current phase. */
  phaseTimer: number;

  level: number;
  levels: number;
  stepsToTrophy: number;
  arena: ArenaId;
  layoutId: string;
  layoutName: string;
  /** Ladder level id (`bb_07`) and its 1-based number / the ladder length. Empty / 0 when not on the ladder. */
  ladderId: string;
  ladderNumber: number;
  ladderTotal: number;

  /** Row-major grid, cols x rows. null = empty. */
  bricks: (Brick | null)[];
  cols: number;
  rows: number;
  bumpers: Bumper[];
  drones: Drone[];
  movers: Mover[];
  players: [PlayerState, PlayerState];
  balls: Ball[];
  blasts: Blast[];

  /** Ticks until the safety timer ends the level. */
  safetyLeft: number;
  /** Card of the level that just ended (valid in levelEnd, card, matchEnd). */
  card: ScoreCard | null;
  /** Every finished level's card, oldest first. */
  history: ScoreCard[];
  /** Match winner (player index) once phase is matchEnd, or null for a draw. */
  winner: number | null;
}

export type SpecialEventKind = 'x2' | 'x3' | 'jinx' | 'wide' | 'twin';

export type BridgeEvent =
  | {
      type: 'level_start'; level: number; levels: number; arena: ArenaId; layoutId: string; name: string;
      ladderId: string; ladderNumber: number;
    }
  | { type: 'launch'; ball: number; owner: number; auto: boolean; twin: boolean; x: number; y: number }
  | {
      type: 'paddle_hit'; ball: number; owner: number; paddle: number; x: number; y: number;
      offset: number; angleDeg: number; speed: number;
    }
  | { type: 'wall_bounce'; ball: number; owner: number; x: number; y: number; wall: 'top' | 'bottom' }
  | { type: 'bumper_hit'; ball: number; owner: number; x: number; y: number; bumper: number }
  | { type: 'drone_hit'; ball: number; owner: number; x: number; y: number; drone: number }
  | { type: 'row_shift'; row: number; c0: number; c1: number; dir: 1 | -1 }
  | { type: 'ball_bounce'; a: number; b: number; x: number; y: number }
  | { type: 'brick_hit'; ball: number; owner: number; col: number; row: number; brick: BrickType; hpLeft: number }
  | {
      type: 'brick_broken'; ball: number | null; owner: number; col: number; row: number;
      brick: BrickType; points: number; viaTnt: boolean;
    }
  | { type: 'step'; player: number; steps: number; target: number; col: number; row: number }
  | { type: 'special'; player: number; kind: SpecialEventKind; col: number; row: number; multiplier?: number }
  | { type: 'special_expired'; player: number; kind: 'wide' | 'twin' }
  | { type: 'tnt_explode'; col: number; row: number; owner: number; chain: boolean }
  | { type: 'goal'; player: number; ball: number; twin: boolean; points: number; x: number; y: number }
  | { type: 'lost_ball'; player: number; ball: number; twin: boolean; points: number; x: number; y: number }
  | { type: 'ball_return'; ball: number; owner: number }
  | { type: 'twin_spawn'; ball: number; owner: number; x: number; y: number }
  | { type: 'planks_spawned'; cells: { col: number; row: number }[] }
  | { type: 'nudge'; ball: number; owner: number }
  | { type: 'dash'; player: number; dir: number }
  | { type: 'level_end'; reason: LevelEndReason; winner: number | null; ticks: number; card: ScoreCard }
  | { type: 'card_closed' }
  | { type: 'match_end'; winner: number | null; totals: [number, number] };

export interface BridgeSettings {
  levels: number;
  steps: number;
  arena: ArenaSetting;
  /** 1-based ladder level the match starts at (only used by the `by_level` arena). */
  startLevel: number;
}
