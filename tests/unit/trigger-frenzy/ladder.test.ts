import { describe, expect, it } from 'vitest';
import { GAME_W } from '@/core/contracts';
import { LADDER, THEMES, THEME_IDS, type ThemeId } from '@/games/trigger-frenzy/data';
import { createTriggerSim } from '@/games/trigger-frenzy/sim';
import { addThing, evOf, fire, idle, makeSim, place, quietPlay, runBots, stepN, toPlay } from './helpers';

const lvl = (n: number, extra: Record<string, number | string> = {}, players = 1, seed = 1) =>
  makeSim(players, { levels: 1, startLevel: n, theme: 'level', ...extra }, seed);

describe('start level and plan', () => {
  it('starts at the chosen ladder level and numbers the cards with the ladder number', () => {
    const sim = lvl(6, { levels: 2 });
    expect(sim.state.startLevel).toBe(6);
    expect(sim.state.ladderLevel).toBe(6);
    expect(sim.state.levelCount).toBe(2);
    const ev = runBots(sim, [3]);
    const cards = evOf(ev, 'level_end').map((e) => e.cards[0].level);
    expect(cards).toEqual([6, 7]);
    expect(evOf(ev, 'level_start').map((e) => [e.level, e.ladderLevel, e.levelId])).toEqual([[1, 6, 'tf_06'], [2, 7, 'tf_07']]);
  });

  it('a missing or bad start level means level 1', () => {
    for (const v of [undefined, 0, -3, 99, 2.5, 'x']) {
      const sim = makeSim(1, { levels: 1, theme: 'level', startLevel: v as number });
      expect(sim.state.ladderLevel).toBe(v === 2.5 ? 2 : v === 99 ? 15 : 1);
    }
    const none = createTriggerSim({ players: 1, seed: 1, settings: { levels: 3, difficulty: 'normal', theme: 'level' } });
    expect(none.state.startLevel).toBe(1);
    expect(none.state.levelCount).toBe(3);
  });

  it('the match stops at the end of the ladder', () => {
    const sim = lvl(14, { levels: 7 });
    expect(sim.state.levelCount).toBe(2);
    runBots(sim, [3]);
    expect(sim.over).toBe(true);
    expect(sim.state.cards.map((c) => c[0].level)).toEqual([14, 15]);
  });

  it('"By level" takes the place from the ladder, a fixed set overrides it, and Random still varies', () => {
    const sim = lvl(1, { levels: 7 });
    const seen: string[] = [];
    for (let k = 0; k < 7; k++) { seen.push(sim.state.theme); sim.state.phase = 'card'; sim.state.phaseTick = 9999; stepN(sim, 1); }
    expect(seen).toEqual(LADDER.slice(0, 7).map((l) => l.location));
    expect(makeSim(1, { levels: 1, startLevel: 7, theme: 'volcano_lair' }).state.theme).toBe('volcano_lair');
    const random = new Set<string>();
    for (let seed = 1; seed < 40; seed++) random.add(makeSim(1, { levels: 1, theme: 'random' }, seed).state.theme);
    expect(random.size).toBeGreaterThan(3);
  });
});

describe('level 1: targets only', () => {
  it('never spawns a raccoon, a crew member, a drone or a gold disc, and no friendly hit is possible', () => {
    for (const theme of THEME_IDS) {
      const sim = makeSim(2, { levels: 1, startLevel: 1, theme }, 4);
      toPlay(sim);
      expect(sim.state.bandits).toHaveLength(0);
      const kinds = new Set<string>();
      for (let k = 0; k < 60 * 40; k++) {
        for (const e of stepN(sim, 1)) if (e.type === 'spawn') kinds.add(e.kind);
        if (sim.state.phase !== 'play') break;
      }
      expect([...kinds].filter((k) => k === 'friendly' || k === 'drone' || k === 'gold' || k === 'bandit')).toEqual([]);
      expect(kinds.has('disc')).toBe(true);
    }
  });

  it('ends cleared when the goal is popped, and the HUD counter follows the pops', () => {
    const sim = lvl(1);
    expect(sim.state.goal).toBe(12);
    const ev = runBots(sim, [3]);
    const end = evOf(ev, 'level_end')[0];
    expect(end.reason).toBe('cleared');
    expect(sim.state.goalDone).toBeGreaterThanOrEqual(sim.state.goal);
    expect(sim.state.levelTicks[0] / 60).toBeLessThan(50);
  });

  it('ends on the timer when nobody pops anything', () => {
    const sim = lvl(1);
    quietPlay(sim);
    const ev = stepN(sim, 60 * 51);
    const end = evOf(ev, 'level_end')[0];
    expect(end.reason).toBe('timeout');
    expect(sim.state.goalDone).toBe(0);
  });

  it('a goal level needs more pops with more players, and an ammo pickup does not count as a pop', () => {
    expect(lvl(1, {}, 1).state.goal).toBe(12);
    expect(lvl(1, {}, 4).state.goal).toBeGreaterThan(lvl(1, {}, 2).state.goal);
    const sim = lvl(1);
    quietPlay(sim);
    const bucket = addThing(sim, 'bucket', 1, 300, 300);
    place(sim, 0, bucket.x, bucket.y);
    fire(sim, 0);
    expect(sim.state.players[0].hits).toBe(1);
    expect(sim.state.goalDone).toBe(0);
    const disc = addThing(sim, 'disc', 1, 600, 262);
    place(sim, 0, disc.x, disc.y);
    stepN(sim, 20);
    fire(sim, 0);
    expect(sim.state.goalDone).toBe(1);
  });

  it('level 2 adds the crew and still has no raccoon', () => {
    const sim = lvl(2, {}, 1, 3);
    toPlay(sim);
    expect(sim.state.bandits).toHaveLength(0);
    const kinds = new Set<string>();
    for (let k = 0; k < 60 * 30 && sim.state.phase === 'play'; k++) for (const e of stepN(sim, 1)) if (e.type === 'spawn') kinds.add(e.sub);
    expect(kinds.has('director')).toBe(true);
    expect(kinds.has('stunt')).toBe(false);
  });
});

