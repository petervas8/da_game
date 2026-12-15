/**
 * Pure ladder helpers (UPDATE_2 section 1). No Phaser, no storage: unit tested in node.
 *
 * Level numbers are 1-based everywhere a player sees them and in match settings
 * (`settings.startLevel`). Indexes into `def.ladder` are 0-based: `ladder[level - 1]`.
 */
import type { LadderLevel, MinigameDef, SettingValue } from '@/core/contracts';

/** Match-settings key that carries the chosen start level (1-based) to the game scene. */
export const START_LEVEL_KEY = 'startLevel';

/** Tournament "Challenge": where every game of the run starts on its ladder. */
export type Challenge = 'gentle' | 'normal' | 'tough';
export const CHALLENGES: readonly Challenge[] = ['gentle', 'normal', 'tough'];
export const DEFAULT_CHALLENGE: Challenge = 'normal';

/** Number of levels on a game's ladder (0 when the game has no ladder yet). */
export function ladderLength(def: Pick<MinigameDef, 'ladder'>): number {
  return def.ladder?.length ?? 0;
}

/** Whole level number clamped to 1..len (1 for anything that is not a usable number). */
export function clampLevel(level: number, len: number): number {
  if (len <= 0) return 1;
  if (!Number.isFinite(level)) return 1;
  return Math.min(len, Math.max(1, Math.floor(level)));
}

/** True when `v` is a valid start level for a ladder of `len` levels. */
export function isValidStartLevel(v: unknown, len: number): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= len;
}

/**
 * Start level for a tournament challenge: Gentle = level 1, Normal = about one third in,
 * Tough = about two thirds in. 40 levels -> 1 / 14 / 27; 10 levels -> 1 / 4 / 7.
 */
export function challengeStartLevel(len: number, challenge: Challenge): number {
  if (len <= 1) return 1;
  const frac = challenge === 'gentle' ? 0 : challenge === 'normal' ? 1 / 3 : 2 / 3;
  return clampLevel(Math.floor(len * frac) + 1, len);
}

/**
 * The start level a game should use, read from its resolved match settings.
 * Missing or invalid -> 1. Always inside the ladder.
 */
export function startLevelFrom(settings: Record<string, SettingValue>, len: number): number {
  const v = settings[START_LEVEL_KEY];
  return clampLevel(typeof v === 'number' ? v : Number(v), len);
}

/**
 * The ladder levels a match plays: `count` levels in a row from `start`, stopping at the end of the
 * ladder (UPDATE_2: "clamped at the end of the ladder"). Always at least one level.
 */
export function levelsToPlay(ladder: readonly LadderLevel[], start: number, count: number): LadderLevel[] {
  if (ladder.length === 0) return [];
  const first = clampLevel(start, ladder.length) - 1;
  const n = Math.max(1, Math.floor(count) || 1);
  return ladder.slice(first, Math.min(ladder.length, first + n));
}

/** Copy of `settings` with the start level set (or removed when the game has no ladder). */
export function withStartLevel(
  def: Pick<MinigameDef, 'ladder'>,
  settings: Record<string, SettingValue>,
  level: number,
): Record<string, SettingValue> {
  const out = { ...settings };
  const len = ladderLength(def);
  if (len > 0) out[START_LEVEL_KEY] = clampLevel(level, len);
  else delete out[START_LEVEL_KEY];
  return out;
}

/** Label pieces for menus: number, name and one ★ per difficulty star. */
export function levelLabel(level: LadderLevel, number: number): { number: number; name: string; stars: string } {
  return { number, name: level.name, stars: '★'.repeat(level.stars) };
}
