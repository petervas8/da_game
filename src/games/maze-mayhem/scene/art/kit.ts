/**
 * Building kits of Maze v2 (`mz2_<building>_<part>`, art_src/specs/maze_v2_kits.md). The shipped
 * atlases are the real art. If a file is missing, `ensureKit` paints a plain stand-in texture with
 * the same key and frame names, so the board and the scene never ask for a missing frame.
 */
import type * as Phaser from 'phaser';
import { TRICK_FRAMES } from '../../assets';
import { FURN_KITS } from '../../data/furniture';
import type { MazeTheme } from '../../sim/types';
import { Buf, bufTexture, hash2, INK, mix } from './buf';
import { THEME_ART, type ThemeArt } from './themes';

const T = 32;

export const kitKey = (b: MazeTheme, part: 'floor' | 'wall' | 'furn' | 'door' | 'exit' | 'pen' | 'trick'): string => `mz2_${b}_${part}`;

/** Where a cart or crate sprite lives: the four story places ship single PNGs, Tropic Blunder uses its trick atlas. */
export function cartTex(b: MazeTheme, full: boolean): [key: string, frame?: string] {
  if (b === 'tropic_blunder') return [kitKey(b, 'trick'), full ? 'cart_full' : 'cart_empty'];
  return [`mm_cart_${full ? 'full' : 'empty'}_${b}_mini`];
}

export function crateTex(b: MazeTheme): [key: string, frame?: string] {
  if (b === 'tropic_blunder') return [kitKey(b, 'trick'), 'crate'];
  return [`mm_crate_${b}_mini`];
}

/** Which building's trick atlas holds a trick sprite (each trick has one home building). */
export const TRICK_HOME = {
  vent: 'nakatomato',
  bookcase: 'doomas_manor',
  slime: 'nostromop',
  coin: 'incontinental',
  smoke: 'tropic_blunder',
} as const satisfies Record<string, MazeTheme>;

