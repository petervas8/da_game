import { TUNING } from '../data/tuning';
import type { Follower, Leader, PathBuffer } from './types';

/**
 * Path history of a leader's head. Followers do not chase each other: each one sits at a fixed
 * ARC LENGTH behind the head on this polyline, so spacing never bunches or stretches when the
 * speed changes (Hot Sauce, Syrup) and the line replays the head's exact path.
 */

/** Straight "pre-history" behind the spawn point so followers added early have somewhere to stand. */
const PREFILL = 400;

export function createPath(x: number, y: number, heading: number): PathBuffer {
  return {
    x: [x - Math.cos(heading) * PREFILL, x],
    y: [y - Math.sin(heading) * PREFILL, y],
    s: [0, PREFILL],
    start: 0,
  };
}

export function pathLength(p: PathBuffer): number {
  return p.s[p.s.length - 1];
}

/** Appends the head position. Ignores moves shorter than 0.01 px. */
export function pathPush(p: PathBuffer, x: number, y: number): void {
  const n = p.x.length;
  const d = Math.hypot(x - p.x[n - 1], y - p.y[n - 1]);
  if (d < 0.01) return;
  p.x.push(x);
  p.y.push(y);
  p.s.push(p.s[n - 1] + d);
}

/** Drops history older than `keep` px behind the head (always leaves one point beyond it). */
export function pathTrim(p: PathBuffer, keep: number): void {
  const sHead = p.s[p.s.length - 1];
  const limit = sHead - keep;
  while (p.start + 2 < p.s.length && p.s[p.start + 1] <= limit) p.start++;
  if (p.start > 256) {
    p.x.splice(0, p.start);
    p.y.splice(0, p.start);
    p.s.splice(0, p.start);
    p.start = 0;
  }
}

const tmp = { x: 0, y: 0, a: 0 };

/** Point `back` px of arc length behind the head. Before the oldest point it extrapolates straight. */
export function pathPointBack(p: PathBuffer, back: number): { x: number; y: number; a: number } {
  const last = p.s.length - 1;
  const target = p.s[last] - back;
  let i = last;
  while (i > p.start && p.s[i - 1] > target) i--;
  return sample(p, i, target);
}

function sample(p: PathBuffer, i: number, target: number): { x: number; y: number; a: number } {
  if (i <= p.start) {
    // Older than we remember: continue the oldest segment backwards.
    const j = p.start;
    const ax = p.x[j + 1] - p.x[j];
    const ay = p.y[j + 1] - p.y[j];
    const len = Math.hypot(ax, ay) || 1;
    const over = p.s[j] - target;
    tmp.x = p.x[j] - (ax / len) * over;
    tmp.y = p.y[j] - (ay / len) * over;
    tmp.a = Math.atan2(ay, ax);
    return tmp;
  }
  const s0 = p.s[i - 1];
  const s1 = p.s[i];
  const t = s1 > s0 ? (target - s0) / (s1 - s0) : 1;
  tmp.x = p.x[i - 1] + (p.x[i] - p.x[i - 1]) * t;
  tmp.y = p.y[i - 1] + (p.y[i] - p.y[i - 1]) * t;
  tmp.a = Math.atan2(p.y[i] - p.y[i - 1], p.x[i] - p.x[i - 1]);
  return tmp;
}

/**
 * Places every follower at its slot: follower k stands (k+1) * spacing of arc length behind the head.
 * One backwards sweep over the history (followers are sorted by distance).
 */
export function layoutFollowers(leader: Leader): void {
  const p = leader.path;
  const f = leader.followers;
  if (f.length === 0) return;
  const last = p.s.length - 1;
  const sHead = p.s[last];
  let i = last;
  for (let k = 0; k < f.length; k++) {
    const target = sHead - (k + 1) * TUNING.spacing;
    while (i > p.start && p.s[i - 1] > target) i--;
    const q = sample(p, i, target);
    const fo = f[k];
    fo.x = q.x;
    fo.y = q.y;
    fo.angle = q.a;
  }
}

/** Counts join ticks (for the catch fly-in). Call once per sim tick. */
export function ageFollowers(leader: Leader): void {
  for (const f of leader.followers) if (f.joinAge < 255) f.joinAge++;
}

export function makeFollower(
  type: Follower['type'],
  trait: Follower['trait'],
  fromX: number,
  fromY: number,
): Follower {
  return { type, trait, x: fromX, y: fromY, angle: 0, joinAge: 0, fromX, fromY };
}
