import type { Difficulty, Lane } from '../data/tuning';
import type { ThemeId } from '../data/themes';
import type { WaveDef } from '../data/waves';

/** Pure data. Scenes read it, never write it. Positions are centre points in 960x540 px. */

export type ThingKind = 'disc' | 'gold' | 'critter' | 'drone' | 'friendly' | 'crate' | 'bucket' | 'hose';

/**
 * disc:     rise | up | turn | back | sink | hit
 * critter / bucket / hose: rise | up | sink | hit
 * drone:    fly | hit
 * friendly: walk | stun
 * crate:    swing | hit
 */
export type ThingPhase = 'rise' | 'up' | 'turn' | 'back' | 'sink' | 'hit' | 'fly' | 'walk' | 'stun' | 'swing';

export interface Thing {
  id: number;
  kind: ThingKind;
  /** Art variant: disc colour, critter type, friendly type; '' for the rest. */
  sub: string;
  lane: Lane;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Hit radius in px (already lane scaled). */
  r: number;
  phase: ThingPhase;
  /** Ticks spent in the current phase. */
  t: number;
  /** Ticks since it appeared. */
  age: number;
  /** Ticks left before pop-ups and rows leave. -1 = no timer. */
  life: number;
  /** Shots can hit it right now. */
  hittable: boolean;
  /** Entry / exit animation progress 0..1 for pop-ups (0 hidden, 1 fully up). */
  anim: number;
  /** Row id for discs, -1 otherwise. */
  rowId: number;
  /** Disc x offset from the row centre. */
  off: number;
  /** Id of the rail or spot it occupies ('' if none). */
  slot: string;
  /** Points a hit is worth right now (display only; sim uses the table). */
  points: number;
  /** Flipping discs: ticks facing up / showing the back. 0 = never flips. */
  flipUp: number;
  flipBack: number;
  /** Drones: total flight ticks and arc height. */
  dur: number;
  arc: number;
  x0: number;
  x1: number;
  y0: number;
  /** Crate sway phase. */
  sway: number;
  /** Tick of the last hit it took, for same-tick co-hits. */
  hitTick: number;
  /** Direction of travel for walkers, flyers and sliding rows (+1 right). */
  dir: 1 | -1;
  /** Disc showing its back (flipped = not hittable). */
  flipped: boolean;
}

export type BanditStage =
  | 'queued'   // waiting for its start time (or for its return)
  | 'sneak'    // far lane, hittable (+30 first hit, +10 second)
  | 'duck'     // hit while sneaking: hidden for a moment, still moving
  | 'hidden'   // finished its sneak hits: hidden until it pops up
  | 'pop'      // jumping onto the near counter, not hittable yet
  | 'grab'     // at the counter, 3 hits to chase off, steals when the timer ends
  | 'flee'     // chased off: animation, then done
  | 'escape'   // stole the ammo: runs away, then waits to return
  | 'done';    // chased off for good (counts for the wave)

export interface Bandit {
  id: number;
  /** Index in the wave script. */
  index: number;
  stage: BanditStage;
  lane: Lane;
  x: number;
  y: number;
  r: number;
  hittable: boolean;
  /** Ticks in the current stage. */
  t: number;
  /** Ticks since it first appeared on screen. */
  age: number;
  /** Ticks until a queued bandit starts. */
  wait: number;
  dir: 1 | -1;
  speed: number;
  slot: number;
  /** Hits taken at the counter (0..3). */
  hits: number;
  sneakHits: number;
  /** Ticks left to grab the ammo. */
  grabLeft: number;
  grabTotal: number;
  /** Reach animation progress 0..1 (grab stage). */
  reach: number;
  /** How often it came back after stealing. */
  returns: number;
  /** Co-hit snapshot (hits at the start of the tick it was last shot). */
  hitTick: number;
  hitBase: number;
  /** Frames of flinch after a hit (render hint). */
  flinch: number;
}

export interface Row {
  id: number;
  rail: string;
  lane: Lane;
  discIds: number[];
  size: number;
  /** Row centre x and slide velocity (0 for fixed rows). */
  cx: number;
  vx: number;
  minCx: number;
  maxCx: number;
  /** Players that hit a disc of this row, in order (repeats allowed). */
  hitters: number[];
  /** Discs still on the rail (not hit, not sunk). */
  open: number;
  /** Where the last disc was hit (for the FULL ROW pop-up). */
  lastX: number;
  lastY: number;
  /** True once the FULL ROW check has run. */
  checked: boolean;
  done: boolean;
}

