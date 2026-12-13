import { describe, expect, it } from 'vitest';
import { TUNING } from '@/games/trigger-frenzy/data';
import { pickTarget, thingValue } from '@/games/trigger-frenzy/sim';
import { addThing, evOf, fire, makeSim, place, quietPlay, stepN } from './helpers';

const P = TUNING.points;

describe('hit resolution', () => {
  it('a shot on the centre hits; a shot well outside misses', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    addThing(sim, 'disc', 2, 300, 300);
    place(sim, 0, 300, 300);
    expect(evOf(fire(sim), 'hit')).toHaveLength(1);
    const sim2 = makeSim(1);
    quietPlay(sim2);
    addThing(sim2, 'disc', 2, 300, 300);
    place(sim2, 0, 300 + TUNING.radius.disc[2] + TUNING.aimSlop + 2, 300);
    const ev = fire(sim2);
    expect(evOf(ev, 'hit')).toHaveLength(0);
    expect(evOf(ev, 'miss')).toHaveLength(1);
  });

  it('forgives a few pixels past the edge (aim slop) but not more', () => {
    const r = TUNING.radius.disc[1];
    const sim = makeSim(1);
    quietPlay(sim);
    addThing(sim, 'disc', 1, 400, 250);
    place(sim, 0, 400 + r + TUNING.aimSlop - 0.5, 250);
    expect(evOf(fire(sim), 'hit')).toHaveLength(1);
  });

  it('bullseye points depend on the lane: far 50, middle 30, near 20', () => {
    for (const [lane, pts] of [[0, 50], [1, 30], [2, 20]] as const) {
      const sim = makeSim(1);
      quietPlay(sim);
      addThing(sim, 'disc', lane, 400, 250);
      place(sim, 0, 400, 250);
      const h = evOf(fire(sim), 'hit')[0];
      expect(h.points).toBe(pts);
      expect(h.category).toBe('target');
      expect(sim.state.players[0].targetPoints).toBe(pts);
    }
  });

  it('gold +100, drone +80, critters 10/25/40, all in the right category', () => {
    const cases: [string, number, string][] = [
      ['gold', P.gold, 'target'], ['drone', P.drone, 'target'], ['critter:duck', 10, 'critter'],
      ['critter:robot', 25, 'critter'], ['critter:pinata', 40, 'critter'],
    ];
    for (const [k, pts, cat] of cases) {
      const [kind, sub] = k.split(':');
      const sim = makeSim(1);
      quietPlay(sim);
      addThing(sim, kind as 'gold', 1, 500, 250, { sub: sub ?? '' });
      place(sim, 0, 500, 250);
      const h = evOf(fire(sim), 'hit')[0];
      expect(h.points).toBe(pts);
      expect(h.category).toBe(cat);
    }
  });

  it('the nearest lane (front) wins when targets overlap, even if a farther one is closer to the centre', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const far = addThing(sim, 'disc', 0, 400, 250);
    const near = addThing(sim, 'disc', 2, 410, 250);
    place(sim, 0, 401, 250);
    const ev = fire(sim);
    expect(evOf(ev, 'hit')[0].id).toBe(near.id);
    expect(far.phase).toBe('up');
  });

  it('inside one lane the target whose centre is nearest wins; ties go to the older id', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const a = addThing(sim, 'disc', 1, 400, 250);
    const b = addThing(sim, 'disc', 1, 420, 250);
    expect(pickTarget(sim.state, 412, 250)).toEqual({ kind: 'thing', th: b });
    expect(pickTarget(sim.state, 410, 250)).toEqual({ kind: 'thing', th: a });
  });

  it('a hit target cannot be hit again, and the shot behind it is not blocked', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    addThing(sim, 'disc', 2, 400, 250);
    const behind = addThing(sim, 'disc', 0, 400, 250);
    place(sim, 0, 400, 250);
    fire(sim);
    stepN(sim, 15);
    const ev = fire(sim);
    expect(evOf(ev, 'hit')[0].id).toBe(behind.id);
  });

  it('flipped (back showing) and turning discs are not hittable', () => {
    for (const phase of ['back', 'turn', 'sink', 'rise'] as const) {
      const sim = makeSim(1);
      quietPlay(sim);
      const d = addThing(sim, 'disc', 2, 400, 250, { phase, hittable: false, flipped: phase === 'back', flipBack: 100, flipUp: 100 });
      place(sim, 0, 400, 250);
      const ev = fire(sim);
      expect(evOf(ev, 'hit')).toHaveLength(0);
      expect(evOf(ev, 'miss')).toHaveLength(1);
      expect(d.hittable).toBe(false);
    }
  });

  it('a flipping disc cycles up -> turn -> back -> turn -> up and is only hittable facing up', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const d = addThing(sim, 'disc', 2, 400, 250, { flipUp: 20, flipBack: 15 });
    const seen: string[] = [];
    for (let i = 0; i < 80; i++) {
      stepN(sim, 1);
      if (seen[seen.length - 1] !== d.phase) seen.push(d.phase);
      expect(d.hittable).toBe(d.phase === 'up');
    }
    expect(seen.slice(0, 5)).toEqual(['up', 'turn', 'back', 'turn', 'up']);
  });

  it('a critter is only hittable while up (not rising, sinking or hit)', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const c = addThing(sim, 'critter', 1, 400, 330, { sub: 'duck', phase: 'rise', hittable: false, life: 30 });
    place(sim, 0, 400, 330);
    expect(evOf(fire(sim), 'hit')).toHaveLength(0);
    stepN(sim, 40);
    expect(c.phase).toBe('up');
    expect(evOf(fire(sim), 'hit')).toHaveLength(1);
  });

  it('a critter goes back down on its own after its show time', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const c = addThing(sim, 'critter', 1, 400, 330, { sub: 'duck', phase: 'rise', hittable: false, life: 60, slot: 'x' });
    stepN(sim, 12 + 60 + 1);
    expect(c.phase).toBe('sink');
    expect(c.hittable).toBe(false);
    stepN(sim, 20);
    expect(sim.state.things).not.toContain(c);
  });

  it('drones fly an arc across the screen and leave', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const d = addThing(sim, 'drone', 1, -20, 300, { x0: -20, x1: 980, y0: 300, arc: 150, dur: 120, sub: 'clay' });
    let minY = 999;
    for (let i = 0; i < 125; i++) { stepN(sim, 1); minY = Math.min(minY, d.y); }
    expect(minY).toBeLessThan(170);
    expect(sim.state.things).not.toContain(d);
  });
});

