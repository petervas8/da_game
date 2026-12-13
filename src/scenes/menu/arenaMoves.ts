/**
 * Action Arena move names per hero, for Character Select and the Gallery. The kits are the single
 * source of truth (`kitMoveNames`), so a renamed move shows up in the menus without a second edit.
 */
import { kitMoveNames } from '@/games/action-arena/kits';
import { CHARACTER_IDS } from '@/data/characters';

export type ArenaMoveSlot = 'heavy' | 'neutral' | 'side' | 'up' | 'down';

export const ARENA_MOVE_SLOTS: readonly ArenaMoveSlot[] = ['heavy', 'neutral', 'side', 'up', 'down'];

export const ARENA_MOVES: Record<string, Record<ArenaMoveSlot, string>> = Object.fromEntries(
  CHARACTER_IDS.map((id) => [id, kitMoveNames(id)]),
);

export function arenaMoves(characterId: string): Record<ArenaMoveSlot, string> | null {
  return ARENA_MOVES[characterId] ?? null;
}
