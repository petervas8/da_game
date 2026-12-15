/**
 * Swept AABB platformer physics in pixels. Bodies are anchored at the centre of their feet.
 *
 * Movement is split into sub-steps of at most SUBSTEP px and each sub-step is swept per axis, so
 * nothing tunnels through a floor or a wall even at knockback speeds of 30+ px/tick.
 *
 * Solid pieces block from every side and use the full body width. Thin platforms are only a top
 * surface: you land on them while falling with your feet span (the middle half of the body) over
 * them, you pass up through them, and `ignoreThin` drops through them.
 */
import { LEDGE_POP, SUBSTEP } from './constants';
import type { PlatformState } from './types';

export interface MoveOpts {
  ignoreThin: boolean;
  /** Max height of a solid side that is climbed automatically when walking/rising into it. */
  ledgePop?: number;
}

export interface MoveResult {
  x: number;
  y: number;
  /** Platform index landed on this move, or -1. */
  floor: number;
  ceiling: boolean;
  /** -1 blocked on the left, 1 blocked on the right, 0 free. */
  wall: -1 | 0 | 1;
  popped: boolean;
}

const EPS = 0.5;

/** Horizontal span used to stand on a platform. Solids use the full width so bodies never sink in. */
function standSpan(p: PlatformState, x: number, w: number): boolean {
  const half = p.kind === 'solid' ? w / 2 : w / 4;
  return x + half > p.x && x - half < p.x + p.w;
}

/** Index of the platform the body stands on at (x, y), or -1. */
export function findSupport(platforms: readonly PlatformState[], x: number, y: number, w: number, ignoreThin: boolean): number {
  let best = -1;
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (!p.active) continue;
    if (p.kind === 'thin' && ignoreThin) continue;
    if (Math.abs(y - p.y) > EPS) continue;
    if (!standSpan(p, x, w)) continue;
    if (best < 0 || p.kind === 'solid') best = i;
  }
  return best;
}

/** True if a body at (x,y) overlaps a solid piece (used for teleports and spawns). */
export function overlapsSolid(platforms: readonly PlatformState[], x: number, y: number, w: number, h: number): boolean {
  for (const p of platforms) {
    if (!p.active || p.kind !== 'solid') continue;
    if (x + w / 2 > p.x && x - w / 2 < p.x + p.w && y > p.y + EPS && y - h < p.y + p.h - EPS) return true;
  }
  return false;
}

/**
 * Nearest x at or beside `x` (searching outward, `prefer` side first) where the body is clear of every
 * solid, or null. Used when a body can be set down inside a solid by something other than walking, for
 * example a wide fighter held next to a narrow grabber that stands at a wall.
 */
export function clearSpotX(platforms: readonly PlatformState[], x: number, y: number, w: number, h: number, prefer: -1 | 1): number | null {
  for (let d = 0; d <= 60; d += 2) {
    for (const side of [prefer, -prefer] as const) {
      const nx = x + d * side;
      if (!overlapsSolid(platforms, nx, y, w, h)) return nx;
    }
  }
  return null;
}

function sweepX(platforms: readonly PlatformState[], x: number, y: number, w: number, h: number, dx: number, opts: MoveOpts,
  out: { x: number; y: number; wall: -1 | 0 | 1; popped: boolean; floor: number }): void {
  let nx = x + dx;
  let ny = y;
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (!p.active || p.kind !== 'solid') continue;
    // vertical overlap (strict, so standing on top or touching the bottom is not a wall)
    if (!(ny > p.y + EPS && ny - h < p.y + p.h - EPS)) continue;
    if (dx > 0 && x + w / 2 <= p.x + EPS && nx + w / 2 > p.x) {
      const pop = opts.ledgePop ?? 0;
      if (pop > 0 && ny - p.y <= pop && !overlapsSolid(platforms, nx, p.y, w, h)) {
        ny = p.y; out.popped = true; out.floor = i;
      } else { nx = p.x - w / 2; out.wall = 1; }
    } else if (dx < 0 && x - w / 2 >= p.x + p.w - EPS && nx - w / 2 < p.x + p.w) {
      const pop = opts.ledgePop ?? 0;
      if (pop > 0 && ny - p.y <= pop && !overlapsSolid(platforms, nx, p.y, w, h)) {
        ny = p.y; out.popped = true; out.floor = i;
      } else { nx = p.x + p.w + w / 2; out.wall = -1; }
    }
  }
  out.x = nx;
  out.y = ny;
}

function sweepY(platforms: readonly PlatformState[], x: number, y: number, w: number, h: number, dy: number, opts: MoveOpts,
  out: { y: number; floor: number; ceiling: boolean }): void {
  let ny = y + dy;
  if (dy > 0) {
    let best = -1;
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (!p.active) continue;
      if (p.kind === 'thin' && opts.ignoreThin) continue;
      if (!standSpan(p, x, w)) continue;
      // a platform that rose this tick may have passed our feet; allow for its movement
      if (y <= p.y + EPS + Math.max(0, -p.dy) && ny >= p.y) {
        if (best < 0 || p.y < platforms[best].y) best = i;
      }
    }
    if (best >= 0) { ny = platforms[best].y; out.floor = best; }
  } else if (dy < 0) {
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (!p.active || p.kind !== 'solid') continue;
      if (!(x + w / 2 > p.x && x - w / 2 < p.x + p.w)) continue;
      const bottom = p.y + p.h;
      if (y - h >= bottom - EPS && ny - h < bottom) { ny = bottom + h; out.ceiling = true; }
    }
  }
  out.y = ny;
}

/** Moves a body by (dx, dy) with collision. Stops vertical motion on landing and horizontal on walls. */
export function moveBody(platforms: readonly PlatformState[], x: number, y: number, w: number, h: number,
  dx: number, dy: number, opts: MoveOpts): MoveResult {
  const res: MoveResult = { x, y, floor: -1, ceiling: false, wall: 0, popped: false };
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / SUBSTEP));
  let sx = dx / n;
  let sy = dy / n;
  const xo = { x: 0, y: 0, wall: 0 as -1 | 0 | 1, popped: false, floor: -1 };
  const yo = { y: 0, floor: -1, ceiling: false };
  const popOpts: MoveOpts = { ignoreThin: opts.ignoreThin, ledgePop: opts.ledgePop ?? LEDGE_POP };
  for (let i = 0; i < n; i++) {
    if (sx !== 0) {
      xo.wall = 0; xo.popped = false; xo.floor = -1;
      sweepX(platforms, res.x, res.y, w, h, sx, popOpts, xo);
      res.x = xo.x;
      res.y = xo.y;
      if (xo.popped) { res.popped = true; res.floor = xo.floor; sy = Math.min(sy, 0); }
      if (xo.wall !== 0) { res.wall = xo.wall; sx = 0; }
    }
    if (sy !== 0) {
      yo.floor = -1; yo.ceiling = false;
      sweepY(platforms, res.x, res.y, w, h, sy, opts, yo);
      res.y = yo.y;
      if (yo.floor >= 0) { res.floor = yo.floor; sy = 0; }
      if (yo.ceiling) { res.ceiling = true; sy = 0; }
    }
  }
  return res;
}

export function rectsOverlap(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

/** Gap in px between two rects (0 when they touch or overlap). */
export function rectGap(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number): number {
  const gx = Math.max(0, bx - (ax + aw), ax - (bx + bw));
  const gy = Math.max(0, by - (ay + ah), ay - (by + bh));
  return Math.max(gx, gy);
}
