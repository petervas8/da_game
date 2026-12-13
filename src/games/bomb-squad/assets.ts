/**
 * Bomb Squad art (ARCHITECTURE 4.10, optional-asset pattern).
 *
 * Every texture key, its file under `public/assets/` and its frames. `preloadBombSquad` queues the
 * files that exist; `ensureBombTextures` paints the rest in code with the same frame names, so a
 * shipped atlas (Phaser JSON hash) drops in without code changes. See ART_STATUS.md.
 */
import type * as Phaser from 'phaser';
import { loadAtlasIfPresent, loadImageIfPresent } from '@/core/assets';
import { ARENA_IDS, type ArenaId } from './data/arenas';
import { paintBackdrop } from './scene/art/backdrop';
import { buildSheet, Pix } from './scene/art/pix';
import { hudFrames, spriteFrames } from './scene/art/sprites';
import { tileFrames } from './scene/art/tiles';
import { ensureTexture } from '@/core/ui/pixelTex';

const DIR = 'games/bomb-squad';

export const SPRITES = 'bs_sprites';
export const HUD = 'bs_hud';
export const tilesKey = (a: ArenaId): string => `bs_tiles_${a}`;
export const bgKey = (a: ArenaId, layer: 'far' | 'mid'): string => `bs_bg_${a}_${layer}`;

/** Queue every Bomb Squad file that exists (GameModule.preload). */
export function preloadBombSquad(scene: Phaser.Scene): void {
  for (const a of ARENA_IDS) {
    loadAtlasIfPresent(scene, tilesKey(a), `${DIR}/tiles_${a}.png`, `${DIR}/tiles_${a}.json`);
    loadImageIfPresent(scene, bgKey(a, 'far'), `${DIR}/bg_${a}_far.png`);
    loadImageIfPresent(scene, bgKey(a, 'mid'), `${DIR}/bg_${a}_mid.png`);
  }
  loadAtlasIfPresent(scene, SPRITES, `${DIR}/bs_sprites.png`, `${DIR}/bs_sprites.json`);
  loadAtlasIfPresent(scene, HUD, `${DIR}/hud.png`, `${DIR}/hud.json`);
}

/** Paint every texture no shipped file provided. Painted once per page (texture manager). */
export function ensureBombTextures(scene: Phaser.Scene): void {
  buildSheet(scene, SPRITES, spriteFrames());
  buildSheet(scene, HUD, hudFrames(), 256);
}

export function ensureArenaTextures(scene: Phaser.Scene, arena: ArenaId): void {
  buildSheet(scene, tilesKey(arena), tileFrames(arena), 512);
  const far = bgKey(arena, 'far');
  if (!scene.textures.exists(far)) {
    ensureTexture(scene, far, 960, 540, (painter) => {
      const p = new Pix(960, 540);
      paintBackdrop(arena)(p);
      p.writeTo(painter, 0, 0);
    });
  }
}
