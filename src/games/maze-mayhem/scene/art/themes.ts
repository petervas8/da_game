import type { MazeTheme } from '../../sim/types';

/**
 * Resurrect-64 colours per building. The kit atlases are the real art; these colours drive the code
 * fallbacks (missing kit files), the code backdrop and labels.
 */
export interface ThemeArt {
  floor: number;
  specks: readonly number[];
  /** Darker line between floor slabs, or null. */
  seam: number | null;
  shade: number;
  wallTop: number;
  wallLight: number;
  wallFront: number;
  wallDark: number;
  deco: readonly number[];
  /** Backdrop behind the field. */
  bgA: number;
  bgB: number;
  bgC: number;
  cartTint: number;
  label: string;
}

export const THEME_ART: Record<MazeTheme, ThemeArt> = {
  // Story places (UPDATE_2 section 2). Parody places: our own signage, no real names or logos.
  nakatomato: {
    // Office carpet tiles, blue fabric cubicle partitions, night outside.
    floor: 0xc7dcd0, specks: [0x9babb2, 0xb2ba90, 0x8fd3ff], seam: 0x9babb2, shade: 0x484a77,
    wallTop: 0x4d65b4, wallLight: 0x8fd3ff, wallFront: 0x484a77, wallDark: 0x323353,
    deco: [0xe83b3b, 0x1ebc73, 0xf9c22b], bgA: 0x323353, bgB: 0x484a77, bgC: 0x2e222f,
    cartTint: 0xe83b3b, label: 'Nakatomato Plaza',
  },
  doomas_manor: {
    // Parquet floor, dark red wood panels with gold trim, candles.
    floor: 0xfdcbb0, specks: [0xfbb954, 0xe6904e, 0xfca790], seam: 0xe6904e, shade: 0x7a3045,
    wallTop: 0x9e4539, wallLight: 0xcd683d, wallFront: 0x6e2727, wallDark: 0x45293f,
    deco: [0xf9c22b, 0xffffff, 0xfbff86], bgA: 0x45293f, bgB: 0x2e222f, bgC: 0x6b3e75,
    cartTint: 0xc32454, label: 'Le Doomas Manor',
  },
  nostromop: {
    // Riveted deck plates, olive bulkheads with hazard stripes.
    floor: 0xc7dcd0, specks: [0x9babb2, 0x92a984, 0xb2ba90], seam: 0x92a984, shade: 0x374e4a,
    wallTop: 0x676633, wallLight: 0xa2a947, wallFront: 0x4c3e24, wallDark: 0x313638,
    deco: [0xf9c22b, 0x1ebc73, 0xe83b3b], bgA: 0x313638, bgB: 0x374e4a, bgC: 0x2e222f,
    cartTint: 0xf9c22b, label: 'Freighter Nostromop',
  },
  incontinental: {
    // Marble slabs, plum velvet walls with gold trim.
    floor: 0xffffff, specks: [0xc7dcd0, 0xeaaded, 0xc7dcd0], seam: 0xc7dcd0, shade: 0x6b3e75,
    wallTop: 0x6b3e75, wallLight: 0x905ea9, wallFront: 0x45293f, wallDark: 0x2e222f,
    deco: [0xf9c22b, 0xfbff86, 0xed8099], bgA: 0x45293f, bgB: 0x6b3e75, bgC: 0x2e222f,
    cartTint: 0xf9c22b, label: 'The Incontinental',
  },
  tropic_blunder: {
    // A fake jungle on a film set: packed dirt, hedge walls on timber frames.
    floor: 0xfdcbb0, specks: [0xfbb954, 0xe6904e, 0xb2ba90], seam: null, shade: 0x9e4539,
    wallTop: 0x547e64, wallLight: 0x92a984, wallFront: 0x374e4a, wallDark: 0x313638,
    deco: [0x1ebc73, 0xf9c22b, 0xe83b3b], bgA: 0x313638, bgB: 0x374e4a, bgC: 0x2e222f,
    cartTint: 0x1ebc73, label: 'Tropic Blunder',
  },
};
