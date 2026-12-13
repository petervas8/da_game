import type { GameId } from '@/core/contracts';
import type { GameModule } from '@/core/game/GameModule';
import { STUB_DEFS } from './defs';
import { makeStubScene } from './StubMatchScene';

export { STUB_DEFS } from './defs';
export { StubMatchScene, makeStubScene } from './StubMatchScene';
export { createStubSim, createStubBot } from './sim';

/** A placeholder GameModule for a game whose folder does not exist yet. */
export function stubModule(id: GameId): GameModule {
  const def = STUB_DEFS[id];
  return {
    def,
    scenes: [makeStubScene(def.sceneKey)],
    preload: () => {
      /* stubs use only shared assets */
    },
  };
}
