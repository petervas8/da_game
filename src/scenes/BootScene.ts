/**
 * Loads only the bitmap fonts (so the loading screen can show text), starts the overlay, then
 * hands over to PreloadScene.
 */
import * as Phaser from 'phaser';
import { loadFonts } from '@/core/ui/fonts';
import { SceneKeys } from './sceneKeys';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: SceneKeys.Boot });
  }

  preload(): void {
    loadFonts(this.load);
  }

  create(): void {
    this.scene.launch(SceneKeys.Overlay);
    this.scene.start(SceneKeys.Preload);
  }
}
