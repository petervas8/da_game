/**
 * HD portraits (Graphics: HD). `portraits/hd/<id>.webp` is 3x the 160 px portrait. Like the HD hero
 * atlases it gets source resolution HD_SCALE and a logical frame size, so it still draws 160x160 and
 * every `setScale(2)` stays valid. One thing breaks: Phaser's `setCrop` works in texture pixels and
 * cannot be fixed by scaling the numbers. `setPortraitCrop` takes the old logical numbers and, for an
 * HD texture, adds a frame that cuts the HD region but reports the logical crop as its trim, which is
 * what a trimmed atlas frame does: same position, same size, flips fine. Portraits are tiny
 * (about 30 KB each), so all are loaded in HD.
 */
import type * as Phaser from 'phaser';
import { hasAsset } from '@/core/assets';
import { settings } from '@/core/settings';
import { CHARACTERS } from '@/data/characters';
import { HD_SCALE, HD_SUFFIX } from './hdChoice';

const prepared = new Set<string>();

// Phaser.WEBGL and FilterMode.LINEAR as numbers: a value import would pull Phaser (needs `window`) into
// the unit tests through anims.ts.
const WEBGL = 2;
const LINEAR = 1;

/** Texture key of a hero's HD portrait. */
export function hdPortraitKeyOf(portraitKey: string): string {
  return portraitKey + HD_SUFFIX;
}

/** Queue every shipped HD portrait (PreloadScene). Does nothing in Pixel mode or on Canvas. */
export function loadHdPortraits(load: Phaser.Loader.LoaderPlugin, base = 'assets/'): void {
  if (settings.get('graphics') !== 'hd') return;
  if (load.systems.game.renderer?.type !== WEBGL) return;
  for (const c of CHARACTERS) {
    if (hasAsset(`portraits/hd/${c.id}.webp`)) load.image(hdPortraitKeyOf(c.portraitKey), `${base}portraits/hd/${c.id}.webp`);
  }
}

function prepare(scene: Phaser.Scene, key: string): void {
  if (prepared.has(key)) return;
  const tex = scene.textures.get(key);
  for (const src of tex.source) src.resolution = HD_SCALE;
  tex.setFilter(LINEAR);
  const f = tex.get();
  f.setTrim(f.cutWidth / HD_SCALE, f.cutHeight / HD_SCALE, 0, 0, f.cutWidth / HD_SCALE, f.cutHeight / HD_SCALE);
  prepared.add(key);
}

/** The HD portrait key when it is loaded (made drawable on first use), else the given pixel key. */
export function chooseHdPortrait(scene: Phaser.Scene, pixelKey: string): string {
  const hd = hdPortraitKeyOf(pixelKey);
  if (settings.get('graphics') !== 'hd' || !scene.textures.exists(hd)) return pixelKey;
  prepare(scene, hd);
  return hd;
}

/** `image.setCrop(x, y, w, h)` in logical (160 px portrait) pixels, whatever texture the image shows. */
export function setPortraitCrop(image: Phaser.GameObjects.Image, x: number, y: number, w: number, h: number): Phaser.GameObjects.Image {
  const k = image.frame.source.resolution;
  if (k === 1) return image.setCrop(x, y, w, h);
  const tex = image.texture;
  const name = `crop_${x}_${y}_${w}_${h}`;
  if (!tex.has(name)) {
    const base = tex.get();
    const frame = tex.add(name, 0, base.cutX + x * k, base.cutY + y * k, w * k, h * k);
    frame?.setTrim(base.cutWidth / k, base.cutHeight / k, x, y, w, h);
  }
  image.isCropped = false;
  return image.setFrame(name);
}

/** Test hook. */
export function resetHdPortraitsForTests(): void {
  prepared.clear();
}
