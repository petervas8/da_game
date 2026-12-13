/**
 * Action Arena art (ARCHITECTURE 4.10, optional-asset pattern). `preloadArena` queues the shipped
 * files that exist; `scene/textures.ts` paints everything else in code under the same frame names.
 * Status per key: ART_STATUS.md.
 */
import type * as Phaser from 'phaser';
import { loadAtlasIfPresent, loadImageIfPresent } from '@/core/assets';
import { ARENAS } from './data/arenas';

const DIR = 'games/action-arena';

/** Every arena set, including the ones the content team is still adding. */
export const ENV_KEYS: readonly string[] = ['rooftop', 'jungle', 'server', 'temple', 'wedding'];

export function backdropKey(envKey: string, layer: 'far' | 'mid'): string {
  return `arena_bg_${envKey}_${layer}`;
}

/** Platform and hazard sprite keys named in arena data, loaded as single images when shipped. */
function arenaSpriteKeys(): string[] {
  const keys = new Set<string>();
  for (const a of Object.values(ARENAS)) {
    for (const p of a.platforms) {
      if (!p.sprite) continue;
      keys.add(p.sprite);
      if (p.crumble) {
        keys.add(`${p.sprite}_0`);
        keys.add(`${p.sprite}_1`);
      }
    }
  }
  return [...keys];
}

/** Queue every Action Arena file that exists (GameModule.preload). */
export function preloadArena(scene: Phaser.Scene): void {
  loadAtlasIfPresent(scene, 'arena_sprites', `${DIR}/arena_sprites.png`, `${DIR}/arena_sprites.json`);
  for (const env of new Set([...ENV_KEYS, ...Object.values(ARENAS).map((a) => a.envKey)])) {
    loadImageIfPresent(scene, backdropKey(env, 'far'), `env/${env}/far.png`);
    loadImageIfPresent(scene, backdropKey(env, 'mid'), `env/${env}/mid.png`);
  }
  for (const k of arenaSpriteKeys()) loadImageIfPresent(scene, k, `${DIR}/${k}.png`);
}
