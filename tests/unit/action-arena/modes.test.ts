import { describe, expect, it } from 'vitest';
import { ARENA_IDS } from '@/games/action-arena/data/arenas';
import { createArenaSim } from '@/games/action-arena/sim/arenaSim';
import {
  DM_FALL_DAMAGE, KO_TICKS, RESPAWN_HOVER_MAX, SUDDEN_DEATH_INTRO, SUDDEN_DEATH_PERCENT,
} from '@/games/action-arena/sim/constants';
import type { ArenaEvent } from '@/games/action-arena/sim/types';
import { makeSim, Pad, place, step } from './helpers';

/** Throw fighter i off the left side. */
function fling(sim: ReturnType<typeof makeSim>['sim'], i: number) {
  const f = sim.state.fighters[i];
  f.x = -260; f.y = 300; f.grounded = false; f.act = 'air';
}

describe('Knockout', () => {
  it('leaving the blast zone costs a life, credits the last hitter and respawns with protection', () => {
    const { sim, pads } = makeSim({ settings: { lives: 3 } });
    const v = sim.state.fighters[1];
    v.lastHitBy = 0; v.lastHitTick = sim.state.tick;
    v.damage = 120;
    fling(sim, 1);
    const ev = step(sim, pads, 1);
    const ko = ev.find((e) => e.type === 'ko');
    expect(ko).toMatchObject({ victim: 1, by: 0, dir: 'left', livesLeft: 2, eliminated: false });
    expect(sim.state.fighters[0].stats.kos).toBe(1);
    expect(v.stats.falls).toBe(1);
    step(sim, pads, KO_TICKS);
    expect(v.act).toBe('respawn');
    expect(v.damage).toBe(0);
    step(sim, pads, RESPAWN_HOVER_MAX + 2);
    expect(v.act).not.toBe('respawn');
    expect(v.invulnT).toBeGreaterThan(0);
    expect(v.blink).toBe(true);
  });

  it('a fall with no recent hitter is a self-destruct', () => {
    const { sim, pads } = makeSim();
    fling(sim, 1);
    const ev = step(sim, pads, 1);
    expect(ev.find((e) => e.type === 'ko')).toMatchObject({ by: -1 });
    expect(sim.state.fighters[1].stats.selfDestructs).toBe(1);
  });

  it('losing the last life eliminates; the last one standing wins; placements follow elimination order', () => {
    const sim = createArenaSim({
      players: [{ kitId: 'default', slotIndex: 2 }, { kitId: 'default', slotIndex: 0 }, { kitId: 'default', slotIndex: 3 }],
      settings: { mode: 'knockout', lives: 1, arena: 'rooftop', items: 'off', hazards: false }, seed: 1, entranceTicks: 0,
    });
    const pads = [new Pad(), new Pad(), new Pad()];
    fling(sim, 2);
    let ev = step(sim, pads, 10);
    expect(ev.find((e) => e.type === 'eliminated')).toMatchObject({ player: 2, place: 3 });
    expect(sim.over).toBe(false);
    sim.state.fighters[0].lastHitBy = 1; sim.state.fighters[0].lastHitTick = sim.state.tick;
    fling(sim, 0);
    ev = step(sim, pads, 1);
    expect(sim.over).toBe(true);
    expect(ev.find((e) => e.type === 'matchEnd')).toMatchObject({ winner: 1, reason: 'last-standing' });
    const pl = sim.placements();
    expect(pl.map((p) => [p.playerIndex, p.rank])).toEqual([[0, 1], [2, 2], [3, 3]]);
    expect(pl[0].score).toBe(1);
    expect(sim.state.fighters[1].anim).toBe('victory');
    expect(sim.step(pads.map((p) => p.frame()))).toEqual([]);
  });

  it('same-tick eliminations are ranked by KOs, then damage dealt', () => {
    const sim = createArenaSim({
      players: [{ kitId: 'default' }, { kitId: 'default' }, { kitId: 'default' }],
      settings: { mode: 'knockout', lives: 1, arena: 'rooftop', items: 'off', hazards: false }, seed: 1, entranceTicks: 0,
    });
    const pads = [new Pad(), new Pad(), new Pad()];
    sim.state.fighters[1].stats.damageDealt = 50;
    sim.state.fighters[2].stats.damageDealt = 10;
    fling(sim, 1); fling(sim, 2);
    step(sim, pads, 1);
    expect(sim.over).toBe(true);
    expect(sim.placements().map((p) => [p.playerIndex, p.rank])).toEqual([[0, 1], [1, 2], [2, 3]]);
  });

  it('time-up: the leader (more lives) wins', () => {
    const { sim, pads } = makeSim({ settings: { timeLimit: 120, lives: 3 } });
    sim.state.fighters[1].lives = 2;
    const ev: ArenaEvent[] = [];
    for (let i = 0; i < 120 * 60 + 2 && !sim.over; i++) ev.push(...step(sim, pads));
    expect(sim.over).toBe(true);
    expect(ev.find((e) => e.type === 'matchEnd')).toMatchObject({ winner: 0, reason: 'time' });
    expect(ev.filter((e) => e.type === 'timeWarning').map((e) => e.type === 'timeWarning' && e.seconds)).toEqual([60, 30, 10]);
    expect(ev.filter((e) => e.type === 'countdown').length).toBe(5);
    expect(sim.placements()[0]).toMatchObject({ playerIndex: 0, rank: 1 });
  });

  it('time-up: equal lives, less damage leads', () => {
    const { sim, pads } = makeSim({ settings: { timeLimit: 120 } });
    sim.state.fighters[0].damage = 80;
    sim.state.fighters[1].damage = 20;
    for (let i = 0; i < 120 * 60 + 2 && !sim.over; i++) step(sim, pads);
    expect(sim.state.winner).toBe(1);
  });

  it('time-up tie starts Sudden Death at 300% and it ends with a winner', () => {
    const { sim, pads } = makeSim({ settings: { timeLimit: 120 } });
    const ev: ArenaEvent[] = [];
    for (let i = 0; i < 120 * 60 + 1; i++) ev.push(...step(sim, pads));
    expect(ev.some((e) => e.type === 'suddenDeath')).toBe(true);
    expect(sim.state.phase).toBe('suddenDeathIntro');
    expect(sim.state.fighters.every((f) => f.damage === SUDDEN_DEATH_PERCENT)).toBe(true);
    ev.push(...step(sim, pads, SUDDEN_DEATH_INTRO + 1));
    expect(ev.filter((e) => e.type === 'countdown' && e.n <= 3).map((e) => e.type === 'countdown' && e.n).slice(-4)).toEqual([3, 2, 1, 0]);
    expect(sim.state.phase).toBe('suddenDeath');
    sim.state.fighters[1].lastHitBy = 0; sim.state.fighters[1].lastHitTick = sim.state.tick;
    fling(sim, 1);
    step(sim, pads, 1);
    expect(sim.over).toBe(true);
    expect(sim.state.endReason).toBe('sudden-death');
    expect(sim.state.winner).toBe(0);
  });

  it('idle sudden death still ends at the hard cap', () => {
    const { sim, pads } = makeSim({ settings: { timeLimit: 120 } });
    let n = 0;
    while (!sim.over && n++ < 120 * 60 + 61 * 60 + 400) step(sim, pads);
    expect(sim.over).toBe(true);
  });
});

