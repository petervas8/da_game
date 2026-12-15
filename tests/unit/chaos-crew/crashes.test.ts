import { describe, expect, it } from 'vitest';
import { ARENAS, ARENA_IDS } from '@/games/chaos-crew/data/arenas';
import { sdNormal, sdObstacle, isClear } from '@/games/chaos-crew/sim/geometry';
import type { ChaosEvent } from '@/games/chaos-crew/sim/types';
import { addDancer, eventsOf, frame, giveFollowers, placeLeader, quiet, scenario, stepN, toward, TUNING } from './helpers';

/** Steps until an event of `type` shows up (or `max` ticks). */
function until(sim: ReturnType<typeof scenario>, type: ChaosEvent['type'], max = 400, input = [frame()]) {
  const all: ChaosEvent[] = [];
  for (let i = 0; i < max; i++) {
    const ev = sim.step(input);
    all.push(...ev);
    if (ev.some((e) => e.type === type)) break;
  }
  return all;
}

describe('crash: wall', () => {
  it('bounces away, loses the last 2, frees them dazed, then blinks for 1.5 s', () => {
    const sim = scenario(1, { arena: 'wedding_hall' });
    const l = sim.state.leaders[0];
    placeLeader(l, 90, 300, Math.PI);
    giveFollowers(l, 6, ['waiter', 'granny', 'dj', 'flower_kid', 'dog', 'waiter'], ['normal', 'normal', 'normal', 'normal', 'speedy', 'dancing']);
    const ev = until(sim, 'crash');
    const crash = eventsOf(ev, 'crash')[0];
    expect(crash.kind).toBe('wall');
    expect(crash.lost).toBe(2);
    expect(crash.lineLength).toBe(4);
    expect(l.followers.length).toBe(4);
    expect(crash.freed.map((f) => [f.type, f.trait])).toEqual([['dog', 'speedy'], ['waiter', 'dancing']]);
    expect(sim.state.dancers.filter((d) => d.mode === 'dazed').length).toBe(2);
    expect(l.invulnTicks).toBe(TUNING.invulnTicks);
    expect(Math.cos(l.heading)).toBeGreaterThan(0.1); // heading away from the left wall
    expect(l.x).toBeGreaterThanOrEqual(sim.state.field.x + TUNING.headR);
    // Blink lasts exactly 90 ticks and ends with an event.
    const rest = stepN(sim, TUNING.invulnTicks, [frame()]);
    expect(eventsOf(rest, 'invuln_end').length).toBe(1);
    expect(l.invulnTicks).toBe(0);
  });

  it('every wall works, with and without followers, and a leader with no line still bounces', () => {
    const cases: [number, number, number][] = [
      [90, 300, Math.PI], [870, 300, 0], [480, 90, -Math.PI / 2], [480, 480, Math.PI / 2],
    ];
    for (const [x, y, h] of cases) {
      for (const n of [0, 1, 5]) {
        const sim = scenario(1, { arena: 'rooftop_party' });
        const l = sim.state.leaders[0];
        placeLeader(l, x, y, h);
        giveFollowers(l, n);
        const crash = eventsOf(until(sim, 'crash'), 'crash')[0];
        expect(crash.kind).toBe('wall');
        expect(crash.lost).toBe(Math.min(2, n));
        expect(l.followers.length).toBe(Math.max(0, n - 2));
        expect(sim.state.field.x - 1 <= l.x && l.x <= sim.state.field.x + sim.state.field.w + 1).toBe(true);
      }
    }
  });

  it('while blinking, a wall is still solid but costs nothing (soft bounce)', () => {
    const sim = scenario(1, { arena: 'wedding_hall' });
    const l = sim.state.leaders[0];
    placeLeader(l, 90, 300, Math.PI);
    giveFollowers(l, 6);
    until(sim, 'crash');
    const n = l.followers.length;
    placeLeader(l, 40, 300, Math.PI);
    l.recoilTicks = 0;
    const ev = until(sim, 'bounce', 30);
    expect(eventsOf(ev, 'crash').length).toBe(0);
    expect(eventsOf(ev, 'bounce').length).toBe(1);
    expect(l.followers.length).toBe(n);
    expect(l.x).toBeGreaterThanOrEqual(sim.state.field.x + TUNING.headR);
  });
});

