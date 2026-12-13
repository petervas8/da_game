/**
 * Code-drawn pixel art for Maze Mayhem (optional-asset pattern: a shipped file with the same key
 * wins, see assets.ts). Palette colours only, 1 px ink outline on gameplay objects, light from the
 * top left. Art is drawn facing right or up and turned with `Buf.rot` for the other directions.
 */
import type * as Phaser from 'phaser';
import { PLAYER_COLORS, PLAYER_COLORS_DARK, PLAYER_SHAPES } from '@/core/contracts';
import type { Dir, MazeTheme } from '../../sim/types';
import { Buf, bufTexture, INK, mix } from './buf';
import { THEME_ART } from './themes';

const T = 48;

/** ASCII sprite: any char in `pal` is painted, others are empty. */
function ascii(b: Buf, rows: readonly string[], pal: Record<string, number>, ox: number, oy: number): void {
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const col = pal[ch];
    if (col !== undefined) b.px(ox + x, oy + y, col);
  }));
}

const GLYPH: Record<string, readonly string[]> = {
  P: ['###', '#.#', '###', '#..', '#..'],
  R: ['###', '#.#', '##.', '#.#', '#.#'],
  O: ['###', '#.#', '#.#', '#.#', '###'],
  S: ['###', '#..', '###', '..#', '###'],
};

// ---------------------------------------------------------------------------------------------
// Boot prints
// ---------------------------------------------------------------------------------------------

/** Per-player floor pattern. Colour is never the only signal (ART_BIBLE 7). */
function pattern(b: Buf, p: number, x0: number, y0: number, size: number, col: number): void {
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let on = false;
      if (p === 0) on = (x + y) % 8 < 2; // diagonal stripes
      else if (p === 1) on = x % 6 === 2 && y % 6 === 2; // dots
      else if (p === 2) on = y % 7 < 1; // horizontal bars
      else on = (Math.floor(x / 4) + Math.floor(y / 4)) % 2 === 0 && x % 4 !== 3 && y % 4 !== 3; // checker
      if (on) b.px(x0 + x, y0 + y, col, 58);
    }
  }
}

export function ensureStamp(scene: Phaser.Scene, p: number, vertical: boolean): string {
  const key = `mm_stamp_p${p + 1}_${vertical ? 'v' : 'h'}`;
  return bufTexture(scene, key, T, T, (b) => {
    const col = PLAYER_COLORS[p];
    const dark = PLAYER_COLORS_DARK[p];
    // Leave the floor visible through a light pattern. Solid soles carry the colour.
    b.rect(3, 3, 42, 42, col, 28);
    pattern(b, p, 3, 3, 42, dark);
    const prints = new Buf(32, 32);
    for (const [x, y] of [[11, 9], [22, 23]]) {
      prints.ellipse(x, y, 6, 5, col);
      prints.rect(x - 6, y - 4, 4, 8, col);
      prints.rect(x - 11, y - 3, 3, 6, col);
      prints.rect(x - 5, y + 3, 8, 1, dark);
      prints.rect(x - 3, y - 4, 6, 1, 0xffffff);
      prints.shape(PLAYER_SHAPES[p], x, y, 2, 0xffffff, false);
    }
    prints.outline(dark);
    b.blit(vertical ? prints.rot(1) : prints, 8, 8);
  });
}

// ---------------------------------------------------------------------------------------------
// Pickups and props
// ---------------------------------------------------------------------------------------------

