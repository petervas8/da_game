import type { MazeTheme } from '../sim/types';

/**
 * Furniture kits of the five Maze v2 buildings (keys from art_src/specs/maze_v2_kits.md, atlas
 * `mz2_<building>_furn`). In floor rows a piece is a lower-case slot letter, so one layout can be
 * dressed as any building: `a`..`h` are the eight 32x32 pieces, `w` `x` `y` the three 64x32 pieces
 * (two tiles side by side) and `z` the 32x64 piece (two tiles stacked). To the sim every furniture
 * tile is a wall.
 */
export interface FurnKit {
  small: readonly [string, string, string, string, string, string, string, string];
  wide: readonly [string, string, string];
  tall: string;
}

export const FURN_KITS: Record<MazeTheme, FurnKit> = {
  nakatomato: {
    small: ['copier', 'tree', 'mail', 'server', 'planter', 'gifts', 'ac_unit', 'chair'],
    wide: ['cubicle', 'sofa', 'reception'],
    tall: 'car',
  },
  doomas_manor: {
    small: ['barrel', 'cake', 'candles', 'trophy', 'stove', 'armchair', 'clock', 'trunk'],
    wide: ['piano', 'banquet', 'books'],
    tall: 'bed',
  },
  nostromop: {
    small: ['cargo', 'reactor', 'medkit', 'locker', 'fan', 'pipes', 'cat', 'seat'],
    wide: ['console', 'mess_table', 'bunk'],
    tall: 'cryo_pod',
  },
  incontinental: {
    small: ['bell_cart', 'puppy', 'speaker', 'washer', 'palm', 'safe', 'mannequin', 'armchair'],
    wide: ['coin_counter', 'bar', 'sofa'],
    tall: 'bath',
  },
  tropic_blunder: {
    small: ['camera', 'light', 'palm', 'idol', 'chair', 'drums', 'fern', 'speaker'],
    wide: ['sandbags', 'buffet', 'mixer'],
    tall: 'canoe',
  },
};

export const SMALL_SLOTS = 'abcdefgh';
export const WIDE_SLOTS = 'wxy';
export const TALL_SLOT = 'z';

export interface FurnPiece {
  /** Frame name in `mz2_<building>_furn`. */
  name: string;
  /** Footprint in tiles. */
  w: 1 | 2;
  h: 1 | 2;
}

/** The piece a slot letter stands for in a building, or null for a letter that is not a slot. */
export function furnPiece(theme: MazeTheme, letter: string): FurnPiece | null {
  const kit = FURN_KITS[theme];
  const s = SMALL_SLOTS.indexOf(letter);
  if (s >= 0) return { name: kit.small[s], w: 1, h: 1 };
  const wd = WIDE_SLOTS.indexOf(letter);
  if (wd >= 0) return { name: kit.wide[wd], w: 2, h: 1 };
  if (letter === TALL_SLOT) return { name: kit.tall, w: 1, h: 2 };
  return null;
}

/** Slot letter of a named piece in a building (throws for a name that is not in the kit). */
export function furnLetter(theme: MazeTheme, name: string): string {
  const kit = FURN_KITS[theme];
  const s = kit.small.indexOf(name as never);
  if (s >= 0) return SMALL_SLOTS[s];
  const wd = kit.wide.indexOf(name as never);
  if (wd >= 0) return WIDE_SLOTS[wd];
  if (kit.tall === name) return TALL_SLOT;
  throw new Error(`no furniture '${name}' in ${theme}`);
}

export interface PlacedPiece extends FurnPiece {
  /** Top-left tile of the footprint. */
  c: number;
  r: number;
  letter: string;
}

/**
 * Splits the furniture letters of a floor into pieces: scanning in reading order, an unclaimed
 * letter is the top-left tile of its piece. Returns the pieces and every problem found (a wide or
 * tall piece whose second tile is missing or already taken).
 */
export function layoutFurniture(rows: readonly string[], theme: MazeTheme): { pieces: PlacedPiece[]; errors: string[] } {
  const pieces: PlacedPiece[] = [];
  const errors: string[] = [];
  const taken = rows.map((row) => [...row].map(() => false));
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < rows[r].length; c++) {
      const ch = rows[r][c];
      if (ch < 'a' || ch > 'z' || taken[r][c]) continue;
      const p = furnPiece(theme, ch);
      if (!p) {
        errors.push(`'${ch}' at ${c},${r} is not a furniture slot`);
        continue;
      }
      const c2 = c + p.w - 1;
      const r2 = r + p.h - 1;
      if (rows[r2]?.[c2] !== ch || taken[r2][c2]) {
        errors.push(`${p.name} at ${c},${r} does not fit its ${p.w}x${p.h} footprint`);
        taken[r][c] = true;
        continue;
      }
      taken[r][c] = true;
      taken[r2][c2] = true;
      pieces.push({ ...p, c, r, letter: ch });
    }
  }
  return { pieces, errors };
}
