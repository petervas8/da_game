/**
 * Code-drawn pixel art for Maze Mayhem at the 32 px tile (optional-asset pattern: a shipped file with
 * the same key wins, see assets.ts). Palette colours only, 1 px ink outline on gameplay objects,
 * light from the top left. Art is drawn facing right or up and turned with `Buf.rot` for the other
 * directions. The chasers, worn boxes, carts and crates are shipped `_mini` files; their code
 * versions here are plain stand-ins.
 */
import type * as Phaser from 'phaser';
import { PLAYER_COLORS, PLAYER_COLORS_DARK, PLAYER_SHAPES } from '@/core/contracts';
import type { Dir } from '../../sim/types';
import { Buf, bufTexture, INK } from './buf';

const T = 32;

/** ASCII sprite: any char in `pal` is painted, others are empty. */
function ascii(b: Buf, rows: readonly string[], pal: Record<string, number>, ox: number, oy: number): void {
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const col = pal[ch];
    if (col !== undefined) b.px(ox + x, oy + y, col);
  }));
}

const TURNS: Record<Dir, number> = { up: 0, right: 1, down: 2, left: 3 };
const SIDE_TURNS: Record<Dir, number> = { right: 0, down: 1, left: 2, up: 3 };

// ---------------------------------------------------------------------------------------------
// Boot prints
// ---------------------------------------------------------------------------------------------

/** Per-player floor pattern. Colour is never the only signal (ART_BIBLE 7). */
function pattern(b: Buf, p: number, x0: number, y0: number, size: number, col: number): void {
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let on = false;
      if (p === 0) on = (x + y) % 6 < 2; // diagonal stripes
      else if (p === 1) on = x % 5 === 2 && y % 5 === 2; // dots
      else if (p === 2) on = y % 5 < 1; // horizontal bars
      else on = (Math.floor(x / 3) + Math.floor(y / 3)) % 2 === 0 && x % 3 !== 2 && y % 3 !== 2; // checker
      if (on) b.px(x0 + x, y0 + y, col, 64);
    }
  }
}

export function ensureStamp(scene: Phaser.Scene, p: number, vertical: boolean): string {
  const key = `mm_stamp_p${p + 1}_${vertical ? 'v' : 'h'}`;
  return bufTexture(scene, key, T, T, (b) => {
    const col = PLAYER_COLORS[p];
    const dark = PLAYER_COLORS_DARK[p];
    // Leave the floor visible through a light pattern. Solid soles carry the colour.
    b.rect(2, 2, 28, 28, col, 34);
    pattern(b, p, 2, 2, 28, dark);
    const prints = new Buf(22, 22);
    for (const [x, y] of [[8, 6], [15, 15]]) {
      prints.ellipse(x, y, 4, 3.5, col);
      prints.rect(x - 4, y - 3, 3, 6, col);
      prints.rect(x - 7, y - 2, 2, 4, col);
      prints.rect(x - 3, y + 2, 6, 1, dark);
      prints.rect(x - 2, y - 3, 4, 1, 0xffffff);
    }
    prints.outline(dark);
    b.blit(vertical ? prints.rot(1) : prints, 5, 5);
    b.shape(PLAYER_SHAPES[p], 26, 26, 2, 0xffffff, false);
  });
}

// ---------------------------------------------------------------------------------------------
// Pickups and props
// ---------------------------------------------------------------------------------------------

