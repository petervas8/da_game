/**
 * Frame lookup: a painted frame in `bb_sprites` wins, the code-drawn frame in `bbc` is the
 * fallback. Art can therefore arrive one frame at a time without code changes.
 */
import type * as Phaser from 'phaser';
import { ATLAS_KEY, STORY_ARENAS, stripAtlasKey } from '../assets';
import { CODE_ATLAS, codeFrames } from './art';
import { buildAtlas } from './pixel';

export interface FrameRef {
  key: string;
  frame: string;
}

/** `strip_<place>_ledge | _ledge_end | _rock` of a story map lives in that map's own atlas. */
const STRIP_FRAME = /^strip_([a-z_]+?)_(?:ledge_end|ledge|rock)$/;

export class Frames {
  private readonly cache = new Map<string, FrameRef>();
  private readonly painted: Phaser.Textures.Texture | null;
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    buildAtlas(scene, CODE_ATLAS, codeFrames());
    this.painted = scene.textures.exists(ATLAS_KEY) ? scene.textures.get(ATLAS_KEY) : null;
  }

  get(name: string): FrameRef {
    let r = this.cache.get(name);
    if (!r) {
      const place = STRIP_FRAME.exec(name)?.[1];
      const story = STORY_ARENAS.find((a) => a === place);
      const storyKey = story ? stripAtlasKey(story) : '';
      if (storyKey && this.scene.textures.exists(storyKey) && this.scene.textures.get(storyKey).has(name)) {
        r = { key: storyKey, frame: name };
      } else {
        r = this.painted?.has(name) ? { key: ATLAS_KEY, frame: name } : { key: CODE_ATLAS, frame: name };
      }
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