export function ensureProps(scene: Phaser.Scene): void {
  bufTexture(scene, 'mm_pickup_box', T, T, (b) => {
    b.rect(8, 16, 32, 8, 0xfbb954); // top face
    b.rect(8, 24, 32, 16, 0xe6904e); // front
    b.rect(8, 24, 32, 2, 0xcd683d);
    b.rect(8, 16, 32, 2, 0xfdcbb0);
    b.rect(8, 16, 2, 24, 0xfdcbb0);
    b.rect(38, 24, 2, 16, 0xcd683d);
    b.rect(21, 16, 6, 8, 0xfdcbb0); // tape
    b.rect(21, 24, 6, 5, 0xfdcbb0);
    b.rect(14, 31, 8, 3, INK); // eye slits (it hides a hero)
    b.rect(26, 31, 8, 3, INK);
    b.px(17, 32, 0xffffff);
    b.px(29, 32, 0xffffff);
    b.rect(8, 38, 32, 2, 0xcd683d);
    b.rect(12, 19, 9, 1, 0xe6904e);
    b.rect(27, 19, 10, 1, 0xe6904e);
    b.outline(INK);
  });
  bufTexture(scene, 'mm_pickup_horn', T, T, (b) => {
    b.rect(14, 22, 14, 20, 0xe83b3b);
    b.rect(14, 22, 3, 20, 0xf57d4a);
    b.rect(14, 29, 14, 5, 0xffffff);
    b.rect(24, 22, 4, 20, 0xae2334);
    b.rect(15, 24, 2, 15, 0xfdcbb0);
    b.rect(14, 40, 14, 2, 0x9babb2);
    b.rect(17, 16, 8, 6, 0x9babb2); // nozzle
    b.rect(17, 16, 3, 6, 0xc7dcd0);
    // bell
    for (let x = 0; x < 14; x++) {
      const half = 2 + Math.floor(x * 0.55);
      b.rect(26 + x, 18 - half, 1, half * 2 + 1, x < 2 ? 0xf79617 : 0xf9c22b);
    }
    b.rect(39, 11, 2, 15, 0xfbff86);
    b.outline(INK);
    // sound lines
    b.rect(43, 14, 3, 1, 0xffffff);
    b.rect(44, 18, 3, 1, 0xffffff);
    b.rect(43, 22, 3, 1, 0xffffff);
  });
  bufTexture(scene, 'mm_pickup_glow', 44, 18, (b) => {
    b.ellipse(22, 9, 21, 8, 0xfbff86, 90);
    b.ellipse(22, 9, 16, 5.5, 0xfbff86, 120);
  });
  bufTexture(scene, 'mm_horn_carried', 16, 16, (b) => {
    b.rect(2, 7, 5, 7, 0xe83b3b);
    b.rect(2, 10, 5, 2, 0xffffff);
    for (let x = 0; x < 6; x++) b.rect(7 + x, 8 - Math.floor(x / 2), 1, 2 + Math.floor(x / 2) * 2, 0xf9c22b);
    b.outline(INK);
  });
  (['jungle', 'ruins', 'snow'] as const).forEach((th) => {
    for (const full of [true, false]) ensureCart(scene, th, full);
    ensureCrate(scene, th);
  });
  bufTexture(scene, 'mm_donut', 9, 9, (b) => {
    b.ellipse(4.5, 4.5, 4, 4, 0xf79617);
    b.ellipse(4.5, 4.5, 3, 3, 0xed8099);
    b.px(3, 2, 0xffffff);
    b.px(6, 5, 0xfbff86);
    b.outline(INK);
  });
  bufTexture(scene, 'mm_dust', 16, 12, (b) => {
    b.ellipse(8, 6, 7, 4, 0xc7dcd0, 200);
    b.ellipse(8, 6, 4, 2.5, 0xffffff, 200);
  });
  bufTexture(scene, 'mm_crate_x', 16, 16, (b) => {
    for (let i = 0; i < 12; i++) {
      b.rect(2 + i, 2 + i, 3, 2, 0xe83b3b);
      b.rect(13 - i, 2 + i, 3, 2, 0xe83b3b);
    }
    b.outline(INK);
  });
}

