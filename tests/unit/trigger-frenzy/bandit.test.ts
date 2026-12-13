import { describe, expect, it } from 'vitest';
import { THEMES, TUNING } from '@/games/trigger-frenzy/data';
import { addCounterBandit, addThing, evOf, fire, makeSim, place, quietPlay, stepN, toPlay } from './helpers';

const B = TUNING.bandit;

describe('raccoon bandit: counter stage', () => {
  it('needs 3 hits, paying +20, +20, +60, then flees and counts as chased', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const b = addCounterBandit(sim);
    place(sim, 0, b.x, b.y);
    const got: number[] = [];
    for (let i = 0; i < 3; i++) {
      const ev = fire(sim);
      got.push(evOf(ev, 'bandit_hit')[0].points);
      if (i < 2) expect(b.stage).toBe('grab');
      stepN(sim, 15);
    }
    expect(got).toEqual([20, 20, 60]);
    expect(b.stage).toBe('flee');
    expect(sim.state.banditsChased).toBe(1);
    expect(sim.state.players[0].critterPoints).toBe(100);
  });

  it('emits stage numbers 1, 2, 3 and a chased event with the shooter', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const b = addCounterBandit(sim, { hits: 2 });
    place(sim, 0, b.x, b.y);
    const ev = fire(sim);
    expect(evOf(ev, 'bandit_hit')[0].stage).toBe(3);
    const ch = evOf(ev, 'bandit_chased');
    expect(ch).toHaveLength(1);
    expect(ch[0].players).toEqual([0]);
  });

  it('is not hittable while it is still popping up or after it fled', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const b = addCounterBandit(sim, { stage: 'pop', hittable: false });
    place(sim, 0, b.x, b.y);
    expect(evOf(fire(sim), 'bandit_hit')).toHaveLength(0);
    stepN(sim, B.popTicks + 1);
    expect(b.stage).toBe('grab');
    expect(b.hittable).toBe(true);
  });

  it('a bandit at the counter is in the near lane, so it beats targets behind it', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const b = addCounterBandit(sim);
    addThing(sim, 'disc', 1, b.x, b.y);
    place(sim, 0, b.x, b.y);
    const ev = fire(sim);
    expect(evOf(ev, 'bandit_hit')).toHaveLength(1);
    expect(evOf(ev, 'hit')[0].kind).toBe('bandit');
  });

  it('steals 4 ammo from EVERY player when the 4 seconds run out, then escapes', () => {
    const sim = makeSim(3);
    quietPlay(sim);
    const b = addCounterBandit(sim);
    sim.state.players[0].ammo = 20;
    sim.state.players[1].ammo = 2;
    sim.state.players[2].ammo = 1;
    const ev = stepN(sim, B.grabTicks + 2);
    const st = evOf(ev, 'ammo_stolen');
    expect(st).toHaveLength(1);
    expect(st[0].amounts).toEqual([4, 2, 1]);
    expect(sim.state.players[0].ammo).toBe(16);
    expect(sim.state.players[1].ammo).toBe(0);
    expect(b.stage).toBe('escape');
    expect(evOf(ev, 'bandit_escape')).toHaveLength(1);
    expect(sim.state.banditsChased).toBe(0);
  });

  it('takes exactly 4 from a full launcher', () => {
    const sim = makeSim(2);
    quietPlay(sim);
    addCounterBandit(sim);
    stepN(sim, B.grabTicks + 1);
    for (const p of sim.state.players) expect(p.ammo).toBe(16);
  });

  it('the reach animation runs 0..1 over the grab time', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const b = addCounterBandit(sim);
    stepN(sim, B.grabTicks / 2);
    expect(b.reach).toBeCloseTo(0.5, 1);
  });

  it('hits before the deadline stop the theft', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const b = addCounterBandit(sim, { grabLeft: 70 });
    place(sim, 0, b.x, b.y);
    for (let i = 0; i < 3; i++) { fire(sim); stepN(sim, 14); }
    const ev = stepN(sim, 100);
    expect(evOf(ev, 'ammo_stolen')).toHaveLength(0);
    expect(sim.state.players[0].ammo).toBe(17);
  });

  it('after stealing it returns later (new sneak, hits reset) and can still be chased off', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const b = addCounterBandit(sim, { hits: 2 });
    stepN(sim, B.grabTicks + B.escapeTicks + 2);
    expect(b.stage).toBe('queued');
    expect(b.returns).toBe(1);
    expect(b.wait).toBeGreaterThanOrEqual(B.returnDelay[0] - 1);
    b.wait = 1;
    const ev = stepN(sim, 3);
    expect(evOf(ev, 'bandit_return')).toHaveLength(1);
    expect(b.stage).toBe('sneak');
    expect(b.hits).toBe(0);
  });

  it('co-hit: two players on the last hit are both paid +60 and both named in the chased event', () => {
    const sim = makeSim(2);
    quietPlay(sim);
    const b = addCounterBandit(sim, { hits: 2 });
    place(sim, 0, b.x, b.y);
    place(sim, 1, b.x + 5, b.y);
    const ev = fire(sim, [0, 1]);
    expect(sim.state.players[0].critterPoints).toBe(60);
    expect(sim.state.players[1].critterPoints).toBe(60);
    expect(evOf(ev, 'bandit_chased')[0].players.sort()).toEqual([0, 1]);
    expect(sim.state.banditsChased).toBe(1);
  });

  it('co-hit on the first hit: two shots, both +20, bandit at 2 hits', () => {
    const sim = makeSim(2);
    quietPlay(sim);
    const b = addCounterBandit(sim);
    place(sim, 0, b.x, b.y);
    place(sim, 1, b.x, b.y);
    fire(sim, [0, 1]);
    expect(sim.state.players[0].critterPoints).toBe(20);
    expect(sim.state.players[1].critterPoints).toBe(20);
    expect(b.hits).toBe(2);
  });
});

