import type { GameModule } from '@/core/game/GameModule';
import { preloadTrigger } from './assets';
import { triggerFrenzyDef } from './def';
import { TriggerFrenzyScene } from './scene/TriggerFrenzyScene';
import './strings';

/** Trigger Frenzy (GAME_DESIGN 3). The registry finds this export by itself. */
export const gameModule: GameModule = {
  def: triggerFrenzyDef,
  scenes: [TriggerFrenzyScene],
  preload: preloadTrigger,
};