export function ensureProps(scene: Phaser.Scene): void {
  bufTexture(scene, 'mm_pickup_box', T, T, (b) => {
    b.rect(5, 10, 22, 6, 0xfbb954); // top face
    b.rect(5, 16, 22, 11, 0xe6904e); // front
    b.rect(5, 16, 22, 1, 0xcd683d);
    b.rect(5, 10, 22, 1, 0xfdcbb0);
    b.rect(5, 10, 1, 17, 0xfdcbb0);
    b.rect(26, 16, 1, 11, 0xcd683d);
    b.rect(14, 10, 4, 10, 0xfdcbb0); // tape
    b.rect(9, 21, 5, 2, INK); // eye slits (it hides a hero)
    b.rect(18, 21, 5, 2, INK);
    b.px(11, 21, 0xffffff);
    b.px(20, 21, 0xffffff);
    b.rect(5, 26, 22, 1, 0xcd683d);
    b.outline(INK);
  });
  bufTexture(scene, 'mm_pickup_horn', T, T, (b) => {
    b.rect(9, 15, 9, 13, 0xe83b3b);
    b.rect(9, 15, 2, 13, 0xf57d4a);
    b.rect(9, 19, 9, 3, 0xffffff);
    b.rect(16, 15, 2, 13, 0xae2334);
    b.rect(9, 27, 9, 1, 0x9babb2);
    b.rect(11, 11, 5, 4, 0x9babb2); // nozzle
    for (let x = 0; x < 9; x++) {
      const half = 1 + Math.floor(x * 0.55);
      b.rect(17 + x, 12 - half, 1, half * 2 + 1, x < 2 ? 0xf79617 : 0xf9c22b);
    }
    b.rect(26, 7, 1, 10, 0xfbff86);
    b.outline(INK);
    b.rect(29, 9, 2, 1, 0xffffff);
    b.rect(29, 12, 2, 1, 0xffffff);
    b.rect(29, 15, 2, 1, 0xffffff);
  });
  bufTexture(scene, 'mm_pickup_glow', 30, 12, (b) => {
    b.ellipse(15, 6, 14, 5.5, 0xfbff86, 90);
    b.ellipse(15, 6, 10, 3.5, 0xfbff86, 120);
  });
  bufTexture(scene, 'mm_horn_carried', 16, 16, (b) => {
    b.rect(2, 7, 5, 7, 0xe83b3b);
    b.rect(2, 10, 5, 2, 0xffffff);
    for (let x = 0; x < 6; x++) b.rect(7 + x, 8 - Math.floor(x / 2), 1, 2 + Math.floor(x / 2) * 2, 0xf9c22b);
    b.outline(INK);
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
  // Stand-ins for the four places' mini carts and crates (shipped files win).
  for (const place of ['nakatomato', 'doomas_manor', 'nostromop', 'incontinental']) {
    for (const full of [true, false]) {
      bufTexture(scene, `mm_cart_${full ? 'full' : 'empty'}_${place}_mini`, T, T, (b) => {
        b.rect(3, 4, 26, 8, full ? 0xe83b3b : 0x9babb2);
        b.rect(3, 4, 26, 1, 0xffffff);
        b.rect(4, 12, 2, 8, 0x625565).rect(26, 12, 2, 8, 0x625565);
        b.rect(4, 18, 24, 9, full ? 0x9e4539 : 0x625565);
        if (full) for (let i = 0; i < 3; i++) b.ellipse(10 + i * 6, 16, 2.5, 2, 0xed8099);
        b.ellipse(8, 28, 2.5, 2.5, 0x3e3546).ellipse(24, 28, 2.5, 2.5, 0x3e3546);
        b.outline(INK);
      });
    }
    bufTexture(scene, `mm_crate_${place}_mini`, T, T, (b) => {
      b.rect(2, 2, 28, 9, 0xe6904e).rect(2, 2, 28, 1, 0xfdcbb0);
      b.rect(2, 11, 28, 19, 0x9e4539);
      for (let i = 0; i < 16; i++) b.px(5 + i, 12 + i, 0xcd683d).px(26 - i, 12 + i, 0xcd683d);
      b.outline(INK);
    });
  }
}

// ---------------------------------------------------------------------------------------------
// Pens, hatch, pen doors, exit arrows
// ---------------------------------------------------------------------------------------------

export const PEN_SHUT = 'mm_pen_shut';

export function penMarkKey(slot: number): string {
  return `mm_penmark_p${slot + 1}`;
}

export function hatchKey(): string {
  return 'mm_hatch';
}

/** Player shape on a pen pad, stripes on a shut pen, the chaser hatch. Stamped into the board. */
export function ensurePenArt(scene: Phaser.Scene): void {
  PLAYER_COLORS.forEach((col, p) => bufTexture(scene, penMarkKey(p), T, T, (b) => b.shape(PLAYER_SHAPES[p], 16, 16, 6, col)));
  bufTexture(scene, PEN_SHUT, T, T, (b) => {
    b.rect(3, 3, 26, 26, 0x625565, 200);
    for (let i = 0; i < 4; i++) b.rect(6 + i * 6, 8 + i * 4, 5, 2, 0xf9c22b, 150);
  });
  bufTexture(scene, hatchKey(), T, T, (b) => {
    // The hatch is walkable. Keep it flatter and lighter than a prop.
    b.rect(5, 5, 22, 22, 0xab947a);
    b.rect(6, 6, 20, 20, 0x9babb2);
    for (let i = 0; i < 4; i++) {
      b.rect(8, 9 + i * 4, 16, 2, 0x625565);
      b.rect(8, 11 + i * 4, 16, 1, 0xc7dcd0);
    }
  });
}

export function doorKey(dir: Dir): string {
  return `mm_pendoor_${dir}`;
}

/** Pen gate on the mouth side of a pen: hazard-striped bars. Drawn facing right, turned per side. */
export function ensurePenDoors(scene: Phaser.Scene): void {
  (['right', 'down', 'left', 'up'] as const).forEach((dir) => {
    bufTexture(scene, doorKey(dir), T, T, (out) => {
      const b = new Buf(T, T);
      b.rect(26, 3, 4, 26, 0x3e3546);
      for (const y of [4, 10, 16, 22]) b.rect(25, y, 6, 2, 0x9babb2);
      for (let y = 3; y < 29; y++) b.px(28, y, y % 6 < 3 ? 0xf9c22b : INK);
      b.rect(26, 3, 1, 26, 0xe83b3b);
      b.outline(INK);
      out.blit(b.rot(SIDE_TURNS[dir]), 0, 0);
    });
  });
}

export function arrowKey(dir: Dir): string {
  return `mm_exit_arrow_${dir}`;
}

export function ensureArrows(scene: Phaser.Scene): void {
  (['up', 'right', 'down', 'left'] as const).forEach((dir) => {
    bufTexture(scene, arrowKey(dir), 20, 20, (out) => {
      const b = new Buf(20, 20);
      b.rect(8, 10, 4, 8, 0xfbff86);
      for (let i = 0; i < 8; i++) b.rect(9 - i, 2 + i, (i + 1) * 2, 1, 0xfbff86);
      b.rect(8, 10, 1, 8, 0xffffff);
      b.outline(INK);
      out.blit(b.rot(TURNS[dir]), 0, 0);
    });
  });
}

// ---------------------------------------------------------------------------------------------
// Chasers (stand-ins for the shipped 32 x 37 minis) and their floor marks
// ---------------------------------------------------------------------------------------------

export const CHASER_W = 32;
export const CHASER_H = 37;
/** Feet of a ground guard and centre of the drone inside the 32 x 37 frame. */
export const GUARD_FEET_Y = 36;
export const DRONE_CENTRE_Y = 20;

function guardStandIn(frame: number, coat: number, trim: number): Buf {
  const b = new Buf(CHASER_W, CHASER_H);
  const lift = frame === 1 ? 2 : 0;
  b.rect(11, 28 - lift, 4, 7, 0x2e222f).rect(18, 28 - (2 - lift), 4, 7, 0x2e222f);
  b.rect(8, 13, 16, 16, coat);
  b.rect(8, 21, 16, 2, trim);
  b.rect(10, 4, 12, 10, 0xe6904e);
  b.rect(16, 7, 4, 2, INK);
  b.rect(8, 2, 16, 4, 0x2e222f);
  b.outline(INK);
  return b;
}

function droneStandIn(frame: number, lock: boolean): Buf {
  const b = new Buf(CHASER_W, CHASER_H);
  b.ellipse(16, 20, 9, 6, 0x7f708a);
  b.rect(7, 17, 18, 1, 0xf9c22b);
  b.ellipse(16, 21, 4, 4, lock ? 0xffffff : 0xe83b3b);
  b.rect(2, 15, 6, 1, 0x625565).rect(24, 15, 6, 1, 0x625565);
  b.outline(INK);
  const rw = frame === 0 ? 5 : 3;
  b.ellipse(5, 13, rw, 2, 0xc7dcd0, 190).ellipse(27, 13, rw, 2, 0xc7dcd0, 190);
  return b;
}

export function ensureChasers(scene: Phaser.Scene): void {
  for (let f = 0; f < 2; f++) {
    bufTexture(scene, `mm_bulldog_mini_${f}`, CHASER_W, CHASER_H, (o) => o.blit(guardStandIn(f, 0x484a77, 0xe83b3b), 0, 0));
    bufTexture(scene, `mm_ambusher_mini_${f}`, CHASER_W, CHASER_H, (o) => o.blit(guardStandIn(f, 0x625565, 0xf9c22b), 0, 0));
    bufTexture(scene, `mm_hawk_mini_${f}`, CHASER_W, CHASER_H, (o) => o.blit(droneStandIn(f, false), 0, 0));
    bufTexture(scene, `mm_hawk_lock_mini_${f}`, CHASER_W, CHASER_H, (o) => o.blit(droneStandIn(f, true), 0, 0));
  }
  bufTexture(scene, 'mm_shadow', 22, 8, (b) => b.ellipse(11, 4, 10.5, 3.5, INK, 100));
  // red + yellow dashed danger ring under a chaser
  bufTexture(scene, 'mm_danger_ring', 30, 13, (b) => {
    for (let a = 0; a < 48; a++) {
      const ang = (a / 48) * Math.PI * 2;
      const x = Math.round(14.5 + Math.cos(ang) * 13.5);
      const y = Math.round(6 + Math.sin(ang) * 5);
      const col = Math.floor(a / 3) % 2 === 0 ? 0xe83b3b : 0xf9c22b;
      b.px(x, y, col);
      b.px(x + 1, y, col);
    }
  });
  bufTexture(scene, 'mm_calm_ring', 30, 13, (b) => {
    for (let a = 0; a < 48; a++) {
      const ang = (a / 48) * Math.PI * 2;
      if (Math.floor(a / 3) % 2 === 0) b.px(Math.round(14.5 + Math.cos(ang) * 13.5), Math.round(6 + Math.sin(ang) * 5), 0x9babb2);
    }
  });
  // facing chevron on the floor, one per direction
  const chev = ['##....', '.##...', '..##..', '...##.', '..##..', '.##...', '##....'];
  (['right', 'down', 'left', 'up'] as const).forEach((dir) => {
    bufTexture(scene, `mm_chev_${dir}`, 12, 12, (o) => {
      const b = new Buf(12, 12);
      ascii(b, chev, { '#': 0xe83b3b }, 3, 2);
      b.outline(INK);
      o.blit(b.rot(SIDE_TURNS[dir]), 0, 0);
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
    bufTexture(scene, `mm_target_p${p + 1}`, 20, 22, (b) => {
      b.rect(1, 1, 18, 15, 0xffffff);
      b.rect(7, 16, 6, 2, 0xffffff);
      b.rect(8, 18, 4, 1, 0xffffff);
      b.outline(INK);
      b.shape(PLAYER_SHAPES[p], 10, 8, 4, col);
    });
    bufTexture(scene, `mm_box_p${p + 1}_mini`, T, T, (b) => {
      b.rect(4, 8, 24, 5, 0xfbb954);
      b.rect(4, 13, 24, 16, 0xe6904e);
      b.rect(4, 8, 1, 21, 0xfdcbb0);
      b.rect(14, 8, 4, 21, 0xfdcbb0);
      b.rect(7, 17, 6, 3, INK);
      b.rect(19, 17, 6, 3, INK);
      b.outline(INK);
      b.shape(PLAYER_SHAPES[p], 24, 25, 2, col);
    });
  });
  // drone sweep target: sharp red/white brackets
  for (let f = 0; f < 2; f++) {
    bufTexture(scene, `mm_crosshair_${f}`, T, T, (b) => {
      const o = f === 0 ? 2 : 1;
      const col = f === 0 ? 0xe83b3b : 0xffffff;
      const L = 8;
      for (const [x, y, sx, sy] of [[o, o, 1, 1], [T - o - 1, o, -1, 1], [o, T - o - 1, 1, -1], [T - o - 1, T - o - 1, -1, -1]]) {
        const x0 = sx > 0 ? x : x - L + 1;
        const y0 = sy > 0 ? y : y - L + 1;
        b.rect(x0 - 1, (sy > 0 ? y : y - 2) - 1, L + 2, 5, INK);
        b.rect((sx > 0 ? x : x - 2) - 1, y0 - 1, 5, L + 2, INK);
        b.rect(x0, sy > 0 ? y : y - 2, L, 3, col);
        b.rect(sx > 0 ? x : x - 2, y0, 3, L, col);
      }
      b.rect(15, 11, 2, 10, INK).rect(11, 15, 10, 2, INK);
      b.rect(15, 12, 2, 8, col).rect(12, 15, 8, 2, col);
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
  ensurePenArt(scene);
  ensureArrows(scene);
  for (let p = 0; p < 4; p++) {
    ensureStamp(scene, p, false);
    ensureStamp(scene, p, true);
  }
}
