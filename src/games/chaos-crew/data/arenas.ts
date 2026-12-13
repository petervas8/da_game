import type { ArenaDef, ArenaId, ObstacleDef, SpawnDef } from '../sim/types';

/**
 * Arenas are data. Coordinates are logical pixels on the 960x540 screen; the playable rectangle is
 * x 24..936, y 48..528 (see tuning.ts). Obstacle `x,y` is the CENTRE.
 *
 * Rules every arena follows (checked by `validateArena` in validate.ts and by unit tests):
 *  - four spawns, each with 150 px of clear road straight ahead;
 *  - no pockets: every gap between props and walls is either shut (props flush against the wall) or
 *    at least 2 * (head radius + 12 px) wide, so a leader can never wedge itself in;
 *  - moving obstacles travel slowly (<= 40 px/s), on a fixed lane, pause 1.2+ s at each end, and never
 *    block the lane from wall to wall: there is always a gap of 150+ px at both ends.
 *
 * Spawns run clockwise round the edge so four leaders do not start nose to nose.
 */

const CLOCKWISE_SPAWNS: SpawnDef[] = [
  { x: 110, y: 110, heading: 0 }, // P1 top-left, heads east
  { x: 850, y: 110, heading: Math.PI / 2 }, // P2 top-right, heads south
  { x: 850, y: 466, heading: Math.PI }, // P3 bottom-right, heads west
  { x: 110, y: 466, heading: -Math.PI / 2 }, // P4 bottom-left, heads north
];

function table(id: string, x: number, y: number): ObstacleDef {
  return { id, shape: 'circle', sprite: 'obs_table_round', x, y, r: 24 };
}

const WEDDING_HALL: ArenaDef = {
  id: 'wedding_hall',
  nameKey: 'arena_wedding_hall',
  floorKey: 'floor_wedding_hall',
  spawns: CLOCKWISE_SPAWNS,
  obstacles: [
    { id: 'cake', shape: 'circle', sprite: 'obs_cake', x: 480, y: 288, r: 44 },
    table('table_nw', 250, 190),
    table('table_ne', 710, 190),
    table('table_sw', 250, 386),
    table('table_se', 710, 386),
    { id: 'speaker_n', shape: 'rect', sprite: 'obs_speaker_stack', x: 480, y: 62, w: 64, h: 28 },
    { id: 'speaker_s', shape: 'rect', sprite: 'obs_speaker_stack', x: 480, y: 514, w: 64, h: 28 },
  ],
};

const ROOFTOP_PARTY: ArenaDef = {
  id: 'rooftop_party',
  nameKey: 'arena_rooftop_party',
  floorKey: 'floor_rooftop_party',
  spawns: CLOCKWISE_SPAWNS,
  obstacles: [
    { id: 'pool', shape: 'rect', sprite: 'obs_pool', x: 360, y: 330, w: 220, h: 120 },
    { id: 'water_tank', shape: 'circle', sprite: 'obs_water_tank', x: 720, y: 190, r: 30 },
    { id: 'ac_unit', shape: 'rect', sprite: 'obs_ac_unit', x: 700, y: 400, w: 56, h: 40 },
    { id: 'speaker', shape: 'rect', sprite: 'obs_speaker_stack', x: 560, y: 180, w: 36, h: 36 },
    { id: 'planter', shape: 'circle', sprite: 'obs_planter', x: 200, y: 200, r: 18 },
  ],
};

function float(
  id: string,
  sprite: string,
  ax: number,
  bx: number,
  y: number,
  speed: number,
  phase: number,
): ObstacleDef {
  return {
    id,
    shape: 'rect',
    sprite,
    x: ax,
    y,
    w: 104,
    h: 46,
    move: { ax, ay: y, bx, by: y, speed, dwellSec: 1.4, phase },
  };
}

const STREET_PARADE: ArenaDef = {
  id: 'street_parade',
  nameKey: 'arena_street_parade',
  floorKey: 'floor_street_parade',
  spawns: CLOCKWISE_SPAWNS,
  obstacles: [
    float('float_a', 'obs_float_a', 250, 690, 150, 34, 0),
    float('float_b', 'obs_float_b', 710, 270, 288, 30, 0.3),
    float('float_c', 'obs_float_c', 250, 690, 426, 36, 0.6),
    { id: 'hydrant_w', shape: 'circle', sprite: 'obs_hydrant', x: 120, y: 288, r: 12 },
    { id: 'hydrant_e', shape: 'circle', sprite: 'obs_hydrant', x: 840, y: 288, r: 12 },
  ],
};

export const ARENAS: Record<ArenaId, ArenaDef> = {
  wedding_hall: WEDDING_HALL,
  rooftop_party: ROOFTOP_PARTY,
  street_parade: STREET_PARADE,
};

export const ARENA_IDS: readonly ArenaId[] = ['wedding_hall', 'rooftop_party', 'street_parade'];
