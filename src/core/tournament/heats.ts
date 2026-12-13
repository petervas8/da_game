/**
 * Heat scheduler: runs a game with fewer seats than seated players as a series of smaller matches
 * and merges them into one MatchResult. Pure logic (no Phaser, no randomness, no clock).
 *
 * - 3 players, 2 seats: round robin, 3 duels, everyone plays 2.
 * - 4 players, 2 seats: two semi-finals, a third-place duel, then the final (everyone plays 2).
 * - Any other shortage: round robin over every group of `seats` players.
 *
 * Round-robin rank: wins, then head-to-head wins among the tied players, then points scored.
 * Bracket rank: the final decides 1st/2nd and the third-place duel decides 3rd/4th, because that
 * is what those matches are for (a pure win count would tie the final loser with the 3rd-place
 * winner, who never met).
 */
import type { GameId, MatchResult, Placement } from '@/core/contracts';

export type HeatStage = 'round' | 'semi' | 'third' | 'final';

export interface Heat {
  /** 0-based position in the schedule. */
  order: number;
  stage: HeatStage;
  /** PlayerSlot indices taking part, in seat order. */
  players: number[];
  /** i18n key + params for a label such as "Semi-final 1". The flow turns it into text. */
  labelKey: string;
  labelParams: Record<string, number>;
}

export interface HeatRecord {
  heat: Heat;
  result: MatchResult;
}

export interface HeatStats {
  playerIndex: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  /** Sum of the game scores over all heats. */
  points: number;
}

export interface HeatSchedule {
  readonly players: readonly number[];
  readonly seats: number;
  readonly kind: 'round-robin' | 'bracket';
  /** Total number of heats this schedule will play. */
  readonly total: number;
  readonly records: readonly HeatRecord[];
  /** The heat to play now, or null when the schedule is complete. */
  current(): Heat | null;
  /** Store the result of the current heat and advance. */
  record(result: MatchResult): void;
  readonly done: boolean;
  /** True when any heat was quit from the pause menu. */
  readonly aborted: boolean;
  stats(): HeatStats[];
  /** One MatchResult for the whole schedule. */
  merge(gameId: GameId, formatDetail?: (s: HeatStats) => string): MatchResult;
}

/** True when the seated players do not fit in one match of this game. */
export function needsHeats(playerCount: number, maxPlayers: number): boolean {
  return playerCount > maxPlayers && maxPlayers >= 1;
}

/** All k-sized groups of `items`, in lexical order. */
export function combinations<T>(items: readonly T[], k: number): T[][] {
  const out: T[][] = [];
  const pick: T[] = [];
  const rec = (start: number): void => {
    if (pick.length === k) {
      out.push(pick.slice());
      return;
    }
    for (let i = start; i < items.length; i++) {
      pick.push(items[i]);
      rec(i + 1);
      pick.pop();
    }
  };
  rec(0);
  return out;
}

/** Winner of one heat: the unique rank-1 placement, or null on a draw. */
export function heatWinner(result: MatchResult): number | null {
  const firsts = result.placements.filter((p) => p.rank === 1);
  return firsts.length === 1 ? firsts[0].playerIndex : null;
}

function scoreOf(result: MatchResult, playerIndex: number): number {
  return result.placements.find((p) => p.playerIndex === playerIndex)?.score ?? 0;
}

function rankOf(result: MatchResult, playerIndex: number): number {
  return result.placements.find((p) => p.playerIndex === playerIndex)?.rank ?? Number.MAX_SAFE_INTEGER;
}

/**
 * Who goes through from a bracket heat. A draw (shared rank) is broken by score, then by bracket
 * seed (earlier in the player list), so the bracket can always advance.
 */
function bracketOrder(heat: Heat, result: MatchResult, seedOf: (p: number) => number): number[] {
  return heat.players.slice().sort((a, b) =>
    rankOf(result, a) - rankOf(result, b) ||
    scoreOf(result, b) - scoreOf(result, a) ||
    seedOf(a) - seedOf(b));
}