describe('crash: obstacle', () => {
  it('hits the cake: bounce, lose 2', () => {
    const sim = scenario(1, { arena: 'wedding_hall' });
    const l = sim.state.leaders[0];
    placeLeader(l, 620, 288, Math.PI);
    giveFollowers(l, 5);
    const crash = eventsOf(until(sim, 'crash'), 'crash')[0];
    expect(crash.kind).toBe('obstacle');
    expect(crash.lost).toBe(2);
    expect(l.followers.length).toBe(3);
    // Out of the cake and heading away from it.
    const cake = sim.state.obstacles.find((o) => o.id === 'cake')!;
    expect(Math.hypot(l.x - cake.x, l.y - cake.y)).toBeGreaterThan(cake.r + TUNING.headR);
    expect((l.x - cake.x) * Math.cos(l.heading) + (l.y - cake.y) * Math.sin(l.heading)).toBeGreaterThan(0);
  });

  it('a moving float is solid too, and a leader is never left inside it', () => {
    const sim = scenario(1, { arena: 'street_parade' });
    const f = sim.state.obstacles.find((o) => o.id === 'float_a')!;
    const l = sim.state.leaders[0];
    // Come at the float from below, head on.
    placeLeader(l, f.x, f.y + f.hh + 60, -Math.PI / 2);
    giveFollowers(l, 4);
    const crash = eventsOf(until(sim, 'crash', 200), 'crash')[0];
    expect(crash.kind).toBe('obstacle');
    for (const o of sim.state.obstacles) expect(sdObstacle(o, l.x, l.y)).toBeGreaterThanOrEqual(TUNING.headR - 0.01);
  });
});

describe('crash: own line', () => {
  it('cuts the line at the crash point; the rest becomes free dazed dancers', () => {
    const sim = scenario(1, { arena: 'wedding_hall' });
    const l = sim.state.leaders[0];
    placeLeader(l, 700, 262, 0);
    giveFollowers(l, 14);
    const ev: ChaosEvent[] = [];
    for (let i = 0; i < 500 && !ev.some((e) => e.type === 'crash'); i++) ev.push(...sim.step([toward(l.heading + Math.PI / 2)]));
    const crash = eventsOf(ev, 'crash')[0];
    expect(crash.kind).toBe('self');
    expect(crash.lineLength).toBeGreaterThanOrEqual(TUNING.selfGrace);
    expect(l.followers.length).toBe(crash.lineLength);
    expect(crash.lost).toBe(14 - crash.lineLength);
    expect(crash.freed.length).toBe(crash.lost);
    expect(sim.state.dancers.length).toBe(crash.lost);
    expect(sim.state.dancers.every((d) => d.mode === 'dazed' && d.dazed >= TUNING.dazedTicks - 1)).toBe(true);
    expect(l.invulnTicks).toBe(TUNING.invulnTicks);
  });

  it('the first few followers behind the head can never be hit (tight turns are fair)', () => {
    // Build a hairpin in the path so follower k lands exactly on the head.
    const build = (k: number) => {
      const sim = scenario(1, { arena: 'rooftop_party' });
      const l = sim.state.leaders[0];
      giveFollowers(l, 7);
      const D = ((k + 1) * TUNING.spacing) / 2;
      l.heading = Math.PI;
      l.x = 400 - D;
      l.y = 100;
      l.path.x = [200, 400, 400 - D];
      l.path.y = [100, 100, 100];
      l.path.s = [0, 200, 200 + D];
      l.path.start = 0;
      return { sim, l };
    };
    for (const k of [0, 1, 2]) {
      const { sim, l } = build(k);
      const ev = sim.step([frame()]);
      expect(eventsOf(ev, 'crash').length).toBe(0);
      expect(l.followers.length).toBe(7);
    }
    const { sim, l } = build(3);
    const ev = sim.step([frame()]);
    const crash = eventsOf(ev, 'crash')[0];
    expect(crash.kind).toBe('self');
    expect(crash.lineLength).toBe(3);
    expect(l.followers.length).toBe(3);
  });
});

