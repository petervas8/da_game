/**
 * Maze Mayhem art (ARCHITECTURE 4.10, optional-asset pattern).
 *
 * Every texture is one PNG per frame under `public/assets/games/maze-mayhem/<key without "mm_">.png`.
 * `preloadMaze` queues the files that exist; scene/art/sprites.ts paints the missing keys in code
 * (`ensureTexture` reuses a key that is already loaded, so shipped art wins with no code change).
 * ART_STATUS.md is the artist-facing view of this table.
 */
import type * as Phaser from 'phaser';
import { loadImageIfPresent } from '@/core/assets';

export type ArtStatus = 'final-code' | 'final-art' | 'awaiting-art';

export interface ArtEntry {
  /** Texture key. Files are `<DIR>/<key minus "mm_">.png`. */
  key: string;
  w: number;
  h: number;
  /** Single-frame PNG. Animated art has one entry for each numbered pose. */
  frames: 1;
  status: ArtStatus;
  note: string;
}

const DIR = 'games/maze-mayhem';
const THEMES = ['jungle', 'ruins', 'snow'] as const;
const DIRS = ['up', 'right', 'down', 'left'] as const;

function sequence(key: string, w: number, h: number, count: number, status: ArtStatus, note: string): ArtEntry[] {
  return Array.from({ length: count }, (_, frame) => ({
    key: `${key}_${frame}`, w, h, frames: 1, status, note: `${note} (frame ${frame + 1} of ${count})`,
  }));
}