function ensureCart(scene: Phaser.Scene, theme: MazeTheme, full: boolean): void {
  const tint = THEME_ART[theme].cartTint;
  bufTexture(scene, `mm_cart_${full ? 'full' : 'empty'}_${theme}`, T, T, (b) => {
    const a1 = full ? tint : 0x9babb2;
    const a2 = full ? 0xffffff : 0xc7dcd0;
    for (let x = 4; x < 44; x++) {
      const stripe = Math.floor((x - 4) / 5) % 2 === 0 ? a1 : a2;
      b.rect(x, 6, 1, 11, stripe);
      b.px(x, 17 + (Math.floor((x - 4) / 5) % 2), stripe);
    }
    b.rect(4, 6, 40, 2, full ? 0xfdcbb0 : 0xc7dcd0);
    b.rect(6, 18, 2, 12, 0x625565); // poles
    b.rect(40, 18, 2, 12, 0x625565);
    b.rect(6, 28, 36, 13, full ? 0x9e4539 : 0x625565); // counter
    b.rect(6, 28, 36, 2, full ? 0xcd683d : 0x7f708a);
    b.rect(6, 37, 36, 4, full ? 0x7a3045 : 0x3e3546);
    b.rect(10, 31, 28, 3, full ? 0xfdcbb0 : 0x9babb2); // sign strip
    if (full) {
      for (let i = 0; i < 4; i++) {
        b.ellipse(11 + i * 8, 24.5, 3.5, 3, 0xf79617);
        b.ellipse(11 + i * 8, 24, 2.5, 2, 0xed8099);
        b.px(10 + i * 8, 23, 0xffffff);
      }
    } else b.rect(8, 25, 32, 3, 0x3e3546);
    b.ellipse(12, 43, 4, 4, 0x3e3546);
    b.ellipse(36, 43, 4, 4, 0x3e3546);
    b.px(11, 42, 0x9babb2);
    b.px(35, 42, 0x9babb2);
    b.outline(INK);
  });
}

function ensureCrate(scene: Phaser.Scene, theme: MazeTheme): void {
  bufTexture(scene, `mm_crate_${theme}`, T, T, (b) => {
    b.rect(3, 3, 42, 14, 0xe6904e); // lid (light top face)
    b.rect(3, 3, 42, 2, 0xfdcbb0);
    b.rect(3, 3, 2, 14, 0xfdcbb0);
    b.rect(3, 15, 42, 2, 0xcd683d);
    b.rect(3, 17, 42, 28, 0x9e4539); // front, darker
    b.rect(3, 17, 42, 2, 0x7a3045);
    for (const y of [24, 31, 38]) b.rect(3, y, 42, 1, 0x7a3045);
    for (let i = 0; i < 24; i++) {
      b.px(6 + i, 19 + i, 0xcd683d);
      b.px(41 - i, 19 + i, 0xcd683d);
    }
    for (const [x, y] of [[3, 17], [38, 17], [3, 38], [38, 38]]) b.rect(x, y, 7, 7, 0x9babb2);
    for (const [x, y] of [[4, 18], [39, 18], [4, 39], [39, 39]]) b.rect(x, y, 5, 5, 0xc7dcd0);
    // PROPS stencil
    b.rect(11, 24, 26, 9, 0x7a3045);
    'PROPS'.split('').forEach((ch, i) => ascii(b, GLYPH[ch] ?? GLYPH.P, { '#': 0xfdcbb0 }, 13 + i * 5, 26));
    b.outline(INK);
  });
}

// ---------------------------------------------------------------------------------------------
// Gate and pen doors
// ---------------------------------------------------------------------------------------------

export const GATE_FRAMES = 5;

const TURNS: Record<Dir, number> = { up: 0, right: 1, down: 2, left: 3 };

export function gateKey(theme: MazeTheme, dir: Dir, frame: number): string {
  return `mm_gate_${theme}_${dir}_${frame}`;
}

