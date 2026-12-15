import type { FloorSpec } from './plan';

/**
 * The 40 Maze v2 floors (UPDATE_3 section C): 5 buildings x 8 floors, in ladder order. Each is a
 * floor plan of rooms on the 14 x 7 node grid (see data/plan.ts). Change a spec, then refreeze
 * `floors.ts` with `MAZE_FREEZE=1 npx vitest run tests/unit/maze-mayhem/gen.test.ts`.
 *
 * Pens default to the four corners: P1 top left, P2 top right, P3 bottom left, P4 bottom right.
 */
const CORNERS = [[0, 0], [13, 0], [0, 6], [13, 6]] as const;
const ALL1 = { box: 1, cart: 1, horn: 1, crate: 1 };

export const FLOOR_SPECS: readonly FloorSpec[] = [
  // --- Act 1: Nakatomato Plaza (trick: air vents) ---------------------------------------------
  {
    id: 'f01_parking_garage', name: 'Parking Garage', building: 'nakatomato', tier: 1, seed: 101,
    furn: ['car', 'ac_unit'], pens: CORNERS, spawn: [6, 3], exit: { side: 'right', at: 3 }, doors: 2,
    rooms: [
      { at: [0, 0, 13, 2], style: 'cols' },
      { at: [0, 3, 13, 3], style: 'hall', furn: ['planter'] },
      { at: [0, 4, 13, 6], style: 'cols' },
    ],
  },
  {
    id: 'f02_lobby', name: 'Lobby', building: 'nakatomato', tier: 1, seed: 102,
    furn: ['planter', 'sofa', 'chair'], pens: CORNERS, spawn: [6, 3], exit: { side: 'top' }, doors: 1,
    rooms: [
      { at: [0, 0, 3, 2], style: 'hall', furn: ['planter', 'chair', 'tree'] },
      { at: [4, 0, 9, 2], style: 'ring', furn: ['reception', 'planter'] },
      { at: [10, 0, 13, 2], style: 'hall', furn: ['chair', 'planter'] },
      { at: [0, 3, 13, 3], style: 'hall' },
      { at: [0, 4, 5, 6], style: 'blocks', furn: ['sofa', 'planter', 'tree'] },
      { at: [6, 4, 7, 6], style: 'hall', furn: ['planter'] },
      { at: [8, 4, 13, 6], style: 'blocks', furn: ['sofa', 'chair', 'planter'] },
    ],
  },
  {
    id: 'f03_mail_room', name: 'Mail Room', building: 'nakatomato', tier: 1, seed: 103,
    furn: ['mail', 'copier', 'chair'], pens: CORNERS, spawn: [6, 2], exit: { side: 'left', at: 2 }, doors: 1,
    tools: { box: 1 },
    rooms: [
      { at: [0, 0, 4, 3], style: 'rows', furn: ['cubicle', 'mail', 'chair'] },
      { at: [5, 0, 8, 1], style: 'hall', furn: ['copier', 'planter'] },
      { at: [9, 0, 13, 3], style: 'cols', furn: ['mail', 'copier', 'chair'] },
      { at: [5, 2, 8, 4], style: 'ring', furn: ['cubicle', 'mail'] },
      { at: [0, 4, 4, 6], style: 'hall' },
      { at: [9, 4, 13, 6], style: 'rows', furn: ['cubicle', 'chair'] },
      { at: [5, 5, 8, 6], style: 'hall', furn: ['planter', 'copier'] },
    ],
  },
  {
    id: 'f04_cubicle_farm', name: 'Cubicle Farm', building: 'nakatomato', tier: 2, seed: 104,
    furn: ['cubicle', 'chair'], pens: CORNERS, spawn: [5, 2], exit: { side: 'top' }, doors: 1,
    tools: { box: 1 }, vents: 1,
    rooms: [
      { at: [0, 0, 9, 4], style: 'rows' },
      { at: [10, 0, 13, 2], style: 'hall', furn: ['copier', 'tree', 'planter'] },
      { at: [10, 3, 13, 4], style: 'hall', furn: ['copier', 'mail'] },
      { at: [0, 5, 13, 6], style: 'rows', furn: ['cubicle', 'chair', 'planter'] },
    ],
  },
  {
    id: 'f05_server_room', name: 'Server Room', building: 'nakatomato', tier: 2, seed: 105,
    furn: ['server'], pens: CORNERS, spawn: [7, 3], exit: { side: 'bottom' }, doors: 1,
    tools: { box: 1, cart: 1 }, vents: 1,
    rooms: [
      { at: [0, 0, 2, 6], style: 'hall', furn: ['ac_unit', 'planter'] },
      { at: [3, 0, 10, 2], style: 'cols' },
      { at: [3, 3, 10, 3], style: 'hall', furn: ['ac_unit'] },
      { at: [3, 4, 10, 6], style: 'cols', furn: ['server', 'ac_unit'] },
      { at: [11, 0, 13, 6], style: 'hall', furn: ['copier', 'chair', 'server'] },
    ],
  },
  {
    id: 'f06_christmas_party', name: 'Christmas Party', building: 'nakatomato', tier: 2, seed: 106,
    furn: ['gifts', 'tree', 'sofa'], pens: CORNERS, spawn: [6, 3], exit: { side: 'top' }, doors: 1,
    tools: { box: 1, cart: 1, horn: 1 }, vents: 1,
    rooms: [
      { at: [0, 0, 4, 2], style: 'blocks' },
      { at: [5, 0, 8, 6], style: 'hall', furn: ['gifts', 'tree', 'chair'] },
      { at: [9, 0, 13, 2], style: 'blocks', furn: ['reception', 'gifts'] },
      { at: [0, 3, 4, 6], style: 'rows', furn: ['reception', 'chair', 'gifts'] },
      { at: [9, 3, 13, 6], style: 'ring', furn: ['sofa', 'tree', 'gifts'] },
    ],
  },
  {
    id: 'f07_executive_suite', name: 'Executive Suite', building: 'nakatomato', tier: 2, seed: 107,
    furn: ['sofa', 'planter', 'chair'], pens: CORNERS, spawn: [6, 3], exit: { side: 'right', at: 3 }, doors: 1,
    tools: ALL1, vents: 1,
    rooms: [
      { at: [0, 0, 5, 2], style: 'ring', furn: ['reception', 'chair'] },
      { at: [6, 0, 7, 6], style: 'hall', furn: ['planter', 'tree'] },
      { at: [8, 0, 13, 2], style: 'hall', furn: ['sofa', 'chair', 'planter'], fill: 0.2 },
      { at: [0, 3, 5, 3], style: 'hall', furn: ['planter'] },
      { at: [8, 3, 13, 3], style: 'hall', furn: ['planter'] },
      { at: [0, 4, 5, 6], style: 'blocks', furn: ['sofa', 'chair', 'copier'] },
      { at: [8, 4, 13, 6], style: 'rows', furn: ['reception', 'chair'] },
    ],
  },
  {
    id: 'f08_roof_helipad', name: 'Roof Helipad', building: 'nakatomato', tier: 3, seed: 108,
    furn: ['ac_unit', 'planter'], pens: CORNERS, spawn: [6, 2], exit: { side: 'top' },
    tools: ALL1, vents: 2,
    rooms: [
      { at: [0, 0, 3, 6], style: 'hall', fill: 0.15 },
      { at: [4, 0, 9, 1], style: 'hall', furn: ['ac_unit'] },
      { at: [4, 2, 9, 5], style: 'ring', furn: ['planter'] },
      { at: [4, 6, 9, 6], style: 'hall', furn: ['ac_unit'] },
      { at: [10, 0, 13, 6], style: 'blocks', furn: ['ac_unit', 'chair'] },
    ],
  },

  // --- Act 2: Le Doomas Manor (trick: bookcase doors) -------------------------------------------
  {
    id: 'f09_wine_cellar', name: 'Wine Cellar', building: 'doomas_manor', tier: 2, seed: 109,
    furn: ['barrel', 'trunk'], pens: CORNERS, spawn: [7, 3], exit: { side: 'left', at: 3 }, doors: 1,
    tools: ALL1, bookcases: 2,
    rooms: [
      { at: [0, 0, 6, 2], style: 'cols' },
      { at: [7, 0, 13, 2], style: 'cols', furn: ['barrel', 'candles'] },
      { at: [0, 3, 13, 3], style: 'hall', furn: ['candles'] },
      { at: [0, 4, 4, 6], style: 'blocks' },
      { at: [5, 4, 8, 6], style: 'hall', furn: ['barrel', 'candles'] },
      { at: [9, 4, 13, 6], style: 'rows', furn: ['books', 'barrel'] },
    ],
  },
  {
    id: 'f10_kitchen', name: 'Kitchen', building: 'doomas_manor', tier: 3, seed: 110,
    furn: ['stove', 'barrel', 'cake'], pens: CORNERS, spawn: [7, 4], exit: { side: 'top' },
    tools: ALL1, bookcases: 2,
    rooms: [
      { at: [0, 0, 5, 3], style: 'rows', furn: ['banquet', 'stove', 'cake'] },
      { at: [6, 0, 8, 6], style: 'hall', furn: ['barrel', 'trunk'] },
      { at: [9, 0, 13, 2], style: 'ring', furn: ['banquet', 'cake'] },
      { at: [0, 4, 5, 6], style: 'hall' },
      { at: [9, 3, 13, 6], style: 'cols', furn: ['stove', 'trunk'] },
    ],
  },
  {
    id: 'f11_servants_passage', name: "Servants' Passage", building: 'doomas_manor', tier: 3, seed: 111,
    furn: ['trunk', 'candles', 'clock'], pens: CORNERS, spawn: [6, 3], exit: { side: 'right', at: 3 },
    tools: ALL1, bookcases: 3,
    rooms: [
      { at: [0, 0, 13, 0], style: 'hall', furn: ['candles'] },
      { at: [0, 1, 2, 5], style: 'hall', fill: 0.3 },
      { at: [3, 1, 6, 2], style: 'hall', furn: ['candles', 'trunk'] },
      { at: [7, 1, 10, 2], style: 'hall', furn: ['clock', 'trunk'] },
      { at: [11, 1, 13, 5], style: 'hall', fill: 0.3 },
      { at: [3, 3, 10, 3], style: 'hall', furn: ['candles'] },
      { at: [3, 4, 6, 5], style: 'hall', furn: ['barrel', 'trunk'] },
      { at: [7, 4, 10, 5], style: 'hall', furn: ['stove', 'barrel'] },
      { at: [0, 6, 13, 6], style: 'hall', furn: ['candles'] },
    ],
  },
  {
    id: 'f12_ballroom', name: 'Ballroom', building: 'doomas_manor', tier: 3, seed: 112,
    furn: ['armchair', 'candles'], pens: CORNERS, spawn: [6, 4], exit: { side: 'top' },
    tools: { box: 1, cart: 2, horn: 1, crate: 1 }, bookcases: 2,
    rooms: [
      { at: [0, 0, 2, 6], style: 'hall', fill: 0.15 },
      { at: [3, 0, 10, 4], style: 'blocks', furn: ['banquet', 'cake', 'candles'] },
      { at: [3, 5, 10, 6], style: 'rows', furn: ['piano', 'armchair'] },
      { at: [11, 0, 13, 6], style: 'hall', furn: ['armchair', 'clock'], fill: 0.15 },
    ],
  },
  {
    id: 'f13_library', name: 'Library', building: 'doomas_manor', tier: 3, seed: 113,
    furn: ['books', 'armchair'], pens: CORNERS, spawn: [6, 3], exit: { side: 'right', at: 5 },
    tools: ALL1, bookcases: 3,
    rooms: [
      { at: [0, 0, 6, 3], style: 'rows' },
      { at: [7, 0, 13, 3], style: 'rows', furn: ['books', 'clock'] },
      { at: [0, 4, 3, 6], style: 'hall', furn: ['armchair', 'candles', 'clock'] },
      { at: [4, 4, 9, 6], style: 'ring', furn: ['books', 'candles'] },
      { at: [10, 4, 13, 6], style: 'rows', furn: ['books', 'trunk'] },
    ],
  },
  {
    id: 'f14_trophy_room', name: 'Trophy Room', building: 'doomas_manor', tier: 3, seed: 114,
    furn: ['trophy', 'armchair', 'clock'], pens: CORNERS, spawn: [6, 3], exit: { side: 'bottom' },
    tools: ALL1, bookcases: 2,
    rooms: [
      { at: [0, 0, 4, 6], style: 'blocks' },
      { at: [5, 0, 8, 2], style: 'hall', furn: ['trophy', 'candles'] },
      { at: [5, 3, 8, 3], style: 'hall', furn: ['trophy'] },
      { at: [5, 4, 8, 6], style: 'hall', furn: ['trophy', 'armchair'] },
      { at: [9, 0, 13, 6], style: 'blocks', furn: ['trophy', 'clock', 'books'] },
    ],
  },
  {
    id: 'f15_bridal_suite', name: 'Bridal Suite', building: 'doomas_manor', tier: 3, seed: 115,
    furn: ['cake', 'candles', 'armchair'], pens: CORNERS, spawn: [6, 4], exit: { side: 'top' },
    tools: { box: 2, cart: 1, horn: 1, crate: 1 }, bookcases: 3,
    rooms: [
      { at: [0, 0, 5, 2], style: 'cols', furn: ['bed', 'trunk', 'candles'] },
      { at: [6, 0, 7, 6], style: 'hall', furn: ['cake', 'candles'] },
      { at: [8, 0, 13, 2], style: 'ring', furn: ['banquet', 'cake'] },
      { at: [0, 3, 5, 6], style: 'blocks', furn: ['armchair', 'cake', 'clock'] },
      { at: [8, 3, 13, 6], style: 'cols', furn: ['bed', 'armchair'] },
    ],
  },
  {
    id: 'f16_attic', name: 'Attic', building: 'doomas_manor', tier: 4, seed: 116,
    furn: ['trunk', 'barrel', 'clock'], pens: CORNERS, spawn: [7, 3], exit: { side: 'left', at: 3 },
    tools: { box: 1, cart: 1, horn: 2, crate: 1 }, bookcases: 3,
    rooms: [
      { at: [0, 0, 6, 2], style: 'hall', fill: 0.35 },
      { at: [7, 0, 13, 2], style: 'hall', fill: 0.35, furn: ['trunk', 'armchair'] },
      { at: [0, 3, 13, 3], style: 'hall' },
      { at: [0, 4, 6, 6], style: 'hall', fill: 0.35 },
      { at: [7, 4, 13, 6], style: 'cols', furn: ['bed', 'trunk'] },
    ],
  },

  // --- Act 3: Freighter Nostromop (trick: slime floor) -----------------------------------------
  {
    id: 'f17_cargo_bay', name: 'Cargo Bay', building: 'nostromop', tier: 3, seed: 117,
    furn: ['cargo', 'pipes'], pens: CORNERS, spawn: [6, 3], exit: { side: 'right', at: 3 }, doors: 1,
    tools: ALL1, slime: [3],
    rooms: [
      { at: [0, 0, 13, 2], style: 'blocks' },
      { at: [0, 3, 13, 3], style: 'hall', furn: ['cargo'] },
      { at: [0, 4, 6, 6], style: 'blocks', furn: ['cargo', 'locker'] },
      { at: [7, 4, 13, 6], style: 'hall', furn: ['cargo', 'fan'] },
    ],
  },
  {
    id: 'f18_mess_hall', name: 'Mess Hall', building: 'nostromop', tier: 3, seed: 118,
    furn: ['seat', 'cat'], pens: CORNERS, spawn: [6, 4], exit: { side: 'top' },
    tools: ALL1, slime: [3],
    rooms: [
      { at: [0, 0, 3, 6], style: 'hall', furn: ['locker', 'fan'], fill: 0.15 },
      { at: [4, 0, 9, 4], style: 'rows', furn: ['mess_table', 'seat'] },
      { at: [10, 0, 13, 6], style: 'hall', furn: ['cat', 'seat', 'locker'], fill: 0.15 },
      { at: [4, 5, 9, 6], style: 'hall', furn: ['fan', 'pipes'] },
    ],
  },
  {
    id: 'f19_med_bay', name: 'Med Bay', building: 'nostromop', tier: 3, seed: 119,
    furn: ['medkit', 'seat'], pens: CORNERS, spawn: [6, 4], exit: { side: 'bottom' },
    tools: ALL1, slime: [1],
    rooms: [
      { at: [0, 0, 4, 2], style: 'cols', furn: ['cryo_pod', 'medkit'] },
      { at: [5, 0, 8, 2], style: 'hall', furn: ['medkit', 'seat'] },
      { at: [9, 0, 13, 2], style: 'rows', furn: ['bunk', 'medkit'] },
      { at: [0, 3, 13, 3], style: 'hall', furn: ['medkit'] },
      { at: [0, 4, 4, 6], style: 'hall', furn: ['seat', 'medkit', 'locker'] },
      { at: [5, 4, 8, 6], style: 'ring', furn: ['console', 'medkit'] },
      { at: [9, 4, 13, 6], style: 'cols', furn: ['cryo_pod', 'locker'] },
    ],
  },
  {
    id: 'f20_crew_quarters', name: 'Crew Quarters', building: 'nostromop', tier: 4, seed: 120,
    furn: ['bunk', 'locker'], pens: CORNERS, spawn: [10, 4], exit: { side: 'top' },
    tools: { box: 1, cart: 1, horn: 1, crate: 2 }, slime: [3],
    rooms: [
      { at: [0, 0, 5, 1], style: 'rows' },
      { at: [0, 2, 5, 4], style: 'rows', furn: ['bunk', 'cat', 'locker'] },
      { at: [0, 5, 5, 6], style: 'rows' },
      { at: [6, 0, 7, 6], style: 'hall', furn: ['fan'] },
      { at: [8, 0, 13, 2], style: 'rows' },
      { at: [8, 3, 13, 6], style: 'hall', furn: ['seat', 'cat', 'locker'], fill: 0.2 },
    ],
  },
  {
    id: 'f21_engine_room', name: 'Engine Room', building: 'nostromop', tier: 4, seed: 121,
    furn: ['reactor', 'pipes', 'fan'], pens: CORNERS, spawn: [6, 3], exit: { side: 'right', at: 3 },
    tools: ALL1, slime: [0],
    rooms: [
      { at: [0, 0, 4, 6], style: 'blocks' },
      { at: [5, 0, 8, 2], style: 'ring', furn: ['reactor', 'pipes'] },
      { at: [5, 3, 8, 3], style: 'hall', furn: ['pipes'] },
      { at: [5, 4, 8, 6], style: 'ring', furn: ['reactor', 'fan'] },
      { at: [9, 0, 13, 6], style: 'blocks', furn: ['pipes', 'fan', 'reactor'] },
    ],
  },
  {
    id: 'f22_crawl_vents', name: 'Crawl Vents', building: 'nostromop', tier: 4, seed: 122,
    furn: ['pipes', 'fan'], pens: CORNERS, spawn: [6, 3], exit: { side: 'left', at: 5 },
    tools: { box: 1, cart: 1, horn: 1, crate: 2 }, slime: [3],
    rooms: [
      { at: [0, 0, 6, 2], style: 'hall', fill: 0.45 },
      { at: [7, 0, 13, 2], style: 'hall', fill: 0.45 },
      { at: [0, 3, 13, 3], style: 'hall' },
      { at: [0, 4, 6, 6], style: 'hall', fill: 0.45, furn: ['pipes', 'cargo'] },
      { at: [7, 4, 13, 6], style: 'hall', fill: 0.45 },
    ],
  },
  {
    id: 'f23_cryo_deck', name: 'Cryo Deck', building: 'nostromop', tier: 4, seed: 123,
    furn: ['medkit', 'seat'], pens: CORNERS, spawn: [6, 3], exit: { side: 'right', at: 1 },
    tools: { box: 1, cart: 2, horn: 1, crate: 1 }, slime: [2, 4],
    rooms: [
      { at: [0, 0, 6, 2], style: 'cols', furn: ['cryo_pod', 'medkit'] },
      { at: [7, 0, 13, 2], style: 'cols', furn: ['cryo_pod', 'locker'] },
      { at: [0, 3, 3, 6], style: 'hall' },
      { at: [4, 3, 9, 6], style: 'ring', furn: ['console', 'medkit'] },
      { at: [10, 3, 13, 6], style: 'hall', furn: ['seat', 'locker'] },
    ],
  },
  {
    id: 'f24_bridge', name: 'Bridge', building: 'nostromop', tier: 4, seed: 124,
    furn: ['console', 'seat'], pens: CORNERS, spawn: [6, 2], exit: { side: 'bottom' },
    tools: { box: 2, cart: 1, horn: 1, crate: 1 }, slime: [1, 3],
    rooms: [
      { at: [0, 0, 13, 1], style: 'rows' },
      { at: [0, 2, 3, 6], style: 'hall', furn: ['seat', 'cat'], fill: 0.2 },
      { at: [4, 2, 9, 6], style: 'blocks', furn: ['console', 'seat', 'cat'] },
      { at: [10, 2, 13, 6], style: 'hall', furn: ['locker', 'seat'], fill: 0.2 },
    ],
  },

  // --- Act 4: The Incontinental Hotel (trick: gold coin floor) ---------------------------------
  {
    id: 'f25_marble_lobby', name: 'Marble Lobby', building: 'incontinental', tier: 4, seed: 125,
    furn: ['palm', 'armchair'], pens: CORNERS, spawn: [6, 3], exit: { side: 'bottom' },
    tools: ALL1, coins: 4,
    rooms: [
      { at: [0, 0, 3, 6], style: 'hall', furn: ['palm', 'armchair', 'bell_cart'], fill: 0.15 },
      { at: [4, 0, 9, 2], style: 'ring', furn: ['coin_counter', 'palm'] },
      { at: [4, 3, 9, 3], style: 'hall', furn: ['palm'] },
      { at: [4, 4, 9, 6], style: 'blocks', furn: ['sofa', 'armchair', 'palm'] },
      { at: [10, 0, 13, 6], style: 'hall', furn: ['palm', 'bell_cart', 'puppy'], fill: 0.15 },
    ],
  },
  {
    id: 'f26_coin_counter', name: 'Coin Counter', building: 'incontinental', tier: 4, seed: 126,
    furn: ['safe', 'armchair'], pens: CORNERS, spawn: [6, 3], exit: { side: 'left', at: 1 },
    tools: ALL1, coins: 3,
    rooms: [
      { at: [0, 0, 6, 2], style: 'rows', furn: ['coin_counter', 'safe'] },
      { at: [7, 0, 13, 2], style: 'blocks', furn: ['safe', 'armchair'] },
      { at: [0, 3, 2, 6], style: 'hall', furn: ['safe', 'palm'] },
      { at: [3, 3, 10, 6], style: 'rows', furn: ['coin_counter', 'armchair'] },
      { at: [11, 3, 13, 6], style: 'hall', furn: ['safe', 'bell_cart'] },
    ],
  },
  {
    id: 'f27_bar', name: 'Bar', building: 'incontinental', tier: 4, seed: 127,
    furn: ['armchair', 'speaker'], pens: CORNERS, spawn: [6, 2], exit: { side: 'right', at: 3 },
    tools: { box: 1, cart: 2, horn: 1, crate: 1 }, coins: 3,
    rooms: [
      { at: [0, 0, 4, 2], style: 'rows', furn: ['bar', 'speaker'] },
      { at: [5, 0, 13, 1], style: 'rows', furn: ['bar', 'armchair'] },
      { at: [5, 2, 13, 4], style: 'blocks', furn: ['sofa', 'armchair', 'speaker'] },
      { at: [0, 3, 4, 6], style: 'hall', furn: ['armchair', 'palm'], fill: 0.2 },
      { at: [5, 5, 13, 6], style: 'rows', furn: ['bar', 'speaker'] },
    ],
  },
  {
    id: 'f28_laundry', name: 'Laundry', building: 'incontinental', tier: 4, seed: 128,
    furn: ['washer', 'bell_cart'], pens: CORNERS, spawn: [6, 4], exit: { side: 'top' },
    tools: { box: 1, cart: 1, horn: 1, crate: 2 }, coins: 3,
    rooms: [
      { at: [0, 0, 13, 0], style: 'hall' },
      { at: [0, 1, 4, 6], style: 'cols' },
      { at: [5, 1, 8, 6], style: 'hall', furn: ['washer', 'mannequin', 'bell_cart'], fill: 0.2 },
      { at: [9, 1, 13, 6], style: 'rows' },
    ],
  },
  {
    id: 'f29_bathhouse', name: 'Bathhouse', building: 'incontinental', tier: 4, seed: 129,
    furn: ['palm', 'armchair'], pens: CORNERS, spawn: [7, 4], exit: { side: 'top' },
    tools: { box: 2, cart: 1, horn: 1, crate: 1 }, coins: 3,
    rooms: [
      { at: [0, 0, 5, 3], style: 'cols', furn: ['bath', 'palm'] },
      { at: [6, 0, 7, 6], style: 'hall', furn: ['palm'] },
      { at: [8, 0, 13, 3], style: 'cols', furn: ['bath', 'armchair'] },
      { at: [0, 4, 5, 6], style: 'blocks', furn: ['palm', 'armchair', 'bath'] },
      { at: [8, 4, 13, 6], style: 'blocks', furn: ['bath', 'palm'] },
    ],
  },
  {
    id: 'f30_nightclub', name: 'Nightclub', building: 'incontinental', tier: 4, seed: 130,
    furn: ['speaker', 'armchair'], pens: CORNERS, spawn: [6, 3], exit: { side: 'bottom' },
    tools: { box: 1, cart: 1, horn: 2, crate: 1 }, coins: 2,
    rooms: [
      { at: [0, 0, 3, 6], style: 'rows', furn: ['bar', 'speaker'] },
      { at: [4, 0, 9, 5], style: 'hall', furn: ['speaker'], fill: 0.1 },
      { at: [4, 6, 9, 6], style: 'hall', furn: ['speaker'] },
      { at: [10, 0, 13, 6], style: 'blocks', furn: ['sofa', 'armchair', 'speaker'] },
    ],
  },
  {
    id: 'f31_tailors', name: "Tailor's", building: 'incontinental', tier: 5, seed: 131,
    furn: ['mannequin', 'armchair'], pens: CORNERS, spawn: [6, 3], exit: { side: 'right', at: 3 },
    tools: { box: 1, cart: 1, horn: 1, crate: 2 }, coins: 2,
    rooms: [
      { at: [0, 0, 6, 2], style: 'hall', fill: 0.3 },
      { at: [7, 0, 13, 2], style: 'rows', furn: ['sofa', 'mannequin'] },
      { at: [0, 3, 13, 3], style: 'hall', furn: ['mannequin'] },
      { at: [0, 4, 4, 6], style: 'cols', furn: ['mannequin'] },
      { at: [5, 4, 9, 6], style: 'ring', furn: ['sofa', 'mannequin'] },
      { at: [10, 4, 13, 6], style: 'hall', furn: ['mannequin', 'safe'], fill: 0.3 },
    ],
  },
  {
    id: 'f32_penthouse', name: 'Penthouse', building: 'incontinental', tier: 5, seed: 132,
    furn: ['palm', 'puppy'], pens: CORNERS, spawn: [6, 2], exit: { side: 'top' },
    tools: { box: 2, cart: 1, horn: 2, crate: 1 }, coins: 2,
    rooms: [
      { at: [0, 0, 4, 3], style: 'ring', furn: ['sofa', 'palm', 'puppy'] },
      { at: [5, 0, 8, 1], style: 'hall', furn: ['palm', 'puppy'] },
      { at: [9, 0, 13, 3], style: 'cols', furn: ['bath', 'palm'] },
      { at: [5, 2, 8, 4], style: 'blocks', furn: ['bar', 'armchair'] },
      { at: [0, 4, 4, 6], style: 'blocks', furn: ['sofa', 'safe', 'palm'] },
      { at: [5, 5, 8, 6], style: 'hall', furn: ['puppy', 'palm'] },
      { at: [9, 4, 13, 6], style: 'rows', furn: ['sofa', 'armchair'] },
    ],
  },

  // --- Act 5: Tropic Blunder film set (trick: smoke machines) ----------------------------------
  {
    id: 'f33_base_camp', name: 'Base Camp', building: 'tropic_blunder', tier: 4, seed: 133,
    furn: ['palm', 'chair'], pens: CORNERS, spawn: [6, 3], exit: { side: 'top' },
    tools: ALL1, smoke: 2,
    rooms: [
      { at: [0, 0, 3, 2], style: 'cols', furn: ['canoe', 'palm'] },
      { at: [4, 0, 9, 2], style: 'blocks', furn: ['sandbags', 'chair', 'light'] },
      { at: [10, 0, 13, 2], style: 'rows', furn: ['mixer', 'speaker'] },
      { at: [0, 3, 13, 3], style: 'hall', furn: ['palm'] },
      { at: [0, 4, 4, 6], style: 'rows', furn: ['buffet', 'chair'] },
      { at: [5, 4, 8, 6], style: 'hall', furn: ['camera', 'light'] },
      { at: [9, 4, 13, 6], style: 'blocks', furn: ['camera', 'light', 'fern'] },
    ],
  },
  {
    id: 'f34_prop_tent', name: 'Prop Tent', building: 'tropic_blunder', tier: 5, seed: 134,
    furn: ['idol', 'drums', 'speaker'], pens: CORNERS, spawn: [7, 3], exit: { side: 'right', at: 1 },
    tools: { box: 1, cart: 1, horn: 1, crate: 2 }, smoke: 2,
    rooms: [
      { at: [0, 0, 5, 6], style: 'hall', fill: 0.3, furn: ['idol', 'drums', 'speaker', 'chair'] },
      { at: [6, 0, 7, 6], style: 'hall', furn: ['light'] },
      { at: [8, 0, 13, 2], style: 'rows', furn: ['mixer', 'drums'] },
      { at: [8, 3, 13, 6], style: 'blocks', furn: ['idol', 'sandbags', 'drums'] },
    ],
  },
  {
    id: 'f35_river_set', name: 'River Set', building: 'tropic_blunder', tier: 5, seed: 135,
    furn: ['fern', 'palm'], pens: CORNERS, spawn: [7, 2], exit: { side: 'left', at: 3 },
    tools: { box: 2, cart: 1, horn: 1, crate: 1 }, smoke: 2,
    rooms: [
      { at: [0, 0, 13, 1], style: 'hall', fill: 0.2 },
      { at: [0, 2, 13, 4], style: 'cols', furn: ['canoe', 'fern'] },
      { at: [0, 5, 13, 6], style: 'hall', fill: 0.25, furn: ['palm', 'fern', 'camera'] },
    ],
  },
  {
    id: 'f36_village_set', name: 'Village Set', building: 'tropic_blunder', tier: 5, seed: 136,
    furn: ['palm', 'fern'], pens: CORNERS, spawn: [6, 3], exit: { side: 'top' },
    tools: { box: 1, cart: 2, horn: 1, crate: 1 }, smoke: 3,
    rooms: [
      { at: [0, 0, 4, 2], style: 'ring', furn: ['drums', 'fern'] },
      { at: [5, 0, 8, 6], style: 'hall', fill: 0.25, furn: ['palm', 'fern', 'idol'] },
      { at: [9, 0, 13, 2], style: 'ring', furn: ['drums', 'palm'] },
      { at: [0, 3, 4, 6], style: 'blocks', furn: ['drums', 'fern', 'palm'] },
      { at: [9, 3, 13, 6], style: 'blocks', furn: ['idol', 'fern', 'palm'] },
    ],
  },
  {
    id: 'f37_temple_set', name: 'Temple Set', building: 'tropic_blunder', tier: 5, seed: 137,
    furn: ['idol', 'fern'], pens: CORNERS, spawn: [6, 1], exit: { side: 'bottom' },
    tools: { box: 1, cart: 1, horn: 2, crate: 2 }, smoke: 3,
    rooms: [
      { at: [0, 0, 13, 0], style: 'hall', furn: ['fern'] },
      { at: [0, 1, 3, 6], style: 'cols' },
      { at: [4, 1, 9, 5], style: 'blocks' },
      { at: [4, 6, 9, 6], style: 'hall', furn: ['light'] },
      { at: [10, 1, 13, 6], style: 'cols', furn: ['idol', 'light'] },
    ],
  },
  {
    id: 'f38_chopper_pad', name: 'Chopper Pad', building: 'tropic_blunder', tier: 5, seed: 138,
    furn: ['sandbags', 'light'], pens: CORNERS, spawn: [6, 2], exit: { side: 'top' },
    tools: { box: 2, cart: 1, horn: 1, crate: 2 }, smoke: 3,
    rooms: [
      { at: [0, 0, 3, 6], style: 'blocks' },
      { at: [4, 0, 9, 1], style: 'hall', furn: ['light', 'camera'] },
      { at: [4, 2, 9, 5], style: 'blocks', furn: ['sandbags', 'speaker'] },
      { at: [4, 6, 9, 6], style: 'hall', furn: ['light'] },
      { at: [10, 0, 13, 6], style: 'rows' },
    ],
  },
  {
    id: 'f39_effects_range', name: 'Effects Range', building: 'tropic_blunder', tier: 5, seed: 139,
    furn: ['sandbags', 'speaker', 'light'], pens: CORNERS, spawn: [6, 3], exit: { side: 'left', at: 3 },
    tools: { box: 1, cart: 2, horn: 2, crate: 2 }, smoke: 3,
    rooms: [
      { at: [0, 0, 6, 2], style: 'hall', fill: 0.35 },
      { at: [7, 0, 13, 2], style: 'blocks', furn: ['mixer', 'speaker'] },
      { at: [0, 3, 13, 3], style: 'hall', furn: ['light'] },
      { at: [0, 4, 4, 6], style: 'blocks', furn: ['sandbags', 'light'] },
      { at: [5, 4, 8, 6], style: 'ring', furn: ['mixer', 'speaker'] },
      { at: [9, 4, 13, 6], style: 'hall', fill: 0.35, furn: ['sandbags', 'drums'] },
    ],
  },
  {
    id: 'f40_wrap_party', name: 'Wrap Party', building: 'tropic_blunder', tier: 5, seed: 140,
    furn: ['speaker', 'drums', 'chair'], pens: CORNERS, spawn: [6, 3], exit: { side: 'top' },
    tools: { box: 1, cart: 2, horn: 2, crate: 2 }, smoke: 3,
    rooms: [
      { at: [0, 0, 4, 3], style: 'rows', furn: ['buffet', 'chair'] },
      { at: [5, 0, 8, 2], style: 'hall', furn: ['speaker', 'drums'] },
      { at: [9, 0, 13, 3], style: 'blocks', furn: ['mixer', 'speaker', 'chair'] },
      { at: [5, 3, 8, 4], style: 'hall', furn: ['drums', 'palm'] },
      { at: [0, 4, 4, 6], style: 'blocks', furn: ['buffet', 'palm', 'chair'] },
      { at: [5, 5, 8, 6], style: 'hall', furn: ['speaker', 'light'] },
      { at: [9, 4, 13, 6], style: 'rows', furn: ['buffet', 'drums'] },
    ],
  },
];
