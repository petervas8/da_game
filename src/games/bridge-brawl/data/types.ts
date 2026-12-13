export type ArenaId = 'canyon' | 'rooftop' | 'mansion';
export type ArenaSetting = ArenaId | 'random';
export const ARENA_IDS: readonly ArenaId[] = ['canyon', 'rooftop', 'mansion'];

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
}

export interface LayoutPick {
  layout: LayoutDef;
  /** Flip top-bottom (only matters for asymmetric 22-row layouts). */
  flipV: boolean;
  /** 0 = original. 1+ rotates the special brick kinds so a reused layout plays differently. */
  remix: number;
}