describe('the convoy map', () => {
  it('critters drift between their bounds and stay still on every other map', () => {
    const drift = THEMES.thunderdump.drift!;
    const sim = makeSim(1, { levels: 1, startLevel: 12, theme: 'thunderdump' }, 2);
    toPlay(sim);
    const start = new Map<number, number>();
    let moved = 0;
    for (let k = 0; k < 60 * 40; k++) {
      stepN(sim, 1);
      for (const th of sim.state.things) {
        if (th.kind !== 'critter' || th.lane === 2) continue;
        if (!start.has(th.id)) start.set(th.id, th.x);
        if (Math.abs(th.x - start.get(th.id)!) > 3) moved++;
        expect(Math.abs(th.x - start.get(th.id)!)).toBeLessThanOrEqual(2 * drift.range + 1);
        expect(th.x).toBeGreaterThanOrEqual(30);
        expect(th.x).toBeLessThanOrEqual(GAME_W - 30);
      }
    }
    expect(moved).toBeGreaterThan(20);
    for (const theme of THEME_IDS.filter((t) => t !== 'thunderdump')) {
      const s = makeSim(1, { levels: 1, startLevel: 12, theme }, 2);
      toPlay(s);
      const x0 = new Map<number, number>();
      for (let k = 0; k < 60 * 20; k++) {
        stepN(s, 1);
        for (const th of s.state.things) {
          if (th.kind !== 'critter') continue;
          if (!x0.has(th.id)) x0.set(th.id, th.x);
          expect(th.x).toBe(x0.get(th.id));
        }
      }
    }
  });
});

describe('story map tilts', () => {
  it('Le Doomas Manor critters leave sooner, the lair slides faster, Nakatomato flips more', () => {
    const show = (t: ThemeId) => THEMES[t].showMul;
    expect(show('doomas_manor')).toBeLessThan(show('studio'));
    expect(THEMES.volcano_lair.slideMul).toBeGreaterThan(1);
    expect(THEMES.nakatomato.flipBonus).toBeGreaterThan(THEMES.studio.flipBonus);
  });
});

describe('bot soak over the whole ladder', () => {
  for (const [players, bots] of [[1, [1]], [1, [2]], [1, [3]], [3, [1, 2, 3]], [4, [3]]] as [number, (1 | 2 | 3)[]][]) {
    it(`every level of the ladder ends (${players} player(s), bots ${bots.join('/')}), nobody gets stuck, scores stay sane`, () => {
      for (let L = 1; L <= LADDER.length; L++) {
        for (const seed of [11, 12]) {
          const sim = makeSim(players, { levels: 1, startLevel: L, theme: 'level', difficulty: L % 2 ? 'normal' : 'hard' }, seed);
          const ev = runBots(sim, bots);
          expect(sim.over, `L${L} seed ${seed} did not end`).toBe(true);
          const secs = sim.state.levelTicks[0] / 60;
          expect(secs, `L${L} length`).toBeGreaterThan(8);
          expect(secs, `L${L} length`).toBeLessThanOrEqual(75.01);
          for (const c of sim.state.cards[0]) { expect(c.levelTotal).toBeGreaterThan(-800); expect(c.levelTotal).toBeLessThan(7000); }
          if (L === 1) expect(evOf(ev, 'friendly_hit')).toHaveLength(0);
        }
      }
    }, 240000);
  }

  it('a skilled bot clears the early levels instead of timing out', () => {
    for (const L of [1, 2, 3, 4]) for (const seed of [21, 22, 23]) {
      const sim = lvl(L, {}, 1, seed);
      const ev = runBots(sim, [3]);
      expect(evOf(ev, 'level_end')[0].reason, `L${L} seed ${seed}`).toBe('cleared');
    }
  });

  it('three full ladder runs of 7 levels (L1-7, L8-14, L9-15) finish and pay more on the later levels', () => {
    const totals: number[] = [];
    for (const [start, seed] of [[1, 31], [8, 32], [9, 33]] as const) {
      const sim = makeSim(2, { levels: 7, startLevel: start, theme: 'level' }, seed);
      runBots(sim, [2, 3]);
      expect(sim.over).toBe(true);
      expect(sim.state.cards).toHaveLength(7);
      totals.push(sim.state.players[0].score);
    }
    expect(totals[1]).toBeGreaterThan(totals[0]);
  }, 120000);
});

describe('idle players are not a problem', () => {
  it('a level with nobody shooting still ends by the timer on every ladder step', () => {
    for (const L of [1, 5, 15]) {
      const sim = lvl(L);
      let guard = 0;
      while (!sim.over && guard++ < 60 * 200) sim.step(sim.state.players.map(idle));
      expect(sim.over).toBe(true);
    }
  });
});
