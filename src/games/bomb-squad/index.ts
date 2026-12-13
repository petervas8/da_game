import type { GameModule } from '@/core/game/GameModule';
import { preloadBombSquad } from './assets';
import { bombSquadDef } from './def';
import { BombSquadScene } from './scene/BombSquadScene';
import './strings';

/** Bomb Squad (GAME_DESIGN 5). The registry finds this export by itself. */
export const gameModule: GameModule = {
  def: bombSquadDef,
  scenes: [BombSquadScene],
  preload: preloadBombSquad,
};
