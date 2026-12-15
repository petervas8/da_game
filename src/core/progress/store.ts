/**
 * Saved ladder progress, per game (UPDATE_2 section 1). Games call `progress.recordFinished` when a
 * level is cleared; menus call `progress.defaultStartLevel` for the "Start at level" default.
 * Games never touch localStorage themselves.
 *
 * Progress refers to level ids (not numbers), so a ladder may be reordered or grow later without
 * pointing old saves at the wrong level. Works without storage (tests, private mode): it then keeps
 * progress in memory for the session.
 */
import type { GameId, LadderLevel } from '@/core/contracts';
import { clampLevel } from './ladder';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const PROGRESS_STORAGE_KEY = 'action-arcade.progress.v1';

export interface GameProgress {
  /** Id of the most recently finished level. */
  last: string | null;
  /** Ids of every level finished at least once. */
  finished: string[];
}

interface ProgressData {
  v: 1;
  games: Partial<Record<GameId, GameProgress>>;
}

function emptyData(): ProgressData {
  return { v: 1, games: {} };
}

export class ProgressStore {
  private data: ProgressData;

  constructor(private readonly storage: StorageLike | null) {
    this.data = this.load();
  }

  /** Progress of one game (a copy). */
  get(gameId: GameId): GameProgress {
    const g = this.data.games[gameId];
    return { last: g?.last ?? null, finished: g ? g.finished.slice() : [] };
  }

  isFinished(gameId: GameId, levelId: string): boolean {
    return this.data.games[gameId]?.finished.includes(levelId) ?? false;
  }

  /**
   * Default for "Start at level" (1-based): the level after the last one finished, clamped to the
   * last level. 1 when nothing was finished or the saved id is no longer on the ladder.
   */
  defaultStartLevel(gameId: GameId, ladder: readonly LadderLevel[]): number {
    if (ladder.length === 0) return 1;
    const last = this.data.games[gameId]?.last;
    const i = last ? ladder.findIndex((l) => l.id === last) : -1;
    return clampLevel(i < 0 ? 1 : i + 2, ladder.length);
  }

  /** Save that a level was finished. `level` is the level id or its 1-based number. */
  recordFinished(gameId: GameId, ladder: readonly LadderLevel[], level: string | number): void {
    const id = typeof level === 'number' ? ladder[level - 1]?.id : level;
    if (!id || !ladder.some((l) => l.id === id)) return;
    const g = this.data.games[gameId] ?? { last: null, finished: [] };
    g.last = id;
    if (!g.finished.includes(id)) g.finished.push(id);
    this.data.games[gameId] = g;
    this.save();
  }

  /** Forget one game's progress, or everything. */
  reset(gameId?: GameId): void {
    if (gameId) delete this.data.games[gameId];
    else this.data = emptyData();
    this.save();
  }

  private load(): ProgressData {
    if (!this.storage) return emptyData();
    try {
      const raw = this.storage.getItem(PROGRESS_STORAGE_KEY);
      if (!raw) return emptyData();
      const parsed = JSON.parse(raw) as Partial<ProgressData>;
      if (!parsed || parsed.v !== 1 || typeof parsed.games !== 'object' || !parsed.games) return emptyData();
      const games: ProgressData['games'] = {};
      for (const [id, g] of Object.entries(parsed.games)) {
        if (!g || typeof g !== 'object') continue;
        const finished = Array.isArray(g.finished) ? g.finished.filter((x): x is string => typeof x === 'string') : [];
        games[id as GameId] = { last: typeof g.last === 'string' ? g.last : null, finished };
      }
      return { v: 1, games };
    } catch {
      return emptyData();
    }
  }

  private save(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Quota or blocked storage: keep the in-memory copy, never crash a match over a save.
    }
  }
}

function browserStorage(): StorageLike | null {
  try {
    const ls = (globalThis as { localStorage?: StorageLike }).localStorage;
    if (!ls) return null;
    // Some browsers expose localStorage but throw on use (Safari private mode, blocked cookies).
    const probe = '__aa_progress_probe__';
    ls.setItem(probe, '1');
    (ls as unknown as Storage).removeItem?.(probe);
    return ls;
  } catch {
    return null;
  }
}

/** The app-wide store. Tests build their own `new ProgressStore(fakeStorage)`. */
export const progress = new ProgressStore(browserStorage());
