import { emptyButtons, type ButtonMap } from '@/core/contracts';
import { decodeHat, radialDeadZone, type Vec } from './analog';
import type { GamepadSnapshot, InputDeviceInfo } from './types';

export type GlyphFamily = 'xbox' | 'playstation' | 'generic';

export function detectGlyphs(id: string): GlyphFamily {
  const s = id.toLowerCase();
  if (/xbox|xinput|microsoft|045e/.test(s)) return 'xbox';
  if (/playstation|dualshock|dualsense|sony|054c|wireless controller/.test(s)) return 'playstation';
  return 'generic';
}

/** Raw reading of one pad, before hysteresis: digital buttons (d-pad as directions) and two sticks. */
export interface PadReading {
  buttons: ButtonMap;
  stick: Vec;
  aim: Vec;
}

const STANDARD: [number, keyof ButtonMap][] = [
  [0, 'a'], [1, 'b'], [2, 'x'], [3, 'y'], [4, 'l'], [5, 'r'], [6, 'l2'], [7, 'r2'], [8, 'select'], [9, 'start'],
  [12, 'up'], [13, 'down'], [14, 'left'], [15, 'right'],
];

// Non-standard pads: face buttons usually come first; shoulders, triggers and start/select vary a lot.
const FALLBACK: [number, keyof ButtonMap][] = [
  [0, 'a'], [1, 'b'], [2, 'x'], [3, 'y'], [4, 'l'], [5, 'r'], [6, 'l2'], [7, 'r2'], [8, 'select'], [9, 'start'],
];

/**
 * Analog triggers count as pressed from this value up. The browser's own `pressed` flag is also
 * honoured. Low enough for a light squeeze (block is a held button), high enough that a resting
 * finger on a worn trigger does not fire it.
 */
export const TRIGGER_THRESHOLD = 0.35;
const TRIGGERS = new Set([6, 7]);

/** Axis index commonly used for a DirectInput hat switch (Firefox / Linux). */
const HAT_AXIS = 9;

function btn(p: GamepadSnapshot, i: number): boolean {
  const b = p.buttons[i];
  return !!b && (b.pressed || b.value > (TRIGGERS.has(i) ? TRIGGER_THRESHOLD : 0.5));
}

export function readPad(p: GamepadSnapshot): PadReading {
  const buttons = emptyButtons();
  const ax = (i: number) => p.axes[i] ?? 0;
  const standard = p.mapping === 'standard';
  for (const [i, b] of standard ? STANDARD : FALLBACK) if (btn(p, i)) buttons[b] = true;
  if (!standard) {
    if (p.buttons.length >= 16) {
      if (btn(p, 12)) buttons.up = true;
      if (btn(p, 13)) buttons.down = true;
      if (btn(p, 14)) buttons.left = true;
      if (btn(p, 15)) buttons.right = true;
    }
    if (p.axes.length > HAT_AXIS) {
      const h = decodeHat(ax(HAT_AXIS));
      buttons.up ||= h.up;
      buttons.down ||= h.down;
      buttons.left ||= h.left;
      buttons.right ||= h.right;
    }
  }
  const stick = radialDeadZone(ax(0), ax(1));
  // Non-standard pads often put triggers or a hat on axes 2/3, so only trust a right stick on standard pads.
  const aim = standard && p.axes.length >= 4 ? radialDeadZone(ax(2), ax(3)) : { x: 0, y: 0 };
  return { buttons, stick, aim };
}

export function padInfo(index: number, gamepadId: string, label: (glyphs: GlyphFamily, n: number) => string): InputDeviceInfo {
  const glyphs = detectGlyphs(gamepadId);
  return { id: `pad${index}`, kind: 'gamepad', label: label(glyphs, index + 1), glyphs, connected: true };
}
