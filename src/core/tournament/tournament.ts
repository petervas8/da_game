/**
 * Party Tournament rules (GAME_DESIGN 8): setup, game order, points and standings.
 * Pure logic: no Phaser, no clock, no Math.random. The order is shuffled with the seeded Rng.
 *
 * Points per game by rank: 1st 10, 2nd 6, 3rd 3, 4th 1. Ties share a rank (so they share the
 * better value). Standings order: total points, then more 1st places, then more 2nd places, then the
 * result of the last game. Players still tied after that share a rank.
 */
import { GAME_IDS, type GameId, type MatchResult } from '@/core/contracts';
import type { Challenge } from '@/core/progress/ladder';
import { Rng } from '@/core/rng';

export const TOURNAMENT_POINTS: readonly number[] = [10, 6, 3, 1];
export const TOURNAMENT_LENGTHS = [3, 6, 9] as const;
export type TournamentLength = (typeof TOURNAMENT_LENGTHS)[number];
export type TournamentOrder = 'random' | 'manual';

export interface TournamentSetup {
  /** Chosen games in the order they were switched on (this is the Manual order). */
  games: GameId[];
  order: TournamentOrder;
  length: TournamentLength;
  /** Where each game starts on its level ladder (UPDATE_2 section 1). Missing = 'normal'. */
  challenge?: Challenge;
}

/** All six games, random order, six games long, Normal challenge. */
export function defaultTournamentSetup(): TournamentSetup {
  return { games: [...GAME_IDS], order: 'random', length: 6, challenge: 'normal' };
}

/** Points for a rank (1 = best). Ranks below 4th still get the 4th-place value. */
export function pointsForRank(rank: number): number {
  const i = Math.min(TOURNAMENT_POINTS.length, Math.max(1, Math.floor(rank))) - 1;
  return TOURNAMENT_POINTS[i];
}

/**
 * The games to play, in order. Random shuffles the chosen games with the seed; Manual keeps the pick
 * order. A length above the number of chosen games repeats the order from the start; a shorter
 * length plays the first games of the order.
 */
export function buildSchedule(setup: TournamentSetup, seed: number): GameId[] {
  if (setup.games.length === 0) return [];
  const base = setup.games.slice();
  if (setup.order === 'random') new Rng(seed).shuffle(base);
  const out: GameId[] = [];
  for (let i = 0; i < setup.length; i++) out.push(base[i % base.length]);
  return out;
}

/** What one game gave each player. */
export interface GameRecord {
  gameId: GameId;
  /** Rank per player index (1 = best). */
  ranks: Record<number, number>;
  /** Points per player index. */
  points: Record<number, number>;
}

export interface StandingRow {
  playerIndex: number;
  /** 1 = leader. Players that tie on every tie-break share a rank. */
  rank: number;
  total: number;
  /** Points won in the most recent counted game (0 before the first game). */
  gained: number;
  firsts: number;
  seconds: number;
}

/** Turn one match result into a record. Players missing from the result rank last. */
export function recordFromResult(players: readonly number[], result: MatchResult): GameRecord {
  const worst = Math.max(players.length, ...result.placements.map((p) => p.rank));
  const ranks: Record<number, number> = {};
  const points: Record<number, number> = {};
  for (const p of players) {
    const found = result.placements.find((pl) => pl.playerIndex === p);
    ranks[p] = found ? found.rank : worst;
    points[p] = pointsForRank(ranks[p]);
  }
  return { gameId: result.gameId, ranks, points };
}

/** Standings after the first `upTo` games (default all), best first. */
export function computeStandings(
  players: readonly number[],
  history: readonly GameRecord[],
  upTo = history.length,
): StandingRow[] {
  const games = history.slice(0, upTo);
  const last = games[games.length - 1];
  const rows = players.map((playerIndex) => ({
    playerIndex,
    rank: 0,
    total: games.reduce((n, g) => n + (g.points[playerIndex] ?? 0), 0),
    gained: last?.points[playerIndex] ?? 0,
    firsts: games.filter((g) => g.ranks[playerIndex] === 1).length,
    seconds: games.filter((g) => g.ranks[playerIndex] === 2).length,
  }));
  const cmp = (a: StandingRow, b: StandingRow): number =>
    b.total - a.total || b.firsts - a.firsts || b.seconds - a.seconds || b.gained - a.gained;
  rows.sort((a, b) => cmp(a, b) || a.playerIndex - b.playerIndex);
  rows.forEach((r, i) => {
    r.rank = i > 0 && cmp(rows[i - 1], r) === 0 ? rows[i - 1].rank : i + 1;
  });
  return rows;
}

export class Tournament {
  readonly games: readonly GameId[];
  readonly history: GameRecord[] = [];

  constructor(
    readonly players: readonly number[],
    games: readonly GameId[],
    /** The setup this run came from (for "Rematch tournament"). */
    readonly setup?: TournamentSetup,
  ) {
    this.games = games.slice();
  }

  get total(): number {
    return this.games.length;
  }

  /** Games finished so far. */
  get played(): number {
    return this.history.length;
  }

  get done(): boolean {
    return this.played >= this.total;
  }

  /** Index of the game to play now (0-based), or -1 when over. */
  get index(): number {
    return this.done ? -1 : this.played;
  }

  get currentGame(): GameId | null {
    return this.done ? null : this.games[this.played];
  }

  /** The game after the current one, or null. */
  get nextGame(): GameId | null {
    return this.games[this.played + 1] ?? null;
  }

  /** Store the result of the current game. Ignored once the tournament is over. */
  record(result: MatchResult): GameRecord | null {
    if (this.done) return null;
    const rec = recordFromResult(this.players, result);
    this.history.push(rec);
    return rec;
  }

  standings(upTo = this.history.length): StandingRow[] {
    return computeStandings(this.players, this.history, upTo);
  }

  /** Standings before the most recent game (for rank-change animation). */
  previousStandings(): StandingRow[] {
    return this.standings(Math.max(0, this.history.length - 1));
  }

  /** Everyone on rank 1 (more than one only for a full tie). */
  champions(): StandingRow[] {
    return this.standings().filter((r) => r.rank === 1);
  }
}