describe('raccoon bandit: sneak stage', () => {
  function sneaker(sim: ReturnType<typeof makeSim>) {
    const b = sim.state.bandits[0];
    b.wait = 1;
    stepN(sim, 2);
    return b;
  }

  it('starts in the far lane at the sneak y, walks toward its counter slot and pops up there', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const b = sneaker(sim);
    expect(b.stage).toBe('sneak');
    expect(b.lane).toBe(0);
    expect(b.y).toBe(THEMES.studio.sneakY);
    const slotX = THEMES.studio.counterSlots[b.slot].x;
    const ev = stepN(sim, 60 * 7);
    expect(evOf(ev, 'bandit_pop')).toHaveLength(1);
    expect(b.stage === 'grab' || b.stage === 'pop').toBe(true);
    expect(b.x).toBe(slotX);
    expect(b.y).toBe(THEMES.studio.counterSlots[b.slot].y);
    expect(b.lane).toBe(2);
  });

  it('a hit while sneaking pays +30, then +10, and it ducks and still arrives', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const b = sneaker(sim);
    b.x = THEMES.studio.counterSlots[b.slot].x - 200 * b.dir;
    b.hittable = true;
    place(sim, 0, b.x, b.y);
    let ev = fire(sim);
    expect(evOf(ev, 'bandit_duck')[0].points).toBe(30);
    expect(b.stage).toBe('duck');
    expect(b.hittable).toBe(false);
    stepN(sim, B.duckTicks + 1);
    expect(b.stage).toBe('sneak');
    place(sim, 0, b.x, b.y);
    ev = fire(sim);
    expect(evOf(ev, 'bandit_duck')[0].points).toBe(10);
    expect(b.stage).toBe('hidden');
    stepN(sim, 60 * 3);
    expect(['pop', 'grab']).toContain(b.stage);
    expect(sim.state.players[0].critterPoints).toBe(40);
  });

  it('a sneaking bandit is at most 2 hits of value, a third shot cannot hit it while hidden', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const b = sneaker(sim);
    b.x = 400;
    b.hittable = true;
    b.stage = 'hidden';
    b.hittable = false;
    place(sim, 0, b.x, b.y);
    expect(evOf(fire(sim), 'hit')).toHaveLength(0);
  });

  it('never enters from the middle of the screen: it starts off screen at an edge', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const sim = makeSim(1, {}, seed);
      quietPlay(sim);
      const b = sneaker(sim);
      expect(Math.abs(b.x - 480)).toBeGreaterThan(440);
    }
  });

  it('two bandits at once never pick the same counter slot', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const sim = makeSim(1, {}, seed);
      quietPlay(sim);
      sim.state.bandits[0].wait = 1;
      sim.state.bandits[1].wait = 1;
      stepN(sim, 2);
      expect(sim.state.bandits[0].slot).not.toBe(sim.state.bandits[1].slot);
    }
  });
});

describe('waves and level end', () => {
  it('the level ends "cleared" the tick the last bandit is chased off', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    for (const b of sim.state.bandits) { b.stage = 'done'; b.hittable = false; }
    sim.state.banditsChased = sim.state.banditsTotal - 1;
    sim.state.bandits[2].stage = 'grab';
    Object.assign(sim.state.bandits[2], { hits: 2, hittable: true, lane: 2, x: 400, y: 436, r: B.hp * 0 + TUNING.radius.banditCounter, grabLeft: 200, grabTotal: 240 });
    place(sim, 0, 400, 436);
    const ev = fire(sim);
    const end = evOf(ev, 'level_end');
    expect(end).toHaveLength(1);
    expect(end[0].reason).toBe('cleared');
    expect(sim.state.phase).toBe('clear');
  });

  it('a bandit that stole is not chased, so the level goes on', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    addCounterBandit(sim);
    stepN(sim, B.grabTicks + B.escapeTicks + 20);
    expect(sim.state.phase).toBe('play');
    expect(sim.state.banditsChased).toBe(0);
  });

  it('the 75 s safety timer ends the level as "timeout"', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    sim.state.timeLeft = 5;
    const ev = stepN(sim, 6);
    const end = evOf(ev, 'level_end');
    expect(end).toHaveLength(1);
    expect(end[0].reason).toBe('timeout');
    expect(TUNING.flow.levelLimitTicks).toBe(75 * 60);
  });

  it('loose raccoons are called off at timeout (no stealing after the card)', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    addCounterBandit(sim);
    sim.state.timeLeft = 2;
    stepN(sim, 3);
    const ev = stepN(sim, B.grabTicks + 10);
    expect(evOf(ev, 'ammo_stolen')).toHaveLength(0);
  });

  it('every wave has at least one bandit and timing for all of them inside the safety timer', () => {
    const sim = makeSim(1);
    toPlay(sim);
    expect(sim.state.banditsTotal).toBe(3);
    for (const b of sim.state.wave.bandits) expect(b.atS).toBeLessThan(sim.state.wave.limitS - 15);
  });
});
