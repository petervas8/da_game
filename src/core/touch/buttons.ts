/**
 * Which optional on-screen buttons a game needs. Pure, so it runs in unit tests.
 * The four face buttons and Menu are always there. L1/R1 and L2/R2 only appear when the game's
 * control list names them, so a phone never shows buttons that do nothing.
 */
import type { ControlHint } from '@/core/contracts';

export interface TouchButtonSet {
  /** L1 / R1 (logical `l`, `r`). */
  shoulders: boolean;
  /** L2 / R2 (logical `l2`, `r2`). */
  triggers: boolean;
}

export const NO_OPTIONAL_TOUCH_BUTTONS: TouchButtonSet = { shoulders: false, triggers: false };

export function touchButtonsFor(controls: readonly Pick<ControlHint, 'button'>[]): TouchButtonSet {
  let shoulders = false;
  let triggers = false;
  for (const c of controls) {
    if (c.button === 'l' || c.button === 'r') shoulders = true;
    else if (c.button === 'l2' || c.button === 'r2') triggers = true;
  }
  return { shoulders, triggers };
}
