/**
 * Pure 2D collision helpers for a moving circle (the ball) against boxes and circles.
 * "Swept" means the circle moves along (dx, dy) and we find the first time t in [0, 1] it touches.
 * No allocation-heavy code: results are small plain objects.
 */

export interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}

export interface SweepHit {
  /** Fraction of the move (0..1) at which the circle first touches. */
  t: number;
  /** Unit normal pointing from the obstacle toward the circle. */
  nx: number;
  ny: number;
  /** True for a flat face hit, false for a corner (rounded) hit. */
  flat: boolean;
}

/** How far a circle may already sit inside a face before we call it a penetration (pixels). */
const FACE_TOL = 0.02;
/** Extra gap left after a push-out so float error cannot re-trigger the same contact (pixels). */
export const SKIN = 0.001;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * First contact of a circle (centre px,py radius r) moving by (dx,dy) with a box.
 * Faces are tested exactly; the four corners are tested as circles of radius r. The earliest valid
 * contact wins. A circle that already overlaps the box is NOT handled here (see pushOutCircleBox).
 */
export function sweepCircleBox(
  px: number, py: number, dx: number, dy: number, r: number, box: Box,
): SweepHit | null {
  let bestT = Infinity;
  let bnx = 0;
  let bny = 0;
  let bflat = true;

  if (dx > 0) {
    const dist = box.l - r - px;
    if (dist >= -FACE_TOL) {
      const t = Math.max(0, dist / dx);
      const y = py + dy * t;
      if (t <= 1 && y >= box.t && y <= box.b && t < bestT) { bestT = t; bnx = -1; bny = 0; }
    }
  } else if (dx < 0) {
    const dist = px - (box.r + r);
    if (dist >= -FACE_TOL) {
      const t = Math.max(0, dist / -dx);
      const y = py + dy * t;
      if (t <= 1 && y >= box.t && y <= box.b && t < bestT) { bestT = t; bnx = 1; bny = 0; }
    }
  }
  if (dy > 0) {
    const dist = box.t - r - py;
    if (dist >= -FACE_TOL) {
      const t = Math.max(0, dist / dy);
      const x = px + dx * t;
      if (t <= 1 && x >= box.l && x <= box.r && t < bestT) { bestT = t; bnx = 0; bny = -1; }
    }
  } else if (dy < 0) {
    const dist = py - (box.b + r);
    if (dist >= -FACE_TOL) {
      const t = Math.max(0, dist / -dy);
      const x = px + dx * t;
      if (t <= 1 && x >= box.l && x <= box.r && t < bestT) { bestT = t; bnx = 0; bny = 1; }
    }
  }

  // Corners: circle of radius r around each corner, valid only in that corner's outer quadrant.
  const a = dx * dx + dy * dy;
  if (a > 1e-12) {
    for (let k = 0; k < 4; k++) {
      const cx = k & 1 ? box.r : box.l;
      const cy = k & 2 ? box.b : box.t;
      const sx = k & 1 ? 1 : -1;
      const sy = k & 2 ? 1 : -1;
      const ox = px - cx;
      const oy = py - cy;
      const b = ox * dx + oy * dy;
      const c = ox * ox + oy * oy - r * r;
      if (c < 0) continue; // already inside this corner circle: push-out territory
      const disc = b * b - a * c;
      if (disc < 0) continue;
      const t = (-b - Math.sqrt(disc)) / a;
      if (t < 0 || t > 1 || t >= bestT) continue;
      const qx = ox + dx * t;
      const qy = oy + dy * t;
      if (qx * sx < 0 || qy * sy < 0) continue; // contact point is on a flat side: faces cover it
      bestT = t;
      bnx = qx / r;
      bny = qy / r;
      bflat = false;
    }
  }

  if (bestT === Infinity) return null;
  return { t: bestT, nx: bnx, ny: bny, flat: bflat || bnx === 0 || bny === 0 };
}

/** First contact of a moving circle with a static circle of radius R at (cx,cy). */
export function sweepCircleCircle(
  px: number, py: number, dx: number, dy: number, r: number, cx: number, cy: number, R: number,
): SweepHit | null {
  const a = dx * dx + dy * dy;
  if (a < 1e-12) return null;
  const ox = px - cx;
  const oy = py - cy;
  const rr = r + R;
  const c = ox * ox + oy * oy - rr * rr;
  if (c < 0) return null;
  const b = ox * dx + oy * dy;
  if (b >= 0) return null; // moving apart
  const disc = b * b - a * c;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / a;
  if (t < 0 || t > 1) return null;
  const qx = ox + dx * t;
  const qy = oy + dy * t;
  return { t, nx: qx / rr, ny: qy / rr, flat: false };
}

export interface PushOut {
  x: number;
  y: number;
  nx: number;
  ny: number;
}

/** If the circle overlaps the box, the nearest legal centre and the push direction. Else null. */
export function pushOutCircleBox(px: number, py: number, r: number, box: Box): PushOut | null {
  const cx = clamp(px, box.l, box.r);
  const cy = clamp(py, box.t, box.b);
  const dx = px - cx;
  const dy = py - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return null;
  if (d2 > 1e-12) {
    const d = Math.sqrt(d2);
    const nx = dx / d;
    const ny = dy / d;
    return { x: cx + nx * (r + SKIN), y: cy + ny * (r + SKIN), nx, ny };
  }
  // The centre is inside the box: leave through the nearest face.
  const toL = px - box.l;
  const toR = box.r - px;
  const toT = py - box.t;
  const toB = box.b - py;
  const m = Math.min(toL, toR, toT, toB);
  if (m === toL) return { x: box.l - r - SKIN, y: py, nx: -1, ny: 0 };
  if (m === toR) return { x: box.r + r + SKIN, y: py, nx: 1, ny: 0 };
  if (m === toT) return { x: px, y: box.t - r - SKIN, nx: 0, ny: -1 };
  return { x: px, y: box.b + r + SKIN, nx: 0, ny: 1 };
}

/** Push a circle out of a static circle. Null if they do not overlap. */
export function pushOutCircleCircle(
  px: number, py: number, r: number, cx: number, cy: number, R: number,
): PushOut | null {
  const dx = px - cx;
  const dy = py - cy;
  const rr = r + R;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr) return null;
  if (d2 < 1e-12) return { x: cx + rr + SKIN, y: cy, nx: 1, ny: 0 };
  const d = Math.sqrt(d2);
  const nx = dx / d;
  const ny = dy / d;
  return { x: cx + nx * (rr + SKIN), y: cy + ny * (rr + SKIN), nx, ny };
}

/** Reflect a velocity about a unit normal, only if it points into the surface. */
export function reflect(vx: number, vy: number, nx: number, ny: number): { vx: number; vy: number } {
  const dot = vx * nx + vy * ny;
  if (dot >= 0) return { vx, vy };
  return { vx: vx - 2 * dot * nx, vy: vy - 2 * dot * ny };
}
