import type { ArenaId } from '../data/arenas';

/** Tile solids. */
export const T_FLOOR = 0;
export const T_HARD = 1;
export const T_SOFT = 2;
/** Sudden-death steel block (solid, indestructible). */
export const T_STEEL = 3;

/** Ground kinds (what the floor under a tile is). */
export const G_NORMAL = 0;
export const G_ICE = 1;
export const G_MUD = 2;
export const G_PAD = 3;
/** Conveyor belt (direction in `flow`), lava crack (timer in `lava`), air vent (direction in `flow`). */
export const G_BELT = 4;
export const G_LAVA = 5;
export const G_VENT = 6;

/** Flame shape bits, for picking the flame sprite. */
export const F_UP = 1;
export const F_RIGHT = 2;
export const F_DOWN = 4;
export const F_LEFT = 8;
export const F_CENTER = 16;

export type Dir = 'up' | 'down' | 'left' | 'right';
export const DIRS: readonly Dir[] = ['up', 'right', 'down', 'left'];
export const DIR_VEC: Record<Dir, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export type PowerUpKind = 'bomb' | 'range' | 'speed' | 'kick' | 'shield';
export const POWERUP_KINDS: readonly PowerUpKind[] = ['bomb', 'range', 'speed', 'kick', 'shield'];

export type Phase = 'start' | 'play' | 'end' | 'over';

export interface BombPlayer {
  /** Sim player index (== position in MatchConfig.players). */
  index: number;
  /** Centre of the hitbox, sim pixels (field origin top-left). */
  x: number;
  y: number;
  alive: boolean;
  /** Facing, for the sprite. */
  dir: Dir;
  /** Moved this tick. */
  moving: boolean;
  /** Direction of the last actual movement step (used for ice slides and early turns). */
  moveDir: Dir | null;
  /** Gliding on ice without input. */
  sliding: boolean;
  maxBombs: number;
  range: number;
  speedSteps: number;
  kick: boolean;
  /** Ticks of shield left (0 = none). */
  shield: number;
  /** A popped shield protects against just this blast until it burns out. */
  blockedBlast: number;
  activeBombs: number;
  /** Teleport pad tile index this hero just arrived on (no re-teleport until they step off). */
  padLock: number;
  /** Corner index 0..3 (TL, TR, BR, BL) for this round. */
  corner: number;
  /** Match totals. */
  wins: number;
  kos: number;
  selfKos: number;
  deaths: number;
  /** Tick (round-relative) of death, -1 while alive. */
  diedAt: number;
}

export interface Bomb {
  id: number;
  owner: number;
  /** Centre in sim pixels. Changes only while sliding. */
  x: number;
  y: number;
  /** Tile of the centre. */
  tx: number;
  ty: number;
  fuse: number;
  range: number;
  /** Direction while kicked, null when resting. */
  slide: Dir | null;
  /** Bitmask of players that overlap the bomb and may still walk off it. */
  passers: number;
  /** True once flames have shortened the fuse (chain reaction pending). */
  chained: boolean;
  padLock: number;
}

export interface BombState {
  cols: number;
  rows: number;
  tile: number;
  seed: number;
  /** Ticks since the match began. */
  tick: number;
  arena: ArenaId;
  phase: Phase;
  /** Ticks left in the current phase ('start' and 'end'). */
  phaseTicks: number;
  /** 1-based round number. */
  round: number;
  /** Ticks played in this round. */
  roundTick: number;
  /** Ticks left on the round clock (0 once sudden death or time-up). */
  timeLeft: number;
  hurry: boolean;
  suddenDeath: boolean;
  /** Whether the match uses sudden death at time-up (setting). */
  sdEnabled: boolean;
  /** Next tile index the steel block will land on (-1 if none), so the scene can show a shadow. */
  sdNext: number;
  /** Ticks until that block lands. */
  sdTimer: number;
  winsNeeded: number;
  /** Sim index of the round winner, -1 for a draw, null while undecided. */
  roundWinner: number | null;
  /** Sim index of the match winner once over. */
  matchWinner: number | null;
  /** Solid layer, index = ty * cols + tx. T_* values. */
  tiles: number[];
  /** Ground layer. G_* values. */
  ground: number[];
  /** Visible power-up per tile. */
  powerups: (PowerUpKind | null)[];
  /** Power-up hidden in a soft block (the scene must not draw it). */
  hidden: (PowerUpKind | null)[];
  /** Ticks left of a soft block crumbling (still solid while > 0). */
  burning: number[];
  /** Ticks left of flame per tile (0 = none). Lethal while > 0. */
  flame: number[];
  /** Owner (sim index) of the flame on each tile, -1 if none. */
  flameOwner: number[];
  /** Source bomb id of the latest flame on each tile (-1 if none). */
  flameId: number[];
  /** F_* bits for the flame sprite. */
  flameShape: number[];
  /** Teleport pad tile indices (empty if the arena has none). Pads pair up in order: 0<->1, 2<->3. */
  pads: number[];
  /** Direction of a conveyor belt or air vent on each tile, else null. */
  flow: (Dir | null)[];
  /** Lava crack: ticks until the next eruption (erupts at 0, then resets). -1 = not lava. */
  lava: number[];
  /** Explosive drum standing on a tile (it is also a T_SOFT tile). */
  drum: boolean[];
  /** 1-based ladder level of this round (0 when the arena setting is not "By level"). */
  level: number;
  /** Ladder level id ('' when the arena setting is not "By level"). */
  levelId: string;
  ladderTotal: number;
  players: BombPlayer[];
  bombs: Bomb[];
  nextBombId: number;
}

export interface FlameTile {
  x: number;
  y: number;
  /** F_* bits. */
  shape: number;
}

export type BombEvent =
  | { type: 'round_start'; round: number; arena: ArenaId; corners: number[]; level: number; levelId: string }
  | { type: 'round_go'; round: number }
  | { type: 'bomb_placed'; id: number; player: number; x: number; y: number }
  | { type: 'bomb_exploded'; id: number; player: number; x: number; y: number; flames: FlameTile[]; chained: boolean }
  | { type: 'chain_lit'; id: number; by: number }
  | { type: 'block_destroyed'; x: number; y: number }
  | { type: 'powerup_spawned'; x: number; y: number; kind: PowerUpKind }
  | { type: 'powerup_collected'; player: number; x: number; y: number; kind: PowerUpKind; capped: boolean }
  | { type: 'powerup_burned'; x: number; y: number; kind: PowerUpKind }
  | { type: 'player_died'; player: number; killer: number; cause: 'flame' | 'crush'; self: boolean; x: number; y: number }
  | { type: 'shield_popped'; player: number }
  | { type: 'shield_expired'; player: number }
  | { type: 'kick'; player: number; bomb: number; dir: Dir }
  | { type: 'bomb_stopped'; bomb: number; x: number; y: number }
  | { type: 'teleport'; who: 'player' | 'bomb'; id: number; fromX: number; fromY: number; toX: number; toY: number }
  | { type: 'vent_push'; bomb: number; dir: Dir; x: number; y: number }
  | { type: 'lava_erupt'; x: number; y: number }
  | { type: 'hurry_up' }
  | { type: 'sudden_death' }
  | { type: 'time_up' }
  | { type: 'sd_block'; x: number; y: number; crushed: number[] }
  | { type: 'round_end'; round: number; winner: number; wins: number[] }
  | { type: 'match_end'; winner: number };
