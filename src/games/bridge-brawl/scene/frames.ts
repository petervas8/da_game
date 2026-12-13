/**
 * Frame lookup: a painted frame in `bb_sprites` wins, the code-drawn frame in `bbc` is the
 * fallback. Art can therefore arrive one frame at a time without code changes.
 */
import type * as Phaser from 'phaser';
import { ATLAS_KEY } from '../assets';
import { CODE_ATLAS, codeFrames } from './art';
import { buildAtlas } from './pixel';

export interface FrameRef {
  key: string;
  frame: string;
}

export class Frames {
  private readonly cache = new Map<string, FrameRef>();
  private readonly painted: Phaser.Textures.Texture | null;

  constructor(scene: Phaser.Scene) {
    buildAtlas(scene, CODE_ATLAS, codeFrames());
    this.painted = scene.textures.exists(ATLAS_KEY) ? scene.textures.get(ATLAS_KEY) : null;
  }

  get(name: string): FrameRef {
    let r = this.cache.get(name);
    if (!r) {
      r = this.painted?.has(name) ? { key: ATLAS_KEY, frame: name } : { key: CODE_ATLAS, frame: name };
      this.cache.set(name, r);
    }
    return r;
  }

  /** Set an image's texture to a named frame (no-op when it already shows it). */
  apply(img: Phaser.GameObjects.Image, name: string): void {
    const r = this.get(name);
    if (img.texture.key === r.key && img.frame.name === r.frame) return;
    img.setTexture(r.key, r.frame);
  }

  image(scene: Phaser.Scene, x: number, y: number, name: string): Phaser.GameObjects.Image {
    const r = this.get(name);
    return scene.add.image(x, y, r.key, r.frame);
  }
}
