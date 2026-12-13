import { describe, expect, it } from 'vitest';
import type { MatchResult } from '@/core/contracts';
import {
  combinations,
  createHeatSchedule,
  needsHeats,
  rankRoundRobin,
  type HeatRecord,
} from '@/core/tournament/heats';

/** Duel result where `winner` takes rank 1. `null` winner = draw. */
function duel(players: number[], winner: number | null, scores: Record<number, number> = {}): MatchResult {
  return {
    gameId: 'bridge-brawl',
    durationMs: 1000,
    placements: players.map((p) => ({
      playerIndex: p,
      rank: winner === null || winner === p ? 1 : 2,
      score: scores[p] ?? (winner === p ? 3 : 1),
    })),
  };
}

describe('needsHeats', () => {
  it('only when players exceed seats', () => {
    expect(needsHeats(2, 2)).toBe(false);
    expect(needsHeats(3, 2)).toBe(true);
    expect(needsHeats(4, 4)).toBe(false);
  });
});

describe('combinations', () => {
  it('lists every pair of three', () => {
    expect(combinations([0, 1, 2], 2)).toEqual([[0, 1], [0, 2], [1, 2]]);
  });
});

describe('3 players, 2 seats: round robin', () => {
  it('plays 3 duels and everyone plays twice', () => {
    const s = createHeatSchedule([0, 1, 2], 2);
    expect(s.kind).toBe('round-robin');
    expect(s.total).toBe(3);
    const seen: number[][] = [];
    while (!s.done) {
      const h = s.current()!;
      seen.push(h.players);
      expect(h.labelKey).toBe('heat.duel');
      s.record(duel(h.players, h.players[0]));
    }
    expect(seen).toEqual([[0, 1], [0, 2], [1, 2]]);
    for (const st of s.stats()) expect(st.played).toBe(2);
    expect(s.current()).toBeNull();
  });

  it('ranks by wins', () => {
    const s = createHeatSchedule([0, 1, 2], 2);
    s.record(duel([0, 1], 1));
    s.record(duel([0, 2], 2));
    s.record(duel([1, 2], 1));
    const r = s.merge('bridge-brawl');
    expect(r.placements.map((p) => [p.playerIndex, p.rank])).toEqual([[1, 1], [2, 2], [0, 3]]);
    expect(r.durationMs).toBe(3000);
  });

  it('breaks a win tie by head-to-head', () => {
    // 0 and 1 both have 1 win and 1 draw-free loss... make 0 and 1 tie on wins, 1 beat 0.
    const records: HeatRecord[] = [];
    const s = createHeatSchedule([0, 1, 2], 2);
    s.record(duel([0, 1], 1, { 0: 9, 1: 1 })); // 1 beats 0 (but 0 scores more)
    s.record(duel([0, 2], 0, { 0: 9, 2: 0 }));
    s.record(duel([1, 2], 2, { 1: 0, 2: 1 }));
    // wins: 0=1, 1=1, 2=1 -> three-way tie; h2h inside the group is also 1 each -> points
    let r = s.merge('bridge-brawl');
    expect(r.placements[0].playerIndex).toBe(0); // most points (18)
    // Two-way tie: 0 and 1 have 1 win each, 2 has 0 after a draw... build directly.
    records.push(
      { heat: { order: 0, stage: 'round', players: [0, 1], labelKey: '', labelParams: {} }, result: duel([0, 1], 1, { 0: 9, 1: 1 }) },
      { heat: { order: 1, stage: 'round', players: [0, 2], labelKey: '', labelParams: {} }, result: duel([0, 2], 0, { 0: 9, 2: 0 }) },
      { heat: { order: 2, stage: 'round', players: [1, 2], labelKey: '', labelParams: {} }, result: duel([1, 2], null, { 1: 2, 2: 2 }) },
    );
    r = { gameId: 'bridge-brawl', durationMs: 0, placements: rankRoundRobin([0, 1, 2], records) };
    // 0: 1 win (18 pts), 1: 1 win (3 pts), 2: 0 wins. 1 beat 0 head-to-head, so 1 is first.
    expect(r.placements.map((p) => [p.playerIndex, p.rank])).toEqual([[1, 1], [0, 2], [2, 3]]);
  });

  it('breaks a full head-to-head tie by points, then shares the rank', () => {
    const s = createHeatSchedule([0, 1, 2], 2);
    s.record(duel([0, 1], 0, { 0: 2, 1: 1 }));
    s.record(duel([0, 2], 2, { 0: 1, 2: 2 }));
    s.record(duel([1, 2], 1, { 1: 2, 2: 1 }));
    // 1 win each, h2h 1 each, points 0=3, 1=3, 2=3 -> all share rank 1
    const r = s.merge('bridge-brawl');
    expect(r.placements.map((p) => p.rank)).toEqual([1, 1, 1]);
  });

  it('stops and flags aborted when a heat is quit', () => {
    const s = createHeatSchedule([0, 1, 2], 2);
    s.record(duel([0, 1], 0));
    s.record({ ...duel([0, 2], 0), aborted: true });
    expect(s.done).toBe(true);
    expect(s.merge('bridge-brawl').aborted).toBe(true);
  });
});

describe('4 players, 2 seats: bracket', () => {
  it('plays semis, third place, final; everyone plays twice', () => {
    const s = createHeatSchedule([0, 1, 2, 3], 2);
    expect(s.kind).toBe('bracket');
    expect(s.total).toBe(4);
    const semi1 = s.current()!;
    expect(semi1).toMatchObject({ stage: 'semi', players: [0, 3] });
    s.record(duel([0, 3], 3));
    const semi2 = s.current()!;
    expect(semi2).toMatchObject({ stage: 'semi', players: [1, 2] });
    s.record(duel([1, 2], 1));
    const third = s.current()!;
    expect(third).toMatchObject({ stage: 'third', players: [0, 2] });
    s.record(duel([0, 2], 2));
    const final = s.current()!;
    expect(final).toMatchObject({ stage: 'final', players: [1, 3] });
    s.record(duel([1, 3], 1));
    expect(s.done).toBe(true);
    for (const st of s.stats()) expect(st.played).toBe(2);
    const r = s.merge('bridge-brawl', (st) => `${st.wins}W`);
    expect(r.placements.map((p) => [p.playerIndex, p.rank])).toEqual([[1, 1], [3, 2], [2, 3], [0, 4]]);
    expect(r.placements[0].detail).toBe('2W');
  });

  it('a drawn semi advances the higher score, then the higher seed', () => {
    const s = createHeatSchedule([0, 1, 2, 3], 2);
    s.record(duel([0, 3], null, { 0: 1, 3: 5 })); // draw, 3 scored more
    s.record(duel([1, 2], null, { 1: 2, 2: 2 })); // full draw, seed 1 goes through
    expect(s.current()).toMatchObject({ stage: 'third', players: [0, 2] });
    s.record(duel([0, 2], 0));
    expect(s.current()).toMatchObject({ stage: 'final', players: [1, 3] });
  });
});

describe('other shortages fall back to round robin', () => {
  it('4 players in a 3-seat game play every trio', () => {
    const s = createHeatSchedule([0, 1, 2, 3], 3);
    expect(s.kind).toBe('round-robin');
    expect(s.total).toBe(4);
    expect(s.current()!.labelKey).toBe('heat.match');
  });
});
