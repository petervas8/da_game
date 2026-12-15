/**
 * Code-drawn stand-ins for the story maps (UPDATE_2 section 2) and the local-only story accents.
 * Painted files in `public/assets/games/chaos-crew/` replace the floors and prop atlases
 * automatically (see ART_STATUS.md). The `chaos_story` atlas (lasers, elevator door, spotlight
 * ring) and the `cc_bouncer` placeholder are drawn here.
 *
 * Parody places only: no real names, logos or likenesses.
 */
import { FIELD, FIELD_BOTTOM, FIELD_RIGHT } from '../data/tuning';
import type { ThemeId } from '../sim/types';
import { hash2, INK, Pix, shrinkFrame, type FrameDef } from './pix';

type StoryTheme = 'doomas_manor' | 'nakatomato' | 'incontinental' | 'volcano_lair';

interface Palette {
  /** Dim surroundings, field edge, two floor tones, trim. */
  base: number;
  edge: number;
  floorA: number;
  floorB: number;
  trim: number;
  tile: number;
}

const PALETTES: Record<StoryTheme, Palette> = {
  // candle-lit oak boards, wine walls
  doomas_manor: { base: 0x2e222f, edge: 0x753c54, floorA: 0x8a5a44, floorB: 0x7a4d3a, trim: 0xfbb954, tile: 24 },
  // office carpet tiles, night city blue
  nakatomato: { base: 0x323353, edge: 0x484a77, floorA: 0x9babb2, floorB: 0x8a9aa2, trim: 0xe83b3b, tile: 48 },
  // black marble and gold
  incontinental: { base: 0x1f1723, edge: 0x45293f, floorA: 0x3e3546, floorB: 0x352d3d, trim: 0xf9c22b, tile: 32 },
  // volcanic stone and casino red
  volcano_lair: { base: 0x2e222f, edge: 0x6e2727, floorA: 0x625565, floorB: 0x544858, trim: 0xf79617, tile: 40 },
};

export function isStoryTheme(t: ThemeId): t is StoryTheme {
  return t in PALETTES;
}

/** A plain, pale-enough floor with a clear edge (ART_BIBLE: backgrounds quiet, play layer loud). */
export function storyFloor(p: Pix, theme: StoryTheme): void {
  const c = PALETTES[theme];
  p.rect(0, 0, p.w, p.h, c.base);
  p.rect(22, 46, 916, 484, INK);
  p.rect(23, 47, 914, 482, c.edge);
  const t = c.tile;
  for (let y = FIELD.y; y < FIELD_BOTTOM; y += t) {
    for (let x = FIELD.x; x < FIELD_RIGHT; x += t) {
      const odd = ((x - FIELD.x + y - FIELD.y) / t) % 2;
      const tone = odd ? c.floorB : c.floorA;
      if (theme === 'doomas_manor') {
        // long boards with staggered joints
        const off = (y / t) % 2 ? t / 2 : 0;
        p.rect(x, y, Math.min(t * 2, FIELD_RIGHT - x), t, tone);
        p.rect(x + off, y, 1, t, 0x5a3a2e);
        p.rect(x, y, Math.min(t * 2, FIELD_RIGHT - x), 1, 0x5a3a2e);
      } else {
        p.rect(x, y, Math.min(t, FIELD_RIGHT - x), Math.min(t, FIELD_BOTTOM - y), tone);
      }
      if (hash2(x, y, 7) < 0.15) p.rect(x + 6, y + 6, 2, 2, c.floorB);
    }
  }
  p.rect(24, 48, 912, 2, c.trim);
  p.rect(24, 526, 912, 2, c.trim);
  for (const x of [24, 934]) p.rect(x, 50, 2, 476, c.trim);
  if (theme === 'nakatomato') {
    // tomato logo on the carpet (our own mark)
    p.ellipse(452, 258, 56, 52, 0xe83b3b, 0.35);
    p.rect(476, 252, 8, 8, 0x5ac54f, 0.45);
  }
  if (theme === 'incontinental') {
    // neon dance floor in the middle
    for (let k = 0; k < 6; k++) p.ring(480 - 40 - k * 24, 288 - 26 - k * 16, 80 + k * 48, 52 + k * 32, 1, k % 2 ? 0xf9c22b : 0xed8099, 0.35);
  }
  if (theme === 'volcano_lair') {
    // lava glow round the walls
    for (let x = 26; x < 934; x += 8) p.rect(x, 50, 6, 3, 0xf79617, 0.5);
  }
}

// ---------------------------------------------------------------------------------------------
// Stand-in props: a top face plus an ink outline, sized like the painted frames in story_kits.
// ---------------------------------------------------------------------------------------------

function blob(name: string, w: number, h: number, body: number, top: number, round: boolean): FrameDef {
  return {
    name,
    w,
    h,
    paint(p) {
      if (round) {
        const e = Math.floor(w * 0.55);
        const t = Math.floor(h * 0.3);
        p.ellipse(2, h - e - 4, w - 4, e, body);
        p.rect(2, t, w - 4, h - 4 - Math.floor(e / 2) - t, body);
        p.ellipse(2, t - Math.floor(e / 2), w - 4, e, top);
      } else {
        p.rect(2, Math.floor(h * 0.25), w - 4, Math.floor(h * 0.75) - 2, body);
        p.rect(2, Math.floor(h * 0.25) - 8, w - 4, 12, top);
      }
      p.outline();
    },
  };
}