export function computeStats(players: readonly number[], records: readonly HeatRecord[]): HeatStats[] {
  const stats = new Map<number, HeatStats>();
  for (const p of players) stats.set(p, { playerIndex: p, played: 0, wins: 0, draws: 0, losses: 0, points: 0 });
  for (const { heat, result } of records) {
    if (result.aborted) continue;
    const winner = heatWinner(result);
    for (const p of heat.players) {
      const s = stats.get(p);
      if (!s) continue;
      s.played++;
      s.points += scoreOf(result, p);
      if (winner === null) s.draws++;
      else if (winner === p) s.wins++;
      else s.losses++;
    }
  }
  return players.map((p) => stats.get(p)!);
}

/** Wins of `p` in heats where every participant is inside `group`. */
function headToHeadWins(p: number, group: ReadonlySet<number>, records: readonly HeatRecord[]): number {
  let wins = 0;
  for (const { heat, result } of records) {
    if (result.aborted) continue;
    if (!heat.players.includes(p) || !heat.players.every((q) => group.has(q))) continue;
    if (heatWinner(result) === p) wins++;
  }
  return wins;
}

/** Round-robin ranking: wins, then head-to-head among the tied, then points. Full ties share a rank. */
export function rankRoundRobin(players: readonly number[], records: readonly HeatRecord[]): Placement[] {
  const stats = computeStats(players, records);
  const byWins = new Map<number, HeatStats[]>();
  for (const s of stats) {
    const list = byWins.get(s.wins) ?? [];
    list.push(s);
    byWins.set(s.wins, list);
  }
  const keyed: { s: HeatStats; key: [number, number, number] }[] = [];
  for (const [wins, group] of byWins) {
    const set = new Set(group.map((s) => s.playerIndex));
    for (const s of group) {
      const h2h = group.length > 1 ? headToHeadWins(s.playerIndex, set, records) : 0;
      keyed.push({ s, key: [wins, h2h, s.points] });
    }
  }
  keyed.sort((a, b) =>
    b.key[0] - a.key[0] || b.key[1] - a.key[1] || b.key[2] - a.key[2] ||
    players.indexOf(a.s.playerIndex) - players.indexOf(b.s.playerIndex));
  const out: Placement[] = [];
  keyed.forEach((k, i) => {
    const prev = keyed[i - 1];
    const tied = prev && prev.key[0] === k.key[0] && prev.key[1] === k.key[1] && prev.key[2] === k.key[2];
    out.push({ playerIndex: k.s.playerIndex, rank: tied ? out[i - 1].rank : i + 1, score: k.s.points });
  });
  return out;
}

class RoundRobinSchedule implements HeatSchedule {
  readonly kind = 'round-robin' as const;
  readonly records: HeatRecord[] = [];
  private readonly heats: Heat[];

  constructor(readonly players: readonly number[], readonly seats: number) {
    const groups = combinations(players, seats);
    const duel = seats === 2;
    this.heats = groups.map((g, i) => ({
      order: i,
      stage: 'round' as const,
      players: g,
      labelKey: duel ? 'heat.duel' : 'heat.match',
      labelParams: { n: i + 1, m: groups.length },
    }));
  }

  get total(): number {
    return this.heats.length;
  }

  get done(): boolean {
    return this.aborted || this.records.length >= this.heats.length;
  }

  get aborted(): boolean {
    return this.records.some((r) => r.result.aborted);
  }

  current(): Heat | null {
    return this.done ? null : this.heats[this.records.length];
  }

  record(result: MatchResult): void {
    const heat = this.current();
    if (!heat) throw new Error('heat schedule is complete');
    this.records.push({ heat, result });
  }

  stats(): HeatStats[] {
    return computeStats(this.players, this.records);
  }

  merge(gameId: GameId, formatDetail?: (s: HeatStats) => string): MatchResult {
    return mergeResult(gameId, this, rankRoundRobin(this.players, this.records), formatDetail);
  }
}

