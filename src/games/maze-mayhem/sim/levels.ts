import type { Rng } from '@/core/rng';
import { levelsToPlay } from '@/core/progress/ladder';
import { MAZE_LADDER, MAZE_LEVELS, type MazeLevelDef } from '../data/ladder';
import { FLOORS } from '../data/floors';
import type { FloorDef } from '../data/plan';
import type { ChaserId, MazeTheme } from './types';

/** The five buildings, in ladder order. */
export const THEMES: readonly MazeTheme[] = ['nakatomato', 'doomas_manor', 'nostromop', 'incontinental', 'tropic_blunder'];

/** Theme setting value that lets each ladder level pick its own place (the default). */
export const BY_LEVEL = 'ladder';

/** Every shipped floor (40, one per ladder level). */
export const ALL_MAZES: readonly FloorDef[] = FLOORS;

export function mazeById(id: string): FloorDef | undefined {
  return ALL_MAZES.find((m) => m.id === id);
}

export interface LevelPlanItem {
  rows: readonly string[];
  def: FloorDef | null;
  /** Ladder entry, null for test mazes. */
  level: MazeLevelDef | null;
  /** 1-based number on the ladder, 0 for test mazes. */
  ladderNo: number;
  /** The look of this level (the level's place, or the Set setting). */
  theme: MazeTheme;
  chasers: readonly ChaserId[];
  /** Extra chaser speed share from the ladder; null = the old per-level step (test mazes). */
  speed: number | null;
}

/**
 * The levels a match plays, read from the ladder: `count` levels from `start` (1-based), stopping at
 * the end of the ladder. The Set setting only changes the look: 'ladder' keeps each floor's own
 * building, a building id dresses every floor as that building (furniture is stored by slot, so any
 * kit fits any plan), 'random' picks a different building per level.
 */
export function planLadder(themeSetting: string, start: number, count: number, rng: Rng): LevelPlanItem[] {
  const picked = levelsToPlay(MAZE_LADDER, start, count);
  let previous: MazeTheme | undefined;
  return picked.map((l) => {
    const level = MAZE_LEVELS.find((m) => m.id === l.id)!;
    const def = mazeById(level.maze)!;
    let theme: MazeTheme = level.location;
    if (themeSetting === 'random') theme = rng.pick(THEMES.filter((t) => t !== previous));
    else if (THEMES.includes(themeSetting as MazeTheme)) theme = themeSetting as MazeTheme;
    previous = theme;
    return {
      rows: def.rows,
      def,
      level,
      ladderNo: MAZE_LEVELS.indexOf(level) + 1,
      theme,
      chasers: level.chasers,
      speed: level.speed,
    };
  });
}
