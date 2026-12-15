/**
 * Code-drawn arena sets (ART_BIBLE 6): a fogged far layer, a mid layer with props at the edges and the
 * crane rail at the top, and platform pieces painted at the exact platform rectangle by `kind`.
 * Shipped plates (`env/<envKey>/far.png`, `mid.png`) and platform sprites replace these by key.
 */
import { GAME_H, GAME_W } from '@/core/contracts';
import { C } from './colors';
import { INK, type Pix } from './pix';
import { hash } from './sprites';

export type ThemeId = 'rooftop' | 'jungle' | 'server' | 'temple' | 'wedding';

interface Surface {
  /** 2 px standing edge, the body, its shade and a detail colour. */
  edge: number;
  top: number;
  face: number;
  shade: number;
  detail: number;
}

export interface Theme {
  /** Sky bands, top to bottom. */
  sky: number[];
  far: (p: Pix) => void;
  mid: (p: Pix) => void;
  solid: Surface;
  thin: Surface;
  /** Slow ambient blinkers: x, y, size, colour, period ms. */
  lamps: { x: number; y: number; s: number; c: number; period: number }[];
  /** Drifting haze colour (slow parallax band). */
  haze: number;
}

/** Arena id / envKey to theme. Unknown arenas use the rooftop look. */
export function themeFor(envKey: string): ThemeId {
  if (envKey.includes('jungle') || envKey.includes('canopy')) return 'jungle';
  if (envKey.includes('server') || envKey.includes('lab')) return 'server';
  if (envKey.includes('temple') || envKey.includes('ruin')) return 'temple';
  if (envKey.includes('wedding') || envKey.includes('mansion') || envKey.includes('manor') || envKey.includes('ballroom')) return 'wedding';
  if (envKey.includes('nostromop') || envKey.includes('freighter')) return 'server';
  if (envKey.includes('incontinental') || envKey.includes('hotel')) return 'wedding';
  if (envKey.includes('thunderdump') || envKey.includes('scrap')) return 'temple';
  return 'rooftop';
}

// ---- helpers ------------------------------------------------------------------------

function skyBands(p: Pix, cols: number[], h = GAME_H): void {
  const band = Math.ceil(h / cols.length);
  cols.forEach((c, i) => p.rect(0, i * band, GAME_W, band + 1, c));
  // light dither between bands (allowed on backgrounds)
  for (let i = 1; i < cols.length; i++) {
    const y0 = i * band;
    for (let y = y0 - 3; y < y0 + 3; y++) for (let x = (y & 1); x < GAME_W; x += 2) p.set(x, y, y < y0 ? cols[i] : cols[i - 1]);
  }
}

/** Crane rail across the top (y 22-30), dim girder with a lattice. */
function rail(p: Pix, c: number, dark: number): void {
  p.rect(0, 22, GAME_W, 2, c).rect(0, 28, GAME_W, 2, c);
  for (let x = 0; x < GAME_W; x += 12) p.line(x, 24, x + 6, 27, dark).line(x + 6, 24, x + 12, 27, dark);
}

function windows(p: Pix, x: number, y: number, w: number, h: number, lit: number, dark: number, seed: number): void {
  for (let yy = y + 6; yy < y + h - 6; yy += 12) {
    for (let xx = x + 5; xx < x + w - 6; xx += 10) p.rect(xx, yy, 4, 5, hash(xx, yy, seed) > 0.8 ? lit : dark);
  }
}

// ---- rooftop: neon city at night ---------------------------------------------------------