describe('crash: another leader', () => {
  it('running into a rival line breaks YOUR line and you keep one third', () => {
    const sim = scenario(2, { arena: 'wedding_hall' });
    const [a, b] = sim.state.leaders;
    placeLeader(b, 800, 230, -Math.PI / 2);
    giveFollowers(b, 12);
    placeLeader(a, 730, 300, 0);
    giveFollowers(a, 9);
    const ev = until(sim, 'crash', 200, [frame(), frame()]);
    const crash = eventsOf(ev, 'crash')[0];
    expect(crash.kind).toBe('line');
    expect(crash.player).toBe(0);
    expect(crash.other).toBe(1);
    expect(crash.lineLength).toBe(3);
    expect(crash.lost).toBe(6);
    expect(a.followers.length).toBe(3);
    expect(b.followers.length).toBe(12);
    expect(eventsOf(ev, 'crash').filter((e) => e.player === 1).length).toBe(0);
    expect(a.invulnTicks).toBeGreaterThan(0);
  });

  it('two heads meeting: both bounce, both lose 1, both blink', () => {
    const sim = scenario(2, { arena: 'wedding_hall' });
    const [a, b] = sim.state.leaders;
    placeLeader(a, 610, 250, 0);
    giveFollowers(a, 4);
    placeLeader(b, 690, 250, Math.PI);
    giveFollowers(b, 4);
    const ev = until(sim, 'crash', 100, [frame(), frame()]);
    const crashes = eventsOf(ev, 'crash');
    expect(crashes.map((c) => c.kind)).toEqual(['leader', 'leader']);
    expect(crashes.map((c) => c.lost)).toEqual([1, 1]);
    expect(crashes.map((c) => c.other).sort()).toEqual([0, 1]);
    expect(a.followers.length).toBe(3);
    expect(b.followers.length).toBe(3);
    expect(a.invulnTicks).toBe(TUNING.invulnTicks);
    expect(b.invulnTicks).toBe(TUNING.invulnTicks);
    // Each leaves in the direction away from the other.
    const away = (me: typeof a, o: typeof a) => (me.x - o.x) * Math.cos(me.heading) + (me.y - o.y) * Math.sin(me.heading);
    expect(away(a, b)).toBeGreaterThan(0);
    expect(away(b, a)).toBeGreaterThan(0);
  });

  it('a blinking leader passes through lines and heads without crashing', () => {
    const sim = scenario(2, { arena: 'wedding_hall' });
    const [a, b] = sim.state.leaders;
    placeLeader(b, 800, 230, -Math.PI / 2);
    giveFollowers(b, 12);
    placeLeader(a, 730, 300, 0);
    giveFollowers(a, 9);
    a.invulnTicks = 60;
    const ev = stepN(sim, 40, [frame(), frame()]);
    expect(eventsOf(ev, 'crash').length).toBe(0);
    expect(a.followers.length).toBe(9);
    expect(a.x).toBeGreaterThan(800);
  });

  it('a leader with no line cannot be "cut": it just passes a rival line', () => {
    const sim = scenario(2, { arena: 'wedding_hall' });
    const [a, b] = sim.state.leaders;
    placeLeader(b, 800, 230, -Math.PI / 2);
    giveFollowers(b, 12);
    placeLeader(a, 730, 300, 0);
    const ev = stepN(sim, 40, [frame(), frame()]);
    expect(eventsOf(ev, 'crash').length).toBe(0);
  });
});

