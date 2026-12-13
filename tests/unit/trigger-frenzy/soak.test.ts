import { describe, expect, it } from 'vitest';
import { GAME_H, GAME_W } from '@/core/contracts';
import { THEMES, TUNING } from '@/games/trigger-frenzy/data';
import type { TriggerEvent } from '@/games/trigger-frenzy/sim';
import { evOf, makeSim, runBots } from './helpers';

interface Run { players: number; bots: (1 | 2 | 3)[]; seed: number; scores: number[]; lens: number[]; events: TriggerEvent[]; cards: number[]; timeouts: number; friendlyHits: number; dry: number; steals: number }

function soak(players: number, bots: (1 | 2 | 3)[], seeds: number[], levels = 3, difficulty = 'normal'): Run[] {
  return seeds.map((seed) => {
    const sim = makeSim(players, { levels, theme: 'random', difficulty }, seed);
    const events = runBots(sim, bots);
    expect(sim.over, `match did not end: players ${players} bots ${bots} seed ${seed}`).toBe(true);
    for (const p of sim.state.players) {
      expect(Number.isFinite(p.score)).toBe(true);
      expect(p.x).toBeGreaterThanOrEqual(0); expect(p.x).toBeLessThanOrEqual(GAME_W);
      expect(p.y).toBeGreaterThanOrEqual(0); expect(p.y).toBeLessThanOrEqual(GAME_H);
      expect(p.ammo).toBeGreaterThanOrEqual(0); expect(p.ammo).toBeLessThanOrEqual(TUNING.ammo.max);
    }
    return {
      players, bots, seed, scores: sim.state.players.map((p) => p.score), lens: sim.state.levelTicks.map((t) => t / 60), events,
      cards: sim.state.cards.flat().map((c) => c.levelTotal),
      timeouts: evOf(events, 'level_end').filter((e) => e.reason === 'timeout').length,
      friendlyHits: evOf(events, 'friendly_hit').length, dry: evOf(events, 'dry').length, steals: evOf(events, 'ammo_stolen').length,
    };
  });
}

const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const seeds = (n: number, from = 1): number[] => Array.from({ length: n }, (_, i) => from + i);

describe('soak: bots play whole matches', () => {
  const report: string[] = [];
  const allLens: number[] = [];

  for (const players of [1, 2, 3, 4]) {
    it(`${players} player(s): every level of every seed ends, scores are sane, level 3 clearly beats level 1`, () => {
      const l1 = soak(players, [1], seeds(8));
      const l2 = soak(players, [2], seeds(8, 20));
      const l3 = soak(players, [3], seeds(8, 40));
      for (const r of [...l1, ...l2, ...l3]) {
        allLens.push(...r.lens);
        for (const len of r.lens) {
          expect(len).toBeGreaterThan(20);
          expect(len).toBeLessThanOrEqual(75.01);
        }
        for (const c of r.cards) { expect(c).toBeGreaterThan(-800); expect(c).toBeLessThan(6000); }
      }
      const a1 = mean(l1.flatMap((r) => r.scores));
      const a2 = mean(l2.flatMap((r) => r.scores));
      const a3 = mean(l3.flatMap((r) => r.scores));
      report.push(`players ${players}: avg 3-level score L1 ${a1.toFixed(0)}  L2 ${a2.toFixed(0)}  L3 ${a3.toFixed(0)}  | level length L1 ${mean(l1.flatMap((r) => r.lens)).toFixed(1)}s L2 ${mean(l2.flatMap((r) => r.lens)).toFixed(1)}s L3 ${mean(l3.flatMap((r) => r.lens)).toFixed(1)}s | timeouts ${[...l1, ...l2, ...l3].reduce((a, r) => a + r.timeouts, 0)} friendly hits L1 ${l1.reduce((a, r) => a + r.friendlyHits, 0)} L3 ${l3.reduce((a, r) => a + r.friendlyHits, 0)}`);
      expect(a3).toBeGreaterThan(a1 * 1.4);
      expect(a3).toBeGreaterThanOrEqual(a2 * 0.98);
      expect(a2).toBeGreaterThan(a1 * 1.1);
    }, 120000);
  }

  it('a 7-level match with 4 hard bots ends in time with sane numbers', () => {
    const runs = soak(4, [3], seeds(3, 100), 7, 'hard');
    for (const r of runs) {
      expect(r.lens).toHaveLength(7);
      allLens.push(...r.lens);
      for (const s of r.scores) { expect(s).toBeGreaterThan(0); expect(s).toBeLessThan(40000); }
    }
  }, 120000);

  it('average level length over all soak runs is between 35 s and 75 s', () => {
    expect(allLens.length).toBeGreaterThan(100);
    const avg = mean(allLens);
    report.push(`average level length over ${allLens.length} levels: ${avg.toFixed(1)} s (min ${Math.min(...allLens).toFixed(0)}, max ${Math.max(...allLens).toFixed(0)})`);
    expect(avg).toBeGreaterThanOrEqual(35);
    expect(avg).toBeLessThanOrEqual(75);
    console.log('\n' + report.join('\n'));
  });

  it('rookie bots sometimes hit friendlies and click dry; expert bots almost never hit friendlies', () => {
    const rookies = soak(2, [1], seeds(12, 200), 5);
    const experts = soak(2, [3], seeds(12, 200), 5);
    const fr = rookies.reduce((a, r) => a + r.friendlyHits, 0);
    const fe = experts.reduce((a, r) => a + r.friendlyHits, 0);
    expect(fr).toBeGreaterThan(0);
    expect(fe).toBeLessThanOrEqual(fr);
    expect(rookies.reduce((a, r) => a + r.dry, 0)).toBeGreaterThan(0);
  }, 120000);

  it('raccoons are a real threat: weak bots lose ammo to them, and stolen ammo is exactly 4 per player at most', () => {
    const runs = soak(1, [1], seeds(10, 300), 5);
    expect(runs.reduce((a, r) => a + r.steals, 0)).toBeGreaterThan(0);
    for (const r of runs) for (const e of evOf(r.events, 'ammo_stolen')) {
      for (const a of e.amounts) { expect(a).toBeGreaterThanOrEqual(0); expect(a).toBeLessThanOrEqual(TUNING.ammo.steal); }
    }
  }, 120000);

  it('in a mixed 4-player match the level-3 bots beat the level-1 bot most of the time', () => {
    const runs = soak(4, [3, 2, 1, 3], seeds(10, 400));
    const wins = runs.filter((r) => r.scores[0] > r.scores[2] && r.scores[3] > r.scores[2]).length;
    expect(wins).toBeGreaterThanOrEqual(8);
  }, 120000);

  it('seats are fair: four identical bots average within 30% of each other over many seeds', () => {
    const runs = soak(4, [3], seeds(20, 500));
    const seat = [0, 1, 2, 3].map((i) => mean(runs.map((r) => r.scores[i])));
    const m = mean(seat);
    for (const s of seat) expect(Math.abs(s - m) / m).toBeLessThan(0.3);
  }, 120000);

  it('every theme is playable to the end', () => {
    for (const theme of Object.keys(THEMES)) {
      const sim = makeSim(2, { levels: 3, theme }, 77);
      runBots(sim, [2, 3]);
      expect(sim.over).toBe(true);
    }
  });
});