export function ensureGate(scene: Phaser.Scene, theme: MazeTheme, dir: Dir): void {
  const th = THEME_ART[theme];
  for (let f = 0; f < GATE_FRAMES; f++) {
    bufTexture(scene, gateKey(theme, dir, f), T, T, (out) => {
      const b = new Buf(T, T);
      b.rect(0, 0, T, T, th.wallTop);
      b.rect(0, 0, T, 2, th.wallLight);
      b.rect(0, 0, 2, T, th.wallLight);
      b.rect(T - 3, 0, 3, T, th.wallFront);
      // portal
      const open = f / (GATE_FRAMES - 1);
      b.rect(9, 9, 30, 39, INK);
      if (open > 0) {
        b.rect(10, 10, 28, 38, mix(0x3e3546, 0xfbff86, Math.min(1, open * 1.2)));
        b.rect(14, 18, 20, 30, mix(0x3e3546, 0xffffff, open * 0.9));
      } else b.rect(10, 10, 28, 38, 0x3e3546);
      // bars lift out of the way as it opens
      const barBottom = Math.round(10 + 38 * (1 - open));
      for (const x of [12, 18, 24, 30, 36]) if (barBottom > 12) b.rect(x - 1, 10, 3, barBottom - 10, 0x9babb2);
      if (barBottom > 20) {
        b.rect(10, 18, 28, 2, 0x625565);
        if (barBottom > 34) b.rect(10, 32, 28, 2, 0x625565);
      }
      // hazard lintel + lamp
      for (let x = 0; x < T - 3; x++) {
        const on = (x + 100) % 8 < 4;
        b.rect(x, 3, 1, 4, on ? 0xf9c22b : INK);
      }
      b.ellipse(24, 6, 3, 3, f >= GATE_FRAMES - 1 ? 0x1ebc73 : f > 0 ? 0xf79617 : 0xe83b3b);
      b.px(23, 5, 0xffffff);
      b.rect(0, 0, T, 1, INK);
      b.rect(0, 0, 1, T, INK);
      b.rect(T - 1, 0, 1, T, INK);
      out.blit(b.rot(TURNS[dir]), 0, 0);
      if (f === 0) {
        // Keep the padlock upright on all four sides.
        out.ellipse(24, 21, 7, 7, INK).ellipse(24, 21, 6, 6, 0xc7dcd0).ellipse(24, 21, 4, 4, INK);
        out.rect(14, 21, 20, 16, INK).rect(15, 22, 18, 14, 0xf79617);
        out.rect(15, 22, 18, 11, 0xf9c22b).rect(15, 22, 18, 2, 0xfbff86);
        out.ellipse(24, 28, 3, 3, INK).rect(23, 28, 2, 5, INK);
      }
    });
  }
}

export function doorKey(dir: Dir): string {
  return `mm_pendoor_${dir}`;
}

/** Pen gate on the mouth side of a pen: hazard-striped bars. Drawn facing right, turned per side. */
export function ensurePenDoors(scene: Phaser.Scene): void {
  (['right', 'down', 'left', 'up'] as const).forEach((dir) => {
    bufTexture(scene, doorKey(dir), T, T, (out) => {
      const b = new Buf(T, T);
      b.rect(40, 4, 6, 40, 0x3e3546);
      for (const y of [6, 14, 22, 30, 38]) b.rect(38, y, 9, 3, 0x9babb2);
      for (let y = 4; y < 44; y++) b.px(43, y, (y % 8 < 4) ? 0xf9c22b : INK);
      b.rect(40, 4, 1, 40, 0xe83b3b);
      b.outline(INK);
      out.blit(b.rot(({ right: 0, down: 1, left: 2, up: 3 })[dir]), 0, 0);
    });
  });
}

export function arrowKey(dir: Dir): string {
  return `mm_exit_arrow_${dir}`;
}

export function ensureArrows(scene: Phaser.Scene): void {
  (['up', 'right', 'down', 'left'] as const).forEach((dir) => {
    bufTexture(scene, arrowKey(dir), 24, 24, (out) => {
      const b = new Buf(24, 24);
      b.rect(9, 12, 6, 10, 0xfbff86);
      for (let i = 0; i < 10; i++) b.rect(11 - i, 3 + i, (i + 1) * 2, 1, 0xfbff86);
      b.rect(9, 12, 2, 10, 0xffffff);
      b.outline(INK);
      out.blit(b.rot(TURNS[dir]), 0, 0);
    });
  });
}

// ---------------------------------------------------------------------------------------------
// Chasers: clear hazards. Sharp shapes, red + yellow accents, told apart by silhouette.
// ---------------------------------------------------------------------------------------------

export const CHASER_W = 48;
export const CHASER_H = 56;

