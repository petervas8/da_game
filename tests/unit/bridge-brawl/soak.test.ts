import { describe, expect, it } from 'vitest';
import type { InputFrame } from '@/core/contracts';
import { bridgeBot } from '@/games/bridge-brawl/sim/bot';
import type { BridgeEvent } from '@/games/bridge-brawl/sim/types';
import { T, eventsOf, makeSim, runBots } from './helpers';

type BotLevel = 1 | 2 | 3;
const ARENAS = ['canyon', 'rooftop', 'mansion'] as const;

interface Soak {
  levels: number;
  durations: number[]; // seconds
  timeouts: number;
  worstX: number;
  unfinished: number;
  perLayout: Map<string, number[]>;
}

function soak(bots: [BotLevel, BotLevel], seeds: number[]): Soak {
  const out: Soak = { levels: 0, durations: [], timeouts: 0, worstX: Infinity, unfinished: 0, perLayout: new Map() };
  for (const arena of ARENAS) {
    for (const seed of seeds) {
      // 3 levels in a fixed arena = all three layouts of that arena.
      const r = runBots(seed, bots, { levels: 3, arena });
      if (!r.sim.over) out.unfinished++;
      out.worstX = Math.min(out.worstX, r.worstXRange);
      let layout = '';
      for (const e of r.events) {
        if (e.type === 'level_start') layout = e.layoutId;
        if (e.type === 'level_end') {
          out.levels++;
          out.durations.push(e.ticks / 60);
          if (e.reason !== 'trophy') out.timeouts++;
          const list = out.perLayout.get(layout) ?? [];
          list.push(e.ticks / 60);
          out.perLayout.set(layout, list);
        }
      }
    }
  }
  return out;
}

const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

function report(name: string, s: Soak): string {
  const per = [...s.perLayout.entries()].map(([k, v]) => `${k.replace(/^[a-z]+_/, '')}:${avg(v).toFixed(0)}s`).join(' ');
  return `${name}: ${s.levels} levels, avg ${avg(s.durations).toFixed(1)} s (min ${Math.min(...s.durations).toFixed(0)}, ` +
    `max ${Math.max(...s.durations).toFixed(0)}), timeouts ${s.timeouts}/${s.levels}, worst 5 s x-range ${s.worstX.toFixed(0)} px | ${per}`;
}

describe('soak: bot vs bot on every layout', () => {
  const configs: { name: string; bots: [BotLevel, BotLevel]; seeds: number[] }[] = [
    { name: 'hard vs hard', bots: [3, 3], seeds: [1, 2, 3, 4] },
    { name: 'normal vs normal', bots: [2, 2], seeds: [1, 2, 3] },
    { name: 'easy vs easy', bots: [1, 1], seeds: [1, 2, 3] },
  ];
  for (const cfg of configs) {
    it(`${cfg.name}: every level ends, nothing gets stuck, average length is 40-150 s`, () => {
      const s = soak(cfg.bots, cfg.seeds);
      // eslint-disable-next-line no-console
      console.log(report(cfg.name, s));
      expect(s.unfinished).toBe(0);
      expect(s.levels).toBe(ARENAS.length * cfg.seeds.length * 3);
      expect(s.perLayout.size).toBe(9);
      // No stuck ball: in any 5 second window every live ball's x moved by at least 25 px.
      expect(s.worstX).toBeGreaterThanOrEqual(25);
      const mean = avg(s.durations);
      expect(mean).toBeGreaterThanOrEqual(40);
      expect(mean).toBeLessThanOrEqual(150);
      expect(Math.max(...s.durations)).toBeLessThanOrEqual(150.01);
      // Most levels are decided by the trophy, not by the safety timer.
      expect(s.timeouts / s.levels).toBeLessThanOrEqual(0.3);
    }, 240_000);
  }
});

