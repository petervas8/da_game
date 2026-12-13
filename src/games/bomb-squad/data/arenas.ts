/**
 * Bomb Squad arenas as ASCII maps (15 x 11). Legend:
 *   #  hard wall (border and pillars)          .  floor, may get a soft block
 *   ,  floor that never gets a soft block      P  spawn corner (never gets a soft block)
 *   T  teleport pad (exactly two per map)      ~  ice floor (may get a soft block)
 *   m  mud floor (may get a soft block)
 *
 * Soft blocks and power-ups are rolled per round with 4-fold mirror symmetry, so every corner faces
 * the same layout. Keep maps symmetric too (pads may be point-symmetric).
 */
export type ArenaId = 'bunker' | 'server_farm' | 'ice_station' | 'jungle_camp';

export const ARENA_IDS: readonly ArenaId[] = ['bunker', 'server_farm', 'ice_station', 'jungle_camp'];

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
};
