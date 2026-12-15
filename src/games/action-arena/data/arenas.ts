/**
 * Arena layouts as data (GAME_DESIGN 6.5). 960x540 view; blast zones lie outside the frame.
 * Nine arenas: rooftop (blimp), temple (rolling boulder, crumbling ledges), jungle (swinging log over
 * a rope bridge), server (moving lift, laser sweep) and wedding (swinging chandeliers, cork volley),
 * plus four story places (UPDATE_2 section 2): doomas_manor (stairs, dumbwaiter lift, a charging goat),
 * nostromop (loader cage that rides sideways, steam jets), incontinental (two winch chandeliers, a gold
 * coin shower) and thunderdump (a war-rig flatbed that drives across, a concert truck that barrels through).
 * The format also covers moving lifts (`motion.path`), swinging platforms (`motion.swing`), laser
 * sweeps (`hazard.kind 'mover'`), swinging logs ('swing'), cork volleys ('volley') and steam jets ('jet').
 */
import type { ArenaDef } from '../sim/types';

const BLAST = { x: -200, y: -240, w: 1360, h: 980 };

export const ROOFTOP: ArenaDef = {
  id: 'rooftop',
  name: 'Rooftop Rumble',
  envKey: 'rooftop',
  platforms: [
    { id: 'roof', kind: 'solid', x: 130, y: 420, w: 700, h: 160, sprite: 'arena_rooftop_roof' },
    { id: 'left', kind: 'thin', x: 220, y: 320, w: 150, h: 10, sprite: 'arena_rooftop_ledge' },
    { id: 'right', kind: 'thin', x: 590, y: 320, w: 150, h: 10, sprite: 'arena_rooftop_ledge' },
    { id: 'top', kind: 'thin', x: 405, y: 226, w: 150, h: 10, sprite: 'arena_rooftop_ledge' },
  ],
  blast: BLAST,
  spawns: [{ x: 260, y: 420 }, { x: 700, y: 420 }, { x: 400, y: 420 }, { x: 560, y: 420 }],
  respawns: [{ x: 300, y: 150 }, { x: 660, y: 150 }, { x: 480, y: 120 }],
  itemZone: { minX: 170, maxX: 790, y: 30 },
  hazard: {
    // The billboard blimp drifts across at platform height and bumps whoever it touches.
    kind: 'mover', id: 'blimp', interval: [60 * 18, 60 * 26], warn: 120, duration: 420,
    w: 130, h: 52, from: { x: -120, y: 286 }, to: { x: 1080, y: 286 }, mirror: true,
    hit: { damage: 6, kbBase: 55, kbGrowth: 30, angle: 50, dir: 'position', rehit: 40, hitstop: 4 },
    sprite: 'arena_hazard_blimp',
  },
};

export const TEMPLE: ArenaDef = {
  id: 'temple',
  name: 'Lost Temple',
  envKey: 'temple',
  platforms: [
    { id: 'base', kind: 'solid', x: 150, y: 440, w: 660, h: 140, sprite: 'arena_temple_base' },
    { id: 'step', kind: 'solid', x: 250, y: 408, w: 460, h: 32, sprite: 'arena_temple_step' },
    { id: 'shrine', kind: 'solid', x: 370, y: 376, w: 220, h: 32, sprite: 'arena_temple_shrine' },
    { id: 'top', kind: 'thin', x: 420, y: 270, w: 120, h: 10, sprite: 'arena_temple_ledge' },
    {
      id: 'crumbleL', kind: 'thin', x: 60, y: 330, w: 120, h: 12, sprite: 'arena_temple_crumble',
      crumble: { stand: 70, shake: 40, gone: 300 },
    },
    {
      id: 'crumbleR', kind: 'thin', x: 780, y: 330, w: 120, h: 12, sprite: 'arena_temple_crumble',
      crumble: { stand: 70, shake: 40, gone: 300 },
    },
  ],
  blast: BLAST,
  spawns: [{ x: 210, y: 440 }, { x: 750, y: 440 }, { x: 320, y: 408 }, { x: 640, y: 408 }],
  respawns: [{ x: 300, y: 170 }, { x: 660, y: 170 }, { x: 480, y: 140 }],
  itemZone: { minX: 180, maxX: 780, y: 30 },
  hazard: {
    // A boulder rolls out of a door in the shrine and tumbles down the steps.
    kind: 'roller', id: 'boulder', interval: [60 * 16, 60 * 24], warn: 100, maxTicks: 360,
    w: 44, h: 44, spawns: [{ x: 392, y: 376, vx: -4.5 }, { x: 568, y: 376, vx: 4.5 }],
    hit: { damage: 14, kbBase: 48, kbGrowth: 60, angle: 40, dir: 'facing', hitstop: 6 },
    sprite: 'arena_hazard_boulder',
  },
};

