import { describe, expect, it } from 'vitest';
import { CHAR_MINI_HEIGHT } from '@/core/contracts';
import { frame, giveFollowers, placeLeader, scenario, stepN, toward, TUNING } from './helpers';

/** Tightest turn radius (stick far from the heading). */
const R = TUNING.baseSpeed / TUNING.snapTurnRate;

function open(sim = scenario(1, { arena: 'wedding_open' })) {
  // The empty level-1 hall: nothing to bump into while a test turns.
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
    const cap = TUNING.snapTurnRate / 60 + 1e-9;
    let prev = l.heading;
    for (let i = 0; i < 40; i++) {
      sim.step([toward(Math.PI / 2)]);
      let d = l.heading - prev;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      expect(Math.abs(d)).toBeLessThanOrEqual(cap);
      prev = l.heading;
    }
    expect(l.heading).toBeCloseTo(Math.PI / 2, 6);
  });

  it('small corrections stay gentle: near the target only the base turn rate applies', () => {
    const sim = open();
    const l = sim.state.leaders[0];
    sim.step([toward(0.2)]);
    expect(l.heading).toBeCloseTo(TUNING.turnRate / 60, 6);
  });

  it('draws a tight circle of radius speed / snapTurnRate when the stick is held far round', () => {
    const sim = open();
    const l = sim.state.leaders[0];
    // Keep asking for "90 degrees further round": the leader turns at the snap cap forever.
    const cx = l.x;
    const cy = l.y + R; // turning right (+y is down) from heading 0 -> centre is below
    for (let i = 0; i < 120; i++) {
      sim.step([toward(l.heading + Math.PI / 2)]);
      expect(Math.hypot(l.x - cx, l.y - cy)).toBeGreaterThan(R - 2);
      expect(Math.hypot(l.x - cx, l.y - cy)).toBeLessThan(R + 2);
    }
  });

  it('feel numbers (UPDATE_2 "not floaty"): a U-turn in under 0.45 s, a right angle in under 0.25 s', () => {
    const turnTime = (want: number) => {
      const sim = open();
      const l = sim.state.leaders[0];
      let ticks = 0;
      while (Math.abs(Math.atan2(Math.sin(l.heading - want), Math.cos(l.heading - want))) > 0.02 && ticks < 200) {
        sim.step([toward(want)]);
        ticks++;
      }
      expect(l.invulnTicks).toBe(0); // it stayed in the open
      return ticks / 60;
    };
    const uTurn = turnTime(Math.PI);
    const right = turnTime(Math.PI / 2);
    // The old game took 0.87 s for a U-turn and 0.44 s for a right angle.
    expect(uTurn).toBeLessThan(0.45);
    expect(uTurn).toBeGreaterThan(0.2); // still an arc, never an instant flip into the own line
    expect(right).toBeLessThan(0.25);
  });

  it('mini scale (UPDATE_3): about twice the room, same lively speed, tighter turn circles', () => {
    // Update 2 had speed 165, head 8, line spacing 30, catch radius 26: radii 15 px (fast turn) and 29 px.
    // The body is 2/3 the size; the turning circle must shrink with it so steering stays tight.
    expect(TUNING.baseSpeed).toBeGreaterThan(105);
    expect(TUNING.baseSpeed).toBeLessThan(140);
    expect(TUNING.baseSpeed / TUNING.snapTurnRate).toBeLessThan(15 * 0.8);
    expect(TUNING.baseSpeed / TUNING.turnRate).toBeLessThan(29 * 0.8);
    // The two turn rates stay: small corrections are smooth, big ones snap.
    expect(TUNING.snapTurnRate).toBeGreaterThan(TUNING.turnRate * 1.5);
    // A hero crosses about as many body lengths per second as before (3), the floor is bigger in bodies.
    expect(TUNING.baseSpeed / CHAR_MINI_HEIGHT).toBeGreaterThan(2.7);
    expect(TUNING.baseSpeed / CHAR_MINI_HEIGHT).toBeLessThan(3.6);
    // The first three followers are safe, so a snap circle (circumference 2*pi*v/w) is not self-biting.
    expect(TUNING.selfGrace * TUNING.spacing).toBeGreaterThan(0.85 * ((2 * Math.PI * TUNING.baseSpeed) / TUNING.snapTurnRate));
    // Line spacing, hit circles and catch radius follow the sprites (2/3 of before, whole pixels).
    expect(TUNING.spacing).toBeLessThanOrEqual(22);
    expect(TUNING.headR + TUNING.bodyHitR).toBeLessThanOrEqual(12);
    expect(TUNING.bodyHitR).toBeGreaterThan(TUNING.spacing / 2 - TUNING.headR); // a head cannot slip between followers
    expect(TUNING.catchR).toBeLessThanOrEqual(18);
  });

  it('a hard reverse with a long line never crashes into the own line', () => {
    const sim = open();
    const l = sim.state.leaders[0];
    placeLeader(l, 300, 262, 0);
    giveFollowers(l, 12);
    stepN(sim, 40, [frame()]);
    stepN(sim, 40, [toward(Math.PI)]);
    expect(l.stats.crashes).toBe(0);
    expect(l.followers.length).toBe(12);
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
      expect(ticks).toBeLessThanOrEqual(Math.ceil((Math.abs(turn) / Math.PI) * 27) + 1);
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
