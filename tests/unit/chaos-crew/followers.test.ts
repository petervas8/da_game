import { describe, expect, it } from 'vitest';
import { followerDrawPos } from '@/games/chaos-crew/sim/view';
import { JOIN_TICKS } from '@/games/chaos-crew/sim/types';
import { frame, giveFollowers, placeLeader, scenario, TUNING, toward } from './helpers';

/** Position of the path `back` px behind the head, from our own independent recording. */
function pointBack(hist: { x: number; y: number; s: number }[], back: number): { x: number; y: number } {
  const sHead = hist[hist.length - 1].s;
  const target = sHead - back;
  for (let i = hist.length - 1; i > 0; i--) {
    if (hist[i - 1].s <= target) {
      const a = hist[i - 1];
      const b = hist[i];
      const t = b.s > a.s ? (target - a.s) / (b.s - a.s) : 0;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
  }
  return { x: hist[0].x, y: hist[0].y };
}

describe('followers', () => {
  it('replay the head path at fixed arc-length spacing, also when speed changes', () => {
    const sim = scenario(1, { arena: 'rooftop_party' });
    const l = sim.state.leaders[0];
    placeLeader(l, 70, 100, 0);
    giveFollowers(l, 8);
    const hist = [{ x: l.x, y: l.y, s: 0 }];
    // Fake a long straight history so the first ticks have followers somewhere sensible.
    let worst = 0;
    for (let t = 0; t < 280; t++) {
      if (t === 60) { l.effect = 'hot_sauce'; l.effectTicks = 90; }
      if (t === 180) { l.effect = 'syrup'; l.effectTicks = 90; }
      sim.step([frame()]);
      const last = hist[hist.length - 1];
      hist.push({ x: l.x, y: l.y, s: last.s + Math.hypot(l.x - last.x, l.y - last.y) });
      if (hist[hist.length - 1].s > 8 * TUNING.spacing + 5) {
        for (let k = 0; k < 8; k++) {
          const want = pointBack(hist, (k + 1) * TUNING.spacing);
          const f = l.followers[k];
          worst = Math.max(worst, Math.hypot(f.x - want.x, f.y - want.y));
        }
      }
      expect(l.followers.length).toBe(8);
    }
    expect(worst).toBeLessThan(0.05);
    // On a straight, neighbours are exactly one spacing apart even though speed varied.
    for (let k = 1; k < 8; k++) {
      expect(Math.hypot(l.followers[k].x - l.followers[k - 1].x, l.followers[k].y - l.followers[k - 1].y)).toBeCloseTo(TUNING.spacing, 1);
    }
    expect(l.invulnTicks).toBe(0);
  });

  it('keep spacing within bounds through curves at the base turn rate (no bunching, no stretching)', () => {
    const sim = scenario(1, { arena: 'wedding_open' });
    const l = sim.state.leaders[0];
    placeLeader(l, 700, 262, 0);
    // Four fit round one circle at the base rate, even on Syrup (the tightest circle), without the
    // head meeting its own tail.
    giveFollowers(l, 4);
    let minGap = Infinity;
    let maxGap = 0;
    for (let t = 0; t < 160; t++) {
      if (t === 40) { l.effect = 'hot_sauce'; l.effectTicks = 50; }
      if (t === 100) { l.effect = 'syrup'; l.effectTicks = 50; }
      // A small, steady stick offset: below `snapFrom`, so the circle uses the base turn rate.
      sim.step([toward(l.heading + 0.3)]);
      if (t > 50) {
        let prev = { x: l.x, y: l.y };
        for (const f of l.followers) {
          const d = Math.hypot(f.x - prev.x, f.y - prev.y);
          minGap = Math.min(minGap, d);
          maxGap = Math.max(maxGap, d);
          prev = f;
        }
      }
    }
    // Arc spacing is fixed; the chord on a tight circle is a little shorter, never longer.
    expect(minGap).toBeGreaterThan(TUNING.spacing * 0.85);
    expect(maxGap).toBeLessThanOrEqual(TUNING.spacing + 0.001);
    expect(l.stats.crashes).toBe(0);
  });

  it('the first follower trails the head by one spacing, the tail by n spacings', () => {
    const sim = scenario(1, { arena: 'rooftop_party' });
    const l = sim.state.leaders[0];
    placeLeader(l, 70, 100, 0);
    giveFollowers(l, 5);
    for (let i = 0; i < 120; i++) sim.step([frame()]);
    expect(l.x - l.followers[0].x).toBeCloseTo(TUNING.spacing, 1);
    expect(l.x - l.followers[4].x).toBeCloseTo(5 * TUNING.spacing, 1);
    expect(l.followers[0].angle).toBeCloseTo(0, 5);
  });

  it('each follower keeps its guest type and trait', () => {
    const sim = scenario(1);
    const l = sim.state.leaders[0];
    giveFollowers(l, 3, ['dj', 'dog', 'granny'], ['speedy', 'dancing', 'normal']);
    for (let i = 0; i < 10; i++) sim.step([frame()]);
    expect(l.followers.map((f) => [f.type, f.trait])).toEqual([
      ['dj', 'speedy'],
      ['dog', 'dancing'],
      ['granny', 'normal'],
    ]);
  });

  it('a new follower flies from the catch point to its slot (draw helper)', () => {
    const f = { type: 'dog', trait: 'normal', x: 100, y: 100, angle: 0, joinAge: 0, fromX: 160, fromY: 100 } as const;
    const o = { x: 0, y: 0 };
    followerDrawPos({ ...f }, o);
    expect(o.x).toBe(160);
    followerDrawPos({ ...f, joinAge: JOIN_TICKS }, o);
    expect(o).toEqual({ x: 100, y: 100 });
    followerDrawPos({ ...f, joinAge: 6 }, o);
    expect(o.x).toBeGreaterThan(100);
    expect(o.x).toBeLessThan(160);
  });

  it('path history stays small however long the run is', () => {
    const sim = scenario(1, { arena: 'wedding_hall' });
    const l = sim.state.leaders[0];
    placeLeader(l, 700, 262, 0);
    giveFollowers(l, 5);
    for (let i = 0; i < 1500; i++) sim.step([toward(l.heading + Math.PI / 2)]);
    expect(l.path.x.length).toBeLessThan(500);
  });
});