const ROOFTOP: Theme = {
  sky: [C.u0, C.u0, C.u1, C.u1, C.p1],
  haze: C.u1,
  far: (p) => {
    skyBands(p, [0x2a2b4a, C.u0, 0x3d3e66, C.u1, 0x55467a]);
    p.disc(820, 70, 18, 0x8f8fb8).disc(814, 66, 17, 0x6f6f9f);
    for (let k = 0; k < 26; k++) {
      const w = 40 + Math.floor(hash(k, 1) * 60);
      const x = Math.floor(hash(k, 2) * GAME_W) - 30;
      const h = 120 + Math.floor(hash(k, 3) * 220);
      p.rect(x, GAME_H - h - 40, w, h + 40, k % 2 ? 0x34355a : 0x3a3a62);
      windows(p, x, GAME_H - h - 40, w, h, 0x5f5a80, 0x30315a, k);
    }
  },
  mid: (p) => {
    rail(p, C.g5, C.g1);
    // water tower (left) and spotlight rig (right), kept to the edges
    p.rect(36, 170, 70, 60, 0x4a3f5c).rect(36, 170, 70, 4, 0x5c5070).poly([[30, 170], [71, 146], [112, 170]], 0x41374f);
    for (const x of [42, 64, 86, 100]) p.rect(x, 230, 3, 130, 0x3a3150);
    p.line(42, 250, 100, 300, 0x3a3150, 2).line(100, 250, 42, 300, 0x3a3150, 2);
    p.rect(880, 120, 4, 250, 0x3a3150).rect(850, 110, 50, 18, 0x4a3f5c).disc(866, 118, 6, 0x8a7a6a);
    for (let y = 130; y < 360; y += 16) p.line(880, y, 900, y + 12, 0x3a3150);
    // dim neon signs: camera and clapper outlines
    p.rect(150, 200, 34, 22, 0x7a3a6a).rect(153, 203, 28, 16, 0x4a3f5c).disc(160, 196, 5, 0x7a3a6a).disc(176, 196, 5, 0x7a3a6a);
    p.rect(790, 230, 36, 26, 0x7a3a6a).rect(793, 236, 30, 17, 0x4a3f5c).line(790, 230, 826, 222, 0x7a3a6a, 3);
    // AC units on the far roof edges
    p.rect(860, 380, 60, 34, 0x4a3f5c).disc(890, 397, 11, 0x3a3150).ring(890, 397, 11, 2, 0x5c5070);
  },
  solid: { edge: C.g8, top: 0x7f708a, face: C.g5, shade: C.g1, detail: C.p0 },
  thin: { edge: C.u4, top: C.g6, face: C.u1, shade: C.u0, detail: C.u2 },
  lamps: [
    { x: 166, y: 190, s: 3, c: C.k6, period: 2600 }, { x: 808, y: 224, s: 3, c: C.k6, period: 3400 },
    { x: 868, y: 114, s: 3, c: C.o4, period: 1900 }, { x: 70, y: 146, s: 2, c: C.r5, period: 2200 },
  ],
};

// ---- jungle canopy -------------------------------------------------------------------------

const JUNGLE: Theme = {
  sky: [C.m1, C.m1, C.m2],
  haze: C.m2,
  far: (p) => {
    skyBands(p, [0x2c4440, C.m1, 0x3f5c55, 0x4a6a5c, 0x557560]);
    for (let k = 0; k < 40; k++) {
      const x = hash(k, 4) * GAME_W;
      const y = 140 + hash(k, 5) * 300;
      p.disc(x, y, 30 + hash(k, 6) * 40, k % 2 ? 0x3d5a50 : 0x44634f);
    }
  },
  mid: (p) => {
    rail(p, 0x5a5040, 0x3a3428);
    for (const x of [20, 70, 890, 930]) p.rect(x, 60, 22, 480, 0x3f3a2c).rect(x, 60, 4, 480, 0x4e4636);
    for (let k = 0; k < 10; k++) {
      const x = k < 5 ? 30 + k * 22 : 830 + (k - 5) * 22;
      const len = 80 + hash(k, 8) * 140;
      p.line(x, 40, x + 6, 40 + len, 0x3d5a40, 2);
      p.disc(x + 6, 40 + len, 4, 0x4a6a45);
    }
    p.rect(108, 300, 10, 14, 0x6a5a40).rect(842, 300, 10, 14, 0x6a5a40);
  },
  solid: { edge: C.n4, top: C.n1, face: C.b1, shade: C.b0, detail: C.o0 },
  thin: { edge: C.b4, top: C.b2, face: C.b1, shade: C.b0, detail: C.o0 },
  lamps: [
    { x: 112, y: 306, s: 3, c: C.o4, period: 3000 }, { x: 846, y: 306, s: 3, c: C.o4, period: 3600 },
    { x: 480, y: 70, s: 2, c: C.n3, period: 4200 },
  ],
};

// ---- server room ----------------------------------------------------------------------------

