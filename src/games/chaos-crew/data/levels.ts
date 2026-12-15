import type { LadderLevel } from '@/core/contracts';
import { ARENAS } from './arenas';
import type { ArenaId } from '../sim/types';

/**
 * The ladder (UPDATE_2 section 1): 12 levels, easiest first. Level 1 has no props, no power-ups and
 * no enemies. Each later level adds one thing; the last is the hardest. Story maps sit in the middle
 * of the ladder, not all at the end. Ids are saved in player progress: never rename them.
 *
 * Quotas only matter when one player plays alone. Bonus rounds flood the floor with the VIP type
 * and have no quota.
 */

export type Difficulty = 'easy' | 'normal' | 'hard';

export interface LevelRow {
  id: string;
  name: string;
  arena: ArenaId;
  stars: 1 | 2 | 3 | 4 | 5;
  /** What is new on this level (shown on the level card and in the level picker). */
  intro: string;
  bonus: boolean;
  /** Hearts on the clock (1 heart = 2 s), normal difficulty. */
  hearts: number;
  /** Solo quota on normal difficulty. 0 for bonus rounds. */
  quota: number;
  powerups: boolean;
  /** Speedy and dancing guests. */
  specials: boolean;
  bouncers: number;
}

export const LEVELS: readonly LevelRow[] = [
  { id: 'cc_01', name: 'First Dance', arena: 'wedding_open', stars: 1, intro: 'Touch guests to grow your conga line.', bonus: false, hearts: 30, quota: 3, powerups: false, specials: false, bouncers: 0 },
  { id: 'cc_02', name: 'Cake Walk', arena: 'wedding_hall', stars: 1, intro: 'New: tables and a cake. Steer round them.', bonus: false, hearts: 30, quota: 4, powerups: false, specials: false, bouncers: 0 },
  { id: 'cc_03', name: 'Rooftop Treats', arena: 'rooftop_party', stars: 2, intro: 'New: power-ups and speedy guests (+100).', bonus: false, hearts: 32, quota: 5, powerups: true, specials: true, bouncers: 0 },
  { id: 'cc_04', name: 'Office Party', arena: 'nakatomato', stars: 2, intro: 'New: the elevator. Groups of one guest type step out.', bonus: false, hearts: 32, quota: 5, powerups: true, specials: true, bouncers: 0 },
  { id: 'cc_05', name: 'VIP Flood', arena: 'wedding_hall', stars: 2, intro: 'Bonus round: the floor fills with VIPs. No quota.', bonus: true, hearts: 24, quota: 0, powerups: true, specials: true, bouncers: 0 },
  { id: 'cc_06', name: 'Midnight Manor', arena: 'doomas_manor', stars: 3, intro: 'New: lights out! The candles blow out now and then.', bonus: false, hearts: 34, quota: 6, powerups: true, specials: true, bouncers: 0 },
  { id: 'cc_07', name: 'Parade Route', arena: 'street_parade', stars: 3, intro: 'New: parade floats roll across the street.', bonus: false, hearts: 34, quota: 6, powerups: true, specials: true, bouncers: 0 },
  { id: 'cc_08', name: 'Neon Night', arena: 'incontinental', stars: 3, intro: 'New: the spotlight. Guests in the light start dancing (+25).', bonus: false, hearts: 36, quota: 7, powerups: true, specials: true, bouncers: 0 },
  { id: 'cc_09', name: 'Laser Gala', arena: 'volcano_lair', stars: 4, intro: 'New: laser fences sweep the casino floor.', bonus: false, hearts: 36, quota: 7, powerups: true, specials: true, bouncers: 0 },
  { id: 'cc_10', name: 'Velvet Rope', arena: 'doomas_manor', stars: 4, intro: 'New: the bouncer. He cuts any line he walks through.', bonus: false, hearts: 38, quota: 8, powerups: true, specials: true, bouncers: 1 },
  { id: 'cc_11', name: 'Penthouse Flood', arena: 'incontinental', stars: 4, intro: 'Bonus round with a bouncer on the floor.', bonus: true, hearts: 24, quota: 0, powerups: true, specials: true, bouncers: 1 },
  { id: 'cc_12', name: 'Last Dance', arena: 'volcano_lair', stars: 5, intro: 'Two bouncers, lasers and less time.', bonus: false, hearts: 34, quota: 9, powerups: true, specials: true, bouncers: 2 },
];

/** The ladder for `def.ladder` (location = the arena's theme). */
export const CHAOS_LADDER: LadderLevel[] = LEVELS.map((r) => ({
  id: r.id,
  name: r.name,
  location: ARENAS[r.arena].theme,
  stars: r.stars,
  intro: r.intro,
}));

export const MAX_HEARTS = 44;
export const MIN_HEARTS = 20;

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

/**
 * Free dancers wanted on the floor. More players -> more guests; bonus rounds flood the floor.
 * UPDATE_3: the mini sprites are 2/3 the size, so the same floor is about twice as roomy: 1.6x the
 * guests (was 8 + 3 per player, 20 + 5 per player in a bonus round) keep a leader meeting a guest
 * about as often as before at the slightly lower speed.
 */
export function populationTarget(players: number, bonus: boolean, difficulty: Difficulty): number {
  const base = bonus ? 32 + 8 * players : 13 + 5 * players;
  return Math.round(base * DIFFICULTY[difficulty].population);
}

/** Resolved hearts and quota for a ladder row + difficulty + player count. */
export function levelNumbers(
  row: LevelRow,
  players: number,
  difficulty: Difficulty,
): { bonus: boolean; hearts: number; quota: number } {
  const d = DIFFICULTY[difficulty];
  const hearts = row.bonus ? row.hearts : Math.max(MIN_HEARTS, Math.min(MAX_HEARTS, row.hearts + d.heartsDelta));
  const quota = row.bonus || players > 1 ? 0 : Math.max(2, Math.round(row.quota * d.quotaScale));
  return { bonus: row.bonus, hearts, quota };
}
