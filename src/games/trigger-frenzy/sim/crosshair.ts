import { GAME_H, GAME_W, SIM_DT, type InputFrame } from '@/core/contracts';
import { TUNING } from '../data/tuning';

/**
 * Crosshair movement. This is the feel of the whole game, so it lives alone and is easy to test.
 *
 * Speed curve: a small stick push gives a crawl (tiny corrections), a full push gives a fast sweep.
 *   v(m) = vSlow * min(1, m / knee) + (vFast - vSlow) * m^curve        (px/s)
 * Velocity eases toward the wanted velocity (accel when speeding up, harder brake when stopping or
 * reversing), so the crosshair has weight but never feels sluggish. B scales the speed down.
 * Digital input (keys, d-pad) has no magnitude, so it gets a hold-time ramp: the first ticks are slow
 * (a tap is a nudge), then it reaches full magnitude after `rampTicks`.
 */

const C = TUNING.crosshair;

export interface Aimer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ramp: number;
  precise: boolean;
}

export interface StickRead {
  x: number;
  y: number;
  /** Length 0..1. */
  mag: number;
  digital: boolean;
}

const finite = (n: number): number => (Number.isFinite(n) ? n : 0);

function isDigitalAxis(a: number): boolean {
  return a === 0 || Math.abs(a - 1) < 1e-3 || Math.abs(a - Math.SQRT1_2) < 1e-3;
}

/** Reads the move stick, the aim stick and the digital directions into one vector. */
export function readStick(f: InputFrame): StickRead {
  let x = finite(f.moveX) + finite(f.aimX);
  let y = finite(f.moveY) + finite(f.aimY);
  let digital = false;
  if (x === 0 && y === 0) {
    // Only held directions (tests, odd devices): same normalisation as the input layer.
    x = (f.held.right ? 1 : 0) - (f.held.left ? 1 : 0);
    y = (f.held.down ? 1 : 0) - (f.held.up ? 1 : 0);
    if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    digital = x !== 0 || y !== 0;
  }
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  const mag = Math.min(1, len);
  if (!digital) {
    const ax = Math.abs(x);
    const ay = Math.abs(y);
    digital = mag > 0.999 && isDigitalAxis(ax) && isDigitalAxis(ay);
  }
  return { x, y, mag, digital };
}

/** Speed in px/s for a stick magnitude 0..1 (no ramp, no precision). */
export function speedForMag(m: number): number {
  if (m <= 0) return 0;
  const mm = Math.min(1, m);
  return C.vSlow * Math.min(1, mm / C.slowKnee) + (C.vFast - C.vSlow) * Math.pow(mm, C.curve);
}

/** Inverse of speedForMag, for bots that think in px/s. */
export function magForSpeed(v: number): number {
  if (v <= 0) return 0;
  if (v >= C.vFast) return 1;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (speedForMag(mid) < v) lo = mid; else hi = mid;
  }
  return hi;
}

const smooth = (u: number): number => { const k = Math.min(1, Math.max(0, u)); return k * k * (3 - 2 * k); };

/** Advance one tick. Mutates `a`. */
export function stepAimer(a: Aimer, f: InputFrame): void {
  const stick = readStick(f);
  a.precise = f.held.b;
  let mag = stick.mag;
  if (stick.mag === 0) {
    a.ramp = 0;
  } else if (stick.digital) {
    a.ramp++;
    mag = stick.mag * (C.rampStart + (1 - C.rampStart) * smooth(a.ramp / C.rampTicks));
  } else {
    a.ramp = 0;
  }
  let speed = speedForMag(mag);
  if (a.precise) speed *= C.precision;
  const tx = stick.x * speed;
  const ty = stick.y * speed;
  const dx = tx - a.vx;
  const dy = ty - a.vy;
  const dm = Math.hypot(dx, dy);
  const braking = a.vx * dx + a.vy * dy < 0;
  const lim = (braking ? C.brake : C.accel) * SIM_DT;
  if (dm <= lim) {
    a.vx = tx;
    a.vy = ty;
  } else {
    a.vx += (dx / dm) * lim;
    a.vy += (dy / dm) * lim;
  }
  a.x += a.vx * SIM_DT;
  a.y += a.vy * SIM_DT;
  if (a.x < 0) { a.x = 0; if (a.vx < 0) a.vx = 0; }
  if (a.x > GAME_W) { a.x = GAME_W; if (a.vx > 0) a.vx = 0; }
  if (a.y < 0) { a.y = 0; if (a.vy < 0) a.vy = 0; }
  if (a.y > GAME_H) { a.y = GAME_H; if (a.vy > 0) a.vy = 0; }
}
