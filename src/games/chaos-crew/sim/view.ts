import { TUNING } from '../data/tuning';
import { cardRows } from './scoring';
import { JOIN_TICKS, type ChaosState, type Follower } from './types';

/**
 * Helpers for scenes. They only read state.
 */

/** Where to DRAW a follower: it flies from the catch point to its slot during the first ticks. */
export function followerDrawPos(f: Follower, out: { x: number; y: number }): { x: number; y: number } {
  if (f.joinAge >= JOIN_TICKS) {
    out.x = f.x;
    out.y = f.y;
    return out;
  }
  const t = f.joinAge / JOIN_TICKS;
  const e = 1 - (1 - t) * (1 - t); // ease out
  out.x = Math.round(f.fromX + (f.x - f.fromX) * e);
  out.y = Math.round(f.fromY + (f.y - f.fromY) * e - Math.sin(t * Math.PI) * 10);
  return out;
}

/** Points the player would score right now if the clock ran out (for a live HUD number). */
export function livePoints(state: ChaosState, player: number): number {
  const l = state.leaders[player];
  if (!l) return 0;
  return state.totals[player] + cardRows(l.followers, state.plan.vip).total;
}

/** Seconds left on the clock. */
export function secondsLeft(state: ChaosState): number {
  return state.ticksLeft / 60;
}

/** True for the ticks in which a blinking leader should be drawn faded (about 8 Hz). */
export function blinkOff(invulnTicks: number): boolean {
  return invulnTicks > 0 && Math.floor(invulnTicks / 4) % 2 === 0;
}

/** Hearts shown: full count, plus how far the current heart has drained (0..1, 1 = full). */
export function heartsView(state: ChaosState): { full: number; total: number; partial: number } {
  const full = state.heartsLeft;
  const into = state.ticksLeft - (full - 1) * TUNING.heartTicks;
  return { full, total: state.heartsTotal, partial: full > 0 ? Math.max(0, Math.min(1, into / TUNING.heartTicks)) : 0 };
}
