/**
 * Bomb Squad arenas as ASCII maps (15 x 11). Legend:
 *   #  hard wall (border and pillars)          .  floor, may get a soft block
 *   ,  floor that never gets a soft block      P  spawn corner (never gets a soft block)
 *   T  teleport pad (exactly two per map)      ~  ice floor (may get a soft block)
 *   m  mud floor (may get a soft block)
 *   =  oil slick: slippery like ice, but never gets a soft block (so it always shows)
 *   t  second pair of teleport pads (elevators): pads pair up in order, T T then t t
 *   > v < ^  conveyor belt: carries heroes that way (never gets a soft block: the lane stays open)
 *   L  lava crack: erupts on a timer, with a warning glow first
 *   1 2 3 4  air vent facing up / right / down / left: shoves a resting bomb along
 *   O  explosive oil drum: breaks like a soft block, then blasts (never hides a power-up)
 *
 * Soft blocks and power-ups are rolled per round with 4-fold mirror symmetry, so every corner faces
 * the same layout. Keep maps symmetric too (pads may be point-symmetric).
 */
export type ArenaId =
  | 'bunker' | 'server_farm' | 'ice_station' | 'jungle_camp'
  | 'nakatomato' | 'nostromop' | 'thunderdump' | 'volcano_lair';

/** Old arenas first, then the story places (UPDATE_2 section 2). */
export const ARENA_IDS: readonly ArenaId[] = [
  'bunker', 'server_farm', 'ice_station', 'jungle_camp', 'nakatomato', 'nostromop', 'thunderdump', 'volcano_lair',
];

export interface ArenaDef {
  id: ArenaId;
  name: string;
  map: readonly string[];
}

export const ARENAS: Record<ArenaId, ArenaDef> = {
  bunker: {
    id: 'bunker',
    name: 'Bunker',
    map: [
      '###############',
      '#P,.........,P#',
      '#,#.#.#.#.#.#,#',
      '#.............#',
      '#.#.#.#.#.#.#.#',
      '#.............#',
      '#.#.#.#.#.#.#.#',
      '#.............#',
      '#,#.#.#.#.#.#,#',
      '#P,.........,P#',
      '###############',
    ],
  },
  server_farm: {
    id: 'server_farm',
    name: 'Server Farm',
    map: [
      '###############',
      '#P,.........,P#',
      '#,#.#.#.#.#.#,#',
      '#....,T,......#',
      '#.#.#.#.#.#.#.#',
      '#.....###.....#',
      '#.#.#.#.#.#.#.#',
      '#......,T,....#',
      '#,#.#.#.#.#.#,#',
      '#P,.........,P#',
      '###############',
    ],
  },
  ice_station: {
    id: 'ice_station',
    name: 'Ice Station',
    map: [
      '###############',
      '#P,.........,P#',
      '#,#.#~#.#~#.#,#',
      '#...~~~.~~~...#',
      '#.#.#~#.#~#.#.#',
      '#.~~~~.,.~~~~.#',
      '#.#.#~#.#~#.#.#',
      '#...~~~.~~~...#',
      '#,#.#~#.#~#.#,#',
      '#P,.........,P#',
      '###############',
    ],
  },
  jungle_camp: {
    id: 'jungle_camp',
    name: 'Jungle Camp',
    map: [
      '###############',
      '#P,....m....,P#',
      '#,#.#..m..#.#,#',
      '#....mm.mm....#',
      '#.#...#.#...#.#',
      '#mmm...,...mmm#',
      '#.#...#.#...#.#',
      '#....mm.mm....#',
      '#,#.#..m..#.#,#',
      '#P,....m....,P#',
      '###############',
    ],
  },
  // Nakatomato Plaza: two lift shafts. Heroes and bombs ride between the matching stops.
  nakatomato: {
    id: 'nakatomato',
    name: 'Nakatomato Plaza',
    map: [
      '###############',
      '#P,.........,P#',
      '#,#.#.#.#.#.#,#',
      '#......t......#',
      '#.#.#.#.#.#.#.#',
      '#..T...#...T..#',
      '#.#.#.#.#.#.#.#',
      '#......t......#',
      '#,#.#.#.#.#.#,#',
      '#P,.........,P#',
      '###############',
    ],
  },
  // Freighter Nostromop: airlock vents shove a bomb that rests on them down the corridor.
  nostromop: {
    id: 'nostromop',
    name: 'Freighter Nostromop',
    map: [
      '###############',
      '#P,.........,P#',
      '#,#.#.#.#.#.#,#',
      '#....2...3....#',
      '#.#.#.#.#.#.#.#',
      '#.............#',
      '#.#.#.#.#.#.#.#',
      '#....1...4....#',
      '#,#.#.#.#.#.#,#',
      '#P,.........,P#',
      '###############',
    ],
  },
  // Thunderdump Scrapyard: oil slicks (slippery) and explosive drums.
  thunderdump: {
    id: 'thunderdump',
    name: 'Thunderdump Scrapyard',
    map: [
      '###############',
      '#P,.........,P#',
      '#,#.#.#.#.#.#,#',
      '#...=..O..=...#',
      '#.#.#.#.#.#.#.#',
      '#.===.O.O.===.#',
      '#.#.#.#.#.#.#.#',
      '#...=..O..=...#',
      '#,#.#.#.#.#.#,#',
      '#P,.........,P#',
      '###############',
    ],
  },
  // Dr. Nope's Volcano Lair: a clockwise conveyor ring and lava cracks that erupt.
  volcano_lair: {
    id: 'volcano_lair',
    name: "Dr. Nope's Volcano Lair",
    map: [
      '###############',
      '#P,....L....,P#',
      '#,#.#.#.#.#.#,#',
      '#..>>>>>>>>v..#',
      '#.#^#.#.#.#v#.#',
      '#..^.L.L.L.v..#',
      '#.#^#.#.#.#v#.#',
      '#..^<<<<<<<<..#',
      '#,#.#.#.#.#.#,#',
      '#P,....L....,P#',
      '###############',
    ],
  },
};