class BracketSchedule implements HeatSchedule {
  readonly kind = 'bracket' as const;
  readonly seats = 2;
  readonly total = 4;
  readonly records: HeatRecord[] = [];

  constructor(readonly players: readonly number[]) {
    if (players.length !== 4) throw new Error('bracket needs exactly 4 players');
  }

  get done(): boolean {
    return this.aborted || this.records.length >= this.total;
  }

  get aborted(): boolean {
    return this.records.some((r) => r.result.aborted);
  }

  private seedOf = (p: number): number => this.players.indexOf(p);

  private semiOrder(i: 0 | 1): number[] {
    const r = this.records[i];
    return bracketOrder(r.heat, r.result, this.seedOf);
  }

  current(): Heat | null {
    if (this.done) return null;
    const [a, b, c, d] = this.players;
    switch (this.records.length) {
      case 0:
        return { order: 0, stage: 'semi', players: [a, d], labelKey: 'heat.semi', labelParams: { n: 1 } };
      case 1:
        return { order: 1, stage: 'semi', players: [b, c], labelKey: 'heat.semi', labelParams: { n: 2 } };
      case 2: {
        const losers = [this.semiOrder(0)[1], this.semiOrder(1)[1]].sort((x, y) => x - y);
        return { order: 2, stage: 'third', players: losers, labelKey: 'heat.third', labelParams: {} };
      }
      default: {
        const winners = [this.semiOrder(0)[0], this.semiOrder(1)[0]].sort((x, y) => x - y);
        return { order: 3, stage: 'final', players: winners, labelKey: 'heat.final', labelParams: {} };
      }
    }
  }

  record(result: MatchResult): void {
    const heat = this.current();
    if (!heat) throw new Error('heat schedule is complete');
    this.records.push({ heat, result });
  }

  stats(): HeatStats[] {
    return computeStats(this.players, this.records);
  }

  merge(gameId: GameId, formatDetail?: (s: HeatStats) => string): MatchResult {
    if (this.aborted || this.records.length < this.total) {
      // Incomplete bracket: fall back to the round-robin rule on what was played.
      return mergeResult(gameId, this, rankRoundRobin(this.players, this.records), formatDetail);
    }
    const points = new Map(this.stats().map((s) => [s.playerIndex, s.points]));
    const third = this.records.find((r) => r.heat.stage === 'third')!;
    const final = this.records.find((r) => r.heat.stage === 'final')!;
    const order = [
      ...bracketOrder(final.heat, final.result, this.seedOf),
      ...bracketOrder(third.heat, third.result, this.seedOf),
    ];
    const placements = order.map((p, i) => ({ playerIndex: p, rank: i + 1, score: points.get(p) ?? 0 }));
    return mergeResult(gameId, this, placements, formatDetail);
  }
}

function mergeResult(
  gameId: GameId,
  schedule: HeatSchedule,
  placements: Placement[],
  formatDetail?: (s: HeatStats) => string,
): MatchResult {
  const stats = new Map(schedule.stats().map((s) => [s.playerIndex, s]));
  const out: MatchResult = {
    gameId,
    placements: placements.map((p) => {
      const s = stats.get(p.playerIndex);
      return formatDetail && s ? { ...p, detail: formatDetail(s) } : p;
    }),
    durationMs: schedule.records.reduce((sum, r) => sum + r.result.durationMs, 0),
  };
  if (schedule.aborted) out.aborted = true;
  return out;
}

/**
 * Build a schedule. `players` are PlayerSlot indices in seeding order (the flow passes seat order).
 * `seats` is the game's maxPlayers.
 */
export function createHeatSchedule(players: readonly number[], seats: number): HeatSchedule {
  if (seats < 1) throw new Error('seats must be >= 1');
  if (players.length === 4 && seats === 2) return new BracketSchedule(players);
  return new RoundRobinSchedule(players, Math.min(seats, players.length));
}