describe('friendlies', () => {
  it('cost 100 and show a friendly_hit event, and do not count as an accuracy hit', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    addThing(sim, 'friendly', 1, 400, 300, { sub: 'director', r: 20 });
    place(sim, 0, 400, 300);
    const ev = fire(sim);
    expect(evOf(ev, 'friendly_hit')).toHaveLength(1);
    expect(evOf(ev, 'friendly_hit')[0].penalty).toBe(-100);
    const p = sim.state.players[0];
    expect(p.penalty).toBe(-100);
    expect(p.score).toBe(-100);
    expect(p.hits).toBe(0);
    expect(p.shots).toBe(1);
    expect(p.friendlyHits).toBe(1);
  });

  it('a hit friendly is stunned and immune, so a second shot passes through to what is behind', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const f = addThing(sim, 'friendly', 2, 400, 300, { sub: 'cat', r: 20 });
    const behind = addThing(sim, 'disc', 1, 400, 300);
    place(sim, 0, 400, 300);
    fire(sim);
    expect(f.phase).toBe('stun');
    expect(f.hittable).toBe(false);
    stepN(sim, 14);
    const ev = fire(sim);
    expect(evOf(ev, 'hit')[0].id).toBe(behind.id);
    expect(sim.state.players[0].penalty).toBe(-100);
  });

  it('can walk again after the stun and be hit again', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const f = addThing(sim, 'friendly', 1, 400, 300, { sub: 'director', r: 20 });
    place(sim, 0, 400, 300);
    fire(sim);
    stepN(sim, TUNING.friendly.stunTicks + 2);
    expect(f.phase).toBe('walk');
    expect(f.hittable).toBe(true);
  });

  it('walk across the screen and leave', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const f = addThing(sim, 'friendly', 1, -30, 300, { sub: 'director', vx: 200, r: 20 });
    stepN(sim, 6 * 60);
    expect(sim.state.things).not.toContain(f);
  });
});

