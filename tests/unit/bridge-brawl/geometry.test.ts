import { describe, expect, it } from 'vitest';
import {
  pushOutCircleBox,
  pushOutCircleCircle,
  reflect,
  sweepCircleBox,
  sweepCircleCircle,
} from '@/games/bridge-brawl/sim/geometry';

const BOX = { l: 100, t: 100, r: 124, b: 120 };

describe('sweepCircleBox', () => {
  it('hits the left face head on', () => {
    const h = sweepCircleBox(50, 110, 100, 0, 6, BOX)!;
    expect(h.nx).toBe(-1);
    expect(h.ny).toBe(0);
    expect(h.t).toBeCloseTo((100 - 6 - 50) / 100, 9);
    expect(h.flat).toBe(true);
  });

  it('hits each of the four faces with the right normal', () => {
    expect(sweepCircleBox(200, 110, -200, 0, 6, BOX)!.nx).toBe(1);
    expect(sweepCircleBox(112, 20, 0, 200, 6, BOX)!.ny).toBe(-1);
    expect(sweepCircleBox(112, 220, 0, -200, 6, BOX)!.ny).toBe(1);
  });

  it('misses when the move stops short or points away', () => {
    expect(sweepCircleBox(50, 110, 20, 0, 6, BOX)).toBeNull();
    expect(sweepCircleBox(50, 110, -100, 0, 6, BOX)).toBeNull();
    expect(sweepCircleBox(50, 200, 100, 0, 6, BOX)).toBeNull();
  });

  it('corner hit: diagonal normal, flat=false', () => {
    // Aim at the top-left corner (100,100) from up-left at 45 degrees.
    const h = sweepCircleBox(60, 60, 60, 60, 6, BOX)!;
    expect(h).not.toBeNull();
    expect(h.flat).toBe(false);
    expect(h.nx).toBeLessThan(-0.5);
    expect(h.ny).toBeLessThan(-0.5);
    expect(Math.hypot(h.nx, h.ny)).toBeCloseTo(1, 9);
    // The contact point must be exactly r away from the corner.
    const cx = 60 + 60 * h.t;
    const cy = 60 + 60 * h.t;
    expect(Math.hypot(cx - 100, cy - 100)).toBeCloseTo(6, 6);
  });

  it('a ray that grazes past a corner misses', () => {
    // Moving right at y = 100 - 7 passes 7 px above the top face (r = 6): no contact.
    expect(sweepCircleBox(50, 93, 200, 0, 6, BOX)).toBeNull();
    // At y = 100 - 5 it clips the top-left corner circle.
    const h = sweepCircleBox(50, 95, 200, 0, 6, BOX)!;
    expect(h.flat).toBe(false);
  });

  it('seam of two aligned bricks: the face is hit once at the same t', () => {
    const a = { l: 100, t: 100, r: 124, b: 120 };
    const b = { l: 100, t: 120, r: 124, b: 140 };
    const ha = sweepCircleBox(50, 120, 100, 0, 6, a)!;
    const hb = sweepCircleBox(50, 120, 100, 0, 6, b)!;
    expect(ha.t).toBeCloseTo(hb.t, 12);
    expect(ha.nx).toBe(-1);
    expect(hb.nx).toBe(-1);
  });

  it('never tunnels at the fastest speed (540 px/s = 9 px per tick, 4 sub-steps)', () => {
    // A single 24x20 brick, thousands of random approach angles, one sub-step at a time.
    let seed = 12345;
    const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let n = 0; n < 3000; n++) {
      const ang = (rnd() - 0.5) * Math.PI * 0.9;
      let x = 40 + rnd() * 20;
      let y = 90 + rnd() * 40;
      let vx = Math.cos(ang) * 540;
      let vy = Math.sin(ang) * 540;
      let hit = false;
      for (let step = 0; step < 400 && !hit; step++) {
        const dx = (vx / 60) / 4;
        const dy = (vy / 60) / 4;
        const h = sweepCircleBox(x, y, dx, dy, 6, BOX);
        if (h) {
          hit = true;
          x += dx * h.t;
          y += dy * h.t;
          // Contact distance to the box is exactly r.
          const cx = Math.min(Math.max(x, BOX.l), BOX.r);
          const cy = Math.min(Math.max(y, BOX.t), BOX.b);
          expect(Math.hypot(x - cx, y - cy)).toBeGreaterThan(5.99);
          expect(Math.hypot(x - cx, y - cy)).toBeLessThan(6.05);
          const r = reflect(vx, vy, h.nx, h.ny);
          vx = r.vx; vy = r.vy;
        } else {
          x += dx;
          y += dy;
          // Free flight must never end up inside the box.
          expect(x > BOX.l - 6 && x < BOX.r + 6 && y > BOX.t - 6 && y < BOX.b + 6 &&
            Math.hypot(x - Math.min(Math.max(x, BOX.l), BOX.r), y - Math.min(Math.max(y, BOX.t), BOX.b)) < 5.99).toBe(false);
        }
        if (x > 400 || y < -50 || y > 300) break;
      }
    }
  });
});

describe('sweepCircleCircle', () => {
  it('hits a static circle and returns the radial normal', () => {
    const h = sweepCircleCircle(0, 0, 100, 0, 6, 50, 0, 10)!;
    expect(h.t).toBeCloseTo(34 / 100, 9);
    expect(h.nx).toBeCloseTo(-1, 9);
    expect(h.ny).toBeCloseTo(0, 9);
  });
  it('misses when moving away or wide of it', () => {
    expect(sweepCircleCircle(0, 0, -100, 0, 6, 50, 0, 10)).toBeNull();
    expect(sweepCircleCircle(0, 0, 100, 0, 6, 50, 30, 10)).toBeNull();
  });
});

describe('push out', () => {
  it('pushes a circle out of a box along the nearest side', () => {
    const p = pushOutCircleBox(98, 110, 6, BOX)!;
    expect(p.nx).toBe(-1);
    expect(p.x).toBeLessThanOrEqual(94);
  });
  it('handles a centre inside the box', () => {
    const p = pushOutCircleBox(110, 110, 6, BOX)!;
    expect(p).not.toBeNull();
    expect(Math.abs(p.nx) + Math.abs(p.ny)).toBe(1);
  });
  it('returns null when clear', () => {
    expect(pushOutCircleBox(80, 110, 6, BOX)).toBeNull();
    expect(pushOutCircleCircle(0, 0, 6, 50, 0, 10)).toBeNull();
  });
  it('pushes out of a circle', () => {
    const p = pushOutCircleCircle(10, 0, 6, 0, 0, 10)!;
    expect(Math.hypot(p.x, p.y)).toBeGreaterThanOrEqual(16);
    expect(p.nx).toBeCloseTo(1, 9);
  });
});

describe('reflect', () => {
  it('flips the normal component only when moving into the surface', () => {
    expect(reflect(3, 4, -1, 0)).toEqual({ vx: -3, vy: 4 });
    expect(reflect(-3, 4, -1, 0)).toEqual({ vx: -3, vy: 4 });
  });
});
