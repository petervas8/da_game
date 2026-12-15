/**
 * Bot soak over the whole ladder: CPUs must be able to play every level to a result without freezing,
 * camping or getting stuck on a new stage or hazard (moving platforms, jets, the goat, the truck, coins).
 */
import { describe, expect, it } from 'vitest';
import { KITS } from '@/games/action-arena/kits';
import { ARENA_LADDER } from '@/games/action-arena/data/ladder';
import { MATCH_TICK_CAP, runBotMatch, type MatchReport } from './soakHarness';

const KIT_IDS = Object.keys(KITS);
const QUIET_MAX = 60 * 45;

function expectSane(r: MatchReport, label: string, players: number): void {
  expect(r.problems, label).toEqual([]);
  expect(r.sim.over, label).toBe(true);
  expect(r.ticks, label).toBeLessThan(MATCH_TICK_CAP);
  expect(r.longestQuiet, `${label} quiet ticks`).toBeLessThan(QUIET_MAX);
  expect(r.sim.placements()).toHaveLength(players);
}

describe('ladder bot soak', () => {
  it('1v1: every level, several kit pairs and bot levels, finishes cleanly', { timeout: 240_000 }, () => {
    let n = 0;
    for (let lv = 1; lv <= ARENA_LADDER.length; lv++) {
      for (let s = 0; s < 6; s++) {
        const a = KIT_IDS[(lv * 3 + s * 5) % KIT_IDS.length];
        const b = KIT_IDS[(lv * 7 + s * 2 + 1) % KIT_IDS.length];
        const levels = ([[1, 1], [2, 3], [3, 3], [1, 3], [2, 2], [3, 3]] as const)[s];
        const r = runBotMatch({
          kits: [a, b], levels: [...levels], seed: 4400 + lv * 31 + s, checks: true,
          settings: { arena: 'by_level', startLevel: lv, items: 'by_level', hazards: 'by_level', lives: 2, mode: s % 2 ? 'deathmatch' : 'knockout', health: 100 },
        });
        expectSane(r, `level ${lv} ${a} v ${b} seed ${4400 + lv * 31 + s}`, 2);
        n++;
      }
    }
    expect(n).toBe(60);
  });

  it('four CPUs in a free-for-all finish every level too', { timeout: 240_000 }, () => {
    for (let lv = 1; lv <= ARENA_LADDER.length; lv++) {
      const kits = [0, 1, 2, 3].map((p) => KIT_IDS[(lv + p * 5) % KIT_IDS.length]);
      const r = runBotMatch({
        kits, levels: [1, 2, 3, 3], seed: 880 + lv, checks: true,
        settings: { arena: 'by_level', startLevel: lv, items: 'by_level', hazards: 'by_level', lives: 2 },
      });
      expectSane(r, `ffa level ${lv}`, 4);
    }
  });

  it('hazards actually fire during the hazard levels (so the soak above covers them)', { timeout: 120_000 }, () => {
    for (let lv = 4; lv <= ARENA_LADDER.length; lv++) {
      let fired = false;
      runBotMatch({
        kits: ['default', 'default'], levels: [2, 2], seed: 90 + lv, checks: false,
        settings: { arena: 'by_level', startLevel: lv, items: 'off', hazards: 'by_level', lives: 3 },
        onTick: (sim) => { if (sim.state.hazard?.phase === 'active') fired = true; },
      });
      expect(fired, `level ${lv}`).toBe(true);
    }
  });
});

describe('regression', () => {
  it('a wide fighter held by a narrow grabber at the temple shrine wall is never put inside the wall', () => {
    // found by the ladder soak: Riley's hose-pull grab beside the shrine used to hold Germinator inside it
    const r = runBotMatch({
      kits: ['germinator', 'riley'], levels: [2, 2], seed: 4497, checks: true,
      settings: { arena: 'by_level', startLevel: 3, items: 'by_level', hazards: 'by_level', lives: 2, mode: 'knockout', health: 100 },
    });
    expect(r.problems).toEqual([]);
  });
});
