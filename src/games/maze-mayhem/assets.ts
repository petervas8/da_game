/**
 * Maze Mayhem art (ARCHITECTURE 4.10, optional-asset pattern).
 *
 * Maze v2 (UPDATE_3): 32 px tiles. Each building has a kit of atlases (`mz2_<building>_<part>`, see
 * art_src/specs/maze_v2_kits.md); chasers, worn boxes, carts and crates are the 32 px `_mini` PNGs.
 * Single images are `public/assets/games/maze-mayhem/<key without "mm_">.png`. `preloadMaze` queues
 * the files that exist; scene/art/*.ts paints the missing keys in code (`ensureTexture` keeps a key
 * that is already loaded, so shipped art wins with no code change). ART_STATUS.md is the
 * artist-facing view of this table.
 */
import type * as Phaser from 'phaser';
import { loadAtlasIfPresent, loadImageIfPresent } from '@/core/assets';
// anims directly: the core/characters barrel pulls in Phaser, and the art test reads this table in node
import { loadMiniCharacterAssets } from '@/core/characters/anims';
import type { MazeTheme } from './sim/types';

export type ArtStatus = 'final-code' | 'final-art' | 'awaiting-art';

export interface ArtEntry {
  /** Texture key. Files are `<DIR>/<key minus "mm_">.png` (+ `.json` for an atlas). */
  key: string;
  /** Frame size (the board: whole texture). */
  w: number;
  h: number;
  /** 1 = single PNG; more = a Phaser JSON-hash atlas with that many frames. */
  frames: number;
  status: ArtStatus;
  note: string;
}

const DIR = 'games/maze-mayhem';
export const BUILDINGS: readonly MazeTheme[] = ['nakatomato', 'doomas_manor', 'nostromop', 'incontinental', 'tropic_blunder'];
/** The first four buildings have their story-kit backdrops and mini carts and crates as single PNGs. */
const STORY_PLACES: readonly MazeTheme[] = ['nakatomato', 'doomas_manor', 'nostromop', 'incontinental'];
const DIRS = ['up', 'right', 'down', 'left'] as const;

/** Frames of each building's trick atlas (`mz2_<b>_trick`). Tropic Blunder also holds its cart and crate. */
export const TRICK_FRAMES: Record<MazeTheme, readonly string[]> = {
  nakatomato: ['vent'],
  doomas_manor: ['bookcase'],
  nostromop: ['slime'],
  incontinental: ['coin'],
  tropic_blunder: ['smoke', 'cart_full', 'cart_empty', 'crate'],
};

function sequence(key: string, w: number, h: number, count: number, status: ArtStatus, note: string): ArtEntry[] {
  return Array.from({ length: count }, (_, frame) => ({
    key: `${key}_${frame}`, w, h, frames: 1, status, note: `${note} (frame ${frame + 1} of ${count})`,
  }));
}

function kit(b: MazeTheme): ArtEntry[] {
  const k = `mz2_${b}`;
  return [
    { key: `${k}_floor`, w: 32, h: 32, frames: 4, status: 'final-art', note: 'Floor: floor_0 rooms, floor_1 wear, floor_2 corridors, floor_3 accent' },
    { key: `${k}_wall`, w: 32, h: 32, frames: 16, status: 'final-art', note: 'Structural wall by neighbour mask (N1 E2 S4 W8), front face south' },
    { key: `${k}_furn`, w: 32, h: 32, frames: 12, status: 'final-art', note: 'Furniture (walls to the sim): 8 at 32x32, 3 at 64x32, 1 at 32x64 (data/furniture.ts)' },
    { key: `${k}_door`, w: 32, h: 32, frames: 2, status: 'final-art', note: 'Doorway decor: ns in a horizontal wall, ew in a vertical one' },
    { key: `${k}_exit`, w: 32, h: 32, frames: 2, status: 'final-art', note: 'Exit gate: closed, open' },
    { key: `${k}_pen`, w: 32, h: 32, frames: 1, status: 'final-art', note: 'Start pen pad (player shape and gate added in code)' },
    { key: `${k}_trick`, w: 32, h: 32, frames: TRICK_FRAMES[b].length, status: 'final-art', note: `Trick sprites: ${TRICK_FRAMES[b].join(', ')}` },
  ];
}

