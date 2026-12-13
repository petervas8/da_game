import { describe, expect, it } from 'vitest';
import type { GameId, MatchResult } from '@/core/contracts';
import {
  buildSchedule,
  computeStandings,
  defaultTournamentSetup,
  pointsForRank,
  recordFromResult,
  Tournament,
  type TournamentSetup,
} from '@/core/tournament/tournament';

const res = (gameId: GameId, ranks: Record<number, number>): MatchResult => ({
  gameId,
  durationMs: 1000,
  placements: Object.entries(ranks).map(([p, rank]) => ({ playerIndex: Number(p), rank, score: 0 })),
});

describe('points', () => {
  it('pays 10/6/3/1 by rank', () => {
    expect([1, 2, 3, 4].map(pointsForRank)).toEqual([10, 6, 3, 1]);
    expect(pointsForRank(7)).toBe(1);
  });
  it('lets tied players share the higher value', () => {
    // ranks 1,1,3,4: both winners get 10, the next one gets 3rd place money
    const rec = recordFromResult([0, 1, 2, 3], res('bomb-squad', { 0: 1, 1: 1, 2: 3, 3: 4 }));
    expect(rec.points).toEqual({ 0: 10, 1: 10, 2: 3, 3: 1 });
  });
  it('ranks a player who is missing from the result last', () => {
    const rec = recordFromResult([0, 1, 2], res('bomb-squad', { 0: 1, 1: 2 }));
    expect(rec.ranks[2]).toBe(3);
    expect(rec.points[2]).toBe(3);
  });
});

describe('schedule', () => {
  const base: TournamentSetup = { games: ['maze-mayhem', 'bomb-squad', 'chaos-crew'], order: 'manual', length: 3 };
  it('keeps the pick order in Manual', () => {
    expect(buildSchedule(base, 1)).toEqual(['maze-mayhem', 'bomb-squad', 'chaos-crew']);
  });
  it('shuffles the same way for the same seed in Random', () => {
    const rnd: TournamentSetup = { ...base, order: 'random' };
    expect(buildSchedule(rnd, 5)).toEqual(buildSchedule(rnd, 5));
    expect([...buildSchedule(rnd, 5)].sort()).toEqual([...base.games].sort());
  });
  it('repeats the order when the length is longer than the games', () => {
    const out = buildSchedule({ ...base, length: 6 }, 1);
    expect(out).toEqual([...base.games, ...base.games]);
  });
  it('plays only the first games when the length is shorter', () => {
    expect(buildSchedule({ ...base, games: ['a', 'b', 'c', 'd'] as unknown as GameId[] }, 1)).toHaveLength(3);
  });
  it('returns nothing without games and defaults to six games', () => {
    expect(buildSchedule({ ...base, games: [] }, 1)).toEqual([]);
    const d = defaultTournamentSetup();
    expect(d.games).toHaveLength(6);
    expect(d.length).toBe(6);
  });
});

