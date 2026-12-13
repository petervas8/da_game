import type { LayoutDef } from './types';

/**
 * Brick layouts. ASCII legend (one character per 24x20 px cell):
 *
 *   .  empty
 *   a b c   colour brick (+20), three colours
 *   B  big brick (2 hits, +50)
 *   P  plank brick (+30 and one bridge step)
 *   #  stone (unbreakable)
 *   2  x2 multiplier    3  x3 multiplier    J  Jinx (multiplier back to x1)
 *   W  Wide paddle (10 s)   T  Twin ball (10 s)   X  TNT (breaks the 8 neighbours)
 *
 * Each layout lists the LEFT half (outer column first, the centre line is at the right edge of the
 * text). 11 rows = top-left quadrant, mirrored down and right by the loader. So every layout is
 * symmetric and both players get the same field.
 */
export const LAYOUTS: readonly LayoutDef[] = [
  // ---------------------------------------------------------------- Canyon Outpost
  {
    id: 'canyon_alley',
    arena: 'canyon',
    name: 'Plank Alley',
    rows: [
      '............',
      '..aaaaaaaaaa',
      '..bbPbbbPbbb',
      '..aaaaPaaaaa',
      '............',
      '............',
      '....cccccccc',
      '....cBPcBPcc',
      '....cccccccc',
      '............',
      '......2...T.',
    ],
  },
  {
    id: 'canyon_towers',
    arena: 'canyon',
    name: 'Twin Towers',
    rows: [
      '............',
      '.......####.',
      '.......abba.',
      '.......bPPb.',
      '.......cBBc.',
      '.......aPPa.',
      '.......bcPb.',
      '......TaBBa.',
      '....2.cccc..',
      '............',
      '..bb....X...',
    ],
  },
  {
    id: 'canyon_crossroads',
    arena: 'canyon',
    name: 'Crossroads',
    rows: [
      '............',
      '..aabb......',
      '...abPb.....',
      '....ccPc....',
      '.....aBBa...',
      '......bPbc..',
      '.......ccPa.',
      '........XaPb',
      '.........bcc',
      '..........2c',
      '...........J',
    ],
  },

  // ---------------------------------------------------------------- Rooftop Gap
  {
    id: 'rooftop_gap_wall',
    arena: 'rooftop',
    name: 'Gap Wall',
    rows: [
      '....#.......',
      '..aa#bbbb...',
      '..bP#cPPc...',
      '..aa#abba...',
      '..cP#bbbb...',
      '..aa#cbbc...',
      '..bP#aPPa...',
      '..cc#bbbb...',
      '............',
      '.......2....',
      '..........W.',
    ],
    bumpers: [
      { x: 456, y: 310, amp: 120, period: 420, phase: 0 },
      { x: 504, y: 310, amp: 120, period: 420, phase: 0.5 },
    ],
  },
  {
    id: 'rooftop_water_towers',
    arena: 'rooftop',
    name: 'Water Towers',
    rows: [
      '...#........',
      '...#.aaa..J.',
      '...#.bPb....',
      '...#.aaa....',
      '...#....P...',
      '...#...cBc..',
      '...#...bPb..',
      '............',
      '......aPa...',
      '.......3....',
      '....X.......',
    ],
    bumpers: [
      { x: 480, y: 250, amp: 90, period: 360, phase: 0 },
      { x: 480, y: 370, amp: 90, period: 360, phase: 0.5 },
    ],
  },
  {
    id: 'rooftop_billboard',
    arena: 'rooftop',
    name: 'Billboard',
    rows: [
      '............',
      '....aaaaaaaa',
      '....bPbbbbPb',
      '....cccccccc',
      '....cBBccBBc',
      '....aaaaaaaa',
      '............',
      '##..........',
      '...bP.....2.',
      '...bP.......',
      '...##..X....',
    ],
    bumpers: [
      { x: 456, y: 310, amp: 60, period: 300, phase: 0 },
      { x: 504, y: 310, amp: 60, period: 300, phase: 0.5 },
    ],
  },

  // ---------------------------------------------------------------- Mansion Hall
  {
    id: 'mansion_diamond',
    arena: 'mansion',
    name: 'Grand Diamond',
    rows: [
      '............',
      '...........W',
      '..........bb',
      '.........cP.',
      '........cP..',
      '.......bb...',
      '......aP....',
      '.....cb.....',
      '....bb......',
      '...ab....###',
      '..cP...2.###',
    ],
  },
  {
    id: 'mansion_chandelier',
    arena: 'mansion',
    name: 'Chandelier',
    rows: [
      '............',
      '..aaaaaaaaaa',
      '............',
      '......bbPbPb',
      '.......BBBBB',
      '........cPcP',
      '.........#..',
      '..a.......T.',
      '.aaa........',
      '.bPb....3...',
      '..b..X......',
    ],
  },
  {
    id: 'mansion_checker',
    arena: 'mansion',
    name: 'Checker Hall',
    rows: [
      '##..........',
      '#.abPbababPb',
      '..bababababa',
      '#.abPbabPbab',
      '..bababababa',
      '............',
      '....cBcBcBc.',
      '....BcPcPcB.',
      '....cBcBcBc.',
      '............',
      '##.2...3....',
    ],
  },
];

export function layoutById(id: string): LayoutDef | undefined {
  return LAYOUTS.find((l) => l.id === id);
}
