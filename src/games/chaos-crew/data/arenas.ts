import type { ArenaDef, ArenaId, ObstacleDef, SpawnDef, ThemeDef, ThemeId } from '../sim/types';

/**
 * Arenas are data. Coordinates are logical pixels on the 960x540 screen; the playable rectangle is
 * x 24..936, y 48..528 (see tuning.ts). Obstacle `x,y` is the CENTRE.
 *
 * Rules every arena follows (checked by `validateArena` in validate.ts and by unit tests):
 *  - four spawns, each with 110 px of clear road straight ahead;
 *  - no pockets: every gap between props and walls is either shut (props flush against the wall) or
 *    wide enough to turn in, so a leader can never wedge itself in;
 *  - moving obstacles travel slowly (<= 30 px/s), on a fixed lane, pause 1.2+ s at each end, and never
 *    block the lane from wall to wall: there is always a gap of 110+ px at both ends.
 *
 * UPDATE_3: props are the `_mini` art (2/3 of the old size), so every footprint below is 2/3 of what
 * it was. Props that sit flush against the top or bottom wall use an even height so they touch the
 * wall exactly (footprint 44 x 18). Sprite anchors live in scene/FloorView.ts.
 *
 * Spawns run clockwise round the edge so four leaders do not start nose to nose.
 *
 * An arena is a LAYOUT. Its `theme` is the look (floor, prop atlas, name). Story maps (UPDATE_2
 * section 2) are parody places with their own layout and one signature mechanic each.
 */

export const THEMES: Record<ThemeId, ThemeDef> = {
  wedding_hall: { id: 'wedding_hall', nameKey: 'arena_wedding_hall', floorKey: 'floor_wedding_hall', propsKey: 'obs_wedding' },
  rooftop_party: { id: 'rooftop_party', nameKey: 'arena_rooftop_party', floorKey: 'floor_rooftop_party', propsKey: 'obs_rooftop' },
  street_parade: { id: 'street_parade', nameKey: 'arena_street_parade', floorKey: 'floor_street_parade', propsKey: 'obs_street' },
  doomas_manor: { id: 'doomas_manor', nameKey: 'arena_doomas_manor', floorKey: 'floor_doomas_manor', propsKey: 'obs_doomas_manor' },
  nakatomato: { id: 'nakatomato', nameKey: 'arena_nakatomato', floorKey: 'floor_nakatomato', propsKey: 'obs_nakatomato' },
  incontinental: { id: 'incontinental', nameKey: 'arena_incontinental', floorKey: 'floor_incontinental', propsKey: 'obs_incontinental' },
  volcano_lair: { id: 'volcano_lair', nameKey: 'arena_volcano_lair', floorKey: 'floor_volcano_lair', propsKey: 'obs_volcano_lair' },
};

export const THEME_IDS: readonly ThemeId[] = Object.keys(THEMES) as ThemeId[];

const CLOCKWISE_SPAWNS: SpawnDef[] = [
  { x: 110, y: 110, heading: 0 }, // P1 top-left, heads east
  { x: 850, y: 110, heading: Math.PI / 2 }, // P2 top-right, heads south
  { x: 850, y: 466, heading: Math.PI }, // P3 bottom-right, heads west
  { x: 110, y: 466, heading: -Math.PI / 2 }, // P4 bottom-left, heads north
];

function table(id: string, x: number, y: number): ObstacleDef {
  return { id, shape: 'circle', sprite: 'obs_table_round', x, y, r: 16 };
}

/** Ladder level 1: the wedding hall with every prop cleared away. Nothing to bump into. */
const WEDDING_OPEN: ArenaDef = {
  id: 'wedding_open',
  theme: 'wedding_hall',
  spawns: CLOCKWISE_SPAWNS,
  obstacles: [],
};

const WEDDING_HALL: ArenaDef = {
  id: 'wedding_hall',
  theme: 'wedding_hall',
  spawns: CLOCKWISE_SPAWNS,
  obstacles: [
    { id: 'cake', shape: 'circle', sprite: 'obs_cake', x: 480, y: 288, r: 29 },
    table('table_nw', 250, 190),
    table('table_ne', 710, 190),
    table('table_sw', 250, 386),
    table('table_se', 710, 386),
    { id: 'speaker_n', shape: 'rect', sprite: 'obs_speaker_stack', x: 480, y: 57, w: 44, h: 18 },
    { id: 'speaker_s', shape: 'rect', sprite: 'obs_speaker_stack', x: 480, y: 519, w: 44, h: 18 },
  ],
};