describe('bot strength', () => {
  /** Share of 1-level matches (random arena) won by `strong` against `weak`, sides alternating. */
  function winRate(strong: BotLevel, weak: BotLevel, n: number): { rate: number; margin: number } {
    let wins = 0;
    let margin = 0;
    for (let seed = 1; seed <= n; seed++) {
      const strongSide = seed % 2;
      const bots: [BotLevel, BotLevel] = strongSide === 0 ? [strong, weak] : [weak, strong];
      const r = runBots(seed * 31, bots, { levels: 1, arena: 'random' });
      const [a, b] = [r.sim.state.players[0].runningTotal, r.sim.state.players[1].runningTotal];
      const mine = strongSide === 0 ? a : b;
      const theirs = strongSide === 0 ? b : a;
      if (mine > theirs) wins++;
      margin += mine - theirs;
    }
    return { rate: wins / n, margin: margin / n };
  }

  it('hard clearly beats easy', () => {
    const r = winRate(3, 1, 30);
    // eslint-disable-next-line no-console
    console.log(`hard vs easy: ${(r.rate * 100).toFixed(0)}% wins, mean margin ${r.margin.toFixed(0)} points`);
    expect(r.rate).toBeGreaterThanOrEqual(0.85);
    expect(r.margin).toBeGreaterThan(500);
  }, 240_000);

  it('normal beats easy, hard beats normal', () => {
    const a = winRate(2, 1, 30);
    const b = winRate(3, 2, 30);
    // eslint-disable-next-line no-console
    console.log(`normal vs easy: ${(a.rate * 100).toFixed(0)}% (margin ${a.margin.toFixed(0)}), hard vs normal: ${(b.rate * 100).toFixed(0)}% (margin ${b.margin.toFixed(0)})`);
    expect(a.rate).toBeGreaterThanOrEqual(0.6);
    expect(b.rate).toBeGreaterThanOrEqual(0.55);
  }, 240_000);
});

describe('determinism', () => {
  const fingerprint = (events: BridgeEvent[], sim: ReturnType<typeof makeSim>) =>
    JSON.stringify({ events, players: sim.state.players, history: sim.state.history, tick: sim.state.tick });

  it('the same seed and the same bots give the identical match', () => {
    const a = runBots(21, [3, 2], { levels: 3, arena: 'random' });
    const b = runBots(21, [3, 2], { levels: 3, arena: 'random' });
    expect(a.ticks).toBe(b.ticks);
    expect(fingerprint(a.events, a.sim)).toBe(fingerprint(b.events, b.sim));
  });

  it('a different seed plays differently', () => {
    const a = runBots(21, [3, 3], { levels: 1, arena: 'random' });
    const b = runBots(22, [3, 3], { levels: 1, arena: 'random' });
    expect(fingerprint(a.events, a.sim)).not.toBe(fingerprint(b.events, b.sim));
  });

  it('replaying recorded inputs reproduces the match', () => {
    const rec: InputFrame[][] = [];
    const sim1 = makeSim({ levels: 1, arena: 'rooftop' }, 5);
    const ev1: BridgeEvent[] = [];
    for (let i = 0; i < 4000 && !sim1.over; i++) {
      const ins = [bridgeBot(sim1.state, 0, 3), bridgeBot(sim1.state, 1, 2)];
      rec.push(ins);
      ev1.push(...sim1.step(ins));
    }
    const sim2 = makeSim({ levels: 1, arena: 'rooftop' }, 5);
    const ev2: BridgeEvent[] = [];
    for (const ins of rec) ev2.push(...sim2.step(ins));
    expect(fingerprint(ev2, sim2)).toBe(fingerprint(ev1, sim1));
  });
});

describe('event sanity over whole matches', () => {
  it('events are consistent with the state', () => {
    const r = runBots(3, [3, 3], { levels: 3, arena: 'random' });
    const brokenPlanks = [0, 0];
    let steps = [0, 0];
    for (const e of r.events) {
      if (e.type === 'level_start') steps = [0, 0];
      if (e.type === 'brick_broken' && e.brick === 'plank') brokenPlanks[e.owner]++;
      if (e.type === 'step') {
        steps[e.player]++;
        expect(e.steps).toBe(steps[e.player]);
      }
    }
    expect(brokenPlanks[0] + brokenPlanks[1]).toBe(eventsOf(r.events, 'step').length);
    // Every level_end carries a card whose columns add up.
    for (const e of eventsOf(r.events, 'level_end')) {
      for (const c of e.card.columns) {
        expect(c.levelTotal).toBe(c.trophyBonus + c.blockTotal + c.goalPoints - c.lostPenalty);
        expect(c.blockTotal).toBe(c.blockPoints * c.multiplier);
      }
    }
    const last = r.sim.state.history[r.sim.state.history.length - 1];
    expect(r.sim.state.players[0].runningTotal).toBe(last.columns[0].runningTotal);
    expect(T.timing.safetyTicks).toBe(9000);
  });
});
