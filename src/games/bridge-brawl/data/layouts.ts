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

  // ================================================================ Update 2: ladder layouts
  // Ladder-only layouts (not in any arena's pool) and the story maps' own layouts.

  // L1: a plain wall. Colours and planks only: no specials, no stone, nothing that moves.
  {
    id: 'bb_plain',
    arena: 'canyon',
    name: 'Plank Practice',
    ladderOnly: true,
    rows: [
      '............',
      '..aaaaaaaaaa',
      '..bbPbbbPbbb',
      '..aaaaPaaaaa',
      '............',
      '............',
      '....cccccccc',
      '....ccPccPcc',
      '....cccccccc',
      '............',
      '............',
    ],
  },
  // L2: the plain wall again, now with big bricks (two hits). Still no specials.
  {
    id: 'bb_mansion_big',
    arena: 'mansion',
    name: 'Marble Hall',
    ladderOnly: true,
    rows: [
      '............',
      '..aabbaabbaa',
      '..bbPBbbPBbb',
      '..aaaaPaaaaa',
      '............',
      '............',
      '....cccccccc',
      '....cBPcBPcc',
      '....cccccccc',
      '............',
      '............',
    ],
  },
  // L3: first multiplier bricks (x2 and x3) on a rooftop. Still no stone, no bumpers.
  {
    id: 'bb_rooftop_mult',
    arena: 'rooftop',
    name: 'Roof Garden',
    ladderOnly: true,
    rows: [
      '............',
      '..aabbaabbaa',
      '..bbPBbbPBbb',
      '..aaaaPaaaaa',
      '............',
      '......2.....',
      '....cccccccc',
      '....cBPcBPcc',
      '....cccccccc',
      '............',
      '..3.........',
    ],
  },

  // L6: first stone (a few single blocks) and the Wide shield brick.
  {
    id: 'bb_mansion_stone',
    arena: 'mansion',
    name: 'Stone Parlour',
    ladderOnly: true,
    rows: [
      '............',
      '..aabbaabbaa',
      '..bPbb#bPbbb',
      '..aabbaabbaa',
      '............',
      '....#...W...',
      '....bbPbbbbb',
      '....cc#ccPcc',
      '....bbPbbbbb',
      '............',
      '..2.....T...',
    ],
  },
  // L8: stone pillars and two bumpers sliding on rails in the middle.
  {
    id: 'bb_rooftop_rails',
    arena: 'rooftop',
    name: 'Rail Yard',
    ladderOnly: true,
    rows: [
      '....#.......',
      '..aab#bbbb..',
      '..bPb#cPPc..',
      '..aab#abba..',
      '..cPb#bbbb..',
      '..aab#cbbc..',
      '..bPb#aPPa..',
      '..ccb#bbbb..',
      '............',
      '.......2....',
      '..........J.',
    ],
    bumpers: [
      { x: 456, y: 310, amp: 110, period: 400, phase: 0 },
      { x: 504, y: 310, amp: 110, period: 400, phase: 0.5 },
    ],
  },

  // ---------------------------------------------------------------- Nakatomato Plaza
  // L4: two tower roofs with a wide gap. Glass panes are big bricks (two hits). Shields go normal size.
  {
    id: 'nakatomato_roofs',
    arena: 'nakatomato',
    name: 'Tower Gap',
    rows: [
      '............',
      '..cccccc....',
      '..bBbbBP....',
      '..aaPaaa....',
      '..bBbbBb....',
      '..aaaaPa....',
      '..bBbbBb...3',
      '..aaPaaa....',
      '..bbbbbb....',
      '..ccPccc..2.',
      '............',
    ],
  },
  // L9: the elevator. Two bands of bricks ride up and down the shaft between the towers.
  {
    id: 'nakatomato_elevator',
    arena: 'nakatomato',
    name: 'Elevator Shaft',
    rows: [
      '............',
      '..aaaaa.....',
      '..bBPbb.....',
      '..aaaaa.....',
      '..bBbbb.Pc.c',
      '..aaaaa.....',
      '..bbPbb.c.Pc',
      '..bBPbb.....',
      '..aaaaa.....',
      '..ccPcc.....',
      '............',
    ],
    movers: [
      { row: 4, c0: 8, c1: 15, dir: 1, every: 48 },
      { row: 6, c0: 8, c1: 15, dir: -1, every: 48 },
      { row: 15, c0: 8, c1: 15, dir: 1, every: 48 },
      { row: 17, c0: 8, c1: 15, dir: -1, every: 48 },
    ],
  },

  // ---------------------------------------------------------------- Freighter Nostromop
  // L7: the airlock gangway. Two stone rails make a lane of planks. Jinx bricks appear.
  {
    id: 'nostromop_gangway',
    arena: 'nostromop',
    name: 'Airlock Gangway',
    rows: [
      '............',
      '............',
      '..bbPbbPbbbb',
      '..cccccccccc',
      '...####.###.',
      '..PbPbPbJbbP',
      '...####.###.',
      '..cccccccccc',
      '..bbPbbPbbbb',
      '............',
      '............',
    ],
  },
  // L10: vents (bumpers) between stone walls: a short stone maze.
  {
    id: 'nostromop_vents',
    arena: 'nostromop',
    name: 'Vent Maze',
    rows: [
      '............',
      '..aaaaaa#...',
      '..bPbbbb#...',
      '..aabbPa#...',
      '..####......',
      '..cPcc..bb..',
      '.....##.bP..',
      '..bbPb#.....',
      '..bbbb#.aa..',
      '..cc.PX.aP..',
      '............',
    ],
    bumpers: [
      { x: 456, y: 310, amp: 100, period: 360, phase: 0 },
      { x: 504, y: 310, amp: 100, period: 360, phase: 0.5 },
    ],
  },

  // ---------------------------------------------------------------- Thunderdump Scrapyard
  // L10: wrecks and oil drums. Drums are TNT: one hit sets off a chain.
  {
    id: 'thunderdump_drums',
    arena: 'thunderdump',
    name: 'Oil Drum Alley',
    rows: [
      '............',
      '..bbBb..cc..',
      '..bXbb..cP..',
      '..bbPb..cc..',
      '......#.....',
      '..aaaa..bBb.',
      '..aXaP..bXb.',
      '..aaaa..bPb.',
      '......#.....',
      '..cc..cccc..',
      '..PX..cPcX..',
    ],
  },
  // L11: the convoy. Trucks slide along two lanes while tyre walls (stone) and drums sit between.
  {
    id: 'thunderdump_convoy',
    arena: 'thunderdump',
    name: 'War Rig Convoy',
    rows: [
      '............',
      '..cccccccPcc',
      '............',
      '..aaaa...aaa',
      '............',
      '...##..XP...',
      '............',
      '..bbPb..bbbb',
      '............',
      '..##..cPc...',
      '............',
    ],
    movers: [
      { row: 3, c0: 2, c1: 21, dir: 1, every: 30 },
      { row: 7, c0: 2, c1: 21, dir: -1, every: 30 },
      { row: 14, c0: 2, c1: 21, dir: 1, every: 30 },
      { row: 18, c0: 2, c1: 21, dir: -1, every: 30 },
    ],
  },

  // ---------------------------------------------------------------- Dr. Nope's Volcano Lair
  // L11: an open lair with lava rocks and one security drone that bounces every ball.
  {
    id: 'volcano_drone',
    arena: 'volcano_lair',
    name: 'Laser Floor',
    rows: [
      '............',
      '..aaaaaaaa..',
      '..bbPbbPbb..',
      '..cccccccc..',
      '............',
      '....#...#...',
      '....aPaaPa..',
      '....bbbbbb..',
      '............',
      '..2.......T.',
      '............',
    ],
    drones: [{ x: 480, y: 310, ampX: 200, ampY: 140, periodX: 420, periodY: 300, phase: 0 }],
  },
  // L12: the finale. Drone, sliding bands, lava rocks and drums all at once.
  {
    id: 'volcano_core',
    arena: 'volcano_lair',
    name: 'Reactor Core',
    rows: [
      '............',
      '..aa#bb#aa..',
      '..bPbPbbPb..',
      '..ccccXccc..',
      '............',
      '..aaa..aaaa.',
      '............',
      '..#bPb..bP#.',
      '..bbXb..bbb.',
      '............',
      '..3...J.T...',
    ],
    movers: [
      { row: 5, c0: 2, c1: 21, dir: 1, every: 36 },
      { row: 16, c0: 2, c1: 21, dir: -1, every: 36 },
    ],
    drones: [{ x: 480, y: 310, ampX: 220, ampY: 150, periodX: 360, periodY: 252, phase: 0.25 }],
  },
];

export function layoutById(id: string): LayoutDef | undefined {
  return LAYOUTS.find((l) => l.id === id);
}