export const JUNGLE: ArenaDef = {
  id: 'jungle',
  name: 'Jungle Canopy',
  envKey: 'jungle',
  platforms: [
    { id: 'treeL', kind: 'solid', x: 110, y: 400, w: 310, h: 160, sprite: 'arena_jungle_tree_l' },
    { id: 'treeR', kind: 'solid', x: 540, y: 400, w: 310, h: 160, sprite: 'arena_jungle_tree_r' },
    // The rope bridge sags a little lower than the tree tops and is the only way across.
    { id: 'bridge', kind: 'thin', x: 420, y: 408, w: 120, h: 10, sprite: 'arena_jungle_bridge' },
    { id: 'branchL', kind: 'thin', x: 160, y: 300, w: 130, h: 10, sprite: 'arena_jungle_branch' },
    { id: 'branchR', kind: 'thin', x: 670, y: 300, w: 130, h: 10, sprite: 'arena_jungle_branch' },
    { id: 'top', kind: 'thin', x: 405, y: 215, w: 150, h: 10, sprite: 'arena_jungle_branch' },
  ],
  blast: BLAST,
  spawns: [{ x: 200, y: 400 }, { x: 760, y: 400 }, { x: 330, y: 400 }, { x: 630, y: 400 }],
  respawns: [{ x: 300, y: 150 }, { x: 660, y: 150 }, { x: 480, y: 120 }],
  itemZone: { minX: 150, maxX: 810, y: 30 },
  hazard: {
    // A heavy log on two vines swings through the gap and over the trees. The vines twitch first.
    kind: 'swing', id: 'log', interval: [60 * 15, 60 * 22], warn: 100, duration: 600,
    w: 96, h: 30, pivot: { x: 480, y: 30 }, length: 350, amplitude: 0.95, period: 150,
    hit: { damage: 10, kbBase: 48, kbGrowth: 55, angle: 40, dir: 'facing', rehit: 40, hitstop: 5 },
    sprite: 'arena_hazard_log',
  },
};

export const SERVER: ArenaDef = {
  id: 'server',
  name: 'Server Room',
  envKey: 'server',
  platforms: [
    { id: 'floor', kind: 'solid', x: 60, y: 430, w: 840, h: 150, sprite: 'arena_server_floor' },
    // Server racks stand at both ends: walls far apart, so there is a lot of flat floor between them.
    { id: 'rackL', kind: 'solid', x: 60, y: 330, w: 40, h: 100, sprite: 'arena_server_rack' },
    { id: 'rackR', kind: 'solid', x: 860, y: 330, w: 40, h: 100, sprite: 'arena_server_rack' },
    { id: 'shelfL', kind: 'thin', x: 170, y: 320, w: 140, h: 10, sprite: 'arena_server_shelf' },
    { id: 'shelfR', kind: 'thin', x: 650, y: 320, w: 140, h: 10, sprite: 'arena_server_shelf' },
    // Maintenance lift in the middle: from just above the floor up to the high ground.
    {
      id: 'lift', kind: 'thin', x: 430, y: 330, w: 100, h: 12, sprite: 'arena_server_lift',
      motion: { kind: 'path', points: [{ x: 0, y: 0 }, { x: 0, y: -110 }], period: 420 },
    },
  ],
  blast: BLAST,
  spawns: [{ x: 220, y: 430 }, { x: 740, y: 430 }, { x: 340, y: 430 }, { x: 620, y: 430 }],
  respawns: [{ x: 300, y: 160 }, { x: 660, y: 160 }, { x: 480, y: 130 }],
  itemZone: { minX: 140, maxX: 820, y: 30 },
  hazard: {
    // A red security laser sweeps the room, floor to about knee-high above the shelves. A warning line
    // shows where it starts. The lift's top position is out of its reach.
    kind: 'mover', id: 'laser', interval: [60 * 15, 60 * 22], warn: 120, duration: 360,
    w: 12, h: 140, from: { x: 40, y: 360 }, to: { x: 920, y: 360 }, mirror: true,
    hit: { damage: 8, kbBase: 42, kbGrowth: 40, angle: 55, dir: 'position', rehit: 40, hitstop: 4 },
    sprite: 'arena_hazard_laser',
  },
};

