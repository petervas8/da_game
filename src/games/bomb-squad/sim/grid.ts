import type { Rng } from '@/core/rng';
import { ARENAS, type ArenaId } from '../data/arenas';
import { TUNING } from '../data/tuning';
import {
  F_CENTER, F_DOWN, F_LEFT, F_RIGHT, F_UP, G_BELT, G_ICE, G_LAVA, G_MUD, G_NORMAL, G_PAD, G_VENT, POWERUP_KINDS,
  T_FLOOR, T_HARD, T_SOFT, T_STEEL, type Dir, type FlameTile, type PowerUpKind,
} from './types';

const { cols: COLS, rows: ROWS, tile: TILE } = TUNING;

export const idx = (tx: number, ty: number): number => ty * COLS + tx;
export const tileOf = (px: number): number => Math.floor(px / TILE);
export const centerOf = (t: number): number => t * TILE + TILE / 2;
export const inGrid = (tx: number, ty: number): boolean => tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS;

/** The pad a hero or bomb comes out of: pads pair up in order (0<->1, 2<->3). -1 if unpaired. */
export function padPartner(pads: readonly number[], i: number): number {
  const k = pads.indexOf(i);
  if (k < 0) return -1;
  return pads[k ^ 1] ?? -1;
}

const FLOW_CHARS: Record<string, Dir> = { '>': 'right', '<': 'left', '^': 'up', v: 'down', '1': 'up', '2': 'right', '3': 'down', '4': 'left' };

export interface BuildOptions {
  /** Crate density on eligible floor (default TUNING.softDensity). */
  density?: number;
  /** False turns lava cracks into plain floor. */
  lava?: boolean;
}

export interface BuiltArena {
  tiles: number[];
  ground: number[];
  hidden: (PowerUpKind | null)[];
  pads: number[];
  flow: (Dir | null)[];
  lava: number[];
  drum: boolean[];
  /** Spawn tile index per corner: TL, TR, BR, BL. */
  spawns: number[];
}

function pickKind(rng: Rng): PowerUpKind {
  const w = TUNING.powerupWeights;
  let total = 0;
  for (const k of POWERUP_KINDS) total += w[k];
  let r = rng.next() * total;
  for (const k of POWERUP_KINDS) {
    r -= w[k];
    if (r < 0) return k;
  }
  return 'bomb';
}

/** Builds one round's field. Soft blocks and power-ups are mirrored 4 ways so no corner is luckier. */
export function buildArena(id: ArenaId, rng: Rng, powerupRate: number, opts: BuildOptions = {}): BuiltArena {
  const density = opts.density ?? TUNING.softDensity;
  const lavaOn = opts.lava !== false;
  const map = ARENAS[id].map;
  const n = COLS * ROWS;
  const tiles = new Array<number>(n).fill(T_FLOOR);
  const ground = new Array<number>(n).fill(G_NORMAL);
  const hidden = new Array<PowerUpKind | null>(n).fill(null);
  const eligible = new Array<boolean>(n).fill(false);
  const padsA: number[] = [];
  const padsB: number[] = [];
  const flow = new Array<Dir | null>(n).fill(null);
  const lava = new Array<number>(n).fill(-1);
  const drum = new Array<boolean>(n).fill(false);
  const spawnList: number[] = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const c = map[y][x];
      const i = idx(x, y);
      switch (c) {
        case '#': tiles[i] = T_HARD; break;
        case '.': eligible[i] = true; break;
        case '~': ground[i] = G_ICE; eligible[i] = true; break;
        case 'm': ground[i] = G_MUD; eligible[i] = true; break;
        case '=': ground[i] = G_ICE; break;
        case 'T': ground[i] = G_PAD; padsA.push(i); break;
        case 't': ground[i] = G_PAD; padsB.push(i); break;
        case 'P': spawnList.push(i); break;
        case '>': case '<': case '^': case 'v':
          ground[i] = G_BELT; flow[i] = FLOW_CHARS[c]; break;
        case '1': case '2': case '3': case '4':
          ground[i] = G_VENT; flow[i] = FLOW_CHARS[c]; break;
        case 'L':
          if (lavaOn) {
            ground[i] = G_LAVA;
            // symmetric tiles erupt together; the centre goes first
            const ring = Math.abs(x - (COLS - 1) / 2) + Math.abs(y - (ROWS - 1) / 2);
            lava[i] = TUNING.lavaFirst + Math.round(ring) * TUNING.lavaStagger;
          }
          break;
        case 'O': tiles[i] = T_SOFT; drum[i] = true; break;
        default: break; // ',' plain floor
      }
    }
  }
  for (let y = 0; y <= (ROWS - 1) / 2; y++) {
    for (let x = 0; x <= (COLS - 1) / 2; x++) {
      const orbit = new Set([idx(x, y), idx(COLS - 1 - x, y), idx(x, ROWS - 1 - y), idx(COLS - 1 - x, ROWS - 1 - y)]);
      const soft = rng.chance(density);
      const hasPower = rng.chance(powerupRate);
      const kind = pickKind(rng);
      if (!soft) continue;
      for (const i of orbit) {
        if (!eligible[i]) continue;
        tiles[i] = T_SOFT;
        if (hasPower) hidden[i] = kind;
      }
    }
  }
  const half = { x: (COLS * TILE) / 2, y: (ROWS * TILE) / 2 };
  const spawns = [0, 0, 0, 0];
  for (const s of spawnList) {
    const cx = centerOf(s % COLS);
    const cy = centerOf(Math.floor(s / COLS));
    const right = cx > half.x;
    const bottom = cy > half.y;
    spawns[bottom ? (right ? 2 : 3) : right ? 1 : 0] = s;
  }
  return { tiles, ground, hidden, pads: [...padsA, ...padsB], flow, lava, drum, spawns };
}

