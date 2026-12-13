import type { GameModule } from '@/core/game/GameModule';
import { preloadArena } from './assets';
import { actionArenaDef } from './def';
import { ActionArenaScene } from './scene/ActionArenaScene';
import './strings';

/** Action Arena (GAME_DESIGN 6). The registry finds this export by itself. */
export const gameModule: GameModule = {
  def: actionArenaDef,
  scenes: [ActionArenaScene],
  preload: preloadArena,
};