export const WEDDING: ArenaDef = {
  id: 'wedding',
  name: 'Wedding Crashers',
  envKey: 'wedding',
  platforms: [
    { id: 'ballroom', kind: 'solid', x: 50, y: 420, w: 860, h: 140, sprite: 'arena_wedding_floor' },
    // Two chandeliers swing on chains from the ceiling. Different periods keep them out of step.
    {
      id: 'chandL', kind: 'thin', x: 192, y: 300, w: 120, h: 12, sprite: 'arena_wedding_chandelier',
      motion: { kind: 'swing', pivot: { x: 290, y: 60 }, length: 240, amplitude: 0.42, period: 260 },
    },
    {
      id: 'chandR', kind: 'thin', x: 648, y: 300, w: 120, h: 12, sprite: 'arena_wedding_chandelier',
      motion: { kind: 'swing', pivot: { x: 670, y: 60 }, length: 240, amplitude: 0.42, period: 320 },
    },
    { id: 'stage', kind: 'thin', x: 405, y: 330, w: 150, h: 10, sprite: 'arena_wedding_stage' },
  ],
  blast: BLAST,
  spawns: [{ x: 160, y: 420 }, { x: 800, y: 420 }, { x: 320, y: 420 }, { x: 640, y: 420 }],
  respawns: [{ x: 300, y: 160 }, { x: 660, y: 160 }, { x: 480, y: 130 }],
  itemZone: { minX: 110, maxX: 850, y: 30 },
  hazard: {
    // Champagne bottles pop and corks fly in an arc from one side of the ballroom (6 corks).
    kind: 'volley', id: 'corks', interval: [60 * 14, 60 * 20], warn: 90, duration: 240,
    origins: [{ x: 30, y: 330 }, { x: 930, y: 330 }], count: 6, speed: 7, angles: [8, 32],
    w: 14, h: 14, gravity: 0.12,
    hit: { damage: 7, kbBase: 36, kbGrowth: 40, angle: 40, hitstop: 4 }, sprite: 'arena_hazard_cork',
  },
};

export const DOOMAS_MANOR: ArenaDef = {
  id: 'doomas_manor',
  name: 'Le Doomas Manor',
  envKey: 'doomas_manor',
  platforms: [
    { id: 'hall', kind: 'solid', x: 50, y: 420, w: 860, h: 140, sprite: 'arena_doomas_manor_floor' },
    // Two grand staircases climb from the walls. The dumbwaiter between them rides up to the chandelier.
    { id: 'stairL1', kind: 'thin', x: 60, y: 350, w: 150, h: 10, sprite: 'arena_doomas_manor_step' },
    { id: 'stairL2', kind: 'thin', x: 200, y: 280, w: 150, h: 10, sprite: 'arena_doomas_manor_step' },
    { id: 'stairR1', kind: 'thin', x: 750, y: 350, w: 150, h: 10, sprite: 'arena_doomas_manor_step' },
    { id: 'stairR2', kind: 'thin', x: 610, y: 280, w: 150, h: 10, sprite: 'arena_doomas_manor_step' },
    {
      id: 'dumbwaiter', kind: 'thin', x: 430, y: 350, w: 100, h: 12, sprite: 'arena_doomas_manor_lift',
      motion: { kind: 'path', points: [{ x: 0, y: 0 }, { x: 0, y: -120 }], period: 480 },
    },
    { id: 'chandelier', kind: 'thin', x: 420, y: 170, w: 120, h: 12, sprite: 'arena_doomas_manor_chandelier' },
  ],
  blast: BLAST,
  spawns: [{ x: 160, y: 420 }, { x: 800, y: 420 }, { x: 320, y: 420 }, { x: 640, y: 420 }],
  respawns: [{ x: 300, y: 150 }, { x: 660, y: 150 }, { x: 480, y: 100 }],
  itemZone: { minX: 110, maxX: 850, y: 30 },
  hazard: {
    // The family goat bursts out of a servants' door at floor level and charges across the hall.
    // The staircases are out of its way: hop up a step.
    kind: 'roller', id: 'goat', interval: [60 * 14, 60 * 20], warn: 100, maxTicks: 420,
    w: 40, h: 34, spawns: [{ x: 76, y: 420, vx: 3.8 }, { x: 884, y: 420, vx: -3.8 }],
    hit: { damage: 11, kbBase: 44, kbGrowth: 50, angle: 45, dir: 'facing', hitstop: 5 },
    sprite: 'arena_hazard_goat',
  },
};

