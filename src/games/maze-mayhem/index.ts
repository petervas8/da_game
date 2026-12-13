import type { GameModule } from '@/core/game/GameModule';
import { preloadMaze } from './assets';
import { mazeMayhemDef } from './def';
import { MazeMayhemScene } from './scene/MazeMayhemScene';
import './strings';

/** Maze Mayhem (GAME_DESIGN 1). The registry finds this export by itself. */
export const gameModule: GameModule = {
  def: mazeMayhemDef,
  scenes: [MazeMayhemScene],
  preload: preloadMaze,
};
