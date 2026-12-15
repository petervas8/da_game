/**
 * Code-drawn arena sets (ART_BIBLE 6): a dim, cool, quiet field plate (960x460, drawn at y 80) and
 * a strip plate (960x80) per arena. Detail lives at the edges; the brick zone in the middle stays
 * flat and dark so balls and bricks pop. No ink outlines (decoration). Painted plates in
 * `public/assets/games/bridge-brawl/` or `public/assets/env/<stage>/` replace these automatically.
 *
 * Each arena also lists (in screen coordinates) 2-3 "slow life" lights (blinking lamp, neon flicker, chandelier twinkle)
 * that the scene toggles slowly.
 */
import type * as Phaser from 'phaser';
import type { ArenaId } from '../data/types';
import { buildCanvas, type Paint } from './pixel';

export interface LifeLight {
  x: number;
  y: number;
  w: number;
  h: number;
  color: number;
  /** Full on/off cycle in ms. */
  period: number;
  phase: number;
}

export interface ArenaLook {
  /** Ledge / surface colours for the strip (used by the scene for the cliff mass under the deck). */
  cliff: { top: number; face: number; dark: number };
  /** Field rail and frame colours. */
  rail: number;
  railLight: number;
  pit: number;
  /** Quiet panel behind the brick grid. */
  zone: number;
  zoneEdge: number;
  life: LifeLight[];
}

export const LOOKS: Record<ArenaId, ArenaLook> = {
  canyon: {
    cliff: { top: 0xe6904e, face: 0x9e4539, dark: 0x7a3045 },
    rail: 0x625565, railLight: 0x9babb2, pit: 0x18141f,
    zone: 0x2e222f, zoneEdge: 0x3e3546,
    life: [
      { x: 66, y: 199, w: 8, h: 3, color: 0xf9c22b, period: 3200, phase: 0 },
      { x: 886, y: 199, w: 8, h: 3, color: 0xf9c22b, period: 3200, phase: 1600 },
    ],
  },
  rooftop: {
    cliff: { top: 0xc7dcd0, face: 0x625565, dark: 0x3e3546 },
    rail: 0x625565, railLight: 0x9babb2, pit: 0x18141f,
    zone: 0x2e222f, zoneEdge: 0x3e3546,
    life: [
      { x: 54, y: 300, w: 30, h: 2, color: 0xc32454, period: 2600, phase: 0 },
      { x: 880, y: 340, w: 26, h: 2, color: 0x0b8a8f, period: 3400, phase: 900 },
      { x: 120, y: 200, w: 2, h: 2, color: 0xe83b3b, period: 1800, phase: 400 },
    ],
  },
  mansion: {
    cliff: { top: 0xffffff, face: 0x9babb2, dark: 0x7f708a },
    rail: 0x7a3045, railLight: 0xcd683d, pit: 0x18141f,
    zone: 0x2e222f, zoneEdge: 0x45293f,
    life: [
      { x: 72, y: 196, w: 2, h: 2, color: 0xfbb954, period: 2200, phase: 0 },
      { x: 868, y: 196, w: 2, h: 2, color: 0xfbb954, period: 2600, phase: 700 },
      { x: 108, y: 196, w: 2, h: 2, color: 0xfbb954, period: 3000, phase: 1300 },
    ],
  },
  nakatomato: {
    cliff: { top: 0xc7dcd0, face: 0x625565, dark: 0x3e3546 },
    rail: 0x625565, railLight: 0x9babb2, pit: 0x18141f,
    zone: 0x2e222f, zoneEdge: 0x3e3546,
    life: [
      { x: 60, y: 210, w: 28, h: 2, color: 0xe83b3b, period: 2400, phase: 0 },
      { x: 880, y: 250, w: 26, h: 2, color: 0xf9c22b, period: 3000, phase: 800 },
    ],
  },
  nostromop: {
    cliff: { top: 0xc7dcd0, face: 0x625565, dark: 0x3e3546 },
    rail: 0x3e3546, railLight: 0x8ff8e2, pit: 0x18141f,
    zone: 0x232432, zoneEdge: 0x3e4057,
    life: [
      { x: 70, y: 220, w: 6, h: 3, color: 0x8ff8e2, period: 1600, phase: 0 },
      { x: 884, y: 260, w: 6, h: 3, color: 0xf9c22b, period: 2200, phase: 700 },
    ],
  },
  volcano_lair: {
    cliff: { top: 0xe6904e, face: 0x7a3045, dark: 0x45293f },
    rail: 0x7a3045, railLight: 0xe6904e, pit: 0x18141f,
    zone: 0x2e1d2a, zoneEdge: 0x45293f,
    life: [
      { x: 60, y: 400, w: 40, h: 2, color: 0xe83b3b, period: 2000, phase: 0 },
      { x: 860, y: 400, w: 40, h: 2, color: 0xe6904e, period: 2600, phase: 900 },
    ],
  },
  thunderdump: {
    cliff: { top: 0xfbb954, face: 0xcd683d, dark: 0x7a3045 },
    rail: 0x625565, railLight: 0xfbb954, pit: 0x18141f,
    zone: 0x2e222f, zoneEdge: 0x45293f,
    life: [
      { x: 70, y: 230, w: 8, h: 3, color: 0xe83b3b, period: 1800, phase: 0 },
      { x: 880, y: 230, w: 8, h: 3, color: 0xf9c22b, period: 2800, phase: 500 },
    ],
  },
};