function bulldog(frame: number): Buf {
  const b = new Buf(CHASER_W, CHASER_H);
  const lift = frame === 1 ? 2 : 0;
  b.rect(15, 44 - lift, 8, 9, 0x3e3546); // legs
  b.rect(25, 44 - (frame === 1 ? 0 : 2), 8, 9, 0x3e3546);
  b.rect(13, 52 - lift, 11, 3, INK);
  b.rect(25, 52 - (frame === 1 ? 0 : 2), 11, 3, INK);
  b.rect(11, 22, 26, 24, 0x484a77); // torso: dark uniform, stocky
  b.rect(11, 22, 4, 24, 0x4d65b4);
  b.rect(11, 41, 26, 3, 0xf9c22b); // belt
  b.rect(22, 41, 4, 3, 0xfbff86);
  b.rect(30, 26, 5, 5, 0xf9c22b); // badge
  b.rect(11, 29, 26, 3, 0xe83b3b); // red armband stripe
  b.rect(8, 26, 5, 14, 0x484a77); // back arm
  b.rect(34, 27, 11, 5, 0x484a77); // front arm with flashlight
  b.rect(43, 25, 4, 9, 0xfbff86);
  b.rect(44, 27, 3, 5, 0xffffff);
  b.rect(12, 9, 24, 15, 0xe6904e); // head, wide jaw
  b.rect(10, 17, 28, 7, 0xe6904e);
  b.rect(12, 9, 3, 13, 0xfbb954);
  b.rect(10, 22, 28, 2, 0xcd683d);
  b.rect(15, 23, 4, 4, 0xffffff); // bared teeth
  b.rect(29, 23, 4, 4, 0xffffff);
  b.rect(26, 13, 6, 4, 0xffffff); // angry eye
  b.rect(28, 14, 3, 3, INK);
  b.rect(24, 11, 10, 2, INK); // brow
  b.rect(34, 17, 4, 4, 0x7a3045); // nose
  b.rect(9, 3, 28, 8, 0x2e222f); // cap
  b.rect(9, 8, 28, 3, 0xf9c22b);
  b.rect(30, 9, 12, 3, 0x2e222f); // brim
  b.rect(18, 4, 6, 4, 0xf9c22b); // star
  b.rect(12, 2, 22, 2, 0x484a77).rect(15, 1, 16, 1, 0x7f708a);
  b.rect(13, 33, 22, 2, 0x323353).rect(12, 38, 24, 3, 0x323353);
  b.rect(9, 34, 7, 7, 0xcd683d).rect(9, 35, 7, 4, 0xfbb954);
  b.rect(18, 19, 17, 5, 0xfdcbb0).rect(21, 22, 14, 2, 0x7a3045);
  b.rect(31, 17, 7, 4, 0x2e222f).rect(31, 17, 3, 1, 0x7f708a);
  b.rect(30, 30, 4, 4, 0xf9c22b).rect(31, 31, 2, 2, 0xfbff86);
  b.outline(INK);
  return b;
}

function ambusher(frame: number): Buf {
  const b = new Buf(CHASER_W, CHASER_H);
  const lift = frame === 1 ? 3 : 0;
  b.rect(18, 42 - lift, 5, 12, 0x2e222f); // thin legs
  b.rect(26, 42 - (frame === 1 ? 0 : 3), 5, 12, 0x2e222f);
  b.rect(16, 52 - lift, 8, 3, INK);
  b.rect(26, 52 - (frame === 1 ? 0 : 3), 8, 3, INK);
  b.rect(15, 18, 19, 28, 0x625565); // long coat, narrow
  b.rect(15, 18, 3, 28, 0x7f708a);
  b.rect(15, 42, 19, 4, 0x3e3546);
  b.rect(23, 20, 2, 24, 0x3e3546);
  b.rect(12, 16, 25, 4, 0x3e3546); // collar up
  b.rect(30, 12, 7, 8, 0x3e3546);
  b.rect(18, 15, 12, 3, 0xe83b3b); // scarf
  b.rect(30, 17, 8, 3, 0xe83b3b);
  b.rect(17, 5, 15, 12, 0xfdcbb0); // head
  b.rect(17, 5, 3, 12, 0xffffff);
  b.rect(19, 10, 14, 4, INK); // shades
  b.rect(20, 11, 3, 1, 0x8fd3ff);
  b.rect(27, 11, 3, 1, 0x8fd3ff);
  b.rect(30, 15, 4, 2, 0x7a3045);
  b.rect(11, 3, 26, 3, 0x2e222f); // fedora brim
  b.rect(17, 1, 15, 4, 0x3e3546);
  b.rect(17, 2, 15, 2, 0xe83b3b);
  b.rect(15, 19, 20, 4, 0xae2334).rect(16, 19, 17, 2, 0xe83b3b);
  for (let i = 0; i < 10; i++) {
    b.rect(12 - i, 19 + Math.floor(i / 3) - frame * 2, 2, 4, 0xe83b3b);
    b.rect(12 + i, 24 + i, 6, 5, 0x3e3546);
    b.rect(13 + i, 24 + i, 4, 3, 0x7f708a);
    b.rect(31 + Math.floor(i / 2), 24 + i, 5, 4, 0x3e3546);
  }
  b.rect(22, 33, 8, 6, 0x2e222f).rect(34, 30, 7, 6, 0x2e222f);
  b.rect(15, 37, 19, 3, 0x2e222f).rect(27, 37, 5, 3, 0xf9c22b);
  b.outline(INK);
  return b;
}

