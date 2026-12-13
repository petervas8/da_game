import { describe, expect, it } from 'vitest';
import { bombBot } from '@/games/bomb-squad/sim/bot';
import { TUNING } from '@/games/bomb-squad/data/tuning';
import { botMatch, center, clearField, idx, input, makeSim, place, setTile, T_SOFT, type MatchStats } from './helpers';

const LEVELS = [1, 2, 3] as const;

describe('bot basics', () => {
  it.each(LEVELS)('level %i breaks a soft block and survives its own bomb', (lv) => {
    const sim = makeSim(2, { arena: 'bunker' }, 11);
    const s = sim.state;
    clearField(s);
    place(s, 1, 13, 9);
    setTile(s, 3, 1, T_SOFT);
    let placed = 0;
    for (let t = 0; t < 400; t++) {
      for (const e of sim.step([bombBot(s, 0, lv), input()])) if (e.type === 'bomb_placed' && e.player === 0) placed++;
      if (!s.players[0].alive) break;
    }
    expect(placed).toBeGreaterThan(0);
    expect(s.players[0].alive).toBe(true);
    expect(s.tiles[idx(3, 1)]).toBe(0);
  });

  it.each(LEVELS)('level %i does not walk into burning flames to reach a power-up', (lv) => {
    const sim = makeSim(2, { arena: 'bunker' }, 12);
    const s = sim.state;
    clearField(s);
    place(s, 0, 1, 1);
    place(s, 1, 13, 9);
    // Wall the bot into row 1 and put a power-up behind a lane of flames.
    setTile(s, 1, 2, 1);
    s.powerups[idx(5, 1)] = 'range';
    for (let x = 2; x <= 4; x++) {
      s.flame[idx(x, 1)] = 25;
      s.flameOwner[idx(x, 1)] = 1;
    }
    for (let t = 0; t < 120; t++) {
      // Keep the flames alive for 100 ticks.
      if (t < 100) for (let x = 2; x <= 4; x++) s.flame[idx(x, 1)] = Math.max(s.flame[idx(x, 1)], 5);
      sim.step([bombBot(s, 0, lv), input()]);
      expect(s.players[0].alive).toBe(true);
    }
  });

  it.each(LEVELS)('level %i runs from a rival bomb', (lv) => {
    const sim = makeSim(2, { arena: 'bunker' }, 13);
    const s = sim.state;
    clearField(s);
    place(s, 0, 5, 1);
    place(s, 1, 13, 9);
    s.bombs.push({ id: 77, owner: 1, x: center(3), y: center(1), tx: 3, ty: 1, fuse: 100, range: 4, slide: null, passers: 0, chained: false, padLock: -1 });
    for (let t = 0; t < 140; t++) sim.step([bombBot(s, 0, lv), input()]);
    expect(s.players[0].alive).toBe(true);
  });

  it('returns a neutral frame when dead or between rounds', () => {
    const sim = makeSim(2, {}, 1);
    sim.state.players[0].alive = false;
    const f = bombBot(sim.state, 0, 3);
    expect(f.moveX).toBe(0);
    expect(f.pressed.a).toBe(false);
  });
});

function summary(label: string, runs: MatchStats[]) {
  const ticks = runs.reduce((a, r) => a + r.ticks, 0);
  const rounds = runs.reduce((a, r) => a + r.rounds, 0);
  const ms = runs.reduce((a, r) => a + r.elapsedMs, 0);
  const draws = runs.reduce((a, r) => a + r.draws, 0);
  const deaths = runs.reduce((a, r) => a + r.deaths, 0);
  const sui = runs.reduce((a, r) => a + r.suicides, 0);
  const early = runs.reduce((a, r) => a + r.earlySuicides, 0);
  const rt = runs.flatMap((r) => r.roundTicks);
  const avg = rt.reduce((a, b) => a + b, 0) / Math.max(1, rt.length);
  console.log(
    `[bomb-squad bots] ${label}: matches ${runs.length}, all over ${runs.every((r) => r.over)}, rounds ${rounds}, ` +
      `draws ${draws}, avg round ${(avg / 60).toFixed(1)} s, deaths ${deaths}, self-KOs ${sui}, ` +
      `self-KOs in first 10 s ${early}, ${Math.round(ticks * 1000 / ms)} ticks/s`,
  );
  return { rounds, early, draws };
}

describe('bot soak (full matches)', () => {
  it('four mixed bots always finish matches and almost never blow themselves up early', () => {
    const lineups: (1 | 2 | 3)[][] = [[3, 2, 1, 3], [1, 2, 3, 2], [2, 3, 1, 1], [3, 3, 2, 1]];
    const runs: MatchStats[] = [];
    for (let seed = 1; seed <= 12; seed++) {
      runs.push(botMatch(seed * 7919, lineups[seed % 4], { arena: 'random', wins: 2 }));
    }
    const { rounds, early } = summary('4 bots mixed', runs);
    for (const r of runs) {
      expect(r.over).toBe(true);
      expect(r.placements).toHaveLength(4);
    }
    // "Almost never": under 3% of hero-rounds end in a self-KO in the first 10 s.
    console.log(`[bomb-squad bots] early self-KO rate ${((100 * early) / (rounds * 4)).toFixed(2)}% of hero-rounds`);
    expect(early / (rounds * 4)).toBeLessThan(0.03);
  }, 240_000);

  it('level 3 beats level 1 in a clear majority of duels', () => {
    let l3 = 0;
    const runs: MatchStats[] = [];
    const N = 20;
    for (let k = 0; k < N; k++) {
      const l3Seat = k % 2;
      const levels: (1 | 2 | 3)[] = l3Seat === 0 ? [3, 1] : [1, 3];
      const r = botMatch(1000 + k * 31, levels, { arena: 'random', wins: 2 });
      runs.push(r);
      expect(r.over).toBe(true);
      if (r.winner === l3Seat) l3++;
    }
    const { rounds, early } = summary('L3 vs L1 duels', runs);
    console.log(`[bomb-squad bots] L3 won ${l3}/${N} duels (${((100 * l3) / N).toFixed(0)}%), early self-KO rate ${((100 * early) / (rounds * 2)).toFixed(2)}%`);
    expect(l3 / N).toBeGreaterThanOrEqual(0.7);
  }, 240_000);

  it('level 2 beats level 1 more often than not', () => {
    let l2 = 0;
    const N = 12;
    const runs: MatchStats[] = [];
    for (let k = 0; k < N; k++) {
      const seat = k % 2;
      const r = botMatch(5000 + k * 17, seat === 0 ? [2, 1] : [1, 2], { arena: 'random', wins: 2 });
      runs.push(r);
      expect(r.over).toBe(true);
      if (r.winner === seat) l2++;
    }
    summary('L2 vs L1 duels', runs);
    console.log(`[bomb-squad bots] L2 won ${l2}/${N} duels`);
    expect(l2 / N).toBeGreaterThan(0.5);
  }, 240_000);

  it('rounds end: first-round ticks stay under the round clock plus sudden death', () => {
    const r = botMatch(42, [3, 3, 3, 3], { arena: 'bunker', wins: 1 });
    expect(r.over).toBe(true);
    const maxRound = 120 * 60 + TUNING.suddenDeathInterval * 13 * 9;
    for (const t of r.roundTicks) expect(t).toBeLessThanOrEqual(maxRound);
  }, 120_000);
});