export const NOSTROMOP: ArenaDef = {
  id: 'nostromop',
  name: 'Freighter Nostromop',
  envKey: 'nostromop',
  platforms: [
    { id: 'deck', kind: 'solid', x: 60, y: 430, w: 840, h: 150, sprite: 'arena_nostromop_floor' },
    { id: 'rackL', kind: 'solid', x: 60, y: 330, w: 40, h: 100, sprite: 'arena_nostromop_rack' },
    { id: 'rackR', kind: 'solid', x: 860, y: 330, w: 40, h: 100, sprite: 'arena_nostromop_rack' },
    { id: 'shelfL', kind: 'thin', x: 130, y: 300, w: 140, h: 10, sprite: 'arena_nostromop_shelf' },
    { id: 'shelfR', kind: 'thin', x: 690, y: 300, w: 140, h: 10, sprite: 'arena_nostromop_shelf' },
    { id: 'shelfTop', kind: 'thin', x: 410, y: 220, w: 140, h: 10, sprite: 'arena_nostromop_shelf' },
    {
      // The power loader's cargo cage rides across the bay and carries whoever stands on it.
      id: 'loader', kind: 'thin', x: 250, y: 350, w: 100, h: 12, sprite: 'arena_nostromop_lift',
      motion: { kind: 'path', points: [{ x: 0, y: 0 }, { x: 360, y: 0 }], period: 600 },
    },
  ],
  blast: BLAST,
  spawns: [{ x: 260, y: 430 }, { x: 700, y: 430 }, { x: 360, y: 430 }, { x: 600, y: 430 }],
  respawns: [{ x: 300, y: 160 }, { x: 660, y: 160 }, { x: 480, y: 120 }],
  itemZone: { minX: 140, maxX: 820, y: 30 },
  hazard: {
    // A steam pipe bursts under one of three floor grilles. The grille glows first, then the jet
    // shoots up for about a second and a half. The shelves and the loader's upper path stay clear.
    kind: 'jet', id: 'steam', interval: [60 * 11, 60 * 17], warn: 100, duration: 90,
    w: 40, h: 120, vents: [{ x: 170, y: 430 }, { x: 480, y: 430 }, { x: 790, y: 430 }],
    hit: { damage: 9, kbBase: 46, kbGrowth: 42, angle: 80, dir: 'position', rehit: 30, hitstop: 4 },
    sprite: 'arena_hazard_steam',
  },
};

