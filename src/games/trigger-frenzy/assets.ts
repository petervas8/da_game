/**
 * Trigger Frenzy art (ARCHITECTURE 4.10, optional-asset pattern).
 *
 * Every texture key, its file under `public/assets/` and its cell size. `preloadTrigger` queues the
 * files that exist; `ensureTriggerTextures` (scene/textures.ts) paints the rest in code with the same
 * frame names, so a shipped atlas drops in without code changes. Atlases use Phaser JSON hash and
 * frame names `<sprite>_<frame>` (e.g. `disc_red_f_up`, `bandit_counter_reach_2`). See ART_STATUS.md.
 */
import type * as Phaser from 'phaser';
import { loadAtlasIfPresent, loadImageIfPresent } from '@/core/assets';
import { THEME_IDS, type ThemeId } from './data/themes';

const DIR = 'games/trigger-frenzy';

export type ArtStatus = 'final-code' | 'final-art' | 'awaiting-art';

export interface AtlasDef {
  key: string;
  png: string;
  json: string;
  /** Sprites in the atlas with their cell size in px (ART_NEEDS.md names). */
  sprites: { name: string; w: number; h: number; status: ArtStatus }[];
}

const lanes = <T>(f: (s: 'f' | 'm' | 'n', i: number) => T): T[] => (['f', 'm', 'n'] as const).map(f);
const DISC = [[26, 34], [36, 48], [50, 66]];
const GOLD = [[30, 38], [40, 52], [54, 70]];
const CRIT: Record<string, number[][]> = { duck: [[26, 30], [36, 40], [50, 56]], robot: [[26, 32], [36, 44], [50, 60]], pinata: [[26, 30], [36, 40], [50, 56]] };
const FRIEND = [[32, 40], [48, 60], [64, 80]];

export const TF_ATLASES: readonly AtlasDef[] = [
  {
    key: 'tf_targets', png: `${DIR}/targets.png`, json: `${DIR}/targets.json`,
    sprites: [
      ...['red', 'blue', 'green'].flatMap((c) => lanes((s, i) => ({ name: `disc_${c}_${s}`, w: DISC[i][0], h: DISC[i][1], status: 'final-code' as const }))),
      ...lanes((s, i) => ({ name: `disc_gold_${s}`, w: GOLD[i][0], h: GOLD[i][1], status: 'final-code' as const })),
      ...['duck', 'robot', 'pinata'].flatMap((c) => lanes((s, i) => ({ name: `critter_${c}_${s}`, w: CRIT[c][i][0], h: CRIT[c][i][1], status: 'awaiting-art' as const }))),
      { name: 'drone_clay', w: 32, h: 32, status: 'final-code' },
    ],
  },
  {
    key: 'tf_bandit', png: `${DIR}/bandit.png`, json: `${DIR}/bandit.json`,
    sprites: [
      { name: 'bandit_sneak', w: 36, h: 32, status: 'awaiting-art' },
      { name: 'bandit_counter', w: 112, h: 112, status: 'awaiting-art' },
      { name: 'bandit_bag', w: 24, h: 24, status: 'awaiting-art' },
    ],
  },
  {
    key: 'tf_friendlies', png: `${DIR}/friendlies.png`, json: `${DIR}/friendlies.json`,
    sprites: ['director', 'stunt', 'cat'].flatMap((c) => lanes((s, i) => ({ name: `friendly_${c}_${s}`, w: FRIEND[i][0], h: FRIEND[i][1], status: 'awaiting-art' as const }))),
  },
  {
    key: 'tf_props', png: `${DIR}/props.png`, json: `${DIR}/props.json`,
    sprites: [
      { name: 'crate_crane', w: 48, h: 56, status: 'final-code' },
      { name: 'bucket', w: 36, h: 36, status: 'final-code' },
      { name: 'hose_reel', w: 44, h: 44, status: 'final-code' },
      { name: 'refill_glow', w: 56, h: 56, status: 'final-code' },
    ],
  },
  {
    key: 'tf_player', png: `${DIR}/player.png`, json: `${DIR}/player.json`,
    sprites: [
      ...[1, 2, 3, 4].map((n) => ({ name: `xhair_p${n}`, w: 33, h: 33, status: 'final-code' as const })),
      ...[1, 2, 3, 4].map((n) => ({ name: `launcher_p${n}`, w: 72, h: 56, status: 'final-code' as const })),
      ...lanes((s, i) => ({ name: `splat_${s}`, w: [16, 24, 32][i], h: [16, 24, 32][i], status: 'final-code' as const })),
      { name: 'splat_mark', w: 9, h: 9, status: 'final-code' },
    ],
  },
  {
    key: 'tf_hud', png: `${DIR}/hud.png`, json: `${DIR}/hud.json`,
    sprites: [
      { name: 'pip', w: 7, h: 7, status: 'final-code' },
      { name: 'alarm', w: 25, h: 19, status: 'final-code' },
      { name: 'crew_sign', w: 22, h: 18, status: 'final-code' },
      { name: 'red_x', w: 22, h: 22, status: 'final-code' },
      { name: 'paw', w: 12, h: 10, status: 'final-code' },
      { name: 'banner_full_row', w: 144, h: 36, status: 'final-code' },
      { name: 'icon_hose', w: 16, h: 16, status: 'final-code' },
      { name: 'slot_crate', w: 44, h: 33, status: 'final-code' },
    ],
  },
];

export type BgLayer = 'far' | 'mid' | 'play' | 'front';
export const BG_LAYERS: readonly BgLayer[] = ['far', 'mid', 'play', 'front'];

/** Backdrop layers: 960x540 (`front` 960x86, drawn at y 454). Shipped stage art goes to env/<theme>/. */
export function backdropPath(theme: ThemeId, layer: BgLayer): string {
  return `env/${theme}/${layer}.png`;
}

export function backdropKey(theme: ThemeId, layer: BgLayer): string {
  return `tf_bg_${theme}_${layer}`;
}

/** Queue every Trigger Frenzy file that exists (GameModule.preload). */
export function preloadTrigger(scene: Phaser.Scene): void {
  for (const a of TF_ATLASES) loadAtlasIfPresent(scene, a.key, a.png, a.json);
  for (const theme of THEME_IDS) {
    for (const layer of BG_LAYERS) loadImageIfPresent(scene, backdropKey(theme, layer), backdropPath(theme, layer));
  }
}
