import { type Lane, TUNING } from './tuning';

/**
 * Theme layouts. A theme moves the rails, spots and counter slots and tilts the target mix.
 * It never changes a rule. All coordinates are logical pixels (960x540), centre points.
 *
 * Lane bands (y): far 100-230, middle 215-340 (shelves sit on the top edge), near 345-475. Crane crate path y ~84.
 * HUD cards live in the four corners (y < 44 and y > 488), so nothing is placed there.
 */

export type ThemeId = 'studio' | 'desert' | 'city';
export const THEME_IDS: readonly ThemeId[] = ['studio', 'desert', 'city'];

export interface LaneDef {
  lane: Lane;
  name: 'far' | 'middle' | 'near';
  /** Art size relative to the near lane. Art ships as separate sprites per lane, no sprite scaling. */
  scale: number;
  y0: number;
  y1: number;
}

export const LANES: readonly LaneDef[] = [
  { lane: 0, name: 'far', scale: 0.5, y0: 100, y1: 230 },
  { lane: 1, name: 'middle', scale: 0.75, y0: 215, y1: 340 },
  { lane: 2, name: 'near', scale: 1, y0: 345, y1: 475 },
];

/** A rail carries one row of bullseye discs at a time. [x0, x1] is the allowed range of the row centre line. */
export interface RailDef { id: string; lane: Lane; y: number; x0: number; x1: number }

/** A fixed spot where a pop-up critter or a shelf item (bucket, hose) appears. */
export interface SpotDef { id: string; use: 'critter' | 'shelf'; lane: Lane; x: number; y: number }

export interface PathDef {
  id: string;
  /** Friendly kinds that may use this path. */
  subs: readonly string[];
  lane: Lane;
  y: number;
}

export interface ThemeDef {
  id: ThemeId;
  name: string;
  rails: RailDef[];
  spots: SpotDef[];
  /** Where raccoons pop up on the near counter. y is the head centre. */
  counterSlots: { x: number; y: number }[];
  /** Far lane y the bandits sneak along. */
  sneakY: number;
  /** Crane crate path: centre y and sway amplitude. */
  crane: { y: number; sway: number };
  friendlyPaths: PathDef[];
  /** Rate multipliers per director stream kind. > 1 = more often. */
  mix: Record<string, number>;
  /** Added to every flip chance of the wave (themes with neon signs flip more). */
  flipBonus: number;
  /** Added to the friendly stream cap. */
  friendlyBonus: number;
}

const spots = (
  prefix: string, use: 'critter' | 'shelf', lane: Lane, y: number, xs: number[],
): SpotDef[] => xs.map((x, i) => ({ id: `${prefix}${i + 1}`, use, lane, x, y }));

const studio: ThemeDef = {
  id: 'studio',
  name: 'Studio Range',
  rails: [
    { id: 'f1', lane: 0, y: 132, x0: 60, x1: 900 },
    { id: 'f2', lane: 0, y: 170, x0: 60, x1: 900 },
    { id: 'm1', lane: 1, y: 262, x0: 60, x1: 900 },
    { id: 'm2', lane: 1, y: 300, x0: 60, x1: 900 },
    { id: 'n1', lane: 2, y: 376, x0: 70, x1: 890 },
  ],
  spots: [
    ...spots('cf', 'critter', 0, 198, [140, 360, 600, 820]),
    ...spots('cm', 'critter', 1, 334, [110, 300, 480, 660, 850]),
    ...spots('cn', 'critter', 2, 414, [110, 850]),
    ...spots('sh', 'shelf', 1, 222, [120, 320, 520, 720, 860]),
  ],
  counterSlots: [{ x: 230, y: 436 }, { x: 400, y: 436 }, { x: 560, y: 436 }, { x: 730, y: 436 }],
  sneakY: 218,
  crane: { y: 84, sway: 5 },
  friendlyPaths: [
    { id: 'p_dir_mid', subs: ['director'], lane: 1, y: 316 },
    { id: 'p_dir_near', subs: ['director'], lane: 2, y: 450 },
    { id: 'p_stunt', subs: ['stunt'], lane: 1, y: 200 },
    { id: 'p_cat', subs: ['cat'], lane: 2, y: 458 },
  ],
  mix: { row: 1, gold: 1, critter: 1, drone: 1, friendly: 1, crate: 1, bucket: 1, hose: 1 },
  flipBonus: 0,
  friendlyBonus: 0,
};

