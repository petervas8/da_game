/**
 * Bridge Brawl game module. The registry finds `gameModule` by itself (ARCHITECTURE 4.6).
 */
import type { GameModule } from '@/core/game/GameModule';
import './strings';
import { preloadBridgeBrawl } from './assets';
import { bridgeBrawlDef } from './def';
import { BridgeBrawlScene } from './scene/BridgeBrawlScene';

export const gameModule: GameModule = {
  def: bridgeBrawlDef,
  scenes: [BridgeBrawlScene],
  preload: preloadBridgeBrawl,
};
