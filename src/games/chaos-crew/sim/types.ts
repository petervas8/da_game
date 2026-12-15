/**
 * Chaos Crew state and event shapes. State is plain data (numbers, strings, arrays). Scenes read it and
 * never write it. See README.md for how to draw it.
 */

export type GuestType = 'waiter' | 'granny' | 'dj' | 'flower_kid' | 'dog';
export type GuestTrait = 'normal' | 'speedy' | 'dancing';
export type PowerUpKind = 'hot_sauce' | 'syrup' | 'freeze_frame';
export type CrashKind = 'self' | 'obstacle' | 'wall' | 'line' | 'leader' | 'bouncer';
/** A floor layout. Several layouts may share one theme (look). */
export type ArenaId =
  | 'wedding_open'
  | 'wedding_hall'
  | 'rooftop_party'
  | 'street_parade'
  | 'doomas_manor'
  | 'nakatomato'
  | 'incontinental'
  | 'volcano_lair';
/** A look: floor texture, prop atlas and name. Story places are themes too (UPDATE_2 section 2). */
export type ThemeId =
  | 'wedding_hall'
  | 'rooftop_party'
  | 'street_parade'
  | 'doomas_manor'
  | 'nakatomato'
  | 'incontinental'
  | 'volcano_lair';
export type ChaosPhase = 'intro' | 'play' | 'timeup' | 'card' | 'intermission' | 'over';
export type DancerMode = 'enter' | 'wander' | 'dance' | 'leave' | 'dazed';

// ---------------------------------------------------------------------------------------------
// Arena data (static) and its runtime copy
// ---------------------------------------------------------------------------------------------

/** Back-and-forth motion between two centre points, with a pause at each end. */
export interface MotionDef {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  /** px/s while travelling. */
  speed: number;
  /** Pause at each end, seconds. */
  dwellSec: number;
  /** 0..1 offset into the cycle, so floats do not move in lockstep. */
  phase: number;
}

interface ObstacleBase {
  id: string;
  /** Sprite key the scene draws (see ART_NEEDS.md). */
  sprite: string;
  move?: MotionDef;
}
export interface CircleObstacleDef extends ObstacleBase {
  shape: 'circle';
  x: number;
  y: number;
  r: number;
}
export interface RectObstacleDef extends ObstacleBase {
  shape: 'rect';
  /** Centre. */
  x: number;
  y: number;
  w: number;
  h: number;
}
export type ObstacleDef = CircleObstacleDef | RectObstacleDef;

export interface SpawnDef {
  x: number;
  y: number;
  /** Radians, 0 = right, +y is down. */
  heading: number;
}

/** A door at the field edge: just outside the wall, `nx,ny` points into the room. */
export interface DoorDef {
  x: number;
  y: number;
  nx: number;
  ny: number;
}

/**
 * One signature mechanic per story map (UPDATE_2 section 2). Rules live in `sim/mechanics.ts`.
 *  - elevator: a group of same-type guests steps out of an elevator door now and then;
 *  - lights_out: the candles blow out for a few seconds (hide and seek), then light again;
 *  - spotlight: a moving spotlight; normal guests caught in it start dancing (+25 each).
 */
export type MechanicDef =
  | { kind: 'elevator'; doors: DoorDef[]; group: number; everySec: readonly [number, number] }
  | { kind: 'lights_out'; litSec: number; darkSec: number; fadeSec: number }
  | { kind: 'spotlight'; cx: number; cy: number; rx: number; ry: number; periodSec: number; r: number };

export interface ArenaDef {
  id: ArenaId;
  /** Look (floor, props, name). */
  theme: ThemeId;
  obstacles: ObstacleDef[];
  /** Exactly four, in player order. */
  spawns: SpawnDef[];
  mechanic?: MechanicDef;
}

export interface ThemeDef {
  id: ThemeId;
  nameKey: string;
  /** Floor texture key. */
  floorKey: string;
  /** Prop atlas key. */
  propsKey: string;
}

/** Obstacle at the current tick. Static ones never change x,y. */
export interface Obstacle {
  id: string;
  sprite: string;
  shape: 'circle' | 'rect';
  /** Centre. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Circle radius (0 for rects). */
  r: number;
  /** Half extents (0 for circles). */
  hw: number;
  hh: number;
  moving: boolean;
}

// ---------------------------------------------------------------------------------------------
// Entities
// ---------------------------------------------------------------------------------------------

