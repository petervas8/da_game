export type ArenaId =
  | 'canyon' | 'rooftop' | 'mansion'
  | 'nakatomato' | 'nostromop' | 'volcano_lair' | 'thunderdump';
/** `by_level` = the ladder picks the map and the layout (default). `random` = any layout. */
export type ArenaSetting = ArenaId | 'random' | 'by_level';
export const ARENA_IDS: readonly ArenaId[] = [
  'canyon', 'rooftop', 'mansion', 'nakatomato', 'nostromop', 'volcano_lair', 'thunderdump',
];
/** The three original arenas (they keep their own 3-layout rule). */
export const CLASSIC_ARENAS: readonly ArenaId[] = ['canyon', 'rooftop', 'mansion'];

export type BrickType =
  | 'color' | 'big' | 'plank' | 'stone'
  | 'x2' | 'x3' | 'jinx' | 'wide' | 'twin' | 'tnt';

export type SpecialKind = 'x2' | 'x3' | 'jinx' | 'wide' | 'twin' | 'tnt';

/** A moving round bumper (Rooftop Gap). Positions are screen pixels. Moves on a vertical rail. */
export interface BumperDef {
  x: number;
  /** Centre of the rail. */
  y: number;
  /** Travel is y +/- amp. */
  amp: number;
  /** Ticks for one full there-and-back. */
  period: number;
  /** 0..1 start offset within the period. */
  phase: number;
}

/**
 * A sliding band of bricks ("elevator", "convoy"). Every `every` ticks the cells of row `row`
 * between columns c0..c1 (inclusive, full 24-column grid) rotate one cell in direction `dir`
 * (+1 right, -1 left) and wrap around. Grid coordinates, not pixels.
 */
export interface MoverDef {
  row: number;
  c0: number;
  c1: number;
  dir: 1 | -1;
  every: number;
}

/**
 * The security drone: a round enemy that patrols the field and bounces every ball it meets.
 * Triangle-wave patrol (exact, no trig) around (x, y): +-ampX / +-ampY, one period in ticks per axis.
 */
export interface DroneDef {
  x: number;
  y: number;
  ampX: number;
  ampY: number;
  periodX: number;
  periodY: number;
  /** 0..1 start offset within the period. */
  phase: number;
}

export interface LayoutDef {
  id: string;
  arena: ArenaId;
  name: string;
  /**
   * ASCII for the LEFT half only, outer column first, 12 characters per row.
   * 11 rows = the top-left quadrant (the loader mirrors it down and right).
   * 22 rows = the whole left half (the loader mirrors it right only).
   */
  rows: readonly string[];
  bumpers?: readonly BumperDef[];
  /** Sliding brick bands (full-grid rows / columns). */
  movers?: readonly MoverDef[];
  /** Security drones. */
  drones?: readonly DroneDef[];
  /** Only the ladder uses it: left out of the Random pool and of its arena's fixed pool. */
  ladderOnly?: boolean;
}

/** A fully expanded layout: `cells` is `rows` strings of `cols` characters. */
export interface ExpandedLayout {
  id: string;
  arena: ArenaId;
  name: string;
  cols: number;
  rows: number;
  cells: string[];
  bumpers: BumperDef[];
  movers: MoverDef[];
  drones: DroneDef[];
}

export interface LayoutPick {
  layout: LayoutDef;
  /** Flip top-bottom (only matters for asymmetric 22-row layouts). */
  flipV: boolean;
  /** 0 = original. 1+ rotates the special brick kinds so a reused layout plays differently. */
  remix: number;
  /** Ladder level this pick belongs to (by-level matches only). */
  ladderId?: string;
  /** True when the shields start wide on this level (gentle levels). */
  wideShields?: boolean;
}
