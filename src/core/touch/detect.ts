/**
 * Touch detection. Pure: the browser facts are passed in, so this runs in unit tests.
 * A phone or tablet = a coarse pointer (or touch points) and no fine pointer anywhere. A laptop with
 * a touch screen and a mouse has a fine pointer, so it is not treated as a phone.
 */
import type { TouchControlsSetting } from '@/core/settings';

export interface TouchEnv {
  /** `(pointer: coarse)` matches: the main pointer is a finger. */
  coarse: boolean;
  /** `(any-pointer: fine)` matches: a mouse, trackpad or pen is present. */
  anyFine: boolean;
  /** `navigator.maxTouchPoints`. */
  maxTouchPoints: number;
}

export function detectTouchDevice(env: TouchEnv): boolean {
  const touchy = env.coarse || env.maxTouchPoints > 0;
  return touchy && !env.anyFine;
}

/** Applies the Auto / On / Off setting to what detection found. */
export function resolveTouchControls(mode: TouchControlsSetting, detected: boolean): boolean {
  if (mode === 'on') return true;
  if (mode === 'off') return false;
  return detected;
}

/** Reads the real browser. Safe when `matchMedia` or `navigator` is missing (node, old browsers). */
export function readTouchEnv(): TouchEnv {
  const g = globalThis as { matchMedia?: (q: string) => { matches: boolean }; navigator?: { maxTouchPoints?: number } };
  const mq = (q: string): boolean => {
    try {
      return g.matchMedia?.(q).matches === true;
    } catch {
      return false;
    }
  };
  return {
    coarse: mq('(pointer: coarse)'),
    anyFine: mq('(any-pointer: fine)'),
    maxTouchPoints: g.navigator?.maxTouchPoints ?? 0,
  };
}