/** Tiny deterministic noise for decoration placement. */
function rnd(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Light dither between two colours over a band (allowed on backgrounds). */
function ditherBand(p: Paint, y0: number, h: number, a: number, b: number): void {
  p.rect(0, y0, p.w, h, a);
  for (let y = y0; y < y0 + h; y++) {
    const k = (y - y0) / h;
    for (let x = (y & 1); x < p.w; x += 2) {
      const lvl = ((x >> 1) + y) % 4;
      if (lvl < k * 4 - 1) p.px(x, y, b);
    }
  }
}

/** Mirror helper: paint a shape at x and at the mirrored x on the right side. */
function both(x: number, w: number, fn: (x: number) => void): void {
  fn(x);
  fn(960 - x - w);
}

// ---- field plates (960 x 460) ------------------------------------------------------------------

function fieldCanyon(p: Paint): void {
  // dusk sky, fogged mesas, then dark desert floor. Value range kept narrow.
  p.rect(0, 0, 960, 460, 0x323353);
  ditherBand(p, 120, 40, 0x323353, 0x3e3546);
  p.rect(0, 160, 960, 300, 0x3e3546);
  const r = rnd(7);
  // far mesas (flat tops), fogged toward the sky
  for (const [x, w, h] of [[0, 150, 70], [130, 90, 46], [700, 120, 54], [820, 140, 76], [300, 70, 30], [560, 80, 34]] as const) {
    p.rect(x, 190 - h, w, h, 0x3e3546);
    p.rect(x + 6, 190 - h - 6, w - 18, 6, 0x3e3546);
  }
  // ground bands
  p.rect(0, 190, 960, 270, 0x2e222f);
  ditherBand(p, 190, 16, 0x3e3546, 0x2e222f);
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(r() * 960);
    const y = 220 + Math.floor(r() * 220);
    if (x > 180 && x < 780) continue; // quiet behind the bricks
    p.rect(x, y, 6 + Math.floor(r() * 10), 1, 0x3e3546);
  }
  // watchtowers at the edges, with a lamp (slow life) and a faint beam
  both(48, 44, (x) => {
    p.rect(x + 4, 130, 36, 6, 0x45293f);
    p.rect(x + 8, 136, 2, 88, 0x45293f);
    p.rect(x + 34, 136, 2, 88, 0x45293f);
    for (let y = 150; y < 220; y += 22) p.rect(x + 8, y, 28, 2, 0x45293f);
    p.rect(x + 10, 114, 24, 16, 0x45293f);
    p.rect(x + 8, 110, 28, 4, 0x45293f);
  });
  // cacti
  for (const [x, h] of [[24, 30], [150, 22], [800, 26], [930, 34]] as const) {
    p.rect(x, 230 - h, 5, h, 0x374e4a);
    p.rect(x - 5, 230 - h + 8, 4, 2, 0x374e4a);
    p.rect(x - 5, 230 - h + 2, 2, 8, 0x374e4a);
    p.rect(x + 6, 230 - h + 12, 4, 2, 0x374e4a);
    p.rect(x + 8, 230 - h + 6, 2, 8, 0x374e4a);
  }
}