export interface PlayerState {
  index: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Ticks of continuous digital hold (drives the key ramp). */
  ramp: number;
  precise: boolean;
  ammo: number;
  /** Ticks until the next shot is allowed. */
  cooldown: number;
  /** Ticks a remembered press stays valid. */
  buffer: number;
  /** Ticks of hose left. */
  hose: number;
  /** Ticks spent at zero ammo. */
  empty: number;
  /** Shots fired / hits landed this level (friendly hits are not hits). */
  shots: number;
  hits: number;
  friendlyHits: number;
  fullRows: number;
  critterPoints: number;
  targetPoints: number;
  /** Zero or negative. */
  penalty: number;
  /** Running total of finished levels. */
  base: number;
  /** base + this level's critter + target + penalty (accuracy bonus lands at level end). */
  score: number;
  totalShots: number;
  totalHits: number;
  totalFriendlyHits: number;
  lastShotTick: number;
}

export interface LevelCard {
  player: number;
  /** 1-based. */
  level: number;
  theme: ThemeId;
  critterPoints: number;
  targetPoints: number;
  /** Zero or negative. */
  friendlyPenalty: number;
  friendlyHits: number;
  shots: number;
  hits: number;
  /** hits / shots, 0 when no shot was fired. */
  accuracy: number;
  accuracyBonus: number;
  levelTotal: number;
  runningTotal: number;
  fullRows: number;
  medal: 'none' | 'bronze' | 'silver' | 'gold';
}

export type TriggerPhase = 'intro' | 'play' | 'clear' | 'card' | 'over';

export interface TriggerState {
  seed: number;
  tick: number;
  phase: TriggerPhase;
  /** Ticks since the phase began. */
  phaseTick: number;
  levelIndex: number;
  levelCount: number;
  /** 1-based ladder number of the first level of this match, and of the current level. */
  startLevel: number;
  ladderLevel: number;
  /** Targets popped this level and the goal of a targets-only level (0 = raccoons decide). */
  goalDone: number;
  goal: number;
  difficulty: Difficulty;
  /** Setting as chosen ('random' allowed). */
  themeSetting: string;
  /** Theme of the current level. */
  theme: ThemeId;
  /** Play ticks of the current level. */
  levelTick: number;
  /** Ticks left on the safety timer. */
  timeLeft: number;
  wave: WaveDef;
  players: PlayerState[];
  things: Thing[];
  bandits: Bandit[];
  rows: Row[];
  banditsTotal: number;
  banditsChased: number;
  /** Cards of finished levels: cards[level][player]. */
  cards: LevelCard[][];
  /** Length in play ticks of every finished level. */
  levelTicks: number[];
  /** How the current/last level ended. */
  endReason: 'cleared' | 'timeout' | null;
  /** Test switch: false = the director spawns nothing (bandit script keeps running). */
  directorOn: boolean;
  /** Next spawn tick (in level play ticks) per stream of the wave. */
  streamNext: number[];
  /** Rails and spots that are occupied right now. */
  busy: Record<string, boolean>;
  /** Drones of a burst waiting for their start tick (level play ticks). */
  pending: { at: number; side: 1 | -1 }[];
  nextId: number;
}

export type TriggerEvent =
  | { type: 'level_start'; level: number; ladderLevel: number; levelId: string; name: string; intro: string; stars: number; theme: ThemeId; bandits: number; goal: number }
  | { type: 'go'; level: number }
  | { type: 'spawn'; id: number; kind: ThingKind | 'bandit'; sub: string; lane: Lane; x: number; y: number }
  | { type: 'despawn'; id: number; kind: ThingKind | 'bandit' }
  | { type: 'shot'; player: number; x: number; y: number; hose: boolean; ammo: number }
  | { type: 'dry'; player: number; x: number; y: number }
  | { type: 'hit'; player: number; id: number; kind: ThingKind | 'bandit'; sub: string; lane: Lane; x: number; y: number; points: number; category: 'critter' | 'target' | 'none' }
  | { type: 'miss'; player: number; x: number; y: number }
  | { type: 'friendly_hit'; player: number; id: number; sub: string; x: number; y: number; penalty: number }
  | { type: 'row_complete'; player: number; rowId: number; bonus: number; x: number; y: number }
  | { type: 'bandit_enter'; id: number; from: 'left' | 'right'; returns: number }
  | { type: 'bandit_duck'; id: number; player: number; points: number; x: number; y: number }
  | { type: 'bandit_pop'; id: number; slot: number; x: number; y: number }
  | { type: 'bandit_hit'; id: number; player: number; stage: 1 | 2 | 3; points: number; x: number; y: number }
  | { type: 'bandit_chased'; id: number; player: number; players: number[]; x: number; y: number }
  | { type: 'ammo_stolen'; id: number; amounts: number[] }
  | { type: 'bandit_escape'; id: number }
  | { type: 'bandit_return'; id: number }
  | { type: 'refill'; player: number; source: 'crate' | 'bucket' | 'drip'; amount: number; ammo: number }
  | { type: 'hose_start'; player: number }
  | { type: 'hose_end'; player: number }
  | { type: 'level_end'; level: number; reason: 'cleared' | 'timeout'; cards: LevelCard[] }
  | { type: 'card_end'; level: number }
  | { type: 'match_end'; placements: { playerIndex: number; rank: number; score: number }[] };
