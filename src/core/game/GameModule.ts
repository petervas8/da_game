import type * as Phaser from 'phaser';
import type { MinigameDef } from '@/core/contracts';

/**
 * What each game exports from `src/games/<id>/index.ts` (ARCHITECTURE 4.6).
 * `scenes[0]` must use the key `def.sceneKey` and extend MatchScene.
 */
export interface GameModule {
  def: MinigameDef;
  scenes: (new () => Phaser.Scene)[];
  /** Queue this game's assets on scene.load (called by PreloadScene). */
  preload(scene: Phaser.Scene): void;
}