function fieldRooftop(p: Paint): void {
  p.rect(0, 0, 960, 460, 0x323353);
  ditherBand(p, 150, 40, 0x323353, 0x2e222f);
  p.rect(0, 190, 960, 270, 0x2e222f);
  const r = rnd(11);
  // far skyline, fogged: towers with sparse dim windows (quieter behind the bricks)
  let x = 0;
  while (x < 960) {
    const w = 40 + Math.floor(r() * 50);
    const h = 90 + Math.floor(r() * 120);
    const top = 300 - h;
    p.rect(x, top, w - 4, 300 - top, 0x3e3546);
    const quiet = x + w > 190 && x < 770;
    for (let wy = top + 8; wy < 290; wy += 10) {
      for (let wx = x + 5; wx < x + w - 10; wx += 8) {
        const v = r();
        if (quiet ? v < 0.95 : v < 0.72) continue;
        p.rect(wx, wy, 3, 4, v > 0.975 ? 0x6b3e75 : 0x484a77);
      }
    }
    x += w;
  }
  // near roofs at the edges: parapets, water towers
  p.rect(0, 300, 960, 160, 0x2e222f);
  both(0, 180, (x0) => p.rect(x0, 296, 180, 4, 0x45293f));
  both(40, 60, (x0) => {
    p.rect(x0 + 6, 196, 48, 60, 0x45293f);
    p.rect(x0 + 2, 190, 56, 8, 0x45293f);
    p.rect(x0 + 26, 178, 8, 12, 0x45293f);
    for (const lx of [x0 + 10, x0 + 46]) p.rect(lx, 256, 3, 40, 0x45293f);
    p.rect(x0 + 8, 276, 46, 2, 0x45293f);
    for (let y = 204; y < 252; y += 8) p.rect(x0 + 8, y, 44, 1, 0x3e3546);
  });
  // dim neon sign frames (the flickering tubes are slow-life lights)
  p.rect(50, 214, 38, 16, 0x18141f);
  p.rect(876, 254, 34, 16, 0x18141f);
  // antenna with a red light
  p.rect(120, 122, 2, 60, 0x45293f);
}

function fieldMansion(p: Paint): void {
  p.rect(0, 0, 960, 460, 0x45293f);
  // wallpaper stripes at the edges only (quiet behind the bricks)
  for (let x = 0; x < 960; x += 24) if (x < 180 || x > 780) p.rect(x, 0, 2, 330, 0x3e3546);
  // tall windows at the edges with night panes
  both(30, 110, (x) => {
    p.rect(x, 60, 110, 210, 0x2e222f);
    p.rect(x + 8, 70, 94, 192, 0x323353);
    p.rect(x + 54, 70, 2, 192, 0x2e222f);
    p.rect(x + 8, 160, 94, 2, 0x2e222f);
    for (let i = 0; i < 6; i++) p.rect(x + 14 + i * 14, 80 + ((i * 37) % 60), 1, 1, 0x484a77);
    // curtains
    p.rect(x - 6, 50, 14, 236, 0x6e2727);
    p.rect(x + 102, 50, 14, 236, 0x6e2727);
    p.rect(x - 6, 50, 122, 10, 0x7a3045);
    for (let y = 64; y < 280; y += 12) {
      p.rect(x - 2, y, 1, 8, 0x7a3045);
      p.rect(x + 108, y + 6, 1, 8, 0x7a3045);
    }
  });
  // chandeliers (silhouettes; the twinkles are slow-life lights)
  both(70, 60, (x) => {
    p.rect(x + 29, 0, 2, 120, 0x2e222f);
    p.rect(x, 126, 60, 4, 0x2e222f);
    p.rect(x + 10, 130, 40, 6, 0x2e222f);
    for (const cx of [x + 2, x + 20, x + 38, x + 56]) p.rect(cx, 118, 2, 8, 0x2e222f);
  });
  // wainscoting and floor
  p.rect(0, 330, 960, 4, 0x753c54);
  p.rect(0, 334, 960, 126, 0x2e222f);
  for (let x = 12; x < 960; x += 64) p.rect(x, 346, 48, 70, 0x3e3546);
  p.rect(0, 430, 960, 30, 0x18141f);
}