describe('dazed guests', () => {
  it('cannot be caught while dazed, then can be re-collected right away', () => {
    const sim = scenario(1, { arena: 'wedding_hall' });
    const l = sim.state.leaders[0];
    placeLeader(l, 90, 300, Math.PI);
    giveFollowers(l, 6);
    until(sim, 'crash');
    l.invulnTicks = 0;
    const freed = sim.state.dancers[0];
    // Park the head on the dazed guest: nothing happens during the dazed window ...
    let caught = 0;
    for (let i = 0; i < TUNING.dazedTicks - 2; i++) {
      placeLeader(l, freed.x, freed.y, 0);
      caught += eventsOf(sim.step([frame()]), 'catch').length;
    }
    expect(caught).toBe(0);
    // ... and straight after, a guest can be collected again.
    quiet(sim);
    const d = addDancer(sim, { x: l.x + 14, y: l.y, type: 'dj', trait: 'speedy' });
    d.mode = 'wander';
    const ev = stepN(sim, 3, [frame()]);
    const c = eventsOf(ev, 'catch')[0];
    expect(c.guest).toBe('dj');
    expect(c.trait).toBe('speedy');
  });
});

describe('no crash loops', () => {
  it('a leader left alone next to every wall and prop never crashes twice in 1.5 s, never teleports', () => {
    let runs = 0;
    for (const id of ARENA_IDS) {
      const arena = ARENAS[id];
      const base = scenario(1, { arena: id });
      const starts: { x: number; y: number }[] = [];
      for (const o of base.state.obstacles) {
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          // Walk outward from the centre until just outside the surface.
          for (let d = 0; d < 200; d += 1) {
            const x = o.x + Math.cos(a) * d;
            const y = o.y + Math.sin(a) * d;
            if (sdObstacle(o, x, y) >= TUNING.headR + 4) {
              if (isClear(base.state.field, base.state.obstacles, x, y, TUNING.headR + 1)) starts.push({ x, y });
              break;
            }
          }
        }
      }
      for (let k = 0; k < 12; k++) {
        const x = 40 + (k % 4) * 290;
        const y = 62 + Math.floor(k / 4) * 230; // walls and corners
        if (isClear(base.state.field, base.state.obstacles, x, y, TUNING.headR + 1)) starts.push({ x, y });
      }
      for (const s of starts) {
        for (let hk = 0; hk < 8; hk++) {
          const sim = scenario(1, { arena: id }, 3 + runs);
          const l = sim.state.leaders[0];
          // Head toward whatever is nearest: into the obstacle centre if close, else into a wall.
          const towards = (hk / 8) * Math.PI * 2 - Math.PI;
          placeLeader(l, s.x, s.y, towards);
          giveFollowers(l, 6);
          let last = -1000;
          let crashes = 0;
          let px = l.x;
          let py = l.y;
          for (let t = 0; t < 900; t++) {
            const ev = sim.step([frame()]);
            quiet(sim);
            for (const e of ev) {
              if (e.type === 'crash') {
                if (t - last < TUNING.invulnTicks) throw new Error(`${id}: crashes ${t - last} ticks apart at ${s.x},${s.y} heading ${hk}`);
                last = t;
                crashes++;
              }
            }
            const jump = Math.hypot(l.x - px, l.y - py);
            if (jump > TUNING.baseSpeed / 60 + 14) throw new Error(`${id}: leader jumped ${jump.toFixed(1)} px at ${s.x},${s.y} heading ${hk}`);
            px = l.x;
            py = l.y;
            expect(Number.isFinite(l.x)).toBe(true);
            for (const o of sim.state.obstacles) {
              if (sdObstacle(o, l.x, l.y) < TUNING.headR - 0.5) throw new Error(`${id}: leader inside ${o.id}`);
            }
            void sdNormal;
          }
          // A leader with no input zig-zags round the room and meets a wall about every 1.5-2 s
          // (fine). A loop would show up above as two crashes inside one blink.
          expect(crashes).toBeLessThanOrEqual(Math.floor(900 / TUNING.invulnTicks));
          runs++;
        }
      }
      void arena;
    }
    expect(runs).toBeGreaterThan(200);
  }, 400000); // heavy: ~3000 runs of 900 ticks. UPDATE_3 added more starts; a busy machine needs the room.
});
