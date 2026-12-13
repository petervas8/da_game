/**
 * Level table. Level numbers are 1-based. Every third level is a bonus round (flood of one guest type,
 * no quota). Quotas only matter when one player plays alone.
 */

export type Difficulty = 'easy' | 'normal' | 'hard';

export interface LevelRow {
  bonus: boolean;
  /** Hearts on the clock (1 heart = 2 s). */
  hearts: number;
  /** Solo quota on `normal` difficulty. 0 for bonus rounds. */
  quota: number;
}

export const MAX_HEARTS = 44;
export const MIN_HEARTS = 20;

/** Row for any level number (the table is a formula so a long run never runs out). */
export function levelRow(level: number): LevelRow {
  const bonus = level % 3 === 0;
  if (bonus) return { bonus: true, hearts: 24, quota: 0 };
  // k = how many normal levels came before + 1. L1,L2 -> 1,2 ; L4,L5 -> 3,4 ; L7 -> 5 ...
  const k = level - Math.floor(level / 3);
  return {
    bonus: false,
    hearts: Math.min(MAX_HEARTS, 30 + 2 * (k - 1)),
    quota: Math.round(4 + (k - 1) * 1.1),
  };
}

export interface DifficultyDef {
  heartsDelta: number;
  quotaScale: number;
  /** Multiplies the free-dancer population target. */
  population: number;
}

export const DIFFICULTY: Record<Difficulty, DifficultyDef> = {
  easy: { heartsDelta: 4, quotaScale: 0.75, population: 1.2 },
  normal: { heartsDelta: 0, quotaScale: 1, population: 1 },
  hard: { heartsDelta: -4, quotaScale: 1.3, population: 0.85 },
};

export function isDifficulty(v: unknown): v is Difficulty {
  return v === 'easy' || v === 'normal' || v === 'hard';
}

/** Free dancers wanted on the floor. More players -> more guests; bonus rounds flood the floor. */
export function populationTarget(players: number, bonus: boolean, difficulty: Difficulty): number {
  const base = bonus ? 30 + 8 * players : 12 + 4 * players;
  return Math.round(base * DIFFICULTY[difficulty].population);
}

/** Resolved hearts and quota for a level + difficulty + player count. */
export function levelNumbers(
  level: number,
  players: number,
  difficulty: Difficulty,
): { bonus: boolean; hearts: number; quota: number } {
  const row = levelRow(level);
  const d = DIFFICULTY[difficulty];
  const hearts = row.bonus ? row.hearts : Math.max(MIN_HEARTS, Math.min(MAX_HEARTS, row.hearts + d.heartsDelta));
  const quota = row.bonus || players > 1 ? 0 : Math.max(3, Math.round(row.quota * d.quotaScale));
  return { bonus: row.bonus, hearts, quota };
}