// ---- strip plates (960 x 80) --------------------------------------------------------------------

function stripCanyon(p: Paint): void {
  // warm dusk sky (brighter than the field, still under the heroes in value)
  p.rect(0, 0, 960, 80, 0x484a77);
  ditherBand(p, 18, 20, 0x484a77, 0x6b3e75);
  p.rect(0, 38, 960, 42, 0x6b3e75);
  ditherBand(p, 50, 14, 0x6b3e75, 0x753c54);
  // far mesas
  for (const [x, w, h] of [[20, 120, 26], [190, 80, 18], [320, 110, 22], [520, 90, 16], [660, 130, 24], [840, 110, 28]] as const) {
    p.rect(x, 62 - h, w, h + 18, 0x7a3045);
    p.rect(x + 8, 62 - h - 4, w - 20, 4, 0x7a3045);
    p.rect(x + 4, 62 - h + 2, w - 10, 1, 0x9e4539);
  }
  // canyon depth under the bridge
  p.rect(0, 64, 960, 16, 0x45293f);
  ditherBand(p, 64, 8, 0x753c54, 0x45293f);
  // dusk stars
  const r = rnd(3);
  for (let i = 0; i < 18; i++) p.px(Math.floor(r() * 960), Math.floor(r() * 16), 0x7f708a);
}

function stripRooftop(p: Paint): void {
  p.rect(0, 0, 960, 80, 0x2e222f);
  ditherBand(p, 0, 30, 0x323353, 0x2e222f);
  const r = rnd(5);
  let x = 0;
  while (x < 960) {
    const w = 26 + Math.floor(r() * 40);
    const top = 20 + Math.floor(r() * 36);
    p.rect(x, top, w - 3, 80 - top, 0x3e3546);
    for (let wy = top + 4; wy < 72; wy += 7) {
      for (let wx = x + 3; wx < x + w - 6; wx += 6) if (r() > 0.72) p.rect(wx, wy, 2, 3, r() > 0.85 ? 0x905ea9 : 0x484a77);
    }
    x += w;
  }
  // neon glow line over the street far below
  p.rect(0, 70, 960, 10, 0x2e222f);
  for (let gx = 0; gx < 960; gx += 3) if (((gx >> 2) & 3) === 0) p.px(gx, 74, 0x6b3e75);
}

function stripMansion(p: Paint): void {
  // balcony over the ballroom: wall with arches, chandelier glow below
  p.rect(0, 0, 960, 80, 0x45293f);
  for (let x = 0; x < 960; x += 80) {
    p.rect(x + 14, 8, 52, 56, 0x323353);
    p.rect(x + 18, 12, 44, 52, 0x484a77);
    p.rect(x + 39, 12, 2, 52, 0x323353);
    for (let i = 0; i < 22; i++) p.px(x + 18 + i, 12 - Math.floor(i / 6), 0x45293f);
    p.rect(x + 10, 6, 60, 2, 0x753c54);
  }
  p.rect(0, 0, 960, 6, 0x753c54);
  p.rect(0, 62, 960, 18, 0x2e222f);
  ditherBand(p, 62, 8, 0x45293f, 0x2e222f);
  for (let x = 40; x < 960; x += 160) {
    p.px(x, 72, 0xf9c22b);
    p.px(x + 3, 74, 0xfbb954);
    p.px(x - 3, 74, 0xfbb954);
  }
}

