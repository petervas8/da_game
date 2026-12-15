/**
 * Bridge Brawl texture keys (optional-asset pattern, ARCHITECTURE 4.10). Every key has a file path
 * under `public/assets/` and a size. `preloadBridgeBrawl` queues only the files that exist; the scene
 * paints anything still missing in code (`scene/art.ts`, `scene/backdrop.ts`).
 *
 * Sprites come from one atlas (`bb_sprites`). A painted atlas may ship only some frames: the scene
 * asks it per frame and falls back to the code atlas for the rest (`scene/frames.ts`).
 */
import type * as Phaser from 'phaser';
import { loadAtlasIfPresent, loadImageIfPresent } from '@/core/assets';
import { ARENA_IDS, type ArenaId } from './data/types';

export const BB_DIR = 'games/bridge-brawl/';

/** Painted sprite atlas (Phaser JSON hash), frame names as in ART_NEEDS.md. */
export const ATLAS_KEY = 'bb_sprites';
export const ATLAS_PATH = `${BB_DIR}bb_sprites.png`;

export const ARENAS: readonly ArenaId[] = ARENA_IDS;

/** The Update 2 story maps. Each ships its own strip atlas (ledge, bridge post, trophy rock). */
export const STORY_ARENAS: readonly ArenaId[] = ['nakatomato', 'nostromop', 'volcano_lair', 'thunderdump'];
export function stripAtlasKey(a: ArenaId): string {
  return `bb_strip_${a}`;
}

/** Shared env folder per arena (`public/assets/env/<stage>/far.png`), used when no game plate ships. */
export const ARENA_ENV: Record<ArenaId, string> = {
  canyon: 'desert_outpost',
  rooftop: 'rooftop',
  mansion: 'mansion',
  nakatomato: 'nakatomato',
  nostromop: 'nostromop',
  volcano_lair: 'volcano_lair',
  thunderdump: 'thunderdump',
};

export interface PlateDef {
  key: string;
  path: string;
  w: number;
  h: number;
}

/** Full plates per arena: strip background, far field layer, mid field layer, floor. */
export function arenaPlates(a: ArenaId): { strip: PlateDef; far: PlateDef; mid: PlateDef; floor: PlateDef; env: PlateDef } {
  return {
    strip: { key: `bb_strip_${a}_bg`, path: `${BB_DIR}strip_${a}_bg.png`, w: 960, h: 80 },
    far: { key: `bb_bg_${a}_far`, path: `${BB_DIR}bg_${a}_far.png`, w: 960, h: 540 },
    mid: { key: `bb_bg_${a}_mid`, path: `${BB_DIR}bg_${a}_mid.png`, w: 960, h: 540 },
    floor: { key: `bb_floor_${a}`, path: `${BB_DIR}floor_${a}.png`, w: 960, h: 460 },
    env: { key: `bb_env_${a}_far`, path: `env/${ARENA_ENV[a]}/far.png`, w: 960, h: 540 },
  };
}

/** Queue every Bridge Brawl file that exists. Called by PreloadScene through the GameModule. */
export function preloadBridgeBrawl(scene: Phaser.Scene): void {
  loadAtlasIfPresent(scene, ATLAS_KEY, ATLAS_PATH);
  for (const a of ARENAS) {
    const p = arenaPlates(a);
    for (const plate of [p.strip, p.far, p.mid, p.floor, p.env]) loadImageIfPresent(scene, plate.key, plate.path);
  }
  for (const a of STORY_ARENAS) loadAtlasIfPresent(scene, stripAtlasKey(a), `${BB_DIR}strip_${a}.png`);
}