export const INCONTINENTAL: ArenaDef = {
  id: 'incontinental',
  name: 'The Incontinental Hotel',
  envKey: 'incontinental',
  platforms: [
    { id: 'lobby', kind: 'solid', x: 50, y: 420, w: 860, h: 140, sprite: 'arena_incontinental_floor' },
    { id: 'stageL', kind: 'thin', x: 60, y: 330, w: 150, h: 10, sprite: 'arena_incontinental_stage' },
    { id: 'stageR', kind: 'thin', x: 750, y: 330, w: 150, h: 10, sprite: 'arena_incontinental_stage' },
    { id: 'stageTop', kind: 'thin', x: 405, y: 225, w: 150, h: 10, sprite: 'arena_incontinental_stage' },
    // Two chandeliers hang on winches and trade places: one rises while the other sinks.
    {
      id: 'winchL', kind: 'thin', x: 240, y: 350, w: 120, h: 12, sprite: 'arena_incontinental_chandelier',
      motion: { kind: 'path', points: [{ x: 0, y: 0 }, { x: 0, y: -80 }], period: 360 },
    },
    {
      id: 'winchR', kind: 'thin', x: 600, y: 270, w: 120, h: 12, sprite: 'arena_incontinental_chandelier',
      motion: { kind: 'path', points: [{ x: 0, y: 0 }, { x: 0, y: 80 }], period: 360 },
    },
  ],
  blast: BLAST,
  spawns: [{ x: 160, y: 420 }, { x: 800, y: 420 }, { x: 320, y: 420 }, { x: 640, y: 420 }],
  respawns: [{ x: 300, y: 150 }, { x: 660, y: 150 }, { x: 480, y: 110 }],
  itemZone: { minX: 110, maxX: 850, y: 30 },
  hazard: {
    // Gold coin shower: the coin counter overflows. Coins rain down from a corner of the ceiling in
    // a fan toward the middle. Slow, but they come in a crowd, so find a gap.
    kind: 'volley', id: 'coins', interval: [60 * 13, 60 * 19], warn: 90, duration: 300,
    origins: [{ x: 40, y: 50 }, { x: 920, y: 50 }], count: 10, speed: 5, angles: [-52, -16],
    w: 14, h: 14, gravity: 0.12,
    hit: { damage: 6, kbBase: 34, kbGrowth: 36, angle: 55, hitstop: 3 }, sprite: 'arena_hazard_coin',
  },
};

export const THUNDERDUMP: ArenaDef = {
  id: 'thunderdump',
  name: 'Thunderdump Scrapyard',
  envKey: 'thunderdump',
  platforms: [
    { id: 'rig', kind: 'solid', x: 130, y: 420, w: 700, h: 160, sprite: 'arena_thunderdump_roof' },
    { id: 'ledgeL', kind: 'thin', x: 170, y: 290, w: 150, h: 10, sprite: 'arena_thunderdump_ledge' },
    { id: 'ledgeR', kind: 'thin', x: 640, y: 290, w: 150, h: 10, sprite: 'arena_thunderdump_ledge' },
    {
      // A trailer flatbed drives back and forth over the deck and carries whoever stands on it.
      id: 'trailer', kind: 'thin', x: 140, y: 360, w: 150, h: 10, sprite: 'arena_thunderdump_ledge',
      motion: { kind: 'path', points: [{ x: 0, y: 0 }, { x: 520, y: 0 }], period: 720 },
    },
  ],
  blast: BLAST,
  spawns: [{ x: 220, y: 420 }, { x: 740, y: 420 }, { x: 360, y: 420 }, { x: 600, y: 420 }],
  respawns: [{ x: 300, y: 150 }, { x: 660, y: 150 }, { x: 480, y: 120 }],
  itemZone: { minX: 170, maxX: 790, y: 30 },
  hazard: {
    // The guitar-flame concert truck barrels across the deck at floor height with a long warning.
    // Its roof is below the ledges: jump up.
    kind: 'mover', id: 'truck', interval: [60 * 16, 60 * 23], warn: 120, duration: 300,
    w: 112, h: 90, from: { x: -130, y: 374 }, to: { x: 1090, y: 374 }, mirror: true,
    hit: { damage: 13, kbBase: 52, kbGrowth: 55, angle: 45, dir: 'position', rehit: 40, hitstop: 5 },
    sprite: 'arena_hazard_truck',
  },
};

export const ARENAS: Readonly<Record<string, ArenaDef>> = {
  rooftop: ROOFTOP,
  temple: TEMPLE,
  jungle: JUNGLE,
  server: SERVER,
  wedding: WEDDING,
  doomas_manor: DOOMAS_MANOR,
  nostromop: NOSTROMOP,
  incontinental: INCONTINENTAL,
  thunderdump: THUNDERDUMP,
};

export const ARENA_IDS: readonly string[] = Object.keys(ARENAS);

export function getArena(id: string): ArenaDef {
  return ARENAS[id] ?? ROOFTOP;
}
