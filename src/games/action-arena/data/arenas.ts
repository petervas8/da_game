/**
 * Arena layouts as data (GAME_DESIGN 6.5). 960x540 view; blast zones lie outside the frame.
 * Five arenas: rooftop (blimp), temple (rolling boulder, crumbling ledges), jungle (swinging log over
 * a rope bridge), server (moving lift, laser sweep) and wedding (swinging chandeliers, cork volley).
 * The format also covers moving lifts (`motion.path`), swinging platforms (`motion.swing`), laser
 * sweeps (`hazard.kind 'mover'`), swinging logs ('swing') and cork volleys ('volley').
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

export const ARENAS: Readonly<Record<string, ArenaDef>> = {
  rooftop: ROOFTOP,
  temple: TEMPLE,
  jungle: JUNGLE,
  server: SERVER,
  wedding: WEDDING,
};

export const ARENA_IDS: readonly string[] = Object.keys(ARENAS);

export function getArena(id: string): ArenaDef {
  return ARENAS[id] ?? ROOFTOP;
}
