import type { ArenaDef, MotionDef, Obstacle, ObstacleDef } from './types';

export const TWO_PI = Math.PI * 2;

/** Wraps an angle to (-PI, PI]. */
export function wrapAngle(a: number): number {
  let r = a % TWO_PI;
  if (r > Math.PI) r -= TWO_PI;
  else if (r <= -Math.PI) r += TWO_PI;
  return r;
}

/** Signed shortest turn from `from` to `to`, in (-PI, PI]. */
export function angleDiff(to: number, from: number): number {
  return wrapAngle(to - from);
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

/** Scratch normal written by `sdObstacle` (avoids allocating per query). */
export const sdNormal = { x: 1, y: 0 };

/**
 * Signed distance from a point to an obstacle's surface: negative inside, positive outside.
 * The outward unit normal is left in `sdNormal`.
 */
export function sdObstacle(o: Obstacle, px: number, py: number): number {
  const dx = px - o.x;
  const dy = py - o.y;
  if (o.shape === 'circle') {
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) {
      sdNormal.x = 1;
      sdNormal.y = 0;
    } else {
      sdNormal.x = dx / len;
      sdNormal.y = dy / len;
    }
    return len - o.r;
  }
  const qx = Math.abs(dx) - o.hw;
  const qy = Math.abs(dy) - o.hh;
  if (qx > 0 || qy > 0) {
    const ox = Math.max(qx, 0);
    const oy = Math.max(qy, 0);
    const len = Math.hypot(ox, oy);
    sdNormal.x = (dx < 0 ? -ox : ox) / len;
    sdNormal.y = (dy < 0 ? -oy : oy) / len;
    return len;
  }
  if (qx > qy) {
    sdNormal.x = dx < 0 ? -1 : 1;
    sdNormal.y = 0;
  } else {
    sdNormal.x = 0;
    sdNormal.y = dy < 0 ? -1 : 1;
  }
  return Math.max(qx, qy);
}

/** Position of a moving obstacle `sec` seconds after the level clock started. */
export function motionAt(m: MotionDef, sec: number): { x: number; y: number; vx: number; vy: number } {
  const len = Math.hypot(m.bx - m.ax, m.by - m.ay);
  const travel = len / m.speed;
  const cycle = 2 * (travel + m.dwellSec);
  let t = (m.phase * cycle + sec) % cycle;
  if (t < 0) t += cycle;
  const ux = (m.bx - m.ax) / len;
  const uy = (m.by - m.ay) / len;
  if (t < travel) {
    const d = t * m.speed;
    return { x: m.ax + ux * d, y: m.ay + uy * d, vx: ux * m.speed, vy: uy * m.speed };
  }
  t -= travel;
  if (t < m.dwellSec) return { x: m.bx, y: m.by, vx: 0, vy: 0 };
  t -= m.dwellSec;
  if (t < travel) {
    const d = t * m.speed;
    return { x: m.bx - ux * d, y: m.by - uy * d, vx: -ux * m.speed, vy: -uy * m.speed };
  }
  return { x: m.ax, y: m.ay, vx: 0, vy: 0 };
}

function obstacleFromDef(def: ObstacleDef): Obstacle {
  return {
    id: def.id,
    sprite: def.sprite,
    shape: def.shape,
    x: def.x,
    y: def.y,
    vx: 0,
    vy: 0,
    r: def.shape === 'circle' ? def.r : 0,
    hw: def.shape === 'rect' ? def.w / 2 : 0,
    hh: def.shape === 'rect' ? def.h / 2 : 0,
    moving: !!def.move,
  };
}

/** Builds the runtime obstacle list at level-clock time 0. */
export function createObstacles(arena: ArenaDef): Obstacle[] {
  const list = arena.obstacles.map(obstacleFromDef);
  updateObstacles(list, arena, 0);
  return list;
}

/** Moves the moving obstacles to where they belong `levelTick` ticks after the level started. */
export function updateObstacles(list: Obstacle[], arena: ArenaDef, levelTick: number): void {
  const sec = levelTick / 60;
  for (let i = 0; i < list.length; i++) {
    const def = arena.obstacles[i];
    if (!def?.move) continue;
    const m = motionAt(def.move, sec);
    const o = list[i];
    o.x = m.x;
    o.y = m.y;
    o.vx = m.vx;
    o.vy = m.vy;
  }
}

/** Smallest signed distance from a point to any obstacle (positive = clear). */
export function minObstacleDistance(list: readonly Obstacle[], px: number, py: number): number {
  let best = Infinity;
  for (let i = 0; i < list.length; i++) {
    const d = sdObstacle(list[i], px, py);
    if (d < best) best = d;
  }
  return best;
}

/** True when a circle of radius `r` at (px,py) overlaps no obstacle and lies inside the field. */
export function isClear(
  field: { x: number; y: number; w: number; h: number },
  list: readonly Obstacle[],
  px: number,
  py: number,
  r: number,
): boolean {
  if (px < field.x + r || px > field.x + field.w - r || py < field.y + r || py > field.y + field.h - r) return false;
  return minObstacleDistance(list, px, py) >= r;
}