const ROOFTOP_PARTY: ArenaDef = {
  id: 'rooftop_party',
  theme: 'rooftop_party',
  spawns: CLOCKWISE_SPAWNS,
  obstacles: [
    { id: 'pool', shape: 'rect', sprite: 'obs_pool', x: 360, y: 330, w: 148, h: 80 },
    { id: 'water_tank', shape: 'circle', sprite: 'obs_water_tank', x: 720, y: 190, r: 20 },
    { id: 'ac_unit', shape: 'rect', sprite: 'obs_ac_unit', x: 700, y: 400, w: 36, h: 26 },
    { id: 'speaker', shape: 'rect', sprite: 'obs_speaker_stack', x: 560, y: 180, w: 24, h: 24 },
    { id: 'planter', shape: 'circle', sprite: 'obs_planter', x: 200, y: 200, r: 12 },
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
    w: 70,
    h: 30,
    move: { ax, ay: y, bx, by: y, speed, dwellSec: 1.4, phase },
  };
}

const STREET_PARADE: ArenaDef = {
  id: 'street_parade',
  theme: 'street_parade',
  spawns: CLOCKWISE_SPAWNS,
  obstacles: [
    float('float_a', 'obs_float_a', 250, 690, 150, 26, 0),
    float('float_b', 'obs_float_b', 710, 270, 288, 23, 0.3),
    float('float_c', 'obs_float_c', 250, 690, 426, 27, 0.6),
    { id: 'hydrant_w', shape: 'circle', sprite: 'obs_hydrant', x: 120, y: 288, r: 8 },
    { id: 'hydrant_e', shape: 'circle', sprite: 'obs_hydrant', x: 840, y: 288, r: 8 },
  ],
};

function rect(id: string, sprite: string, x: number, y: number, w: number, h: number): ObstacleDef {
  return { id, shape: 'rect', sprite, x, y, w, h };
}
function round(id: string, sprite: string, x: number, y: number, r: number): ObstacleDef {
  return { id, shape: 'circle', sprite, x, y, r };
}

/**
 * Le Doomas Manor (hero: the bride). Wedding night in a gothic mansion: the cake in the hall,
 * candelabras, bookcases against the walls and the family goat. Signature: lights out. The
 * candles blow out for a few seconds and only the heroes' lanterns light the floor (hide and seek).
 */
const DOOMAS_MANOR: ArenaDef = {
  id: 'doomas_manor',
  theme: 'doomas_manor',
  spawns: CLOCKWISE_SPAWNS,
  obstacles: [
    round('cake', 'obs_cake', 480, 300, 29),
    round('candles_w', 'obs_candles', 270, 300, 16),
    round('candles_e', 'obs_candles', 690, 300, 16),
    rect('bookcase_nw', 'obs_bookcase', 330, 57, 44, 18),
    rect('bookcase_ne', 'obs_bookcase', 630, 57, 44, 18),
    rect('bookcase_s', 'obs_bookcase', 480, 519, 44, 18),
    rect('goat', 'obs_goat', 480, 150, 32, 22),
  ],
  mechanic: { kind: 'lights_out', litSec: 11, darkSec: 4, fadeSec: 0.5 },
};

/**
 * Nakatomato Plaza, 30th floor (hero: McPain). Office Christmas party: the tree in the middle,
 * cubicle walls, copiers and a pile of gifts. Signature: the elevator. Now and then a group of
 * the same guest steps out of an elevator door, a chance for a same-type run.
 */