describe('standings and tie-breaks', () => {
  const players = [0, 1, 2, 3];
  const rec = (ranks: number[]) => recordFromResult(players, res('bomb-squad', Object.fromEntries(ranks.map((r, i) => [i, r]))));

  it('sorts by total points', () => {
    const rows = computeStandings(players, [rec([2, 1, 3, 4]), rec([1, 2, 3, 4])]);
    expect(rows.map((r) => r.playerIndex)).toEqual([0, 1, 2, 3]);
    expect(rows.map((r) => r.total)).toEqual([16, 16, 6, 2]);
  });
  it('breaks a points tie with more 1st places', () => {
    const rows = computeStandings([0, 1], [
      recordFromResult([0, 1], res('bomb-squad', { 0: 1, 1: 3 })), // 10, 3
      recordFromResult([0, 1], res('bomb-squad', { 0: 4, 1: 3 })), // 1, 3
      recordFromResult([0, 1], res('bomb-squad', { 0: 4, 1: 2 })), // 1, 6
    ]);
    expect(rows.map((r) => r.total)).toEqual([12, 12]);
    expect(rows.map((r) => r.playerIndex)).toEqual([0, 1]);
    expect(rows.map((r) => r.rank)).toEqual([1, 2]);
  });
  it('then more 2nd places, then the last game', () => {
    // P0: 10 + 1 + 1 = 12 (one 1st). P1: 6 + 6 + 0... use 4 games: P1 = 6+6 = 12 with no 1st.
    const rows = computeStandings([0, 1], [
      recordFromResult([0, 1], res('bomb-squad', { 0: 1, 1: 2 })), // 10, 6
      recordFromResult([0, 1], res('bomb-squad', { 0: 3, 1: 2 })), // 3, 6 -> 13 vs 12
      recordFromResult([0, 1], res('bomb-squad', { 0: 4, 1: 2 })), // 1, 6 -> 14 vs 18
    ]);
    expect(rows[0].playerIndex).toBe(1);
    const tie = computeStandings([0, 1, 2], [
      recordFromResult([0, 1, 2], res('bomb-squad', { 0: 1, 1: 2, 2: 3 })), // 10, 6, 3
      recordFromResult([0, 1, 2], res('bomb-squad', { 0: 3, 1: 1, 2: 2 })), // 3, 10, 6
      recordFromResult([0, 1, 2], res('bomb-squad', { 0: 2, 1: 3, 2: 1 })), // 6, 3, 10
    ]);
    // 19, 19, 19; one 1st each; one 2nd each; last game: P2 10, P0 6, P1 3
    expect(tie.map((r) => r.playerIndex)).toEqual([2, 0, 1]);
    expect(tie.map((r) => r.rank)).toEqual([1, 2, 3]);
  });
  it('uses the last game before sharing a rank', () => {
    const rows = computeStandings([0, 1], [
      recordFromResult([0, 1], res('bomb-squad', { 0: 1, 1: 2 })),
      recordFromResult([0, 1], res('bomb-squad', { 0: 2, 1: 1 })),
    ]);
    expect(rows.map((r) => r.playerIndex)).toEqual([1, 0]);
    expect(rows.map((r) => r.rank)).toEqual([1, 2]);
  });
  it('gives equal players the same rank when nothing separates them', () => {
    const rows = computeStandings([0, 1, 2], [recordFromResult([0, 1, 2], res('bomb-squad', { 0: 1, 1: 1, 2: 3 }))]);
    expect(rows.map((r) => r.rank)).toEqual([1, 1, 3]);
  });
});

describe('Tournament', () => {
  it('walks its games and ends', () => {
    const t = new Tournament([0, 1], ['bomb-squad', 'maze-mayhem']);
    expect(t.currentGame).toBe('bomb-squad');
    expect(t.nextGame).toBe('maze-mayhem');
    t.record(res('bomb-squad', { 0: 1, 1: 2 }));
    expect(t.currentGame).toBe('maze-mayhem');
    expect(t.nextGame).toBeNull();
    expect(t.done).toBe(false);
    t.record(res('maze-mayhem', { 0: 1, 1: 2 }));
    expect(t.done).toBe(true);
    expect(t.currentGame).toBeNull();
    expect(t.record(res('bomb-squad', { 0: 2, 1: 1 }))).toBeNull();
    expect(t.champions().map((r) => r.playerIndex)).toEqual([0]);
  });
  it('keeps the standings from before the last game for the rank animation', () => {
    const t = new Tournament([0, 1], ['bomb-squad', 'maze-mayhem']);
    t.record(res('bomb-squad', { 0: 1, 1: 2 }));
    t.record(res('maze-mayhem', { 0: 2, 1: 1 }));
    expect(t.previousStandings().map((r) => r.playerIndex)).toEqual([0, 1]);
    expect(t.standings().map((r) => r.gained)).toEqual([10, 6]);
  });
});
