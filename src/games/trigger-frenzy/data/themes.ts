import { type Lane, TUNING } from './tuning';

/**
 * Theme layouts. A theme moves the rails, spots and counter slots and tilts the target mix.
 * It never changes a rule. All coordinates are logical pixels (960x540), centre points.
 *
 * Lane bands (y): far 100-230, middle 215-340 (shelves sit on the top edge), near 345-475. Crane crate path y ~84.
 * HUD cards live in the four corners (y < 44 and y > 488), so nothing is placed there.
 */

export type ThemeId = 'studio' | 'desert' | 'city' | 'nakatomato' | 'doomas_manor' | 'volcano_lair' | 'thunderdump';
/** The three original sets first, then the story maps (UPDATE_2 section 2). */
export const THEME_IDS: readonly ThemeId[] = ['studio', 'desert', 'city', 'nakatomato', 'doomas_manor', 'volcano_lair', 'thunderdump'];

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
  /** Row slide speed multiplier and extra chance that a row slides (story-map tilts). */
  slideMul: number;
  slideAdd: number;
  /** Multiplies how long pop-up critters stay (< 1 = shorter). */
  showMul: number;
  /** Signature mechanic of the convoy map: pop-up critters drift sideways by +-range px at speed px/s. */
  drift: { speed: number; range: number } | null;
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
  slideMul: 1,
  slideAdd: 0,
  showMul: 1,
  drift: null,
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
  slideMul: 1,
  slideAdd: 0,
  showMul: 1,
  drift: null,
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
  slideMul: 1,
  slideAdd: 0,
  showMul: 1,
  drift: null,
};

/** Story maps share the Studio art rows (y 132, 170, 262, 300, 376; catwalk 237, ledge 356). */
const nakatomato: ThemeDef = {
  id: 'nakatomato',
  name: 'Nakatomato Plaza',
  rails: [
    { id: 'f1', lane: 0, y: 132, x0: 60, x1: 460 },
    { id: 'f2', lane: 0, y: 132, x0: 500, x1: 900 },
    { id: 'f3', lane: 0, y: 170, x0: 60, x1: 900 },
    { id: 'm1', lane: 1, y: 262, x0: 60, x1: 460 },
    { id: 'm2', lane: 1, y: 262, x0: 500, x1: 900 },
    { id: 'm3', lane: 1, y: 300, x0: 60, x1: 900 },
    { id: 'n1', lane: 2, y: 376, x0: 70, x1: 890 },
  ],
  spots: [
    ...spots('cf', 'critter', 0, 198, [110, 290, 470, 650, 830]),
    ...spots('cm', 'critter', 1, 334, [100, 280, 460, 640, 840]),
    ...spots('cn', 'critter', 2, 414, [110, 850]),
    ...spots('sh', 'shelf', 1, 222, [130, 330, 530, 730, 870]),
  ],
  counterSlots: [{ x: 200, y: 436 }, { x: 390, y: 436 }, { x: 580, y: 436 }, { x: 770, y: 436 }],
  sneakY: 218,
  crane: { y: 84, sway: 4 },
  friendlyPaths: [
    { id: 'p_dir_mid', subs: ['director'], lane: 1, y: 318 },
    { id: 'p_dir_near', subs: ['director'], lane: 2, y: 452 },
    { id: 'p_stunt', subs: ['stunt'], lane: 1, y: 200 },
    { id: 'p_cat', subs: ['cat'], lane: 2, y: 458 },
  ],
  // Office blinds: split rails and more flipping discs.
  mix: { row: 1.1, gold: 1, critter: 1, drone: 1, friendly: 1, crate: 1, bucket: 1, hose: 1 },
  flipBonus: 0.15,
  friendlyBonus: 0,
  slideMul: 1,
  slideAdd: 0,
  showMul: 1,
  drift: null,
};

const doomasManor: ThemeDef = {
  id: 'doomas_manor',
  name: 'Le Doomas Manor',
  rails: [
    { id: 'f1', lane: 0, y: 132, x0: 60, x1: 900 },
    { id: 'f2', lane: 0, y: 170, x0: 60, x1: 900 },
    { id: 'm1', lane: 1, y: 262, x0: 80, x1: 880 },
    { id: 'm2', lane: 1, y: 300, x0: 80, x1: 880 },
    { id: 'n1', lane: 2, y: 376, x0: 70, x1: 890 },
  ],
  // Hide-and-seek: lots of hiding places, but critters do not stay long.
  spots: [
    ...spots('cf', 'critter', 0, 198, [90, 230, 380, 530, 680, 820, 880]),
    ...spots('cm', 'critter', 1, 334, [90, 240, 390, 540, 690, 850]),
    ...spots('cn', 'critter', 2, 414, [110, 850]),
    ...spots('sh', 'shelf', 1, 222, [130, 330, 530, 730, 870]),
  ],
  counterSlots: [{ x: 250, y: 436 }, { x: 420, y: 436 }, { x: 590, y: 436 }, { x: 760, y: 436 }],
  sneakY: 218,
  crane: { y: 84, sway: 6 },
  friendlyPaths: [
    { id: 'p_dir_mid', subs: ['director'], lane: 1, y: 316 },
    { id: 'p_dir_near', subs: ['director'], lane: 2, y: 450 },
    { id: 'p_stunt', subs: ['stunt'], lane: 1, y: 200 },
    { id: 'p_cat', subs: ['cat'], lane: 2, y: 458 },
    { id: 'p_cat_mid', subs: ['cat'], lane: 1, y: 322 },
  ],
  mix: { row: 0.9, gold: 1, critter: 1.3, drone: 0.8, friendly: 1.2, crate: 1, bucket: 1, hose: 1 },
  flipBonus: 0,
  friendlyBonus: 1,
  slideMul: 1,
  slideAdd: 0,
  showMul: 0.85,
  drift: null,
};