const SERVER: Theme = {
  sky: [C.u0, C.t0],
  haze: C.t0,
  far: (p) => {
    skyBands(p, [0x1f2b3d, 0x22324a, 0x243a4c, 0x26414f]);
    for (let x = 0; x < GAME_W; x += 64) {
      p.rect(x + 4, 60, 56, 440, 0x24364a).rect(x + 4, 60, 56, 2, 0x2e4658);
      for (let y = 72; y < 490; y += 14) p.rect(x + 10, y, 44, 8, 0x1e2d3e).rect(x + 12 + (hash(x, y) * 36 | 0), y + 3, 2, 2, hash(y, x) > 0.5 ? 0x2c7a76 : 0x2a4f66);
    }
  },
  mid: (p) => {
    rail(p, 0x3a5060, 0x24364a);
    p.rect(0, 80, 90, 300, 0x23394a).rect(870, 80, 90, 300, 0x23394a);
    p.rect(12, 110, 64, 40, 0x1a2a38).rect(16, 114, 56, 32, 0x245a5a).rect(884, 120, 64, 40, 0x1a2a38).rect(888, 124, 56, 32, 0x245a5a);
    for (let k = 0; k < 4; k++) p.line(0, 200 + k * 30, 90, 260 + k * 24, 0x2d3f52, 3).line(870, 260 + k * 24, 960, 200 + k * 30, 0x2d3f52, 3);
  },
  solid: { edge: C.t4, top: C.g7, face: C.u1, shade: C.u0, detail: C.t1 },
  thin: { edge: C.t4, top: C.t1, face: C.t0, shade: C.u0, detail: C.t2 },
  lamps: [
    { x: 30, y: 125, s: 2, c: C.t3, period: 1700 }, { x: 900, y: 135, s: 2, c: C.t3, period: 2300 },
    { x: 60, y: 140, s: 2, c: C.r5, period: 2900 }, { x: 930, y: 150, s: 2, c: C.n2, period: 3700 },
  ],
};

// ---- lost temple ------------------------------------------------------------------------------

const TEMPLE: Theme = {
  sky: [C.m1, C.m2, C.m2],
  haze: C.m2,
  far: (p) => {
    skyBands(p, [0x3b524c, 0x445e55, 0x4e6a5c, 0x587562, 0x5d7a66]);
    p.poly([[380, 330], [480, 190], [580, 330]], 0x4a6656);
    for (let y = 210; y < 330; y += 16) p.rect(480 - (y - 190) * 0.7, y, (y - 190) * 1.4, 2, 0x527060);
    for (let k = 0; k < 34; k++) {
      const x = hash(k, 14) * GAME_W;
      p.disc(x, 360 + hash(k, 15) * 160, 34 + hash(k, 16) * 30, k % 2 ? 0x41604f : 0x4b6b56);
    }
  },
  mid: (p) => {
    rail(p, 0x5a6050, 0x3c4438);
    for (const [x, h] of [[40, 240], [96, 160], [850, 200], [906, 260]] as const) {
      p.rect(x, GAME_H - h - 60, 30, h, 0x5e6a5a).rect(x, GAME_H - h - 60, 30, 6, 0x6d7866).rect(x - 4, GAME_H - h - 66, 38, 6, 0x6d7866);
      p.rect(x + 24, GAME_H - h - 60, 6, h, 0x4e5a4c);
    }
    for (let k = 0; k < 8; k++) p.line(20 + k * 14, 30, 26 + k * 13, 120 + hash(k, 3) * 120, 0x3f6045, 2);
    for (let k = 0; k < 8; k++) p.line(840 + k * 14, 30, 846 + k * 13, 120 + hash(k, 4) * 120, 0x3f6045, 2);
    p.rect(128, 250, 6, 22, 0x5a4a3a).rect(826, 250, 6, 22, 0x5a4a3a);
  },
  solid: { edge: C.m4, top: C.g4, face: C.g3, shade: C.g5, detail: C.m2 },
  thin: { edge: C.m4, top: C.g4, face: C.g5, shade: C.g1, detail: C.m2 },
  lamps: [
    { x: 131, y: 246, s: 3, c: C.r7, period: 1500 }, { x: 829, y: 246, s: 3, c: C.r7, period: 1800 },
  ],
};

// ---- wedding crashers ---------------------------------------------------------------------------

const WEDDING: Theme = {
  sky: [C.b0, C.k0],
  haze: C.k0,
  far: (p) => {
    skyBands(p, [0x4a2838, 0x522c40, 0x5a3246, 0x60374a]);
    for (let x = 60; x < GAME_W; x += 150) {
      p.rect(x, 90, 70, 250, 0x3e2a48).rect(x + 4, 94, 62, 242, 0x4a3a62);
      p.rect(x + 33, 94, 4, 242, 0x3e2a48).rect(x + 4, 200, 62, 4, 0x3e2a48);
      p.rect(x - 14, 80, 18, 280, 0x6a3048).rect(x + 66, 80, 18, 280, 0x6a3048);
    }
  },
  mid: (p) => {
    rail(p, 0x7a5a4a, 0x4a3030);
    p.poly([[0, 120], [60, 70], [120, 120], [110, 400], [10, 400]], 0x5a3a4a);
    p.poly([[840, 120], [900, 70], [960, 120], [950, 400], [850, 400]], 0x5a3a4a);
    p.rect(30, 330, 60, 70, 0x8a7a7a).rect(38, 300, 44, 30, 0x9a8a8a).rect(46, 278, 28, 22, 0xaa9a9a);
  },
  solid: { edge: C.k9, top: C.k8, face: C.b0, shade: C.p0, detail: C.k4 },
  thin: { edge: C.r8, top: C.b4, face: C.b2, shade: C.b1, detail: C.o4 },
  lamps: [
    { x: 60, y: 276, s: 2, c: C.o4, period: 2500 }, { x: 900, y: 90, s: 2, c: C.o4, period: 3100 },
  ],
};