/** Interior tiles (not the border) in a clockwise spiral from the top-left, outer ring first. */
export function spiralOrder(): number[] {
  const out: number[] = [];
  let x0 = 1, y0 = 1, x1 = COLS - 2, y1 = ROWS - 2;
  while (x0 <= x1 && y0 <= y1) {
    for (let x = x0; x <= x1; x++) out.push(idx(x, y0));
    for (let y = y0 + 1; y <= y1; y++) out.push(idx(x1, y));
    if (y1 > y0) for (let x = x1 - 1; x >= x0; x--) out.push(idx(x, y1));
    if (x1 > x0) for (let y = y1 - 1; y > y0; y--) out.push(idx(x0, y));
    x0++; y0++; x1--; y1--;
  }
  return out;
}

export const SPIRAL: readonly number[] = spiralOrder();

export interface BlastResult {
  flames: (FlameTile & { i: number })[];
  /** Soft blocks hit (each arm stops at the first one). */
  soft: number[];
  /** Tiles holding a bomb that the blast reaches. */
  bombs: number[];
  /** Tiles with a visible power-up that the blast burns. */
  powerups: number[];
}

export interface BlastWorld {
  tiles: readonly number[];
  powerups: readonly (PowerUpKind | null)[];
}

const ARMS: { dx: number; dy: number; out: number; in: number }[] = [
  { dx: 0, dy: -1, out: F_UP, in: F_DOWN },
  { dx: 1, dy: 0, out: F_RIGHT, in: F_LEFT },
  { dx: 0, dy: 1, out: F_DOWN, in: F_UP },
  { dx: -1, dy: 0, out: F_LEFT, in: F_RIGHT },
];

/**
 * Plus-shaped blast geometry. Arms stop before hard walls / steel, and stop ON the first soft block.
 * Bombs and exposed pickups are affected without blocking the arm. `bombAt` says whether a tile holds a bomb.
 */
export function blastGeometry(world: BlastWorld, bombAt: (i: number) => boolean, tx: number, ty: number, range: number): BlastResult {
  const res: BlastResult = { flames: [], soft: [], bombs: [], powerups: [] };
  const c = { i: idx(tx, ty), x: tx, y: ty, shape: F_CENTER };
  res.flames.push(c);
  for (const arm of ARMS) {
    let prev = c;
    for (let r = 1; r <= range; r++) {
      const x = tx + arm.dx * r;
      const y = ty + arm.dy * r;
      if (!inGrid(x, y)) break;
      const i = idx(x, y);
      const t = world.tiles[i];
      if (t === T_HARD || t === T_STEEL) break;
      prev.shape |= arm.out;
      const f = { i, x, y, shape: arm.in };
      res.flames.push(f);
      prev = f;
      if (t === T_SOFT) { res.soft.push(i); break; }
      if (bombAt(i)) res.bombs.push(i);
      if (world.powerups[i]) res.powerups.push(i);
    }
  }
  return res;
}