describe('rows and FULL ROW', () => {
  function rowSim(players = 1, size = 3) {
    const sim = makeSim(players);
    quietPlay(sim);
    const rid = sim.state.nextId++;
    const ids: number[] = [];
    for (let k = 0; k < size; k++) {
      const d = addThing(sim, 'disc', 2, 300 + k * 100, 300, { rowId: rid, off: k * 100 - ((size - 1) * 100) / 2, slot: 'n1' });
      ids.push(d.id);
    }
    sim.state.rows.push({
      id: rid, rail: 'n1', lane: 2, discIds: ids, size, cx: 400, vx: 0, minCx: 400, maxCx: 400, hitters: [], open: size,
      lastX: 0, lastY: 0, checked: false, done: false,
    });
    return sim;
  }
  const popRow = (sim: ReturnType<typeof makeSim>, who: number[], size = 3) => {
    const evs = [];
    for (let k = 0; k < size; k++) {
      place(sim, who[k % who.length], 300 + k * 100, 300);
      evs.push(...fire(sim, who[k % who.length]));
      stepN(sim, 15);
    }
    return evs;
  };

  it('one player popping a whole row of 3 gets FULL ROW +100', () => {
    const sim = rowSim(1, 3);
    const ev = popRow(sim, [0], 3);
    const rc = evOf(ev, 'row_complete');
    expect(rc).toHaveLength(1);
    expect(rc[0].bonus).toBe(100);
    expect(sim.state.players[0].targetPoints).toBe(3 * 20 + 100);
    expect(sim.state.players[0].fullRows).toBe(1);
  });

  it('works for rows of 2', () => {
    const sim = rowSim(1, 2);
    const ev = popRow(sim, [0], 2);
    expect(evOf(ev, 'row_complete')).toHaveLength(1);
  });

  it('no bonus when two different players share the row', () => {
    const sim = rowSim(2, 3);
    const ev = popRow(sim, [0, 1], 3);
    expect(evOf(ev, 'row_complete')).toHaveLength(0);
    expect(sim.state.players[0].targetPoints + sim.state.players[1].targetPoints).toBe(60);
  });

  it('no bonus when a disc of the row sinks unhit', () => {
    const sim = rowSim(1, 3);
    const ev: ReturnType<typeof popRow> = [];
    for (let k = 0; k < 2; k++) {
      place(sim, 0, 300 + k * 100, 300);
      ev.push(...fire(sim));
      stepN(sim, 15);
    }
    for (const d of sim.state.things.filter((t) => t.phase === 'up')) d.life = 1;
    ev.push(...stepN(sim, 60));
    expect(evOf(ev, 'row_complete')).toHaveLength(0);
    expect(sim.state.rows.length).toBe(0);
  });

  it('a co-hit on the last disc by two players cancels the bonus for both', () => {
    const sim = rowSim(2, 2);
    place(sim, 0, 300, 300);
    fire(sim, 0);
    stepN(sim, 15);
    place(sim, 0, 400, 300);
    place(sim, 1, 400, 300);
    const ev = fire(sim, [0, 1]);
    expect(evOf(ev, 'row_complete')).toHaveLength(0);
    expect(sim.state.players[1].targetPoints).toBe(20);
  });

  it('a sliding row moves its discs together and bounces at the rail ends', () => {
    const sim = rowSim(1, 3);
    const row = sim.state.rows[0];
    row.vx = 100; row.cx = 400; row.minCx = 380; row.maxCx = 440;
    stepN(sim, 40);
    expect(row.cx).toBeLessThanOrEqual(440);
    expect(row.vx).toBeLessThan(0);
    const discs = sim.state.things.filter((t) => t.rowId === row.id);
    for (const d of discs) expect(d.x).toBeCloseTo(row.cx + d.off, 5);
  });
});

describe('same-tick (co-hit) rule', () => {
  it('two players hitting the same target in one tick are both paid in full', () => {
    const sim = makeSim(2);
    quietPlay(sim);
    const t = addThing(sim, 'disc', 1, 400, 250);
    place(sim, 0, 398, 250);
    place(sim, 1, 405, 250);
    const ev = fire(sim, [0, 1]);
    expect(evOf(ev, 'hit')).toHaveLength(2);
    expect(sim.state.players[0].score).toBe(30);
    expect(sim.state.players[1].score).toBe(30);
    expect(t.phase).toBe('hit');
    expect(sim.state.players[0].hits).toBe(1);
    expect(sim.state.players[1].hits).toBe(1);
  });

  it('a refill hit by two players in one tick refills both', () => {
    const sim = makeSim(2);
    quietPlay(sim);
    addThing(sim, 'bucket', 1, 400, 250, { r: 16 });
    place(sim, 0, 400, 250);
    place(sim, 1, 402, 250);
    const ev = fire(sim, [0, 1]);
    expect(evOf(ev, 'refill')).toHaveLength(2);
  });

  it('a friendly hit by two players in one tick costs both', () => {
    const sim = makeSim(2);
    quietPlay(sim);
    addThing(sim, 'friendly', 1, 400, 250, { sub: 'cat', r: 20 });
    place(sim, 0, 400, 250);
    place(sim, 1, 402, 250);
    fire(sim, [0, 1]);
    expect(sim.state.players[0].penalty).toBe(-100);
    expect(sim.state.players[1].penalty).toBe(-100);
  });

  it('event order rotates with the tick so no seat is always first', () => {
    const firsts = new Set<number>();
    for (let k = 0; k < 4; k++) {
      const sim = makeSim(3);
      quietPlay(sim);
      stepN(sim, k);
      addThing(sim, 'disc', 1, 400, 250);
      for (let i = 0; i < 3; i++) place(sim, i, 400, 250);
      const ev = fire(sim, [0, 1, 2]);
      firsts.add(evOf(ev, 'hit')[0].player);
    }
    expect(firsts.size).toBeGreaterThanOrEqual(3);
  });

  it('shots in one tick at different targets do not interfere', () => {
    const sim = makeSim(2);
    quietPlay(sim);
    addThing(sim, 'disc', 1, 200, 250);
    addThing(sim, 'critter', 1, 700, 330, { sub: 'robot' });
    place(sim, 0, 200, 250);
    place(sim, 1, 700, 330);
    fire(sim, [0, 1]);
    expect(sim.state.players[0].score).toBe(30);
    expect(sim.state.players[1].score).toBe(25);
  });
});

describe('thingValue', () => {
  it('is the points a hit is worth (bots use it)', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    expect(thingValue(addThing(sim, 'disc', 0, 1, 1))).toBe(50);
    expect(thingValue(addThing(sim, 'friendly', 1, 1, 1))).toBe(-100);
    expect(thingValue(addThing(sim, 'crate', 1, 1, 1))).toBe(0);
  });
});
