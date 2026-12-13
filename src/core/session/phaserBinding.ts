/**
 * Binds the pure `flow` to Phaser: scene changes go through the overlay iris. A scene key that is
 * not registered yet (menu scenes still being built) falls back to the DevLauncher instead of
 * crashing; the launcher receives `{ fallbackFrom: key, ...data }`.
 */
import type * as Phaser from 'phaser';
import { goToScene } from '@/core/ui/overlay';
import { SceneKeys } from '@/scenes/sceneKeys';
import { setFlowSceneStarter } from './index';

export function bindFlowToGame(game: Phaser.Game): void {
  setFlowSceneStarter((key, data) => {
    if (game.scene.getScene(key)) {
      goToScene(game, key, data);
      return;
    }
    console.info(`[flow] scene '${key}' is not registered yet; showing the DevLauncher`);
    goToScene(game, SceneKeys.DevLauncher, { ...(data ?? {}), fallbackFrom: key });
  });
}
