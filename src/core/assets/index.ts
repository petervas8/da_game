/**
 * Optional-asset helpers.
 *
 * Art lands in batches. A scene asks `hasAsset()` (or uses the `load*IfPresent` helpers) and falls
 * back to code-drawn textures when a file is not there yet, so the game always runs and never
 * requests a missing file.
 *
 * Paths are relative to `public/assets/`, e.g. `games/bomb-squad/tiles.png`.
 */
import type * as Phaser from 'phaser';
import files from 'virtual:asset-index';

const present = new Set<string>(files);

export function hasAsset(path: string): boolean {
  return present.has(path);
}

/** URL to hand to the Phaser loader. */
export function assetUrl(path: string): string {
  return `assets/${path}`;
}

/** All shipped files under a folder, e.g. `listAssets('games/bomb-squad/')`. */
export function listAssets(prefix: string): string[] {
  return files.filter((f) => f.startsWith(prefix));
}

/** Queue an image if the file exists. Returns true if queued. */
export function loadImageIfPresent(scene: Phaser.Scene, key: string, path: string): boolean {
  if (!hasAsset(path)) return false;
  scene.load.image(key, assetUrl(path));
  return true;
}

/** Queue a fixed-grid sprite sheet if the file exists. */
export function loadSheetIfPresent(
  scene: Phaser.Scene,
  key: string,
  path: string,
  frameWidth: number,
  frameHeight: number,
): boolean {
  if (!hasAsset(path)) return false;
  scene.load.spritesheet(key, assetUrl(path), { frameWidth, frameHeight });
  return true;
}

/** Queue a JSON-hash atlas if both files exist. `jsonPath` defaults to the png path with .json. */
export function loadAtlasIfPresent(
  scene: Phaser.Scene,
  key: string,
  pngPath: string,
  jsonPath: string = pngPath.replace(/\.png$/, '.json'),
): boolean {
  if (!hasAsset(pngPath) || !hasAsset(jsonPath)) return false;
  scene.load.atlas(key, assetUrl(pngPath), assetUrl(jsonPath));
  return true;
}