export interface Follower {
  type: GuestType;
  trait: GuestTrait;
  /** Slot position on the path (collision position). */
  x: number;
  y: number;
  /** Direction the guest faces: the path tangent. */
  angle: number;
  /** Ticks since joining. Scenes lerp from (fromX, fromY) to the slot while this is < JOIN_TICKS. */
  joinAge: number;
  fromX: number;
  fromY: number;
}

export interface PathBuffer {
  x: number[];
  y: number[];
  /** Cumulative arc length at each point (monotonic). */
  s: number[];
  /** Index of the oldest live point (older entries are compacted away lazily). */
  start: number;
}

export interface LeaderStats {
  catches: number;
  crashes: number;
  bestLine: number;
  /** Crashes by kind. */
  byKind: Record<CrashKind, number>;
  /** Free dancers this leader's crashes have released. */
  freed: number;
}

export interface Leader {
  index: number;
  x: number;
  y: number;
  /** Radians. */
  heading: number;
  /** Current px/s including Hot Sauce / Syrup. */
  speed: number;
  /** 'none' | 'hot_sauce' | 'syrup'. */
  effect: 'none' | 'hot_sauce' | 'syrup';
  effectTicks: number;
  /** Counts down from 90 after a crash. > 0 means blinking and uncrashable. */
  invulnTicks: number;
  /** Steering is locked while > 0 (just bounced). */
  recoilTicks: number;
  /** Tick of the last bounce and how many bounces came in quick succession (stuck guard). */
  bounceTick: number;
  bounceChain: number;
  /** Where the current bounce chain started. A chain only counts while the leader stays near it. */
  bounceX: number;
  bounceY: number;
  /** Remembered turn side for 180-degree requests. */
  turnDir: 1 | -1;
  followers: Follower[];
  path: PathBuffer;
  /** True once the quota has been announced for this level. */
  quotaReached: boolean;
  stats: LeaderStats;
}

export interface Dancer {
  id: number;
  type: GuestType;
  trait: GuestTrait;
  x: number;
  y: number;
  /** Facing and walking direction, radians. */
  heading: number;
  speed: number;
  mode: DancerMode;
  /** Ticks until the guest walks off by itself. */
  life: number;
  /** Ticks left in 'dazed' (cannot be caught). */
  dazed: number;
  /** Scatter velocity while dazed. */
  vx: number;
  vy: number;
  /** Where a dancing guest walks to before spinning. */
  tx: number;
  ty: number;
  steerTimer: number;
  wantHeading: number;
  /** Animation clock in ticks (scene uses it for walk/dance frames). */
  anim: number;
  stuckTicks: number;
  stuckCount: number;
  anchorX: number;
  anchorY: number;
  /** True while a Freeze Frame holds it (derived each tick, for the scene). */
  frozen: boolean;
  /** > 0: a wandering guest stops and does its own dance for this many ticks. */
  groove: number;
}

/** The bouncer (late levels): walks the floor and cuts any conga line he walks through. */
export interface Bouncer {
  id: number;
  x: number;
  y: number;
  heading: number;
  /** Where he is walking to. */
  tx: number;
  ty: number;
  /** Ticks before he picks a new spot anyway. */
  retarget: number;
  /** Ticks before he can cut again. */
  cooldown: number;
  anim: number;
  /** Index of his solid body in `state.obstacles`. */
  obstacle: number;
}

export interface Pickup {
  id: number;
  kind: PowerUpKind;
  x: number;
  y: number;
  /** Ticks until it vanishes unclaimed. Blink the sprite when < 180. */
  ttl: number;
}

// ---------------------------------------------------------------------------------------------
// Level plan and score cards
// ---------------------------------------------------------------------------------------------

export interface LevelPlan {
  level: number;
  /** 1-based number on the ladder and the ladder level id. */
  ladderLevel: number;
  ladderId: string;
  arena: ArenaId;
  bonus: boolean;
  vip: GuestType;
  /** 0 when no quota applies (bonus round, or more than one player). */
  quota: number;
  hearts: number;
  /** Target number of free dancers on the floor. */
  population: number;
  /** Power-ups spawn this level. */
  powerups: boolean;
  /** Speedy and dancing guests appear this level. */
  specials: boolean;
  /** Bouncers on the floor. */
  bouncers: number;
}

export interface CardRow {
  id: 'dancers' | 'speedy' | 'dancing' | 'vip' | 'runs';
  count: number;
  points: number;
}

export interface LevelCard {
  player: number;
  level: number;
  lineLength: number;
  rows: CardRow[];
  levelTotal: number;
  runningTotal: number;
  /** Longest same-type run in the line. */
  bestRun: number;
  quota: number;
  /** Solo only: true when line < quota. */
  failed: boolean;
}