describe('Deathmatch', () => {
  it('uses HP; knockback is fixed as at 60%', () => {
    const run = (hp: number) => {
      const { sim, pads } = makeSim({ settings: { mode: 'deathmatch', health: 150 } });
      place(sim, 0, 400, 1); place(sim, 1, 440, -1);
      sim.state.fighters[1].hp = hp;
      pads[0].hold('x');
      step(sim, pads, 20);
      pads[0].release('x');
      const v = sim.state.fighters[1];
      for (let i = 0; i < 40 && !(v.lvx || v.lvy); i++) step(sim, pads);
      return { speed: Math.hypot(v.lvx, v.lvy), hp: v.hp, dmg: v.damage };
    };
    const a = run(150);
    const b = run(40);
    expect(a.speed).toBeCloseTo(b.speed, 5);
    expect(a.hp).toBeLessThan(150);
    expect(a.dmg).toBe(0);
  });

  it('falling out costs 25 HP and respawns with protection', () => {
    const { sim, pads } = makeSim({ settings: { mode: 'deathmatch', health: 100 } });
    const v = sim.state.fighters[1];
    fling(sim, 1);
    const ev = step(sim, pads, 1);
    expect(v.hp).toBe(100 - DM_FALL_DAMAGE);
    expect(ev.find((e) => e.type === 'ko')).toMatchObject({ eliminated: false });
    step(sim, pads, KO_TICKS + RESPAWN_HOVER_MAX + 2);
    expect(v.invulnT).toBeGreaterThan(0);
    expect(sim.over).toBe(false);
  });

  it('a fall at 25 HP or less eliminates, and 0 HP from a hit eliminates when more than two are left', () => {
    const { sim, pads } = makeSim({ settings: { mode: 'deathmatch', health: 100 } });
    sim.state.fighters[1].hp = 20;
    fling(sim, 1);
    step(sim, pads, 1);
    expect(sim.over).toBe(true);
    // three heroes: no finisher window, the hit simply eliminates
    const s2 = makeSim({ kits: ['default', 'default', 'default'], settings: { mode: 'deathmatch', health: 100 } });
    place(s2.sim, 0, 400, 1); place(s2.sim, 1, 430, -1); place(s2.sim, 2, 700, -1);
    s2.sim.state.fighters[1].hp = 2;
    s2.pads[0].hold('x');
    step(s2.sim, s2.pads, 1);
    s2.pads[0].release('x');
    const ev = step(s2.sim, s2.pads, 10);
    expect(ev.find((e) => e.type === 'ko')).toMatchObject({ victim: 1, by: 0, eliminated: true });
    expect(ev.some((e) => e.type === 'finishWindow')).toBe(false);
    expect(s2.sim.state.fighters[1].eliminated).toBe(true);
    expect(s2.sim.state.fighters[0].stats.kos).toBe(1);
  });

  it('time-up: most HP wins', () => {
    const { sim, pads } = makeSim({ settings: { mode: 'deathmatch', timeLimit: 120 } });
    sim.state.fighters[0].hp = 30;
    for (let i = 0; i < 120 * 60 + 2 && !sim.over; i++) step(sim, pads);
    expect(sim.state.winner).toBe(1);
  });
});

describe('settings', () => {
  it('random arena is picked from the seed; entrance blocks input', () => {
    const a = createArenaSim({ players: [{ kitId: 'x' }, { kitId: 'y' }], seed: 1, settings: { arena: 'random' } });
    const b = createArenaSim({ players: [{ kitId: 'x' }, { kitId: 'y' }], seed: 1, settings: { arena: 'random' } });
    expect(a.state.arenaId).toBe(b.state.arenaId);
    const seen = new Set<string>();
    expect(a.state.settings.mode).toBe('deathmatch'); // Health is the default mode
    expect(a.state.settings.easySpecials).toBe(true);
    for (let s = 1; s < 90; s++) seen.add(createArenaSim({ players: [{ kitId: 'x' }, { kitId: 'y' }], seed: s, settings: {} }).state.arenaId);
    expect(seen.size).toBe(ARENA_IDS.length);
    expect(a.state.fighters[0].act).toBe('entrance');
    expect(a.state.fighters[0].kitId).toBe('default');
  });
});
