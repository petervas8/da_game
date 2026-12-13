import { describe, expect, it } from 'vitest';
import { decodeHat, digitalVector, digitalWithHysteresis, radialDeadZone } from '@/core/input/analog';
import { detectGlyphs, readPad } from '@/core/input/gamepad';
import { pad } from './helpers';

describe('dead zone and thresholds', () => {
  it('zeroes inside the radial dead zone', () => {
    expect(radialDeadZone(0.2, 0)).toEqual({ x: 0, y: 0 });
    expect(radialDeadZone(0.17, 0.17)).toEqual({ x: 0, y: 0 }); // |v| = 0.24
  });
  it('rescales to 0..1 past the dead zone', () => {
    expect(radialDeadZone(1, 0).x).toBeCloseTo(1);
    expect(radialDeadZone(0.625, 0).x).toBeCloseTo(0.5);
    const d = radialDeadZone(0, -0.25 - 0.75 / 2);
    expect(d.y).toBeCloseTo(-0.5);
  });
  it('is radial, keeps direction and clamps length', () => {
    const v = radialDeadZone(1, 1);
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(1);
    expect(v.x).toBeCloseTo(v.y);
    expect(radialDeadZone(Number.NaN, 0)).toEqual({ x: 0, y: 0 });
  });
  it('digital threshold has hysteresis', () => {
    expect(digitalWithHysteresis(0.45, false)).toBe(false);
    expect(digitalWithHysteresis(0.55, false)).toBe(true);
    expect(digitalWithHysteresis(0.45, true)).toBe(true);
    expect(digitalWithHysteresis(0.35, true)).toBe(false);
  });
  it('normalises diagonals', () => {
    const v = digitalVector(true, false, false, true);
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(1);
    expect(digitalVector(true, true, false, false)).toEqual({ x: 0, y: 0 });
  });
  it('decodes hats', () => {
    expect(decodeHat(-1)).toEqual({ up: true, down: false, left: false, right: false });
    expect(decodeHat(-3 / 7)).toMatchObject({ right: true, up: false });
    expect(decodeHat(1)).toMatchObject({ up: true, left: true });
    expect(decodeHat(1.2857)).toEqual({ up: false, down: false, left: false, right: false });
  });
});

describe('gamepad reading', () => {
  it('detects glyph families', () => {
    expect(detectGlyphs('Xbox Wireless Controller')).toBe('xbox');
    expect(detectGlyphs('045e-02fd-Controller')).toBe('xbox');
    expect(detectGlyphs('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c)')).toBe('playstation');
    expect(detectGlyphs('Wireless Controller')).toBe('playstation');
    expect(detectGlyphs('8BitDo SN30 Pro')).toBe('generic');
  });
  it('reads standard mapping', () => {
    const r = readPad(pad(0, { pressed: [0, 9, 12], axesVals: [0.9, 0, 0, -1] }));
    expect(r.buttons.a).toBe(true);
    expect(r.buttons.start).toBe(true);
    expect(r.buttons.up).toBe(true);
    expect(r.stick.x).toBeGreaterThan(0.8);
    expect(r.aim.y).toBeCloseTo(-1);
  });
  it('falls back for non-standard pads (axes 0/1, buttons 0-3, hat)', () => {
    const axes = [0, -1, 0.7, 0.7, 0, 0, 0, 0, 0, 0.142857];
    const p = pad(1, { mapping: '', pressed: [3], axesVals: axes, buttons: Array.from({ length: 10 }, (_, i) => ({ pressed: i === 3, value: i === 3 ? 1 : 0 })) });
    const r = readPad(p);
    expect(r.buttons.y).toBe(true);
    expect(r.stick.y).toBeCloseTo(-1);
    expect(r.aim).toEqual({ x: 0, y: 0 });
    expect(r.buttons.down).toBe(true); // hat value 1/7 = down
  });
});
