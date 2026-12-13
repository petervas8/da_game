import type { Rng } from '@/core/rng';
import { MAZES, type MazeDef } from '../data/mazes';
import type { MazeTheme } from './types';

export const THEMES: readonly MazeTheme[] = ['jungle', 'ruins', 'snow'];

export interface LevelPlanItem {
  rows: readonly string[];
  def: MazeDef | null;
}

/** Short matches sample the same progression. Random sets alternate themes. */
export function planLevels(themeSetting: string, count: number, rng: Rng): LevelPlanItem[] {
  const tiers = count === 1 ? [3] : count === 3 ? [1, 3, 5] : [1, 2, 3, 4, 5];
  let previous: MazeTheme | undefined;
  return tiers.map(tier => {
    const theme = THEMES.find(t => t === themeSetting) ?? rng.pick(THEMES.filter(t => t !== previous));
    previous = theme;
    const def = MAZES.find(m => m.theme === theme && m.tier === tier)!;
    return { rows: def.rows, def };
  });
}