export const THEMES: Record<ThemeId, Theme> = { rooftop: ROOFTOP, jungle: JUNGLE, server: SERVER, temple: TEMPLE, wedding: WEDDING };

// ---- platform pieces -------------------------------------------------------------------------------

/** Solid ground: 2 px light edge, ink line, top face, then a darker front face with a pattern. */
export function paintSolid(p: Pix, theme: ThemeId, s: Surface): void {
  const w = p.w;
  const h = p.h;
  p.rect(0, 0, w, h, s.face);
  p.rect(0, 0, w, 12, s.top).rect(0, 0, w, 2, s.edge);
  p.rect(0, 12, w, 2, s.shade);
  switch (theme) {
    case 'rooftop':
    case 'temple':
      for (let y = 16; y < h; y += 10) {
        const off = ((y / 10) | 0) % 2 ? 0 : 12;
        p.rect(0, y + 8, w, 1, s.shade);
        for (let x = off; x < w; x += 24) p.rect(x, y, 1, 8, s.shade);
      }
      if (theme === 'temple') for (let k = 0; k < w / 30; k++) p.rect(hash(k, w) * w, 14 + hash(w, k) * 20, 6, 2, s.detail);
      break;
    case 'server':
      for (let x = 0; x < w; x += 48) p.rect(x, 14, 1, h, s.shade);
      for (let y = 30; y < h; y += 28) p.rect(0, y, w, 1, s.shade);
      for (let x = 8; x < w; x += 48) p.rect(x, 20, 3, 2, s.detail);
      break;
    case 'jungle':
      for (let y = 16; y < h; y += 7) p.rect(0, y, w, 1, s.shade);
      for (let x = 4; x < w; x += 9) p.rect(x, 12, 2, 4 + ((x * 7) % 5), s.top);
      break;
    case 'wedding':
      for (let x = 0; x < w; x += 40) p.rect(x, 14, 2, h, s.detail);
      p.rect(0, 22, w, 2, s.detail);
      break;
  }
  // ink frame on the sides and under the top edge (solid obstacle: clear top face, darker front)
  p.rect(0, 0, 1, h, INK).rect(w - 1, 0, 1, h, INK).rect(0, 2, w, 1, INK);
}

/** Thin platform, `w` x 16: 2 light rows to stand on, then underside detail. */
export function paintThin(p: Pix, theme: ThemeId, s: Surface, variant: 'plain' | 'cracked' | 'moving'): void {
  const w = p.w;
  p.rect(0, 0, w, 2, s.edge).rect(0, 2, w, 4, s.top).rect(0, 6, w, 3, s.face).rect(0, 9, w, 1, s.shade);
  if (theme === 'rooftop' || theme === 'server') {
    for (let x = 4; x < w - 4; x += 10) p.line(x, 10, x + 5, 14, s.detail).line(x + 5, 10, x + 10, 14, s.detail);
    p.rect(2, 10, 2, 5, s.face).rect(w - 4, 10, 2, 5, s.face).rect(0, 14, w, 1, s.face);
  } else {
    for (let x = 6; x < w - 6; x += 16) p.rect(x, 10, 6, 3, s.face);
  }
  for (let x = 8; x < w; x += 24) p.rect(x, 3, 2, 2, s.detail);
  if (variant === 'cracked') {
    for (let k = 0; k < 4; k++) {
      const x = 10 + (k * (w - 20)) / 3;
      p.line(x, 2, x + 4, 8, INK).line(x + 4, 8, x + 1, 12, INK);
    }
  }
  if (variant === 'moving') {
    // hazard-free lift marking: chevrons on the side face
    for (let x = 6; x < w - 8; x += 12) p.line(x, 6, x + 3, 7, C.o4).line(x + 3, 7, x, 8, C.o4);
  }
  p.outline();
}
