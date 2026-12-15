import { describe, expect, it } from 'vitest';
import { chaosBot } from '@/games/chaos-crew/sim/bot';
import { sdObstacle } from '@/games/chaos-crew/sim/geometry';
import { addDancer, eventsOf, frame, makeSim, placeLeader, runToPlay, scenario, stepN, TUNING } from './helpers';

function pickupAt(sim: ReturnType<typeof scenario>, kind: 'hot_sauce' | 'syrup' | 'freeze_frame', x: number, y: number) {
  sim.state.pickups.push({ id: 777, kind, x, y, ttl: 800 });
}

describe('power-ups', () => {
  it('Hot Sauce speeds the collector up for 6 s, then ends with an event', () => {
    const sim = scenario(2, { arena: 'wedding_hall' });
    const [a, b] = sim.state.leaders;
    placeLeader(a, 700, 262, 0);
    placeLeader(b, 700, 450, 0);
    pickupAt(sim, 'hot_sauce', 730, 262);
    const ev = stepN(sim, 20, [frame(), frame()]);
    expect(eventsOf(ev, 'powerup_pickup')).toMatchObject([{ player: 0, kind: 'hot_sauce' }]);
    expect(a.effect).toBe('hot_sauce');
    expect(a.speed).toBeCloseTo(TUNING.baseSpeed * TUNING.hotSauceMult, 6);
    expect(b.speed).toBe(TUNING.baseSpeed); // others are not affected
    expect(sim.state.pickups.length).toBe(0);
    placeLeader(a, 700, 262, 0); // keep it in open floor for the rest of the timer
    const rest = stepN(sim, TUNING.effectTicks, [frame(), frame()]);
    expect(eventsOf(rest, 'powerup_expire')).toMatchObject([{ kind: 'hot_sauce', player: 0, reason: 'effect_end' }]);
    expect(a.effect).toBe('none');
    expect(a.speed).toBe(TUNING.baseSpeed);
  });

  it('Syrup slows the collector for 6 s', () => {
    const sim = scenario(1, { arena: 'wedding_hall' });
    const a = sim.state.leaders[0];
    placeLeader(a, 700, 262, 0);
    pickupAt(sim, 'syrup', 725, 262);
    stepN(sim, 12, [frame()]);
    expect(a.effect).toBe('syrup');
    expect(a.speed).toBeCloseTo(TUNING.baseSpeed * TUNING.syrupMult, 6);
    expect(a.effectTicks).toBeGreaterThan(TUNING.effectTicks - 20);
  });

  it('a newer speed power-up replaces the older one and restarts the clock', () => {
    const sim = scenario(1, { arena: 'wedding_hall' });
    const a = sim.state.leaders[0];
    placeLeader(a, 700, 262, 0);
    a.effect = 'hot_sauce';
    a.effectTicks = 100;
    pickupAt(sim, 'syrup', 715, 262);
    stepN(sim, 3, [frame()]);
    expect(a.effect).toBe('syrup');
    expect(a.effectTicks).toBeGreaterThan(TUNING.effectTicks - 5);
  });

  it('Freeze Frame stops free guests for 6 s, then they walk again', () => {
    const sim = scenario(1, { arena: 'wedding_hall' });
    const a = sim.state.leaders[0];
    placeLeader(a, 700, 262, 0);
    const d = addDancer(sim, { x: 300, y: 440, speed: 25, heading: 0, mode: 'wander' });
    d.steerTimer = 1000;
    pickupAt(sim, 'freeze_frame', 725, 262);
    stepN(sim, 12, [frame()]);
    expect(sim.state.freezeTicks).toBeGreaterThan(TUNING.freezeTicks - 15);
    expect(sim.state.freezeOwner).toBe(0);
    const x0 = d.x;
    stepN(sim, 200, [frame()]);
    expect(d.x).toBe(x0);
    expect(d.frozen).toBe(true);
    placeLeader(a, 700, 262, 0);
    const rest = stepN(sim, TUNING.freezeTicks, [frame()]);
    expect(eventsOf(rest, 'powerup_expire').some((e) => e.kind === 'freeze_frame')).toBe(true);
    stepN(sim, 60, [frame()]);
    expect(d.x).toBeGreaterThan(x0);
  });

  it('an unclaimed pickup disappears after its time', () => {
    const sim = scenario(1, { arena: 'wedding_hall' });
    sim.state.pickups.push({ id: 5, kind: 'syrup', x: 300, y: 450, ttl: 30 });
    const ev = stepN(sim, 31, [frame()]);
    expect(eventsOf(ev, 'powerup_expire')).toMatchObject([{ kind: 'syrup', player: -1, reason: 'unclaimed' }]);
    expect(sim.state.pickups.length).toBe(0);
  });

  it('power-ups spawn now and then on clear floor, at most two at once, one of each kind', () => {
    for (const arena of ['wedding_hall', 'rooftop_party', 'street_parade']) {
      const sim = makeSim(1, { arena }, 31);
      runToPlay(sim);
      let spawns = 0;
      let maxAtOnce = 0;
      for (let i = 0; i < 3600; i++) {
        const ev = sim.step([chaosBot(sim.state, 0, 2)]);
        for (const e of ev) {
          if (e.type === 'powerup_spawn') {
            spawns++;
            for (const o of sim.state.obstacles) expect(sdObstacle(o, e.x, e.y)).toBeGreaterThan(25);
          }
        }
        maxAtOnce = Math.max(maxAtOnce, sim.state.pickups.length);
        const kinds = sim.state.pickups.map((p) => p.kind);
        expect(new Set(kinds).size).toBe(kinds.length);
      }
      expect(spawns).toBeGreaterThanOrEqual(3);
      expect(maxAtOnce).toBeLessThanOrEqual(TUNING.pickupMax);
    }
  });

  it('pickups never appear on the lane of a moving float', () => {
    const sim = makeSim(1, { arena: 'street_parade' }, 17);
    runToPlay(sim);
    for (let i = 0; i < 5000; i++) {
      const ev = sim.step([chaosBot(sim.state, 0, 2)]);
      for (const e of ev) {
        if (e.type !== 'powerup_spawn') continue;
        if (e.x > 200 && e.x < 760) for (const lane of [150, 288, 426]) expect([e.x, e.y, lane, Math.abs(e.y - lane) > 29]).toEqual([e.x, e.y, lane, true]);
      }
    }
  });
});