const desert: ThemeDef = {
  id: 'desert',
  name: 'Desert Outpost',
  rails: [
    { id: 'f1', lane: 0, y: 140, x0: 60, x1: 900 },
    { id: 'm1', lane: 1, y: 270, x0: 60, x1: 900 },
    { id: 'n1', lane: 2, y: 366, x0: 70, x1: 890 },
    { id: 'n2', lane: 2, y: 404, x0: 70, x1: 890 },
  ],
  spots: [
    ...spots('cf', 'critter', 0, 190, [100, 250, 410, 560, 720, 870]),
    ...spots('cm', 'critter', 1, 330, [90, 260, 430, 600, 770, 880]),
    ...spots('cn', 'critter', 2, 440, [90, 870]),
    ...spots('sh', 'shelf', 1, 222, [140, 340, 540, 740]),
  ],
  counterSlots: [{ x: 190, y: 436 }, { x: 480, y: 436 }, { x: 770, y: 436 }],
  sneakY: 214,
  crane: { y: 84, sway: 8 },
  friendlyPaths: [
    { id: 'p_dir_mid', subs: ['director'], lane: 1, y: 314 },
    { id: 'p_stunt_hi', subs: ['stunt'], lane: 1, y: 196 },
    { id: 'p_stunt_lo', subs: ['stunt'], lane: 0, y: 118 },
    { id: 'p_cat', subs: ['cat'], lane: 2, y: 462 },
  ],
  mix: { row: 0.85, gold: 1, critter: 1.3, drone: 1.3, friendly: 1, crate: 1, bucket: 1, hose: 1 },
  flipBonus: 0,
  friendlyBonus: 0,
};

const city: ThemeDef = {
  id: 'city',
  name: 'City Street',
  rails: [
    { id: 'f1', lane: 0, y: 126, x0: 60, x1: 460 },
    { id: 'f2', lane: 0, y: 126, x0: 500, x1: 900 },
    { id: 'f3', lane: 0, y: 166, x0: 60, x1: 900 },
    { id: 'm1', lane: 1, y: 262, x0: 60, x1: 460 },
    { id: 'm2', lane: 1, y: 262, x0: 500, x1: 900 },
    { id: 'm3', lane: 1, y: 302, x0: 60, x1: 900 },
    { id: 'n1', lane: 2, y: 376, x0: 70, x1: 890 },
  ],
  spots: [
    ...spots('cf', 'critter', 0, 198, [100, 300, 480, 660, 860]),
    ...spots('cm', 'critter', 1, 336, [90, 270, 450, 630, 810]),
    ...spots('cn', 'critter', 2, 416, [90, 870]),
    ...spots('sh', 'shelf', 1, 222, [130, 330, 530, 730, 870]),
  ],
  counterSlots: [{ x: 160, y: 436 }, { x: 330, y: 436 }, { x: 630, y: 436 }, { x: 800, y: 436 }],
  sneakY: 218,
  crane: { y: 84, sway: 4 },
  friendlyPaths: [
    { id: 'p_dir_mid', subs: ['director'], lane: 1, y: 320 },
    { id: 'p_dir_near', subs: ['director'], lane: 2, y: 452 },
    { id: 'p_stunt', subs: ['stunt'], lane: 1, y: 200 },
    { id: 'p_cat', subs: ['cat'], lane: 2, y: 458 },
    { id: 'p_cat_mid', subs: ['cat'], lane: 1, y: 322 },
  ],
  mix: { row: 1.1, gold: 1.2, critter: 0.9, drone: 0.9, friendly: 1.2, crate: 1, bucket: 1, hose: 1 },
  flipBonus: 0.12,
  friendlyBonus: 1,
};

export const THEMES: Readonly<Record<ThemeId, ThemeDef>> = { studio, desert, city };

export function spotRadius(s: SpotDef): number {
  return s.use === 'critter' ? TUNING.radius.critter[s.lane] : TUNING.radius.bucket;
}
