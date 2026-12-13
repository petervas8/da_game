/**
 * Leaf lookup of registered minigame defs. `src/games/registry.ts` fills it at start-up; `flow` and
 * `MatchScene` read it. Kept separate from the registry so core modules never import game folders
 * (that would create import cycles: registry -> game -> MatchScene -> registry).
 */
import type { GameId, MinigameDef, SettingValue } from '@/core/contracts';

const defs = new Map<GameId, MinigameDef>();

export function registerGameDefs(list: readonly MinigameDef[]): void {
  for (const d of list) defs.set(d.id, d);
}

export function getGameDef(id: GameId): MinigameDef {
  const d = defs.get(id);
  if (!d) throw new Error(`[catalog] game not registered: ${id}`);
  return d;
}

export function hasGameDef(id: GameId): boolean {
  return defs.has(id);
}

export function allGameDefs(): MinigameDef[] {
  return [...defs.values()];
}

/** Every SettingDef id present: stored values that are still valid win, the rest use defaults. */
export function resolveSettings(
  def: MinigameDef,
  given?: Record<string, SettingValue> | null,
): Record<string, SettingValue> {
  const out: Record<string, SettingValue> = {};
  for (const s of def.settings) {
    const v = given?.[s.id];
    const valid = v !== undefined && s.choices.some((c) => c.value === v);
    out[s.id] = valid ? (v as SettingValue) : s.default;
  }
  return out;
}
