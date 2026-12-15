/**
 * Code-drawn backdrops (ART_BIBLE 6): dim, cool, quiet, no ink outlines. Only the side columns
 * (x 0..120 and 840..960) and thin top/bottom strips show around the 720x528 field. Detail goes to
 * the columns' edges; "slow life" lamps are separate objects the scene blinks (off with Reduced Motion).
 */
import type { ArenaId } from '../../data/arenas';
import { Pix } from './pix';

export interface Lamp {
  x: number;
  y: number;
  w: number;
  h: number;
  c: number;
  period: number;
}

interface BgLook {
  base: number;
  plate: number;
  seam: number;
  pipe: number;
  pipeLight: number;
  accent: number;
}

const BG: Record<ArenaId, BgLook> = {
  bunker: { base: 0x2e222f, plate: 0x3e3546, seam: 0x45293f, pipe: 0x694f62, pipeLight: 0x7f708a, accent: 0x6e2727 },
  server_farm: { base: 0x2e222f, plate: 0x323353, seam: 0x2e222f, pipe: 0x484a77, pipeLight: 0x4d65b4, accent: 0x0b5e65 },
  ice_station: { base: 0x323353, plate: 0x484a77, seam: 0x323353, pipe: 0x4d65b4, pipeLight: 0x9babb2, accent: 0x9babb2 },
  jungle_camp: { base: 0x313638, plate: 0x374e4a, seam: 0x313638, pipe: 0x4c3e24, pipeLight: 0x676633, accent: 0x547e64 },
  nakatomato: { base: 0x1f2a4a, plate: 0x2a3560, seam: 0x1f2a4a, pipe: 0x4d65b4, pipeLight: 0x8fd3ff, accent: 0xe83b3b },
  nostromop: { base: 0x2e222f, plate: 0x3e3546, seam: 0x2e222f, pipe: 0x7f708a, pipeLight: 0xf9c22b, accent: 0xf9c22b },
  thunderdump: { base: 0x3a2c28, plate: 0x4c3e24, seam: 0x2e222f, pipe: 0x694f62, pipeLight: 0xcd683d, accent: 0xcd683d },
  volcano_lair: { base: 0x2e1a1f, plate: 0x45293f, seam: 0x2e1a1f, pipe: 0x694f62, pipeLight: 0xf79617, accent: 0xe83b3b },
};

function column(p: Pix, x0: number, arena: ArenaId, mirror: boolean): void {
  const b = BG[arena];
  const W = 120;
  const X = (x: number) => (mirror ? x0 + W - 1 - x : x0 + x);
  const rect = (x: number, y: number, w: number, h: number, c: number) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) p.set(X(xx), yy, c);
  };
  // wall plates
  for (let y = 0; y < 540; y += 90) {
    rect(4, y + 4, W - 8, 84, b.plate);
    rect(4, y + 4, W - 8, 1, b.pipeLight);
    rect(4, y + 87, W - 8, 1, b.seam);
  }
  // a pipe run along the outer edge with a bend (mock-up), quiet values
  rect(10, 0, 6, 540, b.pipe);
  rect(10, 0, 1, 540, b.pipeLight);
  for (let y = 40; y < 540; y += 120) rect(8, y, 10, 4, b.seam);
  rect(10, 46, 60, 6, b.pipe);
  rect(10, 46, 60, 1, b.pipeLight);
  rect(64, 46, 6, 40, b.pipe);
  // vent at the bottom
  rect(30, 496, 60, 30, b.seam);
  for (let y = 500; y < 524; y += 4) rect(32, y, 56, 2, b.plate);
  switch (arena) {
    case 'bunker':
      // sandbags at the floor line
      for (let i = 0; i < 4; i++) {
        p.ellipse(X(24 + i * 22), 484, 12, 6, 0x4c3e24);
        p.ellipse(X(24 + i * 22), 482, 11, 4, 0x676633);
      }
      break;
    case 'server_farm':
      // rack fronts with LED slots
      for (let y = 100; y < 470; y += 24) rect(26, y, 72, 18, b.seam);
      break;
    case 'ice_station':
      // snow drift on the bottom, frosted window
      for (let x = 0; x < W; x++) {
        const h = 10 + Math.round(Math.sin(x * 0.08) * 5);
        rect(x, 540 - h - 40, 1, h, 0x7f708a);
      }
      rect(34, 120, 52, 40, 0x323353);
      rect(36, 122, 48, 36, 0x4d65b4);
      rect(36, 122, 48, 6, 0x9babb2);
      break;
    case 'jungle_camp':
      // leaf silhouettes on the edge
      for (let i = 0; i < 9; i++) {
        const y = 70 + i * 50;
        p.ellipse(X(14 + (i % 3) * 6), y, 14, 6, 0x374e4a);
        p.ellipse(X(14 + (i % 3) * 6), y - 1, 12, 4, b.accent);
      }
      break;
  }
}

export function paintBackdrop(arena: ArenaId): (p: Pix) => void {
  return (p) => {
    const b = BG[arena];
    p.rect(0, 0, 960, 540, b.base);
    column(p, 0, arena, false);
    column(p, 840, arena, true);
  };
}

/** Blinking lamps per arena (slow, dim, not gameplay). */
export const LAMPS: Record<ArenaId, Lamp[]> = {
  bunker: [
    { x: 46, y: 18, w: 28, h: 6, c: 0xe83b3b, period: 2400 },
    { x: 886, y: 18, w: 28, h: 6, c: 0xe83b3b, period: 2400 },
  ],
  server_farm: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({
    x: i % 2 ? 900 + (i % 3) * 10 : 40 + (i % 3) * 10, y: 104 + i * 44, w: 3, h: 2, c: i % 3 ? 0x30e1b9 : 0x8fd3ff, period: 900 + i * 230,
  })),
  ice_station: [
    { x: 46, y: 18, w: 28, h: 6, c: 0xf79617, period: 3200 },
    { x: 886, y: 18, w: 28, h: 6, c: 0xf79617, period: 3200 },
  ],
  jungle_camp: [
    { x: 46, y: 18, w: 28, h: 6, c: 0xfbff86, period: 2800 },
    { x: 886, y: 18, w: 28, h: 6, c: 0xfbff86, period: 2800 },
  ],  nakatomato: [
    { x: 46, y: 18, w: 28, h: 6, c: 0xe83b3b, period: 2000 },
    { x: 886, y: 18, w: 28, h: 6, c: 0x30e1b9, period: 2600 },
  ],
  nostromop: [
    { x: 46, y: 18, w: 28, h: 6, c: 0xf9c22b, period: 1600 },
    { x: 886, y: 18, w: 28, h: 6, c: 0xe83b3b, period: 1600 },
  ],
  thunderdump: [
    { x: 46, y: 18, w: 28, h: 6, c: 0xf79617, period: 2200 },
    { x: 886, y: 18, w: 28, h: 6, c: 0xf79617, period: 2800 },
  ],
  volcano_lair: [
    { x: 46, y: 18, w: 28, h: 6, c: 0xf79617, period: 1800 },
    { x: 886, y: 18, w: 28, h: 6, c: 0xe83b3b, period: 2400 },
  ],
};