// ---------------------------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------------------------

export interface ChaosState {
  tick: number;
  phase: ChaosPhase;
  /** Ticks spent in the current phase. */
  phaseTick: number;
  /** 1-based level number and total levels in this match. */
  level: number;
  levelCount: number;
  plan: LevelPlan;
  playerCount: number;
  /** The playable rectangle. */
  field: { x: number; y: number; w: number; h: number };
  obstacles: Obstacle[];
  /** Spawn points used this level (copy of the arena's). */
  spawns: SpawnDef[];
  leaders: Leader[];
  dancers: Dancer[];
  pickups: Pickup[];
  /** Hearts at the start of the level, hearts left (whole), ticks left on the clock. */
  heartsTotal: number;
  heartsLeft: number;
  ticksLeft: number;
  /** Ticks left of Freeze Frame (free dancers stand and pose). */
  freezeTicks: number;
  /** Player who grabbed the Freeze Frame (-1 none). */
  freezeOwner: number;
  /** Ticks since this level started (intro included). Drives moving obstacles. */
  levelTick: number;
  /** Ticks into the playing part of the current level. */
  playTick: number;
  /** Cards of the level that just ended, per player (valid in 'card'/'intermission'/'over'). */
  cards: LevelCard[];
  /** Cards of every finished level, by level then player. */
  history: LevelCard[][];
  /** Running totals per player. */
  totals: number[];
  /** Whole-match counters per player (for the results screen and balance tests). */
  matchStats: { bestLine: number[]; catches: number[]; crashes: number[]; freed: number[] };
  /** Per player: pressed A on the card screen. */
  ready: boolean[];
  /** Solo run ended because the quota was missed. */
  runFailed: boolean;
  /** Arena of each level of this match. */
  arenaOrder: ArenaId[];
  /** Ladder level number (1-based) of each level of this match. */
  ladderOrder: number[];
  bouncers: Bouncer[];
  /** Lights-out maps: 1 = lit, 0 = dark (fades between). Always 1 elsewhere. */
  light: number;
  /** Spotlight maps: where the light is. Null elsewhere. */
  spotlight: { x: number; y: number; r: number } | null;
}

// ---------------------------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------------------------

export interface FreedGuest {
  type: GuestType;
  trait: GuestTrait;
  x: number;
  y: number;
}

export type ChaosEvent =
  | { type: 'level_intro'; level: number; levelCount: number; arena: ArenaId; vip: GuestType; bonus: boolean; quota: number; hearts: number }
  | { type: 'play_start'; level: number }
  | { type: 'catch'; player: number; guest: GuestType; trait: GuestTrait; x: number; y: number; lineLength: number; /** +100 / +25 teaser for the float text, 0 for plain guests. */ bonus: number; isVip: boolean; /** Length of the same-type run at the tail after this catch. */ run: number }
  | { type: 'crash'; kind: CrashKind; player: number; x: number; y: number; /** Followers lost. */ lost: number; freed: FreedGuest[]; lineLength: number; /** The other player involved (line owner / other leader), or -1. */ other: number }
  | { type: 'bounce'; player: number; x: number; y: number }
  | { type: 'invuln_end'; player: number }
  | { type: 'powerup_spawn'; id: number; kind: PowerUpKind; x: number; y: number }
  | { type: 'powerup_pickup'; player: number; kind: PowerUpKind; x: number; y: number }
  | { type: 'powerup_expire'; kind: PowerUpKind; /** Player whose effect ended, or -1 for an unclaimed pickup / freeze. */ player: number; reason: 'unclaimed' | 'effect_end' }
  | { type: 'heart_lost'; heartsLeft: number }
  | { type: 'quota_reached'; player: number; quota: number; lineLength: number }
  | { type: 'time_up'; level: number }
  | { type: 'level_end'; level: number; cards: LevelCard[]; runFailed: boolean }
  | { type: 'intermission'; nextLevel: number; arena: ArenaId; totals: number[] }
  | { type: 'match_end'; totals: number[]; runFailed: boolean }
  | { type: 'elevator'; x: number; y: number; guest: GuestType; count: number }
  | { type: 'lights'; on: boolean }
  | { type: 'spotlight_dance'; x: number; y: number; guest: GuestType };

/** Number of ticks a freshly caught guest takes to fly to its slot (scene lerp). */
export const JOIN_TICKS = 12;
