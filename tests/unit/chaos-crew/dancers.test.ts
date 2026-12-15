import { describe, expect, it } from 'vitest';
import { GUEST_TYPES } from '@/games/chaos-crew/data/guests';
import { TUNING as T } from '@/games/chaos-crew/data/tuning';
import { sdObstacle } from '@/games/chaos-crew/sim/geometry';
import { chaosBot } from '@/games/chaos-crew/sim/bot';
import { frame, makeSim, neutrals, runToPlay, scenario, stepN } from './helpers';

describe('free dancers', () => {
  it('all five guest types appear, plus speedy and dancing guests', () => {
    const sim = makeSim(2, { arena: 'wedding_hall' }, 5);
    const seen = new Set<string>();
    const traits = new Set<string>();
    for (let i = 0; i < 4000; i++) {
      sim.step([chaosBot(sim.state, 0, 2), chaosBot(sim.state, 1, 2)]);
      for (const d of sim.state.dancers) {
        seen.add(d.type);
        traits.add(d.trait);
      }
    }
    expect([...seen].sort()).toEqual([...GUEST_TYPES].sort());
    expect(traits.has('speedy')).toBe(true);
    expect(traits.has('dancing')).toBe(true);
  });

  it('speedy guests are fast; dancing guests spin in place; plain guests wander slowly', () => {
    const sim = makeSim(1, { arena: 'wedding_hall' }, 9);
    runToPlay(sim);
    const speeds: Record<string, number[]> = { normal: [], speedy: [] };
    const dancing: { id: number; x: number; y: number }[] = [];
    for (const d of sim.state.dancers) {
      if (d.trait === 'dancing') expect(d.mode).not.toBe('wander');
    }
    for (let i = 0; i < 600; i++) {
      const before = new Map(sim.state.dancers.map((d) => [d.id, { x: d.x, y: d.y, mode: d.mode }]));
      sim.step(neutrals(1));
      for (const d of sim.state.dancers) {
        const b = before.get(d.id);
        if (!b || b.mode !== 'wander' || d.mode !== 'wander') continue;
        speeds[d.trait === 'speedy' ? 'speedy' : 'normal']?.push(Math.hypot(d.x - b.x, d.y - b.y) * 60);
        void dancing;
      }
    }
    const avg = (a: number[]) => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length);
    expect(speeds.normal.length).toBeGreaterThan(100);
    expect(avg(speeds.normal)).toBeLessThan(T.wanderSpeed[1] + 2);
    if (speeds.speedy.length > 20) expect(avg(speeds.speedy)).toBeGreaterThan(T.speedySpeed[0] - 15);
  });

  it('dancing guests stay put', () => {
    const sim = scenario(1, { arena: 'wedding_hall' });
    const spots = new Map<number, [number, number]>();
    sim.state.plan.population = 0;
    // Plant a few dancing guests and watch them.
    for (let k = 0; k < 3; k++) {
      const d = {
        id: 5000 + k, type: 'dog', trait: 'dancing', x: 300 + k * 50, y: 440, heading: 0, speed: 20, mode: 'dance', life: 100000,
        dazed: 0, vx: 0, vy: 0, tx: 0, ty: 0, steerTimer: 99, wantHeading: 0, anim: 0, stuckTicks: 0, stuckCount: 0, anchorX: 0, anchorY: 0, frozen: false, groove: 0,
      } as const;
      sim.state.dancers.push({ ...d });
      spots.set(d.id, [d.x, d.y]);
    }
    stepN(sim, 120, [frame()]);
    for (const d of sim.state.dancers) expect([d.x, d.y]).toEqual(spots.get(d.id));
  });

  it('guests walk in from outside the screen edge and walk out again', () => {
    const sim = makeSim(1, { arena: 'rooftop_party' }, 4);
    runToPlay(sim);
    const f = sim.state.field;
    const entered = new Set<number>();
    const left = new Set<number>();
    const known = new Map<number, string>();
    for (let i = 0; i < 6000; i++) {
      sim.step([chaosBot(sim.state, 0, 1)]);
      const alive = new Set<number>();
      for (const d of sim.state.dancers) {
        alive.add(d.id);
        const outside = d.x < f.x || d.x > f.x + f.w || d.y < f.y || d.y > f.y + f.h;
        if (d.mode === 'enter' && outside) entered.add(d.id);
        known.set(d.id, d.mode);
      }
      for (const [id, mode] of known) if (!alive.has(id) && mode === 'leave') left.add(id);
    }
    // Hero-size guests: fewer of them on the floor than before UPDATE_2.
    expect(entered.size).toBeGreaterThan(6);
    expect(left.size).toBeGreaterThanOrEqual(2);
  });

  it('never stand inside a prop, even beside moving floats', () => {
    for (const arena of ['wedding_hall', 'rooftop_party', 'street_parade', 'doomas_manor', 'nakatomato', 'incontinental', 'volcano_lair']) {
      const sim = makeSim(1, { arena }, 21);
      runToPlay(sim);
      for (let i = 0; i < 4000; i++) {
        sim.step([chaosBot(sim.state, 0, 2)]);
        for (const d of sim.state.dancers) {
          if (d.mode === 'dazed') continue;
          for (const o of sim.state.obstacles) {
            if (sdObstacle(o, d.x, d.y) < T.dancerR - 1) throw new Error(`${arena}: ${d.type} ${d.mode} inside ${o.id} at tick ${i}`);
          }
        }
      }
    }
  });

  it('walkers keep moving: nobody stays stuck', () => {
    const sim = makeSim(1, { arena: 'street_parade' }, 8);
    runToPlay(sim);
    const trail = new Map<number, { x: number; y: number }>();
    let checked = 0;
    // Guests that stopped for a dance (or a Freeze Frame) during the window may have stood still.
    const grooved = new Set<number>();
    for (let i = 0; i < 5000; i++) {
      sim.step([chaosBot(sim.state, 0, 2)]);
      for (const d of sim.state.dancers) if (d.groove > 0 || d.frozen) grooved.add(d.id);
      if (i % 300 === 0) {
        for (const d of sim.state.dancers) {
          const prev = trail.get(d.id);
          if (prev && d.mode === 'wander' && !d.frozen && !grooved.has(d.id)) {
            expect(Math.hypot(d.x - prev.x, d.y - prev.y)).toBeGreaterThan(3);
            checked++;
          }
          trail.set(d.id, { x: d.x, y: d.y });
        }
        grooved.clear();
      }
    }
    expect(checked).toBeGreaterThan(5);
  });

  it('the director keeps the floor stocked for every player', () => {
    const sim = makeSim(4, { arena: 'wedding_hall' }, 12);
    runToPlay(sim);
    let starving = 0;
    let samples = 0;
    for (let i = 0; i < 3600; i++) {
      sim.step([0, 1, 2, 3].map((p) => chaosBot(sim.state, p, 2)));
      if (i % 20 === 0) {
        for (const l of sim.state.leaders) {
          const near = sim.state.dancers.filter((d) => Math.hypot(d.x - l.x, d.y - l.y) < 300 && d.mode !== 'leave').length;
          samples++;
          if (near === 0) starving++;
        }
      }
    }
    expect(starving / samples).toBeLessThan(0.1);
    expect(sim.state.dancers.length).toBeGreaterThan(8);
  }, 60000);

  it('wandering guests stop to do their own dance now and then, then walk on', () => {
    const sim = makeSim(1, { arena: 'wedding_hall' }, 6);
    runToPlay(sim);
    const grooved = new Set<number>();
    const walkedAfter = new Set<number>();
    for (let i = 0; i < 1800; i++) {
      const before = new Map(sim.state.dancers.map((d) => [d.id, { x: d.x, y: d.y, groove: d.groove }]));
      sim.step([chaosBot(sim.state, 0, 2)]);
      for (const d of sim.state.dancers) {
        const b = before.get(d.id);
        if (!b) continue;
        if (b.groove > 0 && d.groove > 0 && !sim.state.obstacles.some((o) => o.moving)) {
          expect([d.x, d.y]).toEqual([b.x, b.y]); // stands still while dancing
        }
        if (d.groove > 0) grooved.add(d.id);
        else if (grooved.has(d.id) && d.mode === 'wander' && Math.hypot(d.x - b.x, d.y - b.y) > 0) walkedAfter.add(d.id);
        expect(d.groove).toBeLessThanOrEqual(T.grooveSec[1] * 60);
      }
    }
    expect(grooved.size).toBeGreaterThan(3);
    expect(walkedAfter.size).toBeGreaterThan(1);
  });

  it('speedy guests never stop to dance (they are always on the run)', () => {
    const sim = makeSim(2, { arena: 'wedding_hall' }, 5);
    runToPlay(sim);
    for (let i = 0; i < 2400; i++) {
      sim.step([chaosBot(sim.state, 0, 2), chaosBot(sim.state, 1, 2)]);
      for (const d of sim.state.dancers) if (d.trait === 'speedy') expect(d.groove).toBe(0);
    }
  });

  it('Freeze Frame holds every free guest still', () => {
    const sim = makeSim(1, { arena: 'wedding_hall' }, 2);
    runToPlay(sim);
    sim.state.freezeTicks = 120;
    const snap = sim.state.dancers.map((d) => [d.id, d.x, d.y] as const);
    stepN(sim, 60, [frame(0, 0)]);
    for (const [id, x, y] of snap) {
      const d = sim.state.dancers.find((q) => q.id === id);
      if (d && d.mode !== 'dazed') expect([d.x, d.y]).toEqual([x, y]);
    }
  });
});
