/**
 * Motion input parser (pure). Directions are stored in numpad notation relative to facing:
 *
 *   7 8 9      4 = back, 6 = forward, 2 = down, 8 = up, 5 = neutral,
 *   4 5 6      1 / 3 = down-back / down-forward, 7 / 9 = up-back / up-forward.
 *   1 2 3
 *
 * Only two-direction motions exist (ARENA_V2 section 2): back-forward (bf), down-back (db),
 * down-forward (df). Buffers are generous: the first direction may be up to MOTION_WINDOW ticks old,
 * the second up to MOTION_GRACE ticks old, and neutral or other directions may sit in between.
 */
import { MOTION_GRACE, MOTION_HIST, MOTION_WINDOW } from './constants';
import type { AttackButton, Motion, MotionButton } from './types';

const DIAG = 0.38;
const CARD = 0.5;

/** Numpad direction of a stick vector (+y down), mirrored so 6 is always toward `facing`. */
export function dirOf(moveX: number, moveY: number, facing: 1 | -1): number {
  const x = moveX * facing;
  const ax = Math.abs(x);
  const ay = Math.abs(moveY);
  let h = 0;
  let v = 0;
  if (ax >= CARD || (ax >= DIAG && ay >= DIAG)) h = x > 0 ? 1 : -1;
  if (ay >= CARD || (ax >= DIAG && ay >= DIAG)) v = moveY > 0 ? -1 : 1;
  return 5 + h + 3 * v;
}

/** Appends this tick's direction; keeps the last MOTION_HIST entries (newest last). */
export function pushDir(hist: number[], dir: number): void {
  hist.push(dir);
  if (hist.length > MOTION_HIST) hist.splice(0, hist.length - MOTION_HIST);
}

const isDown = (d: number): boolean => d === 1 || d === 2 || d === 3;
const isBack = (d: number): boolean => d === 1 || d === 4 || d === 7;
const isFwd = (d: number): boolean => d === 3 || d === 6 || d === 9;

const PARTS: Record<Motion, [(d: number) => boolean, (d: number) => boolean]> = {
  bf: [isBack, isFwd],
  db: [isDown, isBack],
  df: [isDown, isFwd],
};

/**
 * Tick (age, 0 = this tick) at which the motion's second direction was last entered, or -1 when the
 * motion is not in the history. The second direction must be a different stick position than the
 * first (holding down-forward alone is not a down-forward motion).
 */
export function motionAge(hist: readonly number[], motion: Motion): number {
  const [first, second] = PARTS[motion];
  const n = hist.length;
  // newest second-part entry within the grace window, then a first-part entry before it, inside the window
  for (let i = n - 1; i >= 0 && n - 1 - i < MOTION_GRACE; i--) {
    if (!second(hist[i])) continue;
    // start of this run of the same direction
    let s = i;
    while (s > 0 && hist[s - 1] === hist[i]) s--;
    for (let j = s - 1; j >= 0 && n - 1 - j < MOTION_WINDOW; j--) {
      if (first(hist[j]) && hist[j] !== hist[i]) return n - 1 - s;
    }
  }
  return -1;
}

/** The motion the player just finished, newest first; ties go df, db, bf. Null when none. */
export function detectMotion(hist: readonly number[], allowed: readonly Motion[] = ['df', 'db', 'bf']): Motion | null {
  let best: Motion | null = null;
  let bestAge = Infinity;
  for (const m of allowed) {
    const a = motionAge(hist, m);
    if (a >= 0 && a < bestAge) { best = m; bestAge = a; }
  }
  return best;
}

export function buttonMatches(want: MotionButton, got: AttackButton): boolean {
  if (want === 'any') return true;
  if (want === 'p') return got === 'lp' || got === 'hp';
  if (want === 'k') return got === 'lk' || got === 'hk';
  return want === got;
}

/** The easy-specials direction of the stick ('f', 'b', 'd') or '' (neutral / up). */
export function easyDir(dir: number): 'f' | 'b' | 'd' | '' {
  if (dir === 2 || dir === 1 || dir === 3) return 'd';
  if (dir === 6 || dir === 9) return 'f';
  if (dir === 4 || dir === 7) return 'b';
  return '';
}