export const MM_ART: readonly ArtEntry[] = [
  { key: 'mm_board_{maze}_{theme}_{slots}', w: 928, h: 480, frames: 1, status: 'final-code', note: 'Whole floor (floor, walls, furniture, doors, pens, hatch, slime and coin floor) composed per floor from the kit atlases' },
  ...BUILDINGS.map((t): ArtEntry => ({
    key: `mm_bg_${t}`, w: 960, h: 540, frames: 1, status: STORY_PLACES.includes(t) ? 'final-art' : 'final-code',
    note: `Dim, cool backdrop behind the field and HUD bands (${t})`,
  })),
  ...BUILDINGS.flatMap(kit),
  ...[1, 2, 3, 4].flatMap((n) => (['h', 'v'] as const).map((o): ArtEntry => ({
    key: `mm_stamp_p${n}_${o}`, w: 32, h: 32, frames: 1, status: 'final-code',
    note: `Stamped tile for P${n}: tinted wash + pattern + boot print pair (${o === 'h' ? 'walking sideways' : 'walking up/down'})`,
  }))),
  ...[1, 2, 3, 4].map((n): ArtEntry => ({ key: `mm_penmark_p${n}`, w: 32, h: 32, frames: 1, status: 'final-code', note: `P${n} shape painted on its pen pad` })),
  { key: 'mm_pen_shut', w: 32, h: 32, frames: 1, status: 'final-code', note: 'Hazard stripes over the pen pad of an empty seat' },
  { key: 'mm_hatch', w: 32, h: 32, frames: 1, status: 'final-code', note: 'Chaser hatch in the floor (walkable, kept flat)' },
  { key: 'mm_pickup_box', w: 32, h: 32, frames: 1, status: 'final-code', note: 'Cardboard box pickup with eye slits, bobbed by the scene' },
  { key: 'mm_pickup_horn', w: 32, h: 32, frames: 1, status: 'final-code', note: 'Red air horn pickup with sound lines' },
  { key: 'mm_pickup_glow', w: 30, h: 12, frames: 1, status: 'final-code', note: 'Soft fbff86 glow ellipse under a pickup' },
  { key: 'mm_horn_carried', w: 16, h: 16, frames: 1, status: 'final-code', note: 'Air horn icon over a hero that carries one' },
  ...STORY_PLACES.flatMap((t): ArtEntry[] => [
    { key: `mm_cart_full_${t}_mini`, w: 32, h: 32, frames: 1, status: 'final-art', note: `Donut cart with donuts (${t})` },
    { key: `mm_cart_empty_${t}_mini`, w: 32, h: 32, frames: 1, status: 'final-art', note: 'Same cart, empty tray' },
    { key: `mm_crate_${t}_mini`, w: 32, h: 32, frames: 1, status: 'final-art', note: 'Pushable prop crate' },
  ]),
  { key: 'mm_smoke_puff', w: 24, h: 16, frames: 1, status: 'final-code', note: 'One soft puff of the smoke machine cloud (Tropic Blunder)' },
  ...[0, 1, 2, 3].map((k): ArtEntry => ({ key: `mm_vent_tag_${k}`, w: 11, h: 11, frames: 1, status: 'final-code', note: `Coloured diamond on vent pair ${k + 1}: same colour = linked vents` })),
  ...DIRS.map((d): ArtEntry => ({ key: `mm_exit_arrow_${d}`, w: 20, h: 20, frames: 1, status: 'final-code', note: `Bouncing arrow pointing ${d} into the exit` })),
  ...(['right', 'down', 'left', 'up'] as const).map((d): ArtEntry => ({ key: `mm_pendoor_${d}`, w: 32, h: 32, frames: 1, status: 'final-code', note: `Pen gate on the ${d} side of a pen tile` })),
  ...sequence('mm_bulldog_mini', 32, 37, 2, 'final-art', 'Stocky guard with cap and flashlight, walking right, feet at (16, 36)'),
  ...sequence('mm_ambusher_mini', 32, 37, 2, 'final-art', 'Tall guard in shades and long coat, walking right, feet at (16, 36)'),
  ...sequence('mm_hawk_mini', 32, 37, 2, 'final-art', 'Camera drone with red lens, alternating rotors, centred at (16, 20)'),
  ...sequence('mm_hawk_lock_mini', 32, 37, 2, 'final-art', 'Same drone with white-hot lens during lock-on'),
  { key: 'mm_shadow', w: 22, h: 8, frames: 1, status: 'final-code', note: 'Flat ink ellipse shadow, 40% alpha' },
  { key: 'mm_danger_ring', w: 30, h: 13, frames: 1, status: 'final-code', note: 'Red and yellow dashes under a hunting chaser' },
  { key: 'mm_calm_ring', w: 30, h: 13, frames: 1, status: 'final-code', note: 'Grey dashes under a harmless chaser' },
  ...(['right', 'down', 'left', 'up'] as const).map((d): ArtEntry => ({ key: `mm_chev_${d}`, w: 12, h: 12, frames: 1, status: 'final-code', note: `Red facing chevron on the floor, pointing ${d}` })),
  ...['alert', 'question', 'heart', 'zzz'].map((m): ArtEntry => ({ key: `mm_mark_${m}`, w: 16, h: 16, frames: 1, status: 'final-code', note: `Marker over a chaser: ${m}` })),
  { key: 'mm_mark_star', w: 9, h: 9, frames: 1, status: 'final-code', note: 'Stun star (orbits a scared chaser)' },
  ...[1, 2, 3, 4].map((n): ArtEntry => ({ key: `mm_target_p${n}`, w: 20, h: 22, frames: 1, status: 'final-code', note: `Speech bubble with P${n}'s shape: who a chaser is hunting` })),
  ...[1, 2, 3, 4].map((n): ArtEntry => ({ key: `mm_box_p${n}_mini`, w: 32, h: 32, frames: 1, status: 'final-art', note: `Cardboard box worn by P${n} (eye slit, shape on the side), feet at (16, 30)` })),
  ...sequence('mm_crosshair', 32, 32, 2, 'final-code', 'Drone target with sharp red and white brackets'),
  { key: 'mm_icon_box', w: 16, h: 16, frames: 1, status: 'final-code', note: 'HUD box icon' },
  { key: 'mm_icon_horn', w: 16, h: 16, frames: 1, status: 'final-code', note: 'HUD horn icon' },
  { key: 'mm_icon_donut', w: 16, h: 16, frames: 1, status: 'final-code', note: 'HUD donut icon' },
  { key: 'mm_life', w: 16, h: 16, frames: 1, status: 'final-code', note: 'Solo life clapper' },
  { key: 'mm_life_lost', w: 16, h: 16, frames: 1, status: 'final-code', note: 'Greyed out clapper' },
  { key: 'mm_clock', w: 16, h: 16, frames: 1, status: 'final-code', note: 'Gate countdown clock' },
  { key: 'mm_poof', w: 64, h: 64, frames: 1, status: 'final-art', note: '"Take five!" cloud where a hero was caught (code version is a plain puff)' },
  { key: 'mm_donut', w: 9, h: 9, frames: 1, status: 'final-code', note: 'Single donut for the spill' },
  { key: 'mm_dust', w: 16, h: 12, frames: 1, status: 'final-code', note: 'Crate scrape dust' },
  { key: 'mm_crate_x', w: 16, h: 16, frames: 1, status: 'final-code', note: 'Red X when a crate cannot move' },
];

/** Queue every Maze Mayhem file that exists (GameModule.preload). Heroes come from core (mini atlases). */
export function preloadMaze(scene: Phaser.Scene): void {
  // 64 px heroes (UPDATE_3 section B). Heroes without a mini atlas get the core stand-in.
  loadMiniCharacterAssets(scene.load);
  for (const e of MM_ART) {
    if (e.key.startsWith('mm_board_')) continue; // Composed from the floor and occupied seats.
    const file = `${DIR}/${e.key.replace(/^mm_/, '')}.png`;
    // Trick sheets are atlases even with one frame: the board asks for it by name ('vent', 'coin').
    if (e.frames > 1 || e.key.endsWith('_trick')) loadAtlasIfPresent(scene, e.key, file);
    else loadImageIfPresent(scene, e.key, file);
  }
}