function drone(frame: number, lock: boolean): Buf {
  const b = new Buf(CHASER_W, CHASER_H);
  const cx = 24;
  const cy = 30;
  b.ellipse(cx, cy, 13, 9, 0x7f708a); // body
  b.ellipse(cx, cy - 2, 12, 6, 0x9babb2);
  b.rect(cx - 13, cy + 2, 26, 2, 0x625565);
  b.rect(cx - 12, cy - 4, 24, 2, 0xf9c22b); // hazard stripe
  for (let x = cx - 12; x < cx + 12; x += 6) b.rect(x, cy - 4, 3, 2, INK);
  b.ellipse(cx, cy + 1, 7, 7, lock ? 0xffffff : INK); // big lens
  b.ellipse(cx, cy + 1, 6, 6, lock ? 0xf57d4a : 0xe83b3b);
  b.ellipse(cx, cy + 1, 3, 3, lock ? 0xffffff : 0xae2334);
  b.px(cx - 3, cy - 2, 0xffffff);
  b.rect(cx - 21, cy - 7, 9, 2, 0x625565); // arms
  b.rect(cx + 12, cy - 7, 9, 2, 0x625565);
  b.rect(cx - 9, cy + 8, 3, 3, 0x625565); // skids
  b.rect(cx + 6, cy + 8, 3, 3, 0x625565);
  b.outline(INK);
  // blurred rotors (frame toggles their shape)
  const rw = frame === 0 ? 7 : 5;
  const rh = frame === 0 ? 2 : 3;
  b.ellipse(cx - 17, cy - 9, rw, rh, 0xc7dcd0, 190);
  b.ellipse(cx + 17, cy - 9, rw, rh, 0xc7dcd0, 190);
  return b;
}

export function ensureChasers(scene: Phaser.Scene): void {
  for (let f = 0; f < 2; f++) {
    bufTexture(scene, `mm_bulldog_${f}`, CHASER_W, CHASER_H, (o) => o.blit(bulldog(f), 0, 0));
    bufTexture(scene, `mm_ambusher_${f}`, CHASER_W, CHASER_H, (o) => o.blit(ambusher(f), 0, 0));
    bufTexture(scene, `mm_hawk_${f}`, CHASER_W, CHASER_H, (o) => o.blit(drone(f, false), 0, 0));
    bufTexture(scene, `mm_hawk_lock_${f}`, CHASER_W, CHASER_H, (o) => o.blit(drone(f, true), 0, 0));
  }
  bufTexture(scene, 'mm_shadow', 34, 12, (b) => b.ellipse(17, 6, 16, 5, INK, 100));
  // red + yellow dashed danger ring under a chaser
  bufTexture(scene, 'mm_danger_ring', 46, 20, (b) => {
    for (let a = 0; a < 64; a++) {
      const ang = (a / 64) * Math.PI * 2;
      const x = Math.round(22.5 + Math.cos(ang) * 21);
      const y = Math.round(9.5 + Math.sin(ang) * 8);
      const col = Math.floor(a / 4) % 2 === 0 ? 0xe83b3b : 0xf9c22b;
      b.px(x, y, col);
      b.px(x + 1, y, col);
    }
  });
  bufTexture(scene, 'mm_calm_ring', 46, 20, (b) => {
    for (let a = 0; a < 64; a++) {
      const ang = (a / 64) * Math.PI * 2;
      if (Math.floor(a / 4) % 2 === 0) b.px(Math.round(22.5 + Math.cos(ang) * 21), Math.round(9.5 + Math.sin(ang) * 8), 0x9babb2);
    }
  });
  // facing chevron on the floor, one per direction
  const chev = ['##......', '.###....', '..###...', '...###..', '....###.', '.....###', '....###.', '...###..', '..###...', '.###....', '##......'];
  (['right', 'down', 'left', 'up'] as const).forEach((dir) => {
    bufTexture(scene, `mm_chev_${dir}`, 16, 16, (o) => {
      const b = new Buf(16, 16);
      ascii(b, chev, { '#': 0xe83b3b }, 3, 2);
      for (let i = 0; i < 6; i++) b.px(3 + i + 1, 2 + i + 1, 0xf9c22b);
      b.outline(INK);
      o.blit(b.rot(({ right: 0, down: 1, left: 2, up: 3 })[dir]), 0, 0);
    });
  });
}

