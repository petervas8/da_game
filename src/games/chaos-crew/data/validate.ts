import { createObstacles, isClear, minObstacleDistance, sdObstacle, updateObstacles } from '../sim/geometry';
import type { ArenaDef, Obstacle } from '../sim/types';
import { ARENAS } from './arenas';
import { FIELD, TUNING } from './tuning';

const CELL = 12;
/** Connectivity is tested for a leader plus this much room (head radius + 12 px). */
const CORRIDOR_R = TUNING.headR + 12;

function overlap(a: Obstacle, b: Obstacle): boolean {
  if (a.shape === 'circle' && b.shape === 'circle') return Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r;
  if (a.shape === 'rect' && b.shape === 'rect') {
    return Math.abs(a.x - b.x) < a.hw + b.hw && Math.abs(a.y - b.y) < a.hh + b.hh;
  }
  const c = a.shape === 'circle' ? a : b;
  const r = a.shape === 'rect' ? a : b;
  return sdObstacle(r, c.x, c.y) < c.r;
}

function sampleTicks(arena: ArenaDef): number[] {
  if (!arena.obstacles.some((o) => o.move)) return [0];
  const out: number[] = [];
  for (let sec = 0; sec < 240; sec += 15) out.push(Math.round(sec * 60));
  return out;
}

function floodShare(list: Obstacle[], startX: number, startY: number): { share: number; reached: (x: number, y: number) => boolean } {
  const cols = Math.floor(FIELD.w / CELL);
  const rows = Math.floor(FIELD.h / CELL);
  const free = new Uint8Array(cols * rows);
  let freeCount = 0;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = FIELD.x + i * CELL + CELL / 2;
      const y = FIELD.y + j * CELL + CELL / 2;
      if (isClear(FIELD, list, x, y, CORRIDOR_R)) {
        free[j * cols + i] = 1;
        freeCount++;
      }
    }
  }
  const seen = new Uint8Array(cols * rows);
  const si = Math.floor((startX - FIELD.x) / CELL);
  const sj = Math.floor((startY - FIELD.y) / CELL);
  const stack: number[] = [];
  if (free[sj * cols + si]) {
    stack.push(sj * cols + si);
    seen[sj * cols + si] = 1;
  }
  let reached = 0;
  while (stack.length) {
    const k = stack.pop() as number;
    reached++;
    const i = k % cols;
    const j = (k - i) / cols;
    const nb = [i > 0 ? k - 1 : -1, i < cols - 1 ? k + 1 : -1, j > 0 ? k - cols : -1, j < rows - 1 ? k + cols : -1];
    for (const n of nb) {
      if (n >= 0 && free[n] && !seen[n]) {
        seen[n] = 1;
        stack.push(n);
      }
    }
  }
  return {
    share: freeCount === 0 ? 0 : reached / freeCount,
    reached: (x, y) => {
      const i = Math.floor((x - FIELD.x) / CELL);
      const j = Math.floor((y - FIELD.y) / CELL);
      return i >= 0 && j >= 0 && i < cols && j < rows && seen[j * cols + i] === 1;
    },
  };
}

/**
 * Counts positions where a leader fits (head radius) but has less than `NARROW` px of travel across
 * a gap between two hazards. Such slots are traps: the bounce points the leader back into them.
 */
const NARROW = 24;
const PROBES: [number, number][] = [[1, 0], [0, 1]];
function rayRoom(list: Obstacle[], x: number, y: number, dx: number, dy: number): number {
  for (let d = 4; d <= NARROW; d += 4) {
    if (!isClear(FIELD, list, x + dx * d, y + dy * d, TUNING.headR)) return d - 4;
  }
  return NARROW;
}
function findPockets(list: Obstacle[]): number {
  let count = 0;
  for (let y = FIELD.y + 8; y <= FIELD.y + FIELD.h - 8; y += 8) {
    for (let x = FIELD.x + 8; x <= FIELD.x + FIELD.w - 8; x += 8) {
      if (!isClear(FIELD, list, x, y, TUNING.headR)) continue;
      // Open floor cannot hold a pocket: both sides of a slot must be a hazard within reach.
      // Skipping it keeps the check fast (it runs at many moments of a moving arena's cycle).
      const wall = Math.min(x - FIELD.x, FIELD.x + FIELD.w - x, y - FIELD.y, FIELD.y + FIELD.h - y);
      if (wall > TUNING.headR + NARROW && minObstacleDistance(list, x, y) > TUNING.headR + NARROW) continue;
      for (const [dx, dy] of PROBES) {
        const a = rayRoom(list, x, y, dx, dy);
        const b = rayRoom(list, x, y, -dx, -dy);
        if (a < NARROW && b < NARROW && a + b < NARROW) {
          count++;
          break;
        }
      }
    }
  }
  return count;
}

/**
 * Checks an arena against the rules in arenas.ts. Returns human-readable problems; an empty list
 * means the arena is playable. Moving obstacles are checked at many points of their cycle.
 */
