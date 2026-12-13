/**
 * Pure menu rules (no Phaser, no DOM): grid navigation, lobby checks, variants, labels.
 * Kept apart from the scenes so they are unit tested in node (tests/unit/menus).
 */
import { MAX_PLAYERS, type MinigameDef, type PlayerSlot } from '@/core/contracts';

/** Wrap an index into 0..n-1. */
export function wrapIndex(i: number, n: number): number {
  if (n <= 0) return 0;
  return ((i % n) + n) % n;
}

export type Dir = 'up' | 'down' | 'left' | 'right';

/**
 * Move a cursor on a grid of `count` cells in `cols` columns. Rows and columns wrap, so a cursor
 * never gets stuck at an edge. A short last row is handled: moving down into a missing cell wraps
 * to the top of that column.
 */
export function gridMove(index: number, dir: Dir, cols: number, count: number): number {
  if (count <= 0) return 0;
  const rows = Math.ceil(count / cols);
  let col = index % cols;
  let row = Math.floor(index / cols);
  if (dir === 'left' || dir === 'right') {
    const rowLen = row === rows - 1 ? count - row * cols : cols;
    col = wrapIndex(col + (dir === 'right' ? 1 : -1), rowLen);
  } else {
    for (let tries = 0; tries < rows; tries++) {
      row = wrapIndex(row + (dir === 'down' ? 1 : -1), rows);
      if (row * cols + col < count) break;
    }
  }
  return Math.min(count - 1, row * cols + col);
}

/** Lowest palette variant not used by any OTHER seat on the same hero (mirrors Session). */
export function predictVariant(
  seats: readonly Pick<PlayerSlot, 'index' | 'characterId' | 'variant'>[],
  index: number,
  characterId: string,
  variants = 4,
): number {
  const used = new Set(seats.filter((s) => s.index !== index && s.characterId === characterId).map((s) => s.variant));
  for (let v = 0; v < variants; v++) if (!used.has(v)) return v;
  return 0;
}

export type LobbyIssue = 'ok' | 'empty' | 'need_players' | 'need_humans';

export interface LobbyCheck {
  issue: LobbyIssue;
  /** Players still missing to reach the game's minimum (after any automatic CPUs). */
  missing: number;
  /** CPU rivals the lobby adds when it continues, so the game's minimum is met. */
  autoBots: number;
  /** More seats than the game allows at once: the flow plays heats. */
  heats: boolean;
}

/**
 * Can the lobby continue? GAME_DESIGN 0: a lone player always gets a CPU rival where the game is
 * versus only. "Versus only" means the game has no solo mode, i.e. `minPlayers >= 2`: games with
 * a solo mode (minPlayers 1) let one player play alone. Heats cover more seats than `maxPlayers`.
 */
export function checkLobby(
  def: Pick<MinigameDef, 'id' | 'minPlayers' | 'maxPlayers' | 'supportsBots'>,
  seats: readonly Pick<PlayerSlot, 'isBot'>[],
): LobbyCheck {
  const humans = seats.filter((s) => !s.isBot).length;
  const total = seats.length;
  if (total === 0) return { issue: 'empty', missing: Math.max(1, def.minPlayers), autoBots: 0, heats: false };
  if (humans === 0) return { issue: 'need_humans', missing: 1, autoBots: 0, heats: false };
  // Bridge Brawl lists a one-human minimum, but the match always needs two seats.
  const minimum = def.id === 'bridge-brawl' ? 2 : def.minPlayers;
  const short = Math.max(0, minimum - total);
  const autoBots = def.supportsBots ? Math.min(short, MAX_PLAYERS - total) : 0;
  const effective = total + autoBots;
  const missing = Math.max(0, minimum - effective);
  const heats = effective > def.maxPlayers && def.maxPlayers >= 1;
  return { issue: missing > 0 ? 'need_players' : 'ok', missing, autoBots, heats };
}

/** "2-4" or "2". */
export function playersRange(min: number, max: number): string {
  return min === max ? String(min) : `${min}-${max}`;
}

/** Easy -> Normal -> Hard -> Easy. */
export function nextBotLevel(level: 1 | 2 | 3): 1 | 2 | 3 {
  return level === 3 ? 1 : ((level + 1) as 2 | 3);
}

/** m:ss */
export function formatDuration(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Step a 0..1 slider in tenths, clamped, without float drift. */
export function stepUnit(value: number, dir: -1 | 1, steps = 10): number {
  const v = Math.round(value * steps) + dir;
  return Math.max(0, Math.min(steps, v)) / steps;
}

/** Placements sorted by rank, then seat index (stable order for ties). */
export function sortPlacements<T extends { rank: number; playerIndex: number }>(list: readonly T[]): T[] {
  return [...list].sort((a, b) => a.rank - b.rank || a.playerIndex - b.playerIndex);
}

/** Pick the next choice of a SettingDef in a direction, wrapping. */
export function cycleChoice<V>(choices: readonly { value: V }[], current: V, dir: -1 | 1): V {
  if (choices.length === 0) return current;
  const i = choices.findIndex((c) => c.value === current);
  return choices[wrapIndex((i < 0 ? 0 : i) + dir, choices.length)].value;
}

/**
 * Where each player's cursor marker sits on a hovered cell: P1 top-left, P2 top-right,
 * P3 bottom-left, P4 bottom-right. Several cursors on one cell never cover each other.
 */
export function cursorCorner(playerIndex: number): { right: boolean; bottom: boolean } {
  return { right: playerIndex % 2 === 1, bottom: playerIndex >= 2 };
}

/** Pick a random index (0..n-1) different from `avoid` when possible. `r` in [0, 1). */
export function randomOther(n: number, avoid: number, r: number): number {
  if (n <= 1) return 0;
  const k = Math.floor(r * (n - 1)) % (n - 1);
  return k >= avoid ? k + 1 : k;
}
