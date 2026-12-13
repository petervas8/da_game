import { describe, expect, it } from 'vitest';
import { frame, giveFollowers, placeLeader, scenario, stepN, toward, TUNING } from './helpers';

const R = TUNING.baseSpeed / TUNING.turnRate; // turn radius at base speed

function open(sim = scenario(1, { arena: 'wedding_hall' })) {
  // Open corridor east of the cake, between the two east tables.
  placeLeader(sim.state.leaders[0], 700, 262, 0);
  return sim;
}

describe('steering', () => {
  it('moves at a constant speed with no input and never stops', () => {
    const sim = open();
    const l = sim.state.leaders[0];
    const x0 = l.x;
    stepN(sim, 60, [frame()]);
    expect(l.x - x0).toBeCloseTo(TUNING.baseSpeed, 0);
    expect(l.heading).toBeCloseTo(0, 6);
  });

  it('keeps its heading when the stick is released or inside the dead zone', () => {
    const sim = open();
    const l = sim.state.leaders[0];
    l.heading = 0.4;
    stepN(sim, 5, [frame(0.1, 0.05)]);
    expect(l.heading).toBeCloseTo(0.4, 9);
    stepN(sim, 5, [frame()]);
    expect(l.heading).toBeCloseTo(0.4, 9);
  });

  it('turns at no more than the capped turn rate, every tick', () => {
    const sim = open();
    const l = sim.state.leaders[0];
    const cap = TUNING.turnRate / 60 + 1e-9;
    let prev = l.heading;
    for (let i = 0; i < 40; i++) {
      sim.step([toward(Math.PI / 2)]);
      let d = l.heading - prev;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      expect(Math.abs(d)).toBeLessThanOrEqual(cap);
      prev = l.heading;
    }
    // 40 ticks at 3.6 rad/s is 2.4 rad, so it has long since reached 90 degrees.
    expect(l.heading).toBeCloseTo(Math.PI / 2, 6);
  });

  it('draws a circle of radius speed / turnRate when turning flat out', () => {
    const sim = open();
    const l = sim.state.leaders[0];
    // Keep asking for "90 degrees further round": the leader turns at the cap forever.
    const cx = l.x;
    const cy = l.y + R; // turning right (+y is down) from heading 0 -> centre is below
    for (let i = 0; i < 120; i++) {
      sim.step([toward(l.heading + Math.PI / 2)]);
      expect(Math.hypot(l.x - cx, l.y - cy)).toBeGreaterThan(R - 3);
      expect(Math.hypot(l.x - cx, l.y - cy)).toBeLessThan(R + 3);
    }
  });

  it('takes a believable time for a U-turn (tight but not instant)', () => {
    const sim = open();
    const l = sim.state.leaders[0];
    let ticks = 0;
    while (Math.abs(Math.atan2(Math.sin(l.heading - Math.PI), Math.cos(l.heading - Math.PI))) > 0.02 && ticks < 200) {
      sim.step([toward(Math.PI)]);
      ticks++;
    }
    const sec = ticks / 60;
    expect(sec).toBeGreaterThan(0.7);
    expect(sec).toBeLessThan(1.1);
    expect(l.invulnTicks).toBe(0); // it stayed in the open
  });

  it('a 180-degree request never stops or reverses: it keeps turning the same way', () => {
    const sim = open();
    const l = sim.state.leaders[0];
    const xs: number[] = [];
    for (let i = 0; i < 30; i++) {
      sim.step([toward(Math.PI)]);
      xs.push(l.x);
    }
    // Moving the whole time (no standing still) and heading changing steadily.
    expect(Math.hypot(l.x - 700, l.y - 262)).toBeGreaterThan(20);
    expect(Math.abs(l.heading)).toBeGreaterThan(1.5);
  });

  it('digital 8-way input steers cleanly to every compass heading', () => {
    for (let k = 0; k < 8; k++) {
      const sim = open();
      const l = sim.state.leaders[0];
      const a = (k / 8) * Math.PI * 2 - Math.PI;
      const dx = Math.round(Math.cos(a)) || 0;
      const dy = Math.round(Math.sin(a)) || 0;
      const mag = Math.hypot(dx, dy);
      const want = Math.atan2(dy, dx);
      const turn = Math.atan2(Math.sin(want), Math.cos(want));
      // Turning up needs the room above: start lower so the circle fits between the two tables.
      placeLeader(l, 700, turn < -0.01 ? 312 : 262, 0);
      let ticks = 0;
      const err = () => Math.abs(Math.atan2(Math.sin(l.heading - want), Math.cos(l.heading - want)));
      while (err() > 0.01 && ticks < 80) {
        sim.step([frame(dx / mag, dy / mag)]);
        ticks++;
      }
      expect(err()).toBeLessThan(0.01);
      expect(ticks).toBeLessThanOrEqual(Math.ceil(Math.abs(turn) / (TUNING.turnRate / 60)) + 1);
      expect(l.invulnTicks).toBe(0);
    }
  });

  it('ignores NaN input instead of poisoning the position', () => {
    const sim = open();
    const l = sim.state.leaders[0];
    stepN(sim, 10, [frame(NaN, NaN)]);
    expect(Number.isFinite(l.x) && Number.isFinite(l.y) && Number.isFinite(l.heading)).toBe(true);
  });

  it('speed and turn radius follow Hot Sauce and Syrup', () => {
    const sim = open();
    const l = sim.state.leaders[0];
    l.effect = 'hot_sauce';
    l.effectTicks = 300;
    sim.step([frame()]);
    expect(l.speed).toBeCloseTo(TUNING.baseSpeed * TUNING.hotSauceMult, 6);
    l.effect = 'syrup';
    l.effectTicks = 300;
    sim.step([frame()]);
    expect(l.speed).toBeCloseTo(TUNING.baseSpeed * TUNING.syrupMult, 6);
  });

  it('input for a missing player does not crash the sim', () => {
    const sim = open();
    expect(() => sim.step([])).not.toThrow();
  });

  it('followers do not matter for steering', () => {
    const sim = open();
    giveFollowers(sim.state.leaders[0], 6);
    stepN(sim, 10, [toward(Math.PI / 2)]);
    expect(sim.state.leaders[0].heading).toBeGreaterThan(0.3);
  });
});
