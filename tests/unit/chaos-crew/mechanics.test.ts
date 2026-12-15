import { describe, expect, it } from 'vitest';
import { ARENAS } from '@/games/chaos-crew/data/arenas';
import { TUNING } from '@/games/chaos-crew/data/tuning';
import { chaosBot } from '@/games/chaos-crew/sim/bot';
import { dist, sdObstacle } from '@/games/chaos-crew/sim/geometry';
import { createChaosSim } from '@/games/chaos-crew/sim/sim';
import type { ChaosEvent } from '@/games/chaos-crew/sim/types';
import { addDancer, eventsOf, frame, giveFollowers, makeSim, placeLeader, quiet, runToPlay, scenario, stepN } from './helpers';

describe('Nakatomato Plaza: the elevator', () => {
  it('a group of same-type guests files out of an elevator door', () => {
    const sim = scenario(1, { arena: 'nakatomato' });
    const m = ARENAS.nakatomato.mechanic;
    if (m?.kind !== 'elevator') throw new Error('no elevator');
    sim.state.plan.population = 8;
    const l = sim.state.leaders[0];
    let found: Extract<ChaosEvent, { type: 'elevator' }> | undefined;
    for (let t = 0; t < 60 * 20 && !found; t++) {
      placeLeader(l, 480, 150, 0); // far from both doors
      sim.state.dancers.length = 0;
      found = eventsOf(sim.step([frame()]), 'elevator')[0];
    }
    expect(found).toBeDefined();
    const e = found!;
    expect(e.count).toBe(m.group);
    const group = sim.state.dancers.filter((d) => d.mode === 'enter' && dist(d.x, d.y, e.x, e.y) < 140);
    expect(group.length).toBe(m.group);
    expect(group.every((d) => d.type === e.guest && d.trait === 'normal')).toBe(true);
    // they file in one behind the other, never on top of each other
    for (let i = 0; i < group.length; i++)
      for (let j = i + 1; j < group.length; j++) expect(dist(group[i].x, group[i].y, group[j].x, group[j].y)).toBeGreaterThan(TUNING.dancerR);
  });

  it('the elevator waits while a leader stands at its door', () => {
    const sim = scenario(1, { arena: 'nakatomato' });
    const m = ARENAS.nakatomato.mechanic;
    if (m?.kind !== 'elevator') throw new Error('no elevator');
    sim.state.plan.population = 8;
    const l = sim.state.leaders[0];
    const door = m.doors[0];
    let count = 0;
    for (let t = 0; t < 60 * 30; t++) {
      // keep the leader in front of door 0: that door stays shut, the other one may open
      placeLeader(l, door.x + 60, door.y, 0);
      sim.state.dancers.length = 0;
      for (const e of eventsOf(sim.step([frame()]), 'elevator')) if (e.x === door.x) count++;
    }
    expect(count).toBe(0);
  });

  it('other maps never open an elevator', () => {
    const sim = makeSim(1, { arena: 'wedding_hall' });
    expect(eventsOf(stepN(sim, 60 * 40, [frame()]), 'elevator').length).toBe(0);
  });
});

describe('Le Doomas Manor: lights out', () => {
  it('lit during the intro and the first stretch, then dark for a few seconds, then lit again', () => {
    const m = ARENAS.doomas_manor.mechanic;
    if (m?.kind !== 'lights_out') throw new Error('no lights');
    const sim = makeSim(1, { arena: 'doomas_manor' });
    const intro = stepN(sim, 10, [frame()]);
    expect(sim.state.light).toBe(1);
    expect(eventsOf(intro, 'lights').length).toBe(0);
    runToPlay(sim);
    quiet(sim);
    const lights: { on: boolean; t: number }[] = [];
    let dark = 0;
    for (let t = 0; t < 60 * (m.litSec + m.darkSec + 2 * m.fadeSec) + 30; t++) {
      for (const e of eventsOf(sim.step([frame()]), 'lights')) lights.push({ on: e.on, t });
      expect(sim.state.light).toBeGreaterThanOrEqual(0);
      expect(sim.state.light).toBeLessThanOrEqual(1);
      if (sim.state.light === 0) dark++;
    }
    expect(lights.map((x) => x.on)).toEqual([false, true]);
    expect(lights[0].t).toBeGreaterThanOrEqual(m.litSec * 60 - 2);
    expect(dark).toBeGreaterThanOrEqual(m.darkSec * 60 - 2);
    expect(sim.state.light).toBe(1);
  });

  it('every other map stays lit', () => {
    const sim = makeSim(1, { arena: 'nakatomato' });
    for (let t = 0; t < 60 * 30; t++) {
      sim.step([frame()]);
      expect(sim.state.light).toBe(1);
    }
  });
});