interface FrameRect {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Paint a stand-in atlas once (only when the key is not loaded) and register its frames. */
function standIn(scene: Phaser.Scene, key: string, w: number, h: number, frames: FrameRect[], paint: (b: Buf) => void): void {
  if (scene.textures.exists(key)) return;
  bufTexture(scene, key, w, h, paint);
  const tex = scene.textures.get(key);
  for (const f of frames) if (!tex.has(f.name)) tex.add(f.name, 0, f.x, f.y, f.w, f.h);
}

function row(names: readonly string[], w = T, h = T, y = 0): FrameRect[] {
  return names.map((name, i) => ({ name, x: i * w, y, w, h }));
}

function paintFloor(b: Buf, th: ThemeArt, x0: number, v: number): void {
  const base = v === 2 ? mix(th.floor, th.specks[0], 0.35) : th.floor;
  b.rect(x0, 0, T, T, base);
  for (let i = 0; i < 5; i++) {
    const hh = hash2(v * 7 + i, i * 13, 5);
    b.px(x0 + 2 + (hh % 28), 2 + ((hh >>> 8) % 28), th.specks[(hh >>> 16) % th.specks.length]);
  }
  if (th.seam !== null) {
    b.rect(x0, T - 1, T, 1, th.seam);
    b.rect(x0 + T - 1, 0, 1, T, th.seam);
  }
  if (v === 1) for (let i = 0; i < 6; i++) b.rect(x0 + 6 + i * 3, 10 + (i % 3) * 5, 2, 1, th.specks[1]);
  if (v === 3) {
    for (let y = 0; y < 9; y++) {
      const half = 4 - Math.abs(4 - y);
      b.rect(x0 + 16 - half, 12 + y, half * 2 + 1, 1, th.specks[2]);
    }
  }
}

function paintWall(b: Buf, th: ThemeArt, x0: number, y0: number, mask: number): void {
  const n = (mask & 1) !== 0;
  const e = (mask & 2) !== 0;
  const s = (mask & 4) !== 0;
  const w = (mask & 8) !== 0;
  const front = s ? 0 : 8;
  b.rect(x0, y0, T, T - front, th.wallTop);
  if (!n) b.rect(x0, y0, T, 2, th.wallLight);
  if (!w) b.rect(x0, y0, 2, T - front, th.wallLight);
  if (!e) b.rect(x0 + T - 2, y0, 2, T - front, th.wallFront);
  if (front > 0) {
    b.rect(x0, y0 + T - front, T, front, th.wallFront);
    b.rect(x0, y0 + T - front, T, 1, th.wallDark);
    b.rect(x0, y0 + T - 1, T, 1, INK);
  }
  if (!n) b.rect(x0, y0, T, 1, INK);
  if (!w) b.rect(x0, y0, 1, T, INK);
  if (!e) b.rect(x0 + T - 1, y0, 1, T, INK);
}

function paintPiece(b: Buf, th: ThemeArt, x0: number, y0: number, w: number, h: number, i: number): void {
  const col = th.deco[i % th.deco.length];
  b.rect(x0 + 2, y0 + 3, w - 4, h - 5, INK);
  b.rect(x0 + 3, y0 + 4, w - 6, h - 7, mix(col, 0x18141f, 0.25));
  b.rect(x0 + 3, y0 + 4, w - 6, Math.max(4, Math.floor((h - 7) * 0.45)), col);
  b.rect(x0 + 3, y0 + 4, w - 6, 1, mix(col, 0xffffff, 0.4));
}

function paintTrick(b: Buf, th: ThemeArt, name: string, x0: number, y0: number): void {
  if (name === 'vent') {
    b.rect(x0 + 4, y0 + 6, 24, 20, INK);
    for (let y = 8; y < 24; y += 4) b.rect(x0 + 6, y0 + y, 20, 2, 0x9babb2);
  } else if (name === 'bookcase') {
    b.rect(x0 + 2, y0, 28, 32, 0x6e2727);
    for (const y of [3, 13, 23]) for (let x = 4; x < 28; x += 4) b.rect(x0 + x, y0 + y, 3, 8, [0xc32454, 0x4d65b4, 0x1ebc73, 0xf9c22b][(x + y) % 4]);
    b.rect(x0 + 26, y0 + 14, 2, 3, 0xf9c22b);
  } else if (name === 'slime') {
    b.rect(x0, y0, T, T, 0xcddf6c);
    for (const [dx, dy, r] of [[7, 7, 6], [25, 8, 6], [8, 25, 6], [25, 25, 6], [16, 16, 8]]) b.ellipse(x0 + dx, y0 + dy, r, r, 0x91db69);
  } else if (name === 'coin') {
    b.rect(x0, y0, T, T, 0xfbff86);
    b.rect(x0 + 2, y0 + 2, T - 4, T - 4, 0xf9c22b);
    for (const [dx, dy] of [[8, 8], [24, 8], [8, 24], [24, 24]]) b.ellipse(x0 + dx, y0 + dy, 3.5, 3.5, 0xf79617);
  } else if (name === 'smoke') {
    b.rect(x0 + 6, y0 + 12, 20, 14, INK);
    b.rect(x0 + 7, y0 + 13, 18, 12, 0x625565);
    b.rect(x0 + 12, y0 + 6, 8, 7, 0x9babb2);
    b.ellipse(x0 + 16, y0 + 19, 4, 4, th.deco[2]);
  } else if (name === 'crate') {
    b.rect(x0 + 3, y0 + 3, 26, 26, INK);
    b.rect(x0 + 4, y0 + 4, 24, 9, 0xe6904e);
    b.rect(x0 + 4, y0 + 13, 24, 15, 0x9e4539);
  } else {
    const full = name === 'cart_full';
    b.rect(x0 + 3, y0 + 4, 26, 8, full ? th.cartTint : 0x9babb2);
    b.rect(x0 + 4, y0 + 17, 24, 9, full ? 0x9e4539 : 0x625565);
    if (full) for (let i = 0; i < 3; i++) b.ellipse(x0 + 9 + i * 7, y0 + 15, 2.5, 2, 0xed8099);
    b.outline(INK);
  }
}

/** Make sure every kit texture of a building exists (shipped atlas or stand-in). */
export function ensureKit(scene: Phaser.Scene, bld: MazeTheme): void {
  const th = THEME_ART[bld];
  const floors = ['floor_0', 'floor_1', 'floor_2', 'floor_3'];
  standIn(scene, kitKey(bld, 'floor'), T * 4, T, row(floors), (b) => floors.forEach((_, v) => paintFloor(b, th, v * T, v)));
  const walls = Array.from({ length: 16 }, (_, m) => ({ name: `wall_${m}`, x: (m % 4) * T, y: Math.floor(m / 4) * T, w: T, h: T }));
  standIn(scene, kitKey(bld, 'wall'), T * 4, T * 4, walls, (b) => walls.forEach((f, m) => paintWall(b, th, f.x, f.y, m)));
  const k = FURN_KITS[bld];
  const furn = [...row(k.small), ...row(k.wide, T * 2, T, T), { name: k.tall, x: 0, y: T * 2, w: T, h: T * 2 }];
  standIn(scene, kitKey(bld, 'furn'), T * 8, T * 4, furn, (b) => furn.forEach((f, i) => paintPiece(b, th, f.x, f.y, f.w, f.h, i)));
  standIn(scene, kitKey(bld, 'door'), T * 2, T, row(['ns', 'ew']), (b) => {
    b.rect(0, 0, 3, T, th.wallDark).rect(T - 3, 0, 3, T, th.wallDark);
    b.rect(T, 0, T, 3, th.wallDark).rect(T, T - 3, T, 3, th.wallDark);
  });
  standIn(scene, kitKey(bld, 'exit'), T * 2, T, row(['closed', 'open']), (b) => {
    for (const [x0, open] of [[0, false], [T, true]] as const) {
      b.rect(x0, 0, T, T, th.wallTop);
      b.rect(x0 + 5, 5, 22, 27, INK);
      b.rect(x0 + 6, 6, 20, 26, open ? 0xfbff86 : 0x3e3546);
      if (!open) for (const x of [9, 14, 19, 24]) b.rect(x0 + x - 1, 6, 2, 26, 0x9babb2);
      b.ellipse(x0 + 16, 3, 2, 2, open ? 0x1ebc73 : 0xe83b3b);
    }
  });
  standIn(scene, kitKey(bld, 'pen'), T, T, [], (b) => {
    b.rect(1, 1, T - 2, T - 2, INK);
    b.rect(2, 2, T - 4, T - 4, 0x9babb2);
    b.rect(4, 4, T - 8, T - 8, 0xc7dcd0);
  });
  const tricks = TRICK_FRAMES[bld];
  const trickRects = tricks.map((name, i) => ({ name, x: (i % 2) * T, y: Math.floor(i / 2) * T, w: T, h: T }));
  standIn(scene, kitKey(bld, 'trick'), T * 2, T * Math.ceil(tricks.length / 2), trickRects, (b) => {
    for (const f of trickRects) paintTrick(b, th, f.name, f.x, f.y);
  });
}
