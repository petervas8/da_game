/**
 * Bot soak tests: CPU players play full matches for many seeds, kit pairings, modes and arenas.
 * Every match must end with a result, and the state must stay sane on every tick
 * (no NaN, nobody stuck in one state, nobody inside a wall).
 */
import { describe, expect, it } from 'vitest';
import { ARENA_IDS } from '@/games/action-arena/data/arenas';
import { KITS } from '@/games/action-arena/kits';
import { MATCH_TICK_CAP, runBotMatch, type MatchReport } from './soakHarness';

const KIT_IDS = Object.keys(KITS);
/** Arena for the n-th sampled match: rotates over all arenas so every kit meets every arena. */
const arenaAt = (n: number): string => ARENA_IDS[n % ARENA_IDS.length];
/** No 45 s stretch without a single hit: bots must not camp or freeze. */
const QUIET_MAX = 60 * 45;

function expectSane(r: MatchReport, label: string, players: number): void {
  expect(r.problems, label).toEqual([]);
  expect(r.sim.over, label).toBe(true);
  expect(r.ticks, label).toBeLessThan(MATCH_TICK_CAP);
  expect(r.longestQuiet, `${label} quiet ticks`).toBeLessThan(QUIET_MAX);
  const pl = r.sim.placements();
  expect(pl.length).toBe(players);
  expect(new Set(pl.map((p) => p.playerIndex)).size).toBe(players);
  for (const p of pl) expect(p.rank >= 1 && p.rank <= players).toBe(true);
  if (r.winner >= 0) expect(pl.find((p) => p.playerIndex === r.winner)?.rank, label).toBe(1);
}

describe('bot soak', () => {
  it('1v1: every kit pairing (mirrors included) at every bot level finishes cleanly', { timeout: 240_000 }, () => {
    let n = 0;
    let maxTicks = 0;
    let maxQuiet = 0;
    for (let i = 0; i < KIT_IDS.length; i++) {
      for (let j = i; j < KIT_IDS.length; j++) {
        for (let s = 0; s < 4; s++) {
          const seed = 7000 + i * 131 + j * 17 + s;
          const levels = ([[1, 1], [2, 3], [3, 3], [1, 3]] as const)[s];
          const settings = {
            mode: s % 2 ? 'deathmatch' : 'knockout',
            arena: arenaAt(i * 3 + j + s * 2),
            items: s === 2 ? 'high' : s === 3 ? 'off' : 'low',
            hazards: s !== 3,
            lives: 2,
            health: 100,
            timeLimit: s === 0 ? 120 : 0,
          };
          const r = runBotMatch({ kits: [KIT_IDS[i], KIT_IDS[j]], levels: [...levels], seed, settings, checks: true });
          expectSane(r, `${KIT_IDS[i]} v ${KIT_IDS[j]} seed ${seed}`, 2);
          n++;
          maxTicks = Math.max(maxTicks, r.ticks);
          maxQuiet = Math.max(maxQuiet, r.longestQuiet);
        }
      }
    }
    console.log(`soak 1v1: ${n} matches, longest ${maxTicks} ticks, longest quiet stretch ${maxQuiet} ticks`);
  });

  it('4-player free-for-all in both modes finishes cleanly', { timeout: 120_000 }, () => {
    for (let s = 0; s < 10; s++) {
      const kits = [0, 1, 2, 3].map((p) => KIT_IDS[(s + p * 2) % KIT_IDS.length]);
      const r = runBotMatch({
        kits, levels: [1, 2, 3, ((s % 3) + 1) as 1 | 2 | 3], seed: 900 + s, checks: true,
        settings: { mode: s % 2 ? 'deathmatch' : 'knockout', arena: arenaAt(s), items: 'high', hazards: true, lives: 2, timeLimit: s % 3 === 0 ? 120 : 0 },
      });
      expectSane(r, `ffa seed ${900 + s} ${kits.join(',')}`, 4);
    }
  });

  it('a time-up with an even score goes to Sudden Death, and bots finish it', { timeout: 60_000 }, () => {
    for (let s = 0; s < 6; s++) {
      const r = runBotMatch({
        kits: [KIT_IDS[s], KIT_IDS[(s + 2) % KIT_IDS.length]], levels: [2, 2], seed: 300 + s, checks: true,
        settings: { mode: 'knockout', arena: arenaAt(s + 1), items: 'low', hazards: true, lives: 5, timeLimit: 120 },
        // force a tie one tick before time-up
        onTick: (sim) => {
          if (sim.state.timeLeft !== 1) return;
          for (const f of sim.state.fighters) { f.lives = 3; f.damage = 50; }
        },
      });
      expectSane(r, `sudden death seed ${300 + s}`, 2);
      expect(r.sim.state.endReason).toBe('sudden-death');
    }
  });

  it('higher bot levels beat lower ones', { timeout: 120_000 }, () => {
    const score = (hi: 1 | 2 | 3, lo: 1 | 2 | 3): number => {
      let wins = 0;
      const games = 24;
      for (let s = 0; s < games; s++) {
        const kit = KIT_IDS[s % KIT_IDS.length];
        const hiFirst = s % 2 === 0;
        const r = runBotMatch({
          kits: [kit, kit], levels: hiFirst ? [hi, lo] : [lo, hi], seed: 5100 + s,
          settings: { arena: arenaAt(s), items: 'low', hazards: true, lives: 2 },
        });
        if (r.winner === (hiFirst ? 0 : 1)) wins++;
      }
      return wins / games;
    };
    const l3v1 = score(3, 1);
    const l2v1 = score(2, 1);
    const l3v2 = score(3, 2);
    console.log(`bot levels: L3 beats L1 ${Math.round(l3v1 * 100)}%, L2 beats L1 ${Math.round(l2v1 * 100)}%, L3 beats L2 ${Math.round(l3v2 * 100)}%`);
    expect(l3v1).toBeGreaterThanOrEqual(0.8);
    expect(l2v1).toBeGreaterThanOrEqual(0.6);
    expect(l3v2).toBeGreaterThanOrEqual(0.5);
  });
});
