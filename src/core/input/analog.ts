/** Stick maths. Pure functions, unit tested. */

export const STICK_DEAD_ZONE = 0.25;
export const DIGITAL_ON = 0.5;
/** Hysteresis: a direction that is on turns off only below this, so a stick near 0.5 does not flicker. */
export const DIGITAL_OFF = 0.4;

export interface Vec {
  x: number;
  y: number;
}

/**
 * Radial dead zone, rescaled so output magnitude goes 0..1 from the edge of the dead zone to full tilt.
 * Output length is clamped to 1 (some pads report corners above 1).
 */
export function radialDeadZone(x: number, y: number, dz = STICK_DEAD_ZONE): Vec {
  const fx = Number.isFinite(x) ? x : 0;
  const fy = Number.isFinite(y) ? y : 0;
  const mag = Math.hypot(fx, fy);
  if (mag <= dz) return { x: 0, y: 0 };
  const scaled = Math.min(1, (mag - dz) / (1 - dz));
  return { x: (fx / mag) * scaled, y: (fy / mag) * scaled };
}

/** Clamp vector length to <= 1 without dead zone (virtual devices). */
export function clampLength(x: number, y: number): Vec {
  const fx = Number.isFinite(x) ? x : 0;
  const fy = Number.isFinite(y) ? y : 0;
  const mag = Math.hypot(fx, fy);
  if (mag <= 1) return { x: fx, y: fy };
  return { x: fx / mag, y: fy / mag };
}

/** Threshold with hysteresis. `value` is the signed axis value toward this direction (positive = toward). */
export function digitalWithHysteresis(value: number, wasOn: boolean): boolean {
  return wasOn ? value > DIGITAL_OFF : value > DIGITAL_ON;
}

/** Unit vector from four digital directions (diagonals normalised). */
export function digitalVector(up: boolean, down: boolean, left: boolean, right: boolean): Vec {
  const x = (right ? 1 : 0) - (left ? 1 : 0);
  const y = (down ? 1 : 0) - (up ? 1 : 0);
  if (x !== 0 && y !== 0) return { x: x * Math.SQRT1_2, y: y * Math.SQRT1_2 };
  return { x, y };
}

/** Decodes a DirectInput-style hat axis (8 positions from -1 to 1, anything above ~1 = centred). */
export function decodeHat(v: number): { up: boolean; down: boolean; left: boolean; right: boolean } {
  const none = { up: false, down: false, left: false, right: false };
  if (!Number.isFinite(v) || v > 1.05 || v < -1.05) return none;
  // 8 positions spaced 2/7 apart, starting at up = -1, going clockwise.
  const pos = Math.round((v + 1) / (2 / 7));
  switch (pos) {
    case 0: return { up: true, down: false, left: false, right: false };
    case 1: return { up: true, down: false, left: false, right: true };
    case 2: return { up: false, down: false, left: false, right: true };
    case 3: return { up: false, down: true, left: false, right: true };
    case 4: return { up: false, down: true, left: false, right: false };
    case 5: return { up: false, down: true, left: true, right: false };
    case 6: return { up: false, down: false, left: true, right: false };
    case 7: return { up: true, down: false, left: true, right: false };
    default: return none;
  }
}
