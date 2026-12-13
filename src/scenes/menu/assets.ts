/**
 * Optional menu art. Files that exist under public/assets/ui are queued in each menu scene's
 * preload (cheap: textures already in the cache are skipped); everything missing has a
 * code-drawn stand-in, so the menus never look broken while art is still arriving.
 */
import type * as Phaser from 'phaser';
import type { GameId } from '@/core/contracts';
import { loadImageIfPresent } from '@/core/assets';
import { allGameDefs } from '@/core/game/catalog';

export const MENU_TEX = {
  logo: 'ui_logo',
  logoSmall: 'ui_logo_small',
  backdropFar: 'ui_backdrop_far',
  backdropMid: 'ui_backdrop_mid',
} as const;

const FILES: [string, string][] = [
  [MENU_TEX.logo, 'ui/logo.png'],
  [MENU_TEX.logoSmall, 'ui/logo_small.png'],
  [MENU_TEX.backdropFar, 'ui/backdrop_far.png'],
  [MENU_TEX.backdropMid, 'ui/backdrop_mid.png'],
];

/** `public/assets/ui/preview_<game_id>.png` (480x270, shown at exactly half size). */
export function previewPath(id: GameId): string {
  return `ui/preview_${id.replace(/-/g, '_')}.png`;
}

export function queueMenuAssets(scene: Phaser.Scene): void {
  for (const [key, path] of FILES) {
    if (!scene.textures.exists(key)) loadImageIfPresent(scene, key, path);
  }
  for (const def of allGameDefs()) {
    if (def.previewKey && !scene.textures.exists(def.previewKey)) loadImageIfPresent(scene, def.previewKey, previewPath(def.id));
  }
}

/** True when a texture was really loaded (not missing, not Phaser's __MISSING placeholder). */
export function hasTexture(scene: Phaser.Scene, key: string): boolean {
  return !!key && scene.textures.exists(key) && key !== '__MISSING';
}
