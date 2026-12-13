import type { MazeTheme } from '../../sim/types';

/** Resurrect-64 colours only. Floors are the lightest, quietest area; walls are chunky and darker. */
export interface ThemeArt {
  floor: number;
  specks: readonly number[];
  /** Darker line between flagstones (ruins) or null. */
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
  jungle: {
    floor: 0xfdcbb0, specks: [0xfbb954, 0xfca790, 0xe6904e], seam: null, shade: 0x9e4539,
    wallTop: 0x547e64, wallLight: 0x92a984, wallFront: 0x374e4a, wallDark: 0x313638,
    deco: [0x91db69, 0x239063, 0x1ebc73], bgA: 0x313638, bgB: 0x374e4a, bgC: 0x2e222f,
    cartTint: 0x1ebc73, label: 'Jungle Camp',
  },
  ruins: {
    floor: 0xc7dcd0, specks: [0x9babb2, 0xb2ba90, 0x92a984], seam: 0x9babb2, shade: 0x625565,
    wallTop: 0x7f708a, wallLight: 0xc7dcd0, wallFront: 0x625565, wallDark: 0x3e3546,
    deco: [0xf9c22b, 0xfbff86, 0x547e64], bgA: 0x3e3546, bgB: 0x2e222f, bgC: 0x313638,
    cartTint: 0xf9c22b, label: 'Ancient Ruins',
  },
  snow: {
    floor: 0xffffff, specks: [0xc7dcd0, 0x8fd3ff, 0x9babb2], seam: null, shade: 0x4d65b4,
    wallTop: 0x8fd3ff, wallLight: 0xffffff, wallFront: 0x4d65b4, wallDark: 0x484a77,
    deco: [0xffffff, 0xc7dcd0, 0xf79617], bgA: 0x484a77, bgB: 0x323353, bgC: 0x2e222f,
    cartTint: 0xf79617, label: 'Snow Station',
  },
};