// ---- story maps (Update 2): quiet code-drawn stand-ins used only if the painted plates are missing --

interface StoryPalette {
  sky: number;
  far: number;
  ground: number;
  accent: number;
  seed: number;
}

const STORY: Record<'nakatomato' | 'nostromop' | 'volcano_lair' | 'thunderdump', StoryPalette> = {
  nakatomato: { sky: 0x323353, far: 0x3e3546, ground: 0x2e222f, accent: 0x484a77, seed: 21 },
  nostromop: { sky: 0x232432, far: 0x2e3140, ground: 0x1c1d2a, accent: 0x3e4057, seed: 23 },
  volcano_lair: { sky: 0x2e1d2a, far: 0x45293f, ground: 0x2a1822, accent: 0x7a3045, seed: 25 },
  thunderdump: { sky: 0x45293f, far: 0x5a3340, ground: 0x2e222f, accent: 0x7a3045, seed: 27 },
};

function fieldStory(p: Paint, pal: StoryPalette): void {
  p.rect(0, 0, 960, 460, pal.sky);
  ditherBand(p, 140, 40, pal.sky, pal.far);
  p.rect(0, 180, 960, 280, pal.ground);
  const r = rnd(pal.seed);
  // silhouettes only at the edges: the brick zone in the middle stays flat
  for (const edge of [0, 1]) {
    let x = edge ? 780 : 0;
    const end = edge ? 960 : 180;
    while (x < end) {
      const w = 20 + Math.floor(r() * 30);
      const h = 40 + Math.floor(r() * 110);
      p.rect(x, 190 - h, w - 3, h, pal.far);
      for (let wy = 190 - h + 6; wy < 184; wy += 12) if (r() > 0.5) p.rect(x + 4, wy, 3, 3, pal.accent);
      x += w;
    }
  }
}

function stripStory(p: Paint, pal: StoryPalette): void {
  p.rect(0, 0, 960, 80, pal.sky);
  ditherBand(p, 20, 30, pal.sky, pal.far);
  p.rect(0, 50, 960, 30, pal.far);
  const r = rnd(pal.seed + 1);
  for (let x = 0; x < 960; x += 36 + Math.floor(r() * 30)) {
    const h = 10 + Math.floor(r() * 26);
    p.rect(x, 62 - h, 28, h + 18, pal.ground);
  }
}

const storyField = (id: keyof typeof STORY) => (p: Paint) => fieldStory(p, STORY[id]);
const storyStrip = (id: keyof typeof STORY) => (p: Paint) => stripStory(p, STORY[id]);

const FIELD: Record<ArenaId, (p: Paint) => void> = {
  canyon: fieldCanyon, rooftop: fieldRooftop, mansion: fieldMansion,
  nakatomato: storyField('nakatomato'), nostromop: storyField('nostromop'),
  volcano_lair: storyField('volcano_lair'), thunderdump: storyField('thunderdump'),
};
const STRIP_BG: Record<ArenaId, (p: Paint) => void> = {
  canyon: stripCanyon, rooftop: stripRooftop, mansion: stripMansion,
  nakatomato: storyStrip('nakatomato'), nostromop: storyStrip('nostromop'),
  volcano_lair: storyStrip('volcano_lair'), thunderdump: storyStrip('thunderdump'),
};

/** Code-drawn field plate key (960x460). */
export function fieldPlate(scene: Phaser.Scene, a: ArenaId): string {
  return buildCanvas(scene, `bbc_field_${a}`, 960, 460, FIELD[a]);
}

/** Code-drawn strip plate key (960x80). */
export function stripPlate(scene: Phaser.Scene, a: ArenaId): string {
  return buildCanvas(scene, `bbc_strip_${a}`, 960, 80, STRIP_BG[a]);
}