/** Fallback frames for each story prop atlas (the frame names of art_src/specs/story_kits_*.md). */
export const storyPropFrames: Record<string, FrameDef[]> = {
  obs_doomas_manor: [
    blob('obs_cake', 96, 112, 0xffffff, 0xeaaded, true),
    blob('obs_candles', 56, 64, 0x966c6c, 0xfbb954, true),
    blob('obs_bookcase', 64, 56, 0x5a3a2e, 0x8a5a44, false),
    blob('obs_goat', 56, 56, 0xc7dcd0, 0xffffff, false),
  ],
  obs_nakatomato: [
    blob('obs_tree', 96, 112, 0x1e6f50, 0x5ac54f, true),
    blob('obs_copier', 56, 64, 0x9babb2, 0xc7dcd0, false),
    blob('obs_cubicle', 64, 56, 0x484a77, 0x8a9aa2, false),
    blob('obs_gifts', 40, 52, 0xe83b3b, 0xf9c22b, true),
  ],
  obs_incontinental: [
    blob('obs_chandelier', 96, 112, 0xf9c22b, 0xfbff86, true),
    blob('obs_cocktail', 56, 64, 0x3e3546, 0xed8099, true),
    blob('obs_speaker_stack', 64, 56, 0x2e222f, 0x8ff8e2, false),
    blob('obs_coin_counter', 80, 60, 0xf79617, 0xf9c22b, false),
    blob('obs_puppy', 48, 48, 0x966c6c, 0xc7dcd0, true),
    blob('obs_bath', 72, 72, 0xc7dcd0, 0x4d9be6, true),
  ],
  obs_volcano_lair: [
    blob('obs_shark_tank', 96, 112, 0x4d9be6, 0x8ff8e2, true),
    blob('obs_roulette', 56, 64, 0x1e6f50, 0xe83b3b, true),
    blob('obs_speaker_stack', 64, 56, 0x2e222f, 0xf79617, false),
    blob('obs_cat_chair', 64, 56, 0xe83b3b, 0xffffff, false),
  ],
};

// ---------------------------------------------------------------------------------------------
// Local accents (never replaced by painted atlases)
// ---------------------------------------------------------------------------------------------

/** Laser fence, 8x80 footprint (mini scale): two emitters and a beam. Frame 1 flickers brighter. */
function laser(n: number): FrameDef {
  return {
    name: 'laser_' + n,
    w: 12,
    h: 88,
    paint(p) {
      p.rect(4, 8, 4, 72, 0xe83b3b, 0.9);
      p.rect(5, 8, 2, 72, n ? 0xffffff : 0xf68181);
      for (const y of [1, 79]) {
        p.rect(2, y, 8, 8, 0x3e3546);
        p.rect(3, y + 1, 6, 6, n ? 0xe83b3b : 0x9e4539);
      }
      p.outline();
    },
  };
}

/** Elevator doors set into the side wall (Nakatomato Plaza), mini scale. Frame 1 = open. */
function elevator(n: number): FrameDef {
  return {
    name: 'elevator_' + n,
    w: 8,
    h: 48,
    paint(p) {
      p.rect(0, 0, 8, 48, 0x9babb2);
      if (n) p.rect(1, 4, 6, 40, 0xfbff86);
      else {
        p.rect(1, 4, 6, 19, 0xc7dcd0);
        p.rect(1, 25, 6, 19, 0xc7dcd0);
      }
      p.rect(3, 1, 2, 2, n ? 0x5ac54f : 0xe83b3b);
      p.outline();
    },
  };
}

export const storyAccentFrames: FrameDef[] = [laser(0), laser(1), elevator(0), elevator(1)];

// ---------------------------------------------------------------------------------------------
// Bouncer (placeholder until painted): a big guy in a black suit and shades, 48x48, feet (24, 40)
// ---------------------------------------------------------------------------------------------

function bouncer(n: number): FrameDef {
  return {
    name: 'bouncer_walk_' + n,
    w: 64,
    h: 64,
    paint(p) {
      const bob = n % 2 ? -1 : 0;
      const step = [3, 0, -3, 0][n];
      // legs
      p.rect(23 + step, 44, 8, 12, 0x2e222f);
      p.rect(33 - step, 44, 8, 12, 0x2e222f);
      p.rect(22 + step, 54, 10, 3, INK);
      p.rect(32 - step, 54, 10, 3, INK);
      // wide torso and arms
      p.rect(16, 22 + bob, 32, 24, 0x2e222f);
      p.rect(12, 24 + bob, 6, 18, 0x2e222f);
      p.rect(46, 24 + bob, 6, 18, 0x2e222f);
      p.rect(12, 41 + bob, 6, 5, 0x9e4539);
      p.rect(46, 41 + bob, 6, 5, 0x9e4539);
      p.rect(29, 22 + bob, 6, 14, 0xffffff);
      p.rect(31, 24 + bob, 2, 10, 0xe83b3b);
      // head, shades, earpiece
      p.rect(24, 6 + bob, 16, 16, 0xcd683d);
      p.rect(24, 6 + bob, 16, 3, 0x2e222f);
      p.rect(24, 12 + bob, 16, 4, INK);
      p.rect(26, 13 + bob, 4, 1, 0x8ff8e2);
      p.rect(34, 13 + bob, 4, 1, 0x8ff8e2);
      p.rect(40, 14 + bob, 2, 6, 0x9babb2);
      p.outline();
    },
  };
}

/** Mini scale: the 64x64 painting sampled to 3/4 in a 48x48 cell, feet lifted from row 42 to row 40. */
export const bouncerFrames: FrameDef[] = [0, 1, 2, 3].map(n => shrinkFrame(bouncer(n), 0.75, 48, 48, -2));