export const MM_ART: readonly ArtEntry[] = [
  { key: 'mm_board_{maze}_{slots}', w: 912, h: 528, frames: 1, status: 'final-code', note: 'Whole maze (floor, hedge/stone/ice walls, pens, hatch) painted per maze in code' },
  ...THEMES.map((t): ArtEntry => ({ key: `mm_bg_${t}`, w: 960, h: 540, frames: 1, status: 'final-code', note: `Dim, cool backdrop behind the field (${t})` })),
  ...[1, 2, 3, 4].flatMap((n) => (['h', 'v'] as const).map((o): ArtEntry => ({
    key: `mm_stamp_p${n}_${o}`, w: 48, h: 48, frames: 1, status: 'final-code',
    note: `Stamped tile for P${n}: tinted wash + pattern + boot print pair (${o === 'h' ? 'walking sideways' : 'walking up/down'})`,
  }))),
  { key: 'mm_pickup_box', w: 48, h: 48, frames: 1, status: 'final-code', note: 'Cardboard box pickup with eye slits, bobbed by the scene' },
  { key: 'mm_pickup_horn', w: 48, h: 48, frames: 1, status: 'final-code', note: 'Red air horn pickup with sound lines' },
  { key: 'mm_pickup_glow', w: 44, h: 18, frames: 1, status: 'final-code', note: 'Soft fbff86 glow ellipse under a pickup' },
  { key: 'mm_horn_carried', w: 16, h: 16, frames: 1, status: 'final-code', note: 'Air horn icon over a hero that carries one' },
  ...THEMES.flatMap((t): ArtEntry[] => [
    { key: `mm_cart_full_${t}`, w: 48, h: 48, frames: 1, status: 'final-code' as const, note: `Donut cart with donuts, awning tinted for ${t}` },
    { key: `mm_cart_empty_${t}`, w: 48, h: 48, frames: 1, status: 'final-code' as const, note: 'Same cart, empty tray, greyed' },
    { key: `mm_crate_${t}`, w: 48, h: 48, frames: 1, status: 'final-code' as const, note: 'Pushable prop crate (light lid, dark front, PROPS stencil)' },
  ]),
  ...THEMES.flatMap(t => DIRS.flatMap(d => sequence(`mm_gate_${t}_${d}`, 48, 48, 5, 'final-code',
    `Gate facing ${d} in ${t}, from locked red lamp to open green lamp`))),
  ...DIRS.map((d): ArtEntry => ({ key: `mm_exit_arrow_${d}`, w: 24, h: 24, frames: 1, status: 'final-code', note: `Bouncing arrow pointing ${d} into the exit` })),
  ...(['right', 'down', 'left', 'up'] as const).map((d): ArtEntry => ({ key: `mm_pendoor_${d}`, w: 48, h: 48, frames: 1, status: 'final-code', note: `Pen gate on the ${d} side of a pen tile` })),
  ...sequence('mm_bulldog', 48, 56, 2, 'awaiting-art', 'Stocky guard with cap and flashlight, walking right, feet at (24, 55)'),
  ...sequence('mm_ambusher', 48, 56, 2, 'awaiting-art', 'Tall guard in shades and long coat, walking right, feet at (24, 55)'),
  ...sequence('mm_hawk', 48, 56, 2, 'awaiting-art', 'Camera drone with red lens, alternating rotors, centred at (24, 30)'),
  ...sequence('mm_hawk_lock', 48, 56, 2, 'awaiting-art', 'Same drone with white-hot lens during lock-on'),
  { key: 'mm_shadow', w: 34, h: 12, frames: 1, status: 'final-code', note: 'Flat ink ellipse shadow, 40% alpha' },
  { key: 'mm_danger_ring', w: 46, h: 20, frames: 1, status: 'final-code', note: 'Red and yellow dashes under a hunting chaser' },
  { key: 'mm_calm_ring', w: 46, h: 20, frames: 1, status: 'final-code', note: 'Grey dashes under a harmless chaser' },
  ...(['right', 'down', 'left', 'up'] as const).map((d): ArtEntry => ({ key: `mm_chev_${d}`, w: 16, h: 16, frames: 1, status: 'final-code', note: `Red facing chevron on the floor, pointing ${d}` })),
  ...['alert', 'question', 'heart', 'zzz'].map((m): ArtEntry => ({ key: `mm_mark_${m}`, w: 16, h: 16, frames: 1, status: 'final-code', note: `Marker over a chaser: ${m}` })),
  { key: 'mm_mark_star', w: 9, h: 9, frames: 1, status: 'final-code', note: 'Stun star (orbits a scared chaser)' },
  ...[1, 2, 3, 4].map((n): ArtEntry => ({ key: `mm_target_p${n}`, w: 24, h: 26, frames: 1, status: 'final-code', note: `Speech bubble with P${n}'s shape: who a chaser is hunting` })),
  ...[1, 2, 3, 4].map((n): ArtEntry => ({ key: `mm_box_p${n}`, w: 48, h: 48, frames: 1, status: 'awaiting-art', note: `Cardboard box worn by P${n} (eye slit, shape on the side), feet at (24, 44)` })),
  ...sequence('mm_crosshair', 48, 48, 2, 'final-code', 'Drone target with sharp red and white brackets'),
  { key: 'mm_icon_box', w: 16, h: 16, frames: 1, status: 'final-code', note: 'HUD box icon' },
  { key: 'mm_icon_horn', w: 16, h: 16, frames: 1, status: 'final-code', note: 'HUD horn icon' },
  { key: 'mm_icon_donut', w: 16, h: 16, frames: 1, status: 'final-code', note: 'HUD donut icon' },
  { key: 'mm_life', w: 16, h: 16, frames: 1, status: 'final-code', note: 'Solo life clapper' },
  { key: 'mm_life_lost', w: 16, h: 16, frames: 1, status: 'final-code', note: 'Greyed out clapper' },
  { key: 'mm_clock', w: 16, h: 16, frames: 1, status: 'final-code', note: 'Gate countdown clock' },
  { key: 'mm_poof', w: 64, h: 64, frames: 1, status: 'awaiting-art', note: '"Take five!" cloud where a hero was caught (code version is a plain puff)' },
  { key: 'mm_donut', w: 9, h: 9, frames: 1, status: 'final-code', note: 'Single donut for the spill' },
  { key: 'mm_dust', w: 16, h: 12, frames: 1, status: 'final-code', note: 'Crate scrape dust' },
  { key: 'mm_crate_x', w: 16, h: 16, frames: 1, status: 'final-code', note: 'Red X when a crate cannot move' },
];

/** Queue every Maze Mayhem file that exists (GameModule.preload). */
export function preloadMaze(scene: Phaser.Scene): void {
  for (const e of MM_ART) {
    if (e.key.startsWith('mm_board_')) continue; // Generated from the map and occupied seats.
    loadImageIfPresent(scene, e.key, `${DIR}/${e.key.replace(/^mm_/, '')}.png`);
  }
}
