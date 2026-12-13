import type { GameModule } from '@/core/game/GameModule';
import { preload } from './assets';
import { chaosCrewDef } from './def';
import { ChaosCrewScene } from './scene/ChaosCrewScene';
import './strings';

export const gameModule: GameModule = { def: chaosCrewDef, scenes: [ChaosCrewScene], preload };