const NAKATOMATO: ArenaDef = {
  id: 'nakatomato',
  theme: 'nakatomato',
  spawns: CLOCKWISE_SPAWNS,
  obstacles: [
    round('tree', 'obs_tree', 480, 288, 29),
    rect('cubicle_nw', 'obs_cubicle', 270, 196, 44, 18),
    rect('cubicle_ne', 'obs_cubicle', 690, 196, 44, 18),
    rect('cubicle_sw', 'obs_cubicle', 270, 380, 44, 18),
    rect('cubicle_se', 'obs_cubicle', 690, 380, 44, 18),
    rect('copier', 'obs_copier', 480, 61, 32, 26),
    round('gifts', 'obs_gifts', 480, 440, 12),
  ],
  mechanic: {
    kind: 'elevator',
    doors: [
      { x: 10, y: 288, nx: 1, ny: 0 },
      { x: 950, y: 288, nx: -1, ny: 0 },
    ],
    group: 4,
    everySec: [9, 13],
  },
};

/**
 * The Incontinental Hotel (hero: the Yeti). Neutral-ground hotel nightclub: the gold coin counter,
 * a spa tub, cocktail tables, neon speakers and the puppy on its cushion. Signature: the spotlight.
 * Normal guests caught in the moving spotlight start to dance (+25 each in your line).
 */
const INCONTINENTAL: ArenaDef = {
  id: 'incontinental',
  theme: 'incontinental',
  spawns: CLOCKWISE_SPAWNS,
  obstacles: [
    rect('coin_counter', 'obs_coin_counter', 480, 59, 52, 22),
    round('bath', 'obs_bath', 330, 320, 21),
    round('cocktail_n', 'obs_cocktail', 640, 220, 16),
    round('cocktail_s', 'obs_cocktail', 640, 400, 16),
    round('puppy', 'obs_puppy', 800, 300, 13),
    rect('speaker', 'obs_speaker_stack', 480, 519, 44, 18),
  ],
  mechanic: { kind: 'spotlight', cx: 480, cy: 288, rx: 300, ry: 150, periodSec: 18, r: 50 },
};

/** Laser fence: a thin bar that slides back and forth on a lane (moving obstacle). */
function laser(id: string, ax: number, bx: number, y: number, phase: number): ObstacleDef {
  return { id, shape: 'rect', sprite: 'laser', x: ax, y, w: 8, h: 80, move: { ax, ay: y, bx, by: y, speed: 29, dwellSec: 1.3, phase } };
}

/**
 * Dr. Nope's Volcano Lair (hero: Agent Oh-No). Casino gala inside the volcano: the shark tank,
 * roulette tables, the cat on its swivel chair. Signature: laser fences sweep the floor.
 */
const VOLCANO_LAIR: ArenaDef = {
  id: 'volcano_lair',
  theme: 'volcano_lair',
  spawns: CLOCKWISE_SPAWNS,
  obstacles: [
    round('shark_tank', 'obs_shark_tank', 480, 288, 29),
    round('roulette_s', 'obs_roulette', 300, 440, 16),
    round('roulette_n', 'obs_roulette', 660, 136, 16),
    rect('cat_chair', 'obs_cat_chair', 300, 57, 44, 18),
    rect('speaker', 'obs_speaker_stack', 660, 519, 44, 18),
    laser('laser_w', 170, 360, 288, 0),
    laser('laser_e', 790, 600, 288, 0.5),
  ],
};

export const ARENAS: Record<ArenaId, ArenaDef> = {
  wedding_open: WEDDING_OPEN,
  wedding_hall: WEDDING_HALL,
  rooftop_party: ROOFTOP_PARTY,
  street_parade: STREET_PARADE,
  doomas_manor: DOOMAS_MANOR,
  nakatomato: NAKATOMATO,
  incontinental: INCONTINENTAL,
  volcano_lair: VOLCANO_LAIR,
};

export const ARENA_IDS: readonly ArenaId[] = Object.keys(ARENAS) as ArenaId[];

/** Arenas the "Arena" setting can pin or shuffle (the empty level-1 hall is ladder-only). */
export const PICKABLE_ARENAS: readonly ArenaId[] = [
  'wedding_hall', 'rooftop_party', 'street_parade', 'doomas_manor', 'nakatomato', 'incontinental', 'volcano_lair',
];

/** Name key of an arena (its theme's name). */
export function arenaNameKey(id: ArenaId): string {
  return THEMES[ARENAS[id].theme].nameKey;
}