// ---------------------------------------------------------------------------------------------
// Markers over chasers, tool icons, bubbles
// ---------------------------------------------------------------------------------------------

export function ensureMarks(scene: Phaser.Scene): void {
  bufTexture(scene, 'mm_mark_alert', 16, 16, (b) => {
    b.ellipse(8, 8, 7, 7, 0xe83b3b);
    b.rect(7, 3, 2, 6, 0xffffff);
    b.rect(7, 10, 2, 2, 0xffffff);
    b.outline(INK);
  });
  bufTexture(scene, 'mm_mark_question', 16, 16, (b) => {
    b.ellipse(8, 8, 7, 7, 0xf9c22b);
    ascii(b, ['.###.', '#...#', '...#.', '..#..', '.....', '..#..'], { '#': INK }, 5, 3);
    b.outline(INK);
  });
  bufTexture(scene, 'mm_mark_heart', 16, 16, (b) => {
    ascii(b, ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'], { '#': 0xed8099 }, 4, 4);
    b.px(5, 5, 0xffffff);
    b.outline(INK);
  });
  bufTexture(scene, 'mm_mark_star', 9, 9, (b) => {
    ascii(b, ['...#...', '...#...', '#######', '.#####.', '..###..', '.##.##.', '.#...#.'], { '#': 0xfbff86 }, 1, 1);
    b.outline(INK);
  });
  bufTexture(scene, 'mm_mark_zzz', 16, 16, (b) => {
    ascii(b, ['####', '..#.', '.#..', '####'], { '#': 0xc7dcd0 }, 4, 4);
    b.outline(INK);
  });
  PLAYER_COLORS.forEach((col, p) => {
    bufTexture(scene, `mm_target_p${p + 1}`, 24, 26, (b) => {
      b.rect(1, 1, 22, 18, 0xffffff);
      b.rect(3, 19, 4, 1, 0xffffff); // little tail
      b.rect(9, 19, 6, 3, 0xffffff);
      b.rect(10, 22, 4, 1, 0xffffff);
      b.outline(INK);
      b.shape(PLAYER_SHAPES[p], 12, 10, 5, col);
    });
    bufTexture(scene, `mm_box_p${p + 1}`, T, T, (b) => {
      b.rect(6, 12, 36, 8, 0xfbb954); // flaps
      b.rect(6, 20, 36, 24, 0xe6904e);
      b.rect(6, 12, 2, 32, 0xfdcbb0);
      b.rect(6, 12, 36, 2, 0xfdcbb0);
      b.rect(40, 20, 2, 24, 0xcd683d);
      b.rect(6, 42, 36, 2, 0xcd683d);
      b.rect(21, 12, 6, 32, 0xfdcbb0);
      b.rect(10, 26, 10, 4, INK); // eye slit, someone is in there
      b.rect(28, 26, 10, 4, INK);
      b.px(13, 27, 0xffffff);
      b.px(31, 27, 0xffffff);
      b.outline(INK);
      b.shape(PLAYER_SHAPES[p], 36, 38, 3, col);
    });
  });
  // drone sweep target: sharp red/white brackets
  for (let f = 0; f < 2; f++) {
    bufTexture(scene, `mm_crosshair_${f}`, T, T, (b) => {
      const o = f === 0 ? 3 : 1;
      const col = f === 0 ? 0xe83b3b : 0xffffff;
      const corners: [number, number, number, number][] = [[o, o, 1, 1], [T - o - 11, o, -1, 1], [o, T - o - 11, 1, -1], [T - o - 11, T - o - 11, -1, -1]];
      for (const [x, y, sx, sy] of corners) {
        const bx = sx > 0 ? x : x + 10;
        const by = sy > 0 ? y : y + 10;
        b.rect(sx > 0 ? bx - 1 : bx - 11, by - 1, 13, 5, INK);
        b.rect(bx - 1, sy > 0 ? by - 1 : by - 11, 5, 13, INK);
      }
      for (const [x, y, sx, sy] of corners) {
        const bx = sx > 0 ? x : x + 10;
        const by = sy > 0 ? y : y + 10;
        b.rect(sx > 0 ? bx : bx - 10, by, 11, 3, col);
        b.rect(bx, sy > 0 ? by : by - 10, 3, 11, col);
      }
      b.rect(22, 18, 4, 12, INK);
      b.rect(18, 22, 12, 4, INK);
      b.rect(23, 19, 2, 10, col);
      b.rect(19, 23, 10, 2, col);
    });
  }
  bufTexture(scene, 'mm_icon_box', 16, 16, (b) => {
    b.rect(2, 4, 12, 3, 0xfbb954);
    b.rect(2, 7, 12, 7, 0xe6904e);
    b.rect(7, 4, 2, 10, 0xfdcbb0);
    b.outline(INK);
  });
  bufTexture(scene, 'mm_icon_horn', 16, 16, (b) => {
    b.rect(2, 7, 4, 7, 0xe83b3b);
    for (let x = 0; x < 7; x++) b.rect(6 + x, 8 - Math.floor(x / 2), 1, 2 + Math.floor(x / 2) * 2, 0xf9c22b);
    b.outline(INK);
  });
  bufTexture(scene, 'mm_icon_donut', 16, 16, (b) => {
    b.ellipse(8, 8, 6, 6, 0xf79617);
    b.ellipse(8, 8, 5, 5, 0xed8099);
    b.ellipse(8, 8, 1.6, 1.6, 0xfdcbb0);
    b.outline(INK);
  });
  for (const lost of [false, true]) {
    bufTexture(scene, lost ? 'mm_life_lost' : 'mm_life', 16, 16, (b) => {
      const dark = lost ? 0x625565 : INK;
      b.rect(1, 6, 14, 8, lost ? 0x7f708a : 0xffffff);
      b.rect(1, 2, 14, 4, dark);
      for (let x = 2; x < 14; x += 4) b.rect(x, 2, 2, 4, lost ? 0x9babb2 : 0xf9c22b);
      b.outline(INK);
    });
  }
  bufTexture(scene, 'mm_clock', 16, 16, (b) => {
    b.ellipse(8, 8, 7, 7, 0xffffff);
    b.rect(7, 3, 2, 6, INK);
    b.rect(7, 8, 5, 2, INK);
    b.outline(INK);
  });
  bufTexture(scene, 'mm_poof', 64, 64, (b) => {
    for (const [x, y, r] of [[32, 34, 18], [20, 40, 12], [44, 40, 12], [26, 24, 11], [40, 24, 11]]) b.ellipse(x, y, r, r * 0.85, 0xc7dcd0);
    for (const [x, y, r] of [[30, 30, 9], [22, 38, 6], [40, 34, 6]]) b.ellipse(x, y, r, r, 0xffffff);
    b.outline(0x9babb2);
  });
}

export function ensureAllSprites(scene: Phaser.Scene): void {
  ensureProps(scene);
  ensureMarks(scene);
  ensureChasers(scene);
  ensurePenDoors(scene);
  ensureArrows(scene);
  for (let p = 0; p < 4; p++) {
    ensureStamp(scene, p, false);
    ensureStamp(scene, p, true);
  }
}