const volcanoLair: ThemeDef = {
  id: 'volcano_lair',
  name: "Dr. Nope's Lair",
  rails: [
    { id: 'f1', lane: 0, y: 132, x0: 60, x1: 900 },
    { id: 'f2', lane: 0, y: 170, x0: 60, x1: 900 },
    { id: 'm1', lane: 1, y: 262, x0: 60, x1: 900 },
    { id: 'm2', lane: 1, y: 300, x0: 60, x1: 900 },
    { id: 'n1', lane: 2, y: 376, x0: 70, x1: 890 },
  ],
  spots: [
    ...spots('cf', 'critter', 0, 198, [120, 300, 480, 660, 840]),
    ...spots('cm', 'critter', 1, 334, [110, 290, 470, 650, 850]),
    ...spots('cn', 'critter', 2, 414, [120, 840]),
    ...spots('sh', 'shelf', 1, 222, [140, 340, 540, 740, 860]),
  ],
  counterSlots: [{ x: 210, y: 436 }, { x: 390, y: 436 }, { x: 570, y: 436 }, { x: 750, y: 436 }],
  sneakY: 218,
  crane: { y: 84, sway: 5 },
  friendlyPaths: [
    { id: 'p_dir_mid', subs: ['director'], lane: 1, y: 316 },
    { id: 'p_dir_near', subs: ['director'], lane: 2, y: 450 },
    { id: 'p_stunt', subs: ['stunt'], lane: 1, y: 200 },
    { id: 'p_cat', subs: ['cat'], lane: 2, y: 458 },
  ],
  // Control room: the lasers keep every row sliding, and gold discs come more often.
  mix: { row: 1, gold: 1.4, critter: 1, drone: 1.1, friendly: 1, crate: 1, bucket: 1, hose: 1 },
  flipBonus: 0.05,
  friendlyBonus: 0,
  slideMul: 1.25,
  slideAdd: 0.2,
  showMul: 1,
  drift: null,
};

const thunderdump: ThemeDef = {
  id: 'thunderdump',
  name: 'Thunderdump Scrapyard',
  rails: [
    { id: 'f1', lane: 0, y: 132, x0: 60, x1: 900 },
    { id: 'f2', lane: 0, y: 170, x0: 60, x1: 900 },
    { id: 'm1', lane: 1, y: 262, x0: 60, x1: 900 },
    { id: 'm2', lane: 1, y: 300, x0: 60, x1: 900 },
    { id: 'n1', lane: 2, y: 376, x0: 70, x1: 890 },
  ],
  // Convoy: the critters ride the trucks and drift sideways while they are up.
  spots: [
    ...spots('cf', 'critter', 0, 198, [130, 320, 510, 700, 860]),
    ...spots('cm', 'critter', 1, 334, [120, 310, 500, 690, 860]),
    ...spots('cn', 'critter', 2, 414, [120, 860]),
    ...spots('sh', 'shelf', 1, 222, [140, 340, 540, 740, 860]),
  ],
  counterSlots: [{ x: 220, y: 436 }, { x: 400, y: 436 }, { x: 580, y: 436 }, { x: 760, y: 436 }],
  sneakY: 218,
  crane: { y: 84, sway: 9 },
  friendlyPaths: [
    { id: 'p_dir_mid', subs: ['director'], lane: 1, y: 316 },
    { id: 'p_dir_near', subs: ['director'], lane: 2, y: 450 },
    { id: 'p_stunt', subs: ['stunt'], lane: 1, y: 200 },
    { id: 'p_cat', subs: ['cat'], lane: 2, y: 458 },
  ],
  mix: { row: 1, gold: 1, critter: 1.2, drone: 1, friendly: 1, crate: 1, bucket: 1, hose: 1 },
  flipBonus: 0,
  friendlyBonus: 0,
  slideMul: 1,
  slideAdd: 0.15,
  showMul: 1,
  drift: { speed: 34, range: 28 },
};

export const THEMES: Readonly<Record<ThemeId, ThemeDef>> = {
  studio, desert, city, nakatomato, doomas_manor: doomasManor, volcano_lair: volcanoLair, thunderdump,
};

export function spotRadius(s: SpotDef): number {
  return s.use === 'critter' ? TUNING.radius.critter[s.lane] : TUNING.radius.bucket;
}
