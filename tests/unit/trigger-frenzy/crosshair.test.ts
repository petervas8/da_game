import { describe, expect, it } from 'vitest';
import { GAME_H, GAME_W } from '@/core/contracts';
import { magForSpeed, speedForMag, stepAimer, readStick, type Aimer } from '@/games/trigger-frenzy/sim';
import { TUNING } from '@/games/trigger-frenzy/data';
import { frame, idle } from './helpers';

const aimer = (x = 480, y = 270): Aimer => ({ x, y, vx: 0, vy: 0, ramp: 0, precise: false });
const run = (a: Aimer, f: ReturnType<typeof frame>, n: number): void => { for (let i = 0; i < n; i++) stepAimer(a, f); };

describe('speed curve', () => {
  it('is zero at rest, rises with the stick, and tops out at vFast', () => {
    expect(speedForMag(0)).toBe(0);
    let prev = 0;
    for (let m = 0.05; m <= 1.0001; m += 0.05) {
      const v = speedForMag(m);
      expect(v).toBeGreaterThan(prev);
      prev = v;
    }
    expect(speedForMag(1)).toBeCloseTo(TUNING.crosshair.vFast, 5);
  });

  it('is gentle for small pushes and fast for full pushes', () => {
    expect(speedForMag(0.25)).toBeLessThan(110);
    expect(speedForMag(0.5)).toBeLessThan(330);
    expect(speedForMag(1)).toBeGreaterThan(800);
  });

  it('magForSpeed inverts speedForMag', () => {
    for (const m of [0.1, 0.3, 0.6, 0.9]) expect(magForSpeed(speedForMag(m))).toBeCloseTo(m, 3);
    expect(magForSpeed(0)).toBe(0);
    expect(magForSpeed(5000)).toBe(1);
  });
});

describe('crosshair movement', () => {
  it('allows tiny corrections: a light 6-tick nudge moves under 10 px', () => {
    const a = aimer();
    run(a, frame({ mx: 0.22 }), 6);
    const d = a.x - 480;
    expect(d).toBeGreaterThan(1);
    expect(d).toBeLessThan(10);
  });

  it('allows fast sweeps: a full push crosses the screen in about 1.2 s', () => {
    const a = aimer(0, 270);
    let ticks = 0;
    while (a.x < GAME_W && ticks < 200) { stepAimer(a, frame({ mx: 1 - 1e-4, my: 0.0001 })); ticks++; }
    expect(ticks).toBeGreaterThan(60);
    expect(ticks).toBeLessThan(90);
  });

  it('stops quickly once the stick is released (no long drift)', () => {
    const a = aimer(100, 270);
    run(a, frame({ mx: 0.9, my: 0.001 }), 40);
    const x0 = a.x;
    run(a, idle(), 30);
    expect(a.x - x0).toBeLessThan(60);
    expect(a.vx).toBe(0);
  });

  it('reverses quickly when the stick flips', () => {
    const a = aimer(480, 270);
    run(a, frame({ mx: 0.9, my: 0.001 }), 30);
    run(a, frame({ mx: -0.9, my: 0.001 }), 20);
    expect(a.vx).toBeLessThan(0);
  });

  it('B slows the crosshair to about a third', () => {
    const fast = aimer();
    const slow = aimer();
    run(fast, frame({ mx: 0.8, my: 0.001 }), 40);
    run(slow, frame({ mx: 0.8, my: 0.001, held: ['b'] }), 40);
    const rf = fast.x - 480;
    const rs = slow.x - 480;
    expect(rs).toBeLessThan(rf * 0.45);
    expect(rs).toBeGreaterThan(rf * 0.2);
    expect(slow.precise).toBe(true);
  });

  it('precision gives sub-pixel-per-tick control at a light push', () => {
    const a = aimer();
    run(a, frame({ mx: 0.2, my: 0.0001, held: ['b'] }), 30);
    expect(a.x - 480).toBeLessThan(8);
  });

  it('is clamped to the screen on all four sides and drops outward speed', () => {
    const a = aimer(10, 10);
    run(a, frame({ mx: -0.7, my: -0.7 }), 90);
    expect(a.x).toBe(0);
    expect(a.y).toBe(0);
    expect(a.vx).toBe(0);
    expect(a.vy).toBe(0);
    const b = aimer(950, 530);
    run(b, frame({ mx: 0.7, my: 0.7 }), 90);
    expect(b.x).toBe(GAME_W);
    expect(b.y).toBe(GAME_H);
  });

  it('reaches every screen corner from the centre', () => {
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const a = aimer();
      run(a, frame({ mx: sx * 0.707, my: sy * 0.7 }), 200);
      expect(a.x).toBe(sx > 0 ? GAME_W : 0);
      expect(a.y).toBe(sy > 0 ? GAME_H : 0);
    }
  });

  it('sums the right stick into the move stick and clamps the length', () => {
    const s = readStick({ ...idle(), moveX: 0.8, aimX: 0.8, moveY: 0, aimY: 0 });
    expect(s.mag).toBeCloseTo(1, 5);
    expect(s.x).toBeCloseTo(1, 5);
  });

  it('survives NaN and infinite input', () => {
    const a = aimer();
    const f = frame({});
    f.moveX = NaN; f.moveY = Infinity;
    stepAimer(a, f);
    expect(Number.isFinite(a.x)).toBe(true);
    expect(Number.isFinite(a.y)).toBe(true);
  });
});

describe('digital input (keys, d-pad)', () => {
  it('starts slow: a single-tick tap is a nudge of a few pixels', () => {
    const a = aimer();
    stepAimer(a, frame({ held: ['right'] }));
    run(a, idle(), 10);
    expect(a.x - 480).toBeGreaterThan(0.5);
    expect(a.x - 480).toBeLessThan(4);
  });

  it('ramps up while held and sweeps fast after about half a second', () => {
    const a = aimer(0, 270);
    run(a, frame({ held: ['right'] }), 10);
    const early = a.x;
    run(a, frame({ held: ['right'] }), 50);
    expect(early).toBeLessThan(60);
    expect(a.x).toBeGreaterThan(400);
    let ticks = 60;
    while (a.x < GAME_W && ticks < 400) { stepAimer(a, frame({ held: ['right'] })); ticks++; }
    expect(ticks).toBeLessThan(110);
  });

  it('treats an exact (1, 0) move vector like keys, and keeps diagonals normalised', () => {
    const k = readStick(frame({ held: ['right', 'down'] }));
    expect(k.digital).toBe(true);
    expect(Math.hypot(k.x, k.y)).toBeCloseTo(1, 5);
    expect(readStick(frame({ mx: 1, my: 0 })).digital).toBe(true);
    expect(readStick(frame({ mx: 0.93, my: 0.2 })).digital).toBe(false);
  });

  it('restarts the ramp after a release', () => {
    const a = aimer();
    run(a, frame({ held: ['right'] }), 40);
    expect(a.ramp).toBeGreaterThan(30);
    stepAimer(a, idle());
    expect(a.ramp).toBe(0);
  });
});