export function validateArena(arena: ArenaDef): string[] {
  const problems: string[] = [];
  const add = (m: string) => {
    if (!problems.includes(m)) problems.push(m);
  };
  const id = arena.id;

  if (arena.spawns.length !== 4) add(`${id}: needs exactly 4 spawns, has ${arena.spawns.length}`);
  for (const [i, s] of arena.spawns.entries()) {
    if (s.x < FIELD.x + 40 || s.x > FIELD.x + FIELD.w - 40 || s.y < FIELD.y + 40 || s.y > FIELD.y + FIELD.h - 40) {
      add(`${id}: spawn ${i} is closer than 40 px to a wall`);
    }
  }

  const ids = new Set<string>();
  for (const o of arena.obstacles) {
    if (ids.has(o.id)) add(`${id}: duplicate obstacle id ${o.id}`);
    ids.add(o.id);
    if (o.move) {
      const m = o.move;
      if (m.speed > 40) add(`${id}: ${o.id} moves faster than 40 px/s`);
      if (m.dwellSec < 1.2) add(`${id}: ${o.id} pauses less than 1.2 s at its ends`);
      if (m.phase < 0 || m.phase >= 1) add(`${id}: ${o.id} phase must be in [0,1)`);
      // A moving prop may never close a lane wall to wall.
      const hw = o.shape === 'rect' ? o.w / 2 : o.r;
      const hh = o.shape === 'rect' ? o.h / 2 : o.r;
      const minX = Math.min(m.ax, m.bx) - hw;
      const maxX = Math.max(m.ax, m.bx) + hw;
      const minY = Math.min(m.ay, m.by) - hh;
      const maxY = Math.max(m.ay, m.by) + hh;
      const gapsX = minX - FIELD.x >= 150 && FIELD.x + FIELD.w - maxX >= 150;
      const gapsY = minY - FIELD.y >= 150 && FIELD.y + FIELD.h - maxY >= 150;
      if (!gapsX && !gapsY) add(`${id}: ${o.id} sweeps too close to the walls (needs 150 px gaps)`);
    }
  }

  const list = createObstacles(arena);
  for (const tick of sampleTicks(arena)) {
    updateObstacles(list, arena, tick);
    for (const o of list) {
      if (o.shape === 'circle') {
        if (o.x - o.r < FIELD.x || o.x + o.r > FIELD.x + FIELD.w || o.y - o.r < FIELD.y || o.y + o.r > FIELD.y + FIELD.h)
          add(`${id}: ${o.id} leaves the field`);
      } else if (
        o.x - o.hw < FIELD.x || o.x + o.hw > FIELD.x + FIELD.w || o.y - o.hh < FIELD.y || o.y + o.hh > FIELD.y + FIELD.h
      ) {
        add(`${id}: ${o.id} leaves the field`);
      }
    }
    for (let a = 0; a < list.length; a++) {
      for (let b = a + 1; b < list.length; b++) {
        if (overlap(list[a], list[b])) add(`${id}: ${list[a].id} overlaps ${list[b].id}`);
      }
    }
    for (const [i, s] of arena.spawns.entries()) {
      for (const o of list) {
        if (sdObstacle(o, s.x, s.y) < TUNING.headR + 30) add(`${id}: spawn ${i} is inside or too near ${o.id}`);
      }
      // 150 px of clear road straight ahead.
      for (let d = 0; d <= 150; d += 6) {
        const x = s.x + Math.cos(s.heading) * d;
        const y = s.y + Math.sin(s.heading) * d;
        if (!isClear(FIELD, list, x, y, TUNING.headR + 6)) {
          add(`${id}: spawn ${i} has no clear 150 px ahead`);
          break;
        }
      }
    }
    const pockets = findPockets(list);
    if (pockets > 0) add(`${id}: ${pockets} grid cells sit in a gap too narrow to turn in (a leader could wedge itself)`);
    // The whole floor must stay connected for a leader with room to turn.
    const fl = floodShare(list, arena.spawns[0].x, arena.spawns[0].y);
    if (fl.share < 0.97) add(`${id}: only ${(fl.share * 100).toFixed(1)}% of the floor is reachable (tick ${tick})`);
    for (const [i, s] of arena.spawns.entries()) {
      if (!fl.reached(s.x, s.y)) add(`${id}: spawn ${i} cannot reach spawn 0 (tick ${tick})`);
    }
  }

  // Guests need doors: enough of the edge must be open.
  let open = 0;
  let total = 0;
  for (let t = FIELD.x + 30; t < FIELD.x + FIELD.w - 30; t += 24) {
    for (const y of [FIELD.y + 54, FIELD.y + FIELD.h - 54]) {
      total++;
      if (isClear(FIELD, list, t, y, TUNING.dancerR + 8)) open++;
    }
  }
  for (let t = FIELD.y + 30; t < FIELD.y + FIELD.h - 30; t += 24) {
    for (const x of [FIELD.x + 54, FIELD.x + FIELD.w - 54]) {
      total++;
      if (isClear(FIELD, list, x, t, TUNING.dancerR + 8)) open++;
    }
  }
  if (open / total < 0.6) add(`${id}: fewer than 60% of the edge doors are open`);

  return problems;
}

export function validateAllArenas(): string[] {
  return Object.values(ARENAS).flatMap(validateArena);
}