describe('The Incontinental: the spotlight', () => {
  it('moves round the floor and stays inside it', () => {
    const sim = scenario(1, { arena: 'incontinental' });
    const f = sim.state.field;
    const seen: { x: number; y: number }[] = [];
    for (let t = 0; t < 60 * 20; t++) {
      sim.step([frame()]);
      const s = sim.state.spotlight!;
      expect(s.x).toBeGreaterThan(f.x);
      expect(s.x).toBeLessThan(f.x + f.w);
      expect(s.y).toBeGreaterThan(f.y);
      expect(s.y).toBeLessThan(f.y + f.h);
      if (t % 120 === 0) seen.push({ x: s.x, y: s.y });
    }
    const xs = seen.map((p) => p.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(300);
  });

  it('a plain guest in the light starts dancing (+25 on the card); speedy guests do not', () => {
    const sim = scenario(1, { arena: 'incontinental' });
    sim.step([frame()]);
    const sp = sim.state.spotlight!;
    const plain = addDancer(sim, { x: sp.x, y: sp.y, type: 'granny' });
    const fast = addDancer(sim, { x: sp.x + 4, y: sp.y, type: 'dog', trait: 'speedy' });
    const ev = eventsOf(sim.step([frame()]), 'spotlight_dance');
    expect(ev.map((e) => e.guest)).toEqual(['granny']);
    expect(plain.trait).toBe('dancing');
    expect(plain.mode).toBe('dance');
    expect(fast.trait).toBe('speedy');
  });

  it('Freeze Frame stops the spotlight from making new dancers', () => {
    const sim = scenario(1, { arena: 'incontinental' });
    sim.step([frame()]);
    sim.state.freezeTicks = 100;
    const sp = sim.state.spotlight!;
    const d = addDancer(sim, { x: sp.x, y: sp.y });
    sim.step([frame()]);
    expect(d.trait).toBe('normal');
  });

  it('other maps have no spotlight', () => {
    const sim = scenario(1, { arena: 'wedding_hall' });
    expect(sim.state.spotlight).toBeNull();
  });
});

describe('the bouncer (ladder levels 10-12)', () => {
  const bouncerSim = (startLevel: number, arena = 'ladder', seed = 1) => {
    const sim = makeSim(1, { startLevel, arena, levels: 1 }, seed);
    runToPlay(sim);
    return sim;
  };

  it('appears only on the levels that ask for him, far from every spawn', () => {
    for (let n = 1; n <= 12; n++) {
      for (const seed of [1, 2, 3]) {
        const sim = bouncerSim(n, 'ladder', seed);
        const want = n === 12 ? 2 : n >= 10 ? 1 : 0;
        expect(sim.state.bouncers.length, `level ${n}`).toBe(want);
        for (const b of sim.state.bouncers) {
          const body = sim.state.obstacles[b.obstacle];
          expect(body.sprite).toBe('bouncer');
          for (const sp of sim.state.spawns) expect(dist(b.x, b.y, sp.x, sp.y)).toBeGreaterThan(TUNING.bouncerAwayFromSpawns - 80);
        }
      }
    }
  });

  it('walks the floor, never through props or out of the field', () => {
    for (const seed of [1, 2, 3, 4]) {
      const sim = bouncerSim(12, 'ladder', seed);
      quiet(sim);
      const b = sim.state.bouncers[0];
      const start = { x: b.x, y: b.y };
      let far = 0;
      for (let t = 0; t < 60 * 30; t++) {
        sim.step([frame()]);
        quiet(sim);
        const f = sim.state.field;
        for (const q of sim.state.bouncers) {
          const body = sim.state.obstacles[q.obstacle];
          expect(body.x).toBe(q.x);
          expect(q.x).toBeGreaterThanOrEqual(f.x + TUNING.bouncerR - 0.01);
          expect(q.y).toBeLessThanOrEqual(f.y + f.h - TUNING.bouncerR + 0.01);
          for (const o of sim.state.obstacles) {
            if (o === body || o.sprite === 'bouncer' || o.moving) continue;
            expect(sdObstacle(o, q.x, q.y)).toBeGreaterThan(TUNING.bouncerR - 2);
          }
        }
        far = Math.max(far, dist(b.x, b.y, start.x, start.y));
      }
      expect(far).toBeGreaterThan(150);
    }
  });

  it('cuts a line he walks through: the rest of the line goes free', () => {
    const sim = bouncerSim(10, 'wedding_open');
    quiet(sim);
    const l = sim.state.leaders[0];
    placeLeader(l, 700, 300, 0);
    giveFollowers(l, 10);
    sim.step([frame()]);
    const b = sim.state.bouncers[0];
    const f = l.followers[6];
    b.x = f.x;
    b.y = f.y;
    b.tx = f.x;
    b.ty = f.y;
    const ev = eventsOf(sim.step([frame()]), 'crash');
    expect(ev.length).toBe(1);
    expect(ev[0]).toMatchObject({ kind: 'bouncer', player: 0, lineLength: l.followers.length });
    expect(l.followers.length).toBeLessThanOrEqual(6);
    expect(ev[0].freed.length).toBe(10 - l.followers.length);
    expect(l.invulnTicks).toBeGreaterThanOrEqual(TUNING.invulnTicks - 1); // the blink starts at once
    expect(b.cooldown).toBe(TUNING.bouncerCooldown);
    expect(l.stats.byKind.bouncer).toBe(1);
  });

  it('lets a blinking line pass', () => {
    const sim = bouncerSim(10, 'wedding_open');
    quiet(sim);
    const l = sim.state.leaders[0];
    placeLeader(l, 700, 300, 0);
    giveFollowers(l, 10);
    sim.step([frame()]);
    l.invulnTicks = 60;
    const b = sim.state.bouncers[0];
    b.x = l.followers[6].x;
    b.y = l.followers[6].y;
    expect(eventsOf(sim.step([frame()]), 'crash').length).toBe(0);
    expect(l.followers.length).toBe(10);
  });

  it('a leader who runs into him bounces off like off a prop', () => {
    const sim = bouncerSim(10, 'wedding_open');
    quiet(sim);
    const l = sim.state.leaders[0];
    const b = sim.state.bouncers[0];
    placeLeader(l, b.x - 40, b.y, 0);
    const ev = eventsOf(stepN(sim, 30, [frame()]), 'crash');
    expect(ev.some((e) => e.kind === 'obstacle')).toBe(true);
  });

  it('is deterministic with the bots and every story mechanic running', () => {
    const run = () => {
      const sim = createChaosSim({ players: 3, settings: { levels: 3, startLevel: 10, arena: 'ladder' }, seed: 9 });
      const ev: ChaosEvent[] = [];
      for (let i = 0; i < 4000; i++) ev.push(...sim.step([0, 1, 2].map((p) => chaosBot(sim.state, p, ((p % 3) + 1) as 1 | 2 | 3))));
      return JSON.stringify(sim.state) + JSON.stringify(ev);
    };
    expect(run()).toBe(run());
  }, 60_000);
});
