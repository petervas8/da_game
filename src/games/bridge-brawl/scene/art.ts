/**
 * Code-drawn sprite atlas for Bridge Brawl (`bbc`). Frame names follow ART_NEEDS.md so painted art
 * in `bb_sprites` replaces any frame one by one (see `frames.ts`). Bricks, shields, balls, icons,
 * HUD pieces and FX are meant to be final in code; strip props are good stand-ins.
 *
 * Rules (ART_BIBLE 3-4): palette colours only, 1 px ink outline on gameplay sprites, light from the
 * top-left, whole pixels. Bricks never use the player reds/blues so balls and shields stand out.
 */
import { PLAYER_COLORS, PLAYER_COLORS_DARK, PLAYER_SHAPES } from '@/core/contracts';
import { ellipseMask, emptyMask } from '@/core/ui/pixelTex';
import type { ArenaId } from '../data/types';
import { INK, MARKS, MARKS_SOLID, bevelBox, glyphText, glyphWidth, type FrameDef, type Paint } from './pixel';

export const CODE_ATLAS = 'bbc';

/** Brick and prop colours: [dark, base, light, spec]. */
export const COL = {
  teal: [0x0b8a8f, 0x0eaf9b, 0x30e1b9, 0x8ff8e2],
  violet: [0x6b3e75, 0x905ea9, 0xa884f3, 0xeaaded],
  lime: [0x676633, 0xa2a947, 0xd5e04b, 0xfbff86],
  // plain blocks follow the mock-up's warm set; planks use the wood tones below so they stay different
  orange: [0xb45a12, 0xe8751a, 0xf9a02b, 0xffd98a],
  red: [0x8a1c2b, 0xc42d3a, 0xe85a4f, 0xffa595],
  yellow: [0xb08414, 0xf2c12e, 0xfbe66a, 0xfffcc0],
  moss: [0x374e4a, 0x547e64, 0x92a984, 0xb2ba90],
  wood: [0x7a3045, 0x9e4539, 0xcd683d, 0xe6904e, 0xfbb954],
  gold: [0xf79617, 0xf9c22b, 0xfbff86, 0xffffff],
  stone: [0x2e222f, 0x3e3546, 0x625565, 0x7f708a],
  pale: [0x9babb2, 0xc7dcd0, 0xffffff],
  jinx: [0x45293f, 0x6b3e75, 0x905ea9],
  tnt: [0x6e2727, 0xae2334, 0xe83b3b, 0xf68181],
  pink: [0x831c5d, 0xc32454, 0xf04f78, 0xfca790],
} as const;

/** Plank wood: [dark, base, light, highlight]. Paler and browner than the orange block so it reads as timber. */
const PLANK = [0x5e3322, 0x9a5f34, 0xd9964f, 0xf8d79a] as const;

/** Debris tint per brick type (and colour variant). */
export const BRICK_DEBRIS: Record<string, number> = {
  color0: COL.orange[1], color1: COL.red[1], color2: COL.yellow[1],
  big: COL.moss[1], plank: PLANK[2], stone: COL.stone[3],
  x2: COL.gold[1], x3: COL.gold[1], jinx: COL.jinx[2], wide: COL.pale[1], twin: COL.pale[1], tnt: COL.tnt[2],
};

const PLAYER_LIGHT = [0xf68181, 0x8fd3ff, 0xfbff86, 0x91db69];

// ---- bricks ----------------------------------------------------------------------------------

function colorBrick(p: Paint, c: readonly number[]): void {
  bevelBox(p, 0, 0, 24, 20, c[0], c[1], c[2]);
  // glossy toy-block highlight
  p.rect(2, 2, 4, 1, c[3]);
  p.px(2, 3, c[3]);
  // small inset seam, so a wall of them reads as separate blocks
  p.rect(4, 13, 16, 1, c[0]);
}

function bigBrick(p: Paint, cracked: boolean): void {
  const c = COL.moss;
  p.rect(0, 0, 24, 20, INK);
  p.rect(1, 1, 22, 18, c[0]);
  p.rect(2, 2, 20, 14, c[1]);
  p.rect(2, 2, 20, 1, c[2]);
  p.rect(2, 2, 1, 14, c[2]);
  p.rect(3, 15, 19, 1, c[0]);
  // heavy plate: inner frame + rivets
  p.rect(5, 5, 14, 1, c[0]);
  p.rect(5, 11, 14, 1, c[0]);
  for (const [x, y] of [[3, 3], [19, 3], [3, 12], [19, 12]] as const) {
    p.rect(x, y, 2, 2, c[3]);
    p.px(x + 1, y + 1, c[0]);
  }
  p.rect(9, 7, 6, 3, c[2]);
  p.rect(10, 8, 4, 1, c[0]);
  if (cracked) {
    const crack = [[12, 1], [12, 2], [11, 3], [11, 4], [12, 5], [13, 6], [13, 7], [12, 8], [11, 9], [10, 10], [10, 11], [9, 12], [8, 13], [8, 14], [7, 15], [14, 6], [15, 5], [16, 4], [17, 4], [18, 3], [13, 12], [14, 13], [15, 13], [16, 14]];
    for (const [x, y] of crack) p.px(x, y, INK);
    // chipped corner
    p.rect(20, 0, 4, 2, 0x000000, 0);
    p.rect(22, 2, 2, 2, 0x000000, 0);
    p.rect(20, 2, 2, 1, INK);
    p.px(21, 3, INK);
    p.rect(22, 4, 1, 1, INK);
  }
}

function plankBrick(p: Paint, glint: boolean): void {
  const w = PLANK;
  // One big board that fills the whole cell, with two seams: timber against saturated blocks.
  const m = emptyMask(24, 20);
  for (let y = 0; y < 20; y++) for (let x = 0; x < 24; x++) m[y][x] = !((x === 0 || x === 23) && (y === 0 || y === 19));
  p.mask(m, w[2], INK, 0, 0);
  p.rect(1, 1, 22, 2, w[3]); // bright top edge
  p.rect(1, 17, 22, 2, w[1]);
  p.rect(1, 18, 22, 1, w[0]);
  // seams between the three boards, each with a light lip below
  for (const y of [7, 13]) {
    p.rect(1, y, 22, 1, w[0]);
    p.rect(1, y + 1, 22, 1, w[3]);
  }
  // grain
  for (const [x, y, l] of [[6, 4, 7], [15, 5, 4], [4, 10, 6], [13, 11, 7], [8, 15, 6], [17, 16, 3]] as const) p.rect(x, y, l, 1, w[1]);
  // big steel nails in the corners
  for (const [nx, ny] of [[2, 3], [19, 3], [2, 15], [19, 15]] as const) {
    p.rect(nx, ny, 3, 3, COL.pale[0]);
    p.rect(nx, ny, 2, 2, COL.pale[2]);
    p.px(nx + 2, ny + 2, COL.stone[2]);
  }
  // static shine on every plank, a wide white glint on the highlighted frame
  for (let y = 1; y < 19; y++) {
    const x = 16 - Math.floor(y / 2);
    if (p.has(x, y)) p.px(x, y, 0xffffff);
  }
  if (glint) {
    for (let y = 1; y < 19; y++) {
      const x = 15 - Math.floor(y / 2);
      if (!p.has(x, y)) continue;
      p.px(x - 1, y, w[3]);
      p.px(x, y, 0xffffff);
      p.px(x + 1, y, 0xffffff);
      p.px(x + 2, y, w[3]);
    }
  }
}

function stoneBrick(p: Paint): void {
  const s = COL.stone;
  p.rect(0, 0, 24, 20, INK);
  p.rect(1, 1, 22, 18, s[2]);
  // mortar: two courses of offset blocks
  p.rect(1, 9, 22, 1, s[0]);
  p.rect(1, 18, 22, 1, s[0]);
  p.rect(11, 1, 1, 8, s[0]);
  p.rect(6, 10, 1, 8, s[0]);
  p.rect(17, 10, 1, 8, s[0]);
  // flat stone faces, dull: no top highlight (not breakable)
  for (const [x, y, w] of [[2, 2, 3], [13, 2, 4], [8, 11, 3], [19, 11, 2], [2, 11, 2]] as const) p.rect(x, y, w, 1, s[3]);
  for (const [x, y] of [[8, 6], [19, 4], [3, 15], [12, 14], [21, 16]] as const) p.px(x, y, s[1]);
  // steel rivets
  for (const [x, y] of [[2, 6], [20, 6], [9, 15], [14, 15]] as const) {
    p.px(x, y, s[3]);
    p.px(x + 1, y + 1, s[0]);
  }
}

function plate(p: Paint, c: readonly number[]): void {
  // special plate: raised box with a light inner frame, so specials share one silhouette family
  bevelBox(p, 0, 0, 24, 20, c[0], c[1], c[2]);
  p.rect(3, 3, 18, 1, c[2]);
  p.rect(3, 15, 18, 1, c[0]);
  p.rect(3, 3, 1, 13, c[2]);
  p.rect(20, 3, 1, 13, c[0]);
}

function multBrick(p: Paint, n: '2' | '3'): void {
  const g = COL.gold;
  plate(p, n === '3' ? [g[1], g[2], g[3]] : [g[0], g[1], g[2]]);
  const s = `x${n}`;
  glyphText(p, s, Math.floor((24 - glyphWidth(s)) / 2), 6, INK);
  if (n === '3') {
    p.px(2, 2, 0xffffff);
    p.px(21, 17, 0xffffff);
  }
}

const SKULL = [
  '..#####..',
  '.#######.',
  '#########',
  '##..#..##',
  '##..#..##',
  '####.####',
  '.#######.',
  '..#.#.#..',
];

function jinxBrick(p: Paint): void {
  const j = COL.jinx;
  // jagged top and bottom edges
  const m = emptyMask(24, 20);
  for (let y = 0; y < 20; y++) {
    for (let x = 0; x < 24; x++) {
      const tooth = x % 4 < 2 ? 0 : 1;
      m[y][x] = y >= tooth && y <= 19 - tooth;
    }
  }
  p.mask(m, j[1], INK);
  for (let x = 1; x < 23; x++) {
    const tooth = x % 4 < 2 ? 0 : 1;
    if (p.has(x, tooth + 1)) p.px(x, tooth + 1, j[2]);
    p.px(x, 18 - tooth, j[0]);
  }
  p.ascii(SKULL, { '#': COL.pale[1] }, 8, 6);
  for (const [x, y] of [[10, 9], [11, 9], [10, 10], [11, 10], [14, 9], [15, 9], [14, 10], [15, 10], [12, 11]] as const) p.px(x, y, INK);
}

const ARROWS_V = [
  '..#..',
  '.###.',
  '#####',
  '..#..',
  '..#..',
  '..#..',
  '..#..',
  '..#..',
  '#####',
  '.###.',
  '..#..',
];

function wideBrick(p: Paint): void {
  plate(p, COL.pale);
  // a shield growing: bar with arrows up and down
  p.ascii(ARROWS_V, { '#': COL.teal[0] }, 6, 4);
  p.rect(13, 5, 4, 10, INK);
  p.rect(14, 6, 2, 8, COL.teal[2]);
}

function twinBrick(p: Paint): void {
  plate(p, COL.pale);
  const ball = ellipseMask(7, 7);
  p.mask(ball, 0xffffff, INK, 4, 6);
  p.mask(ball, 0xffffff, INK, 13, 6);
  p.px(6, 8, COL.pale[0]);
  p.px(15, 8, COL.pale[0]);
  p.rect(11, 9, 2, 1, INK);
}

function tntBrick(p: Paint, frame: number): void {
  const t = COL.tnt;
  p.rect(0, 0, 24, 20, INK);
  p.rect(1, 1, 22, 18, COL.stone[0]);
  // three sticks
  for (const x of [2, 9, 16]) {
    p.rect(x, 4, 6, 15, INK);
    p.rect(x + 1, 5, 4, 13, t[2]);
    p.rect(x + 1, 5, 1, 13, t[3]);
    p.rect(x + 4, 5, 1, 13, t[1]);
    p.rect(x + 1, 5, 4, 1, t[3]);
  }
  // hazard band
  p.rect(1, 10, 22, 4, INK);
  for (let x = 2; x < 22; x++) p.rect(x, 11, 1, 2, (x >> 1) % 2 === 0 ? COL.gold[1] : INK);
  // fuse + spark
  p.rect(12, 2, 1, 2, COL.pale[0]);
  p.px(13, 1, COL.pale[0]);
  if (frame === 0) {
    p.px(14, 0, 0xffffff);
    p.px(15, 1, COL.gold[2]);
    p.px(13, 0, COL.gold[1]);
    p.px(15, 0, COL.gold[0]);
  } else {
    p.px(14, 0, COL.gold[0]);
    p.px(14, 1, COL.gold[1]);
  }
}

// ---- icons (16x16) -------------------------------------------------------------------------------

function iconPlate(p: Paint, c: readonly number[]): void {
  bevelBox(p, 0, 0, 16, 16, c[0], c[1], c[2]);
}

function iconMult(p: Paint, n: '2' | '3'): void {
  iconPlate(p, n === '3' ? [COL.gold[1], COL.gold[2], 0xffffff] : COL.gold);
  glyphText(p, `x${n}`, 3, 4, INK);
}

function iconJinx(p: Paint): void {
  iconPlate(p, COL.jinx);
  p.ascii(SKULL, { '#': COL.pale[1] }, 4, 4);
  for (const [x, y] of [[6, 7], [7, 7], [6, 8], [7, 8], [10, 7], [11, 7], [10, 8], [11, 8], [8, 9]] as const) p.px(x, y, INK);
}

function iconWide(p: Paint): void {
  iconPlate(p, COL.pale);
  p.ascii(ARROWS_V, { '#': COL.teal[0] }, 3, 2);
  p.rect(9, 3, 4, 10, INK);
  p.rect(10, 4, 2, 8, COL.teal[2]);
}

function iconTwin(p: Paint): void {
  iconPlate(p, COL.pale);
  const ball = ellipseMask(6, 6);
  p.mask(ball, 0xffffff, INK, 2, 5);
  p.mask(ball, 0xffffff, INK, 8, 5);
}

function iconTnt(p: Paint): void {
  for (const x of [1, 6, 11]) {
    p.rect(x, 4, 5, 12, INK);
    p.rect(x + 1, 5, 3, 10, COL.tnt[2]);
    p.rect(x + 1, 5, 1, 10, COL.tnt[3]);
  }
  p.rect(1, 9, 15, 3, INK);
  for (let x = 2; x < 15; x++) p.px(x, 10, (x >> 1) % 2 === 0 ? COL.gold[1] : INK);
  p.rect(8, 1, 1, 3, COL.pale[0]);
  p.px(9, 0, COL.gold[2]);
  p.px(10, 1, COL.gold[1]);
}

// ---- shields, balls -------------------------------------------------------------------------------

function shieldCap(p: Paint, i: number, top: boolean): void {
  const c = PLAYER_COLORS[i];
  const d = PLAYER_COLORS_DARK[i];
  const l = PLAYER_LIGHT[i];
  const m = emptyMask(12, 12);
  for (let y = 0; y < 12; y++) {
    const yy = top ? y : 11 - y;
    const inset = yy === 0 ? 3 : yy === 1 ? 1 : yy === 2 ? 0 : 0;
    for (let x = inset; x < 12 - inset; x++) m[y][x] = true;
  }
  p.mask(m, c, INK);
  for (let y = 0; y < 12; y++) {
    for (let x = 1; x < 11; x++) {
      if (!p.has(x, y)) continue;
      const yy = top ? y : 11 - y;
      if (yy < 1) continue;
      const edgeL = !m[y][x - 1];
      const edgeR = !m[y][x + 1];
      if (edgeL || edgeR) continue;
      if (x <= 2) p.px(x, y, l);
      else if (x >= 9) p.px(x, y, d);
    }
  }
  if (top) {
    p.rect(3, 2, 6, 1, 0xffffff);
    p.px(2, 3, 0xffffff);
  } else {
    p.rect(2, 9, 8, 1, d);
  }
  // rail clamp bolt
  p.rect(5, top ? 6 : 4, 2, 2, PLAYER_COLORS_DARK[i]);
}

function shieldMid(p: Paint, i: number): void {
  const c = PLAYER_COLORS[i];
  const d = PLAYER_COLORS_DARK[i];
  const l = PLAYER_LIGHT[i];
  p.rect(0, 0, 12, 12, INK);
  p.rect(1, 0, 10, 12, c);
  p.rect(1, 0, 2, 12, l);
  p.rect(9, 0, 2, 12, d);
  p.ascii(MARKS[PLAYER_SHAPES[i]], { '#': 0xffffff }, 4, 3);
}

function ballFrame(p: Paint, i: number, kind: 0 | 1 | 2): void {
  const c = PLAYER_COLORS[i];
  const d = PLAYER_COLORS_DARK[i];
  const l = PLAYER_LIGHT[i];
  const m = ellipseMask(12, 12);
  const rim = kind === 0 ? INK : kind === 1 ? 0xffffff : COL.gold[2];
  p.mask(m, c, INK);
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 12; x++) {
      if (!m[y][x]) continue;
      const edge = !m[y - 1]?.[x] || !m[y + 1]?.[x] || !m[y]?.[x - 1] || !m[y]?.[x + 1];
      if (edge) continue;
      const inner = !m[y - 2]?.[x] || !m[y + 2]?.[x] || !m[y]?.[x - 2] || !m[y]?.[x + 2];
      if (kind !== 0 && inner) p.px(x, y, rim);
      else if (x + y >= 15) p.px(x, y, d);
      else if (x + y <= 6) p.px(x, y, l);
    }
  }
  p.ascii(MARKS[PLAYER_SHAPES[i]], { '#': 0xffffff }, 4, 4);
  if (kind === 0) p.px(3, 2, 0xffffff);
}

function twinRing(p: Paint, frame: number): void {
  const outer = ellipseMask(20, 20);
  for (let y = 0; y < 20; y++) {
    for (let x = 0; x < 20; x++) {
      if (!outer[y][x]) continue;
      const edge = !outer[y - 1]?.[x] || !outer[y + 1]?.[x] || !outer[y]?.[x - 1] || !outer[y]?.[x + 1];
      if (!edge) continue;
      const a = Math.atan2(y - 9.5, x - 9.5);
      const seg = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 12 + frame * 0.5) % 2;
      if (seg === 0) p.px(x, y, frame === 0 ? 0xffffff : COL.gold[2]);
    }
  }
}

function launchArrow(p: Paint, frame: number): void {
  const col = frame === 0 ? 0xffffff : COL.gold[2];
  const rows = ['#.......', '##......', '.##.....', '..##....', '..##....', '.##.....', '##......', '#.......'];
  for (const ox of [0, 5]) {
    rows.forEach((r, y) => {
      for (let x = 0; x < r.length; x++) if (r[x] === '#') p.px(ox + x, y, col);
    });
  }
}

// ---- bumpers -------------------------------------------------------------------------------------

function bumper(p: Paint, frame: 0 | 1 | 2): void {
  const k = COL.pink;
  const m = ellipseMask(20, 20);
  p.mask(m, frame === 2 ? 0xffffff : COL.gold[1], INK);
  const inner = ellipseMask(14, 14);
  p.mask(inner, frame === 2 ? COL.gold[2] : frame === 0 ? k[2] : k[1], INK, 3, 3);
  const core = ellipseMask(6, 6);
  p.mask(core, frame === 2 ? 0xffffff : k[3], undefined, 7, 7);
  p.rect(6, 5, 3, 1, 0xffffff);
  p.px(5, 6, 0xffffff);
}

// ---- security drone ------------------------------------------------------------------------------

/** 24x24 round drone: dark hull, red eye, two rotor blades that swap between frames 0 and 1. */
function drone(p: Paint, frame: 0 | 1 | 2): void {
  const hull = frame === 2 ? 0xffffff : 0x625565;
  const m = ellipseMask(20, 16);
  p.mask(m, hull, INK, 2, 6);
  p.rect(5, 9, 14, 2, frame === 2 ? 0xc7dcd0 : 0x9babb2);
  // eye
  p.rect(10, 12, 4, 4, INK);
  p.rect(11, 13, 2, 2, frame === 2 ? 0xffffff : 0xe83b3b);
  // rotors
  const blade = frame === 0 ? [[0, 4, 9], [15, 4, 9]] : [[1, 3, 7], [16, 3, 7]];
  for (const [x, y, w] of blade) {
    p.rect(x, y, w, 2, INK);
    p.rect(x + 1, y, w - 2, 1, 0xc7dcd0);
  }
  p.rect(11, 4, 2, 3, INK);
}

// ---- small FX and HUD ----------------------------------------------------------------------------

function sparkle(p: Paint, f: number): void {
  const s = [
    ['...#....', '........', '........', '#.....#.', '........', '........', '...#....', '........'],
    ['........', '...#....', '..###...', '.##.##..', '..###...', '...#....', '........', '........'],
    ['...#....', '...#....', '...#....', '#######.', '...#....', '...#....', '...#....', '........'],
    ['........', '........', '...#....', '..#.#...', '...#....', '........', '........', '........'],
  ][f];
  p.ascii(s, { '#': f === 2 ? 0xffffff : COL.gold[2] }, 0, 0);
  if (f === 2) p.px(3, 3, COL.gold[2]);
}

function poof(p: Paint, f: number): void {
  const r = [4, 7, 9, 10][f];
  const col = [0xffffff, COL.pale[1], COL.pale[0], 0x7f708a][f];
  for (const [cx, cy, s] of [[8, 10, 1], [15, 9, 0.8], [12, 12, 0.9]] as const) {
    const rr = Math.max(2, Math.round(r * s));
    const m = ellipseMask(rr * 2, Math.max(2, Math.round(rr * 1.6)));
    if (f === 3) {
      // last frame: broken ring
      for (let y = 0; y < m.length; y++) for (let x = 0; x < m[y].length; x++) if (m[y][x] && (x + y) % 3 === 0) p.px(cx - rr + x, cy - Math.round(rr * 0.8) + y, col);
    } else {
      p.mask(m, col, undefined, cx - rr, cy - Math.round(rr * 0.8));
    }
  }
}

function multBadge(p: Paint, n: '2' | '3'): void {
  const g = COL.gold;
  const c = n === '3' ? [g[1], g[2], 0xffffff] : [g[0], g[1], g[2]];
  const m = emptyMask(24, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 24; x++) m[y][x] = !((y < 2 || y > 13) && (x < 2 || x > 21)) && !((y === 0 || y === 15) && (x < 3 || x > 20));
  p.mask(m, c[1], INK);
  for (let x = 2; x < 22; x++) {
    if (p.has(x, 1)) p.px(x, 1, c[2]);
    p.px(x, 14, c[0]);
  }
  glyphText(p, `x${n}`, Math.floor((24 - glyphWidth(`x${n}`)) / 2), 4, INK);
}

function clock(p: Paint, f: number): void {
  const m = ellipseMask(24, 24);
  p.mask(m, 0xe83b3b, INK);
  p.mask(ellipseMask(18, 18), 0xffffff, undefined, 3, 3);
  for (const [x, y] of [[11, 4], [12, 4], [11, 19], [12, 19], [4, 11], [4, 12], [19, 11], [19, 12]] as const) p.px(x, y, INK);
  p.rect(11, 7, 2, 5, INK);
  if (f === 0) p.rect(12, 11, 5, 2, INK);
  else p.rect(7, 11, 5, 2, INK);
  p.rect(10, 0, 4, 2, INK);
  p.rect(9, 1, 6, 1, f === 0 ? 0xf9c22b : 0xffffff);
}

const TROPHY16 = [
  '...########...',
  '.#.#yyyyyy#.#.',
  '#y##yYyyyy##y#',
  '#y.#yYyyyy#.y#',
  '.#y#yyyyyo#y#.',
  '..##yyyyyo##..',
  '....#yyyo#....',
  '.....#oo#.....',
  '......#o#.....',
  '.....#yyo#....',
  '....#oooooo#..',
  '....########..',
];

function cardIcon(p: Paint, kind: string): void {
  switch (kind) {
    case 'trophy':
      p.ascii(TROPHY16, { '#': INK, y: COL.gold[1], Y: 0xffffff, o: COL.gold[0] }, 1, 2);
      break;
    case 'block':
      bevelBox(p, 0, 3, 16, 11, COL.teal[0], COL.teal[1], COL.teal[2]);
      break;
    case 'mult':
      iconMult(p, '2');
      break;
    case 'goal': {
      // a ball flying into a net
      for (let y = 1; y < 15; y += 3) p.rect(10, y, 5, 1, COL.pale[0]);
      for (let x = 10; x < 16; x += 2) p.rect(x, 1, 1, 14, COL.pale[0]);
      p.rect(9, 0, 1, 16, INK);
      p.mask(ellipseMask(7, 7), COL.gold[1], INK, 1, 5);
      p.rect(0, 8, 1, 1, COL.gold[2]);
      break;
    }
    case 'lost': {
      p.mask(ellipseMask(9, 9), COL.stone[3], INK, 3, 1);
      p.ascii(['#####', '.###.', '..#..'], { '#': 0xe83b3b }, 5, 12);
      p.rect(4, 13, 1, 1, INK);
      break;
    }
    case 'total': {
      for (const [y, c] of [[11, COL.gold[0]], [7, COL.gold[1]], [3, COL.gold[2]]] as const) {
        p.rect(2, y, 12, 4, INK);
        p.rect(3, y + 1, 10, 2, c);
      }
      break;
    }
  }
}

function crown(p: Paint): void {
  const rows = [
    '..#........#........#...',
    '.#Y#......#Y#......#Y#..',
    '.#y#..#...#y#...#..#y#..',
    '.#yy##y#.#yyy#.#y##yy#..',
    '.#yyyyyy#yyyyy#yyyyyy#..',
    '.#yyyyyyyyyyyyyyyyyyy#..',
    '.#ywwyyyyyrryyyyyywwy#..',
    '.#yyyyyyyyyyyyyyyyyyy#..',
    '.#ooooooooooooooooooo#..',
    '.#####################..',
  ];
  p.ascii(rows, { '#': INK, y: COL.gold[1], Y: 0xffffff, o: COL.gold[0], w: 0xffffff, r: 0xe83b3b }, 1, 3);
}

// ---- strip pieces --------------------------------------------------------------------------------

function stripPlank(p: Paint, v: 0 | 1): void {
  const w = COL.wood;
  p.rect(0, 0, 36, 8, INK);
  p.rect(0, 1, 36, 6, w[2]);
  p.rect(0, 1, 36, 2, w[3]);
  p.rect(0, 6, 36, 1, w[1]);
  p.rect(v === 0 ? 0 : 17, 1, 1, 6, w[0]);
  p.rect(35, 1, 1, 6, w[0]);
  const grain = v === 0 ? [[4, 4, 9], [17, 5, 10], [28, 4, 5]] : [[2, 5, 8], [20, 4, 7], [11, 4, 4]];
  for (const [x, y, l] of grain) p.rect(x, y, l, 1, w[1]);
  for (const x of [3, 31]) {
    p.px(x, 4, COL.pale[0]);
    p.px(x, 3, COL.pale[2]);
  }
}

function ropePost(p: Paint): void {
  p.rect(1, 2, 2, 18, COL.wood[1]);
  p.rect(1, 2, 1, 18, COL.wood[2]);
  p.rect(0, 0, 4, 3, COL.wood[0]);
  p.rect(1, 0, 2, 1, COL.wood[3]);
}

/** Which of the three hand-drawn strip looks a story map borrows while its painted atlas is missing. */
const STYLE: Record<ArenaId, 'canyon' | 'rooftop' | 'mansion'> = {
  canyon: 'canyon', rooftop: 'rooftop', mansion: 'mansion',
  nakatomato: 'rooftop', nostromop: 'rooftop', volcano_lair: 'canyon', thunderdump: 'canyon',
};

const ARENA_SURF: Record<ArenaId, { top: number; light: number; base: number; dark: number; spot: number }> = {
  canyon: { top: 0xfbb954, light: 0xe6904e, base: 0xcd683d, dark: 0x9e4539, spot: 0x7a3045 },
  rooftop: { top: 0xc7dcd0, light: 0x9babb2, base: 0x7f708a, dark: 0x625565, spot: 0x3e3546 },
  mansion: { top: 0xffffff, light: 0xc7dcd0, base: 0x9babb2, dark: 0x7f708a, spot: 0xf9c22b },
  nakatomato: { top: 0xc7dcd0, light: 0x9babb2, base: 0x7f708a, dark: 0x625565, spot: 0xe83b3b },
  nostromop: { top: 0xc7dcd0, light: 0x8ff8e2, base: 0x625565, dark: 0x3e3546, spot: 0xf9c22b },
  volcano_lair: { top: 0xfbb954, light: 0xe6904e, base: 0x7a3045, dark: 0x45293f, spot: 0xe83b3b },
  thunderdump: { top: 0xfbb954, light: 0xe6904e, base: 0xcd683d, dark: 0x9e4539, spot: 0x7a3045 },
};

function ledge(p: Paint, a: ArenaId): void {
  const s = ARENA_SURF[a];
  p.rect(0, 0, 36, 8, s.base);
  p.rect(0, 0, 36, 1, INK);
  p.rect(0, 1, 36, 2, s.light);
  p.rect(0, 1, 36, 1, s.top);
  p.rect(0, 7, 36, 1, s.dark);
  if (STYLE[a] === 'canyon') {
    for (const [x, y] of [[5, 4], [14, 5], [22, 4], [30, 5], [9, 6], [26, 6]] as const) p.px(x, y, s.dark);
  } else if (STYLE[a] === 'rooftop') {
    for (let x = 0; x < 36; x += 12) p.rect(x, 3, 1, 4, s.dark);
    p.rect(0, 5, 36, 1, s.dark);
  } else {
    for (let x = 2; x < 36; x += 9) p.rect(x, 4, 2, 3, s.dark);
    p.rect(0, 3, 36, 1, s.spot);
  }
}

function ledgeEnd(p: Paint, a: ArenaId): void {
  const s = ARENA_SURF[a];
  if (STYLE[a] === 'canyon') {
    // wooden anchor post with rope
    p.rect(3, 0, 6, 16, INK);
    p.rect(4, 1, 4, 15, COL.wood[2]);
    p.rect(4, 1, 1, 15, COL.wood[3]);
    p.rect(7, 1, 1, 15, COL.wood[1]);
    p.rect(2, 5, 8, 2, COL.lime[0]);
  } else if (STYLE[a] === 'rooftop') {
    // steel pole with a warning light
    p.rect(4, 3, 4, 13, INK);
    p.rect(5, 4, 2, 12, s.light);
    p.rect(3, 0, 6, 4, INK);
    p.rect(4, 1, 4, 2, 0xf9c22b);
  } else {
    // marble newel post with a gold knob
    p.rect(2, 3, 8, 13, INK);
    p.rect(3, 4, 6, 12, s.light);
    p.rect(3, 4, 1, 12, s.top);
    p.rect(8, 4, 1, 12, s.dark);
    p.rect(4, 0, 4, 4, INK);
    p.rect(5, 1, 2, 2, COL.gold[1]);
  }
}

function rock(p: Paint, a: ArenaId): void {
  const s = ARENA_SURF[a];
  if (STYLE[a] === 'canyon') {
    const m = emptyMask(48, 24);
    for (let y = 0; y < 24; y++) for (let x = 0; x < 48; x++) m[y][x] = !(y < 3 && (x < 3 || x > 44)) && !(y < 1 && (x < 5 || x > 42));
    p.mask(m, s.base, INK);
    p.rect(2, 1, 44, 2, s.top);
    for (const y of [8, 14, 19]) p.rect(1, y, 46, 1, s.dark);
    for (const [x, y, w] of [[6, 5, 8], [24, 11, 12], [10, 16, 6], [34, 5, 6]] as const) p.rect(x, y, w, 1, s.light);
    p.rect(40, 3, 7, 21, s.dark);
  } else if (STYLE[a] === 'rooftop') {
    // AC unit with a fan grille and a small neon sign
    p.rect(0, 0, 48, 24, INK);
    p.rect(1, 1, 46, 22, s.base);
    p.rect(1, 1, 46, 2, s.top);
    p.rect(44, 3, 3, 20, s.dark);
    p.rect(5, 6, 14, 14, INK);
    p.rect(6, 7, 12, 12, s.dark);
    for (let y = 8; y < 18; y += 2) p.rect(6, y, 12, 1, s.base);
    p.rect(24, 7, 16, 8, INK);
    p.rect(25, 8, 14, 6, 0x45293f);
    p.rect(26, 9, 12, 1, COL.pink[2]);
    p.rect(26, 12, 12, 1, COL.pink[2]);
    p.rect(26, 9, 1, 4, COL.pink[2]);
    p.rect(37, 9, 1, 4, COL.pink[2]);
  } else {
    // marble pedestal with gold trim
    p.rect(4, 0, 40, 24, INK);
    p.rect(5, 1, 38, 22, s.light);
    p.rect(5, 1, 38, 2, s.top);
    p.rect(5, 4, 38, 2, COL.gold[1]);
    p.rect(5, 5, 38, 1, COL.gold[0]);
    p.rect(38, 6, 5, 17, s.dark);
    for (const x of [12, 20, 28]) p.rect(x, 8, 1, 13, s.base);
    p.rect(0, 20, 48, 4, INK);
    p.rect(1, 21, 46, 2, s.base);
  }
}

const TROPHY32 = [
  '.......################.........',
  '......#YYYYYYyyyyyyyyyo#........',
  '..#####YyyyyyyyyyyyyyyyO#####...',
  '.#yyyy#YyyyyyyyyyyyyyyyO#yyyy#..',
  '#y####YyyyyyyyyyyyyyyyyO####y#..',
  '#y#..#YyyyyyyyyyyyyyyyoO#..#y#..',
  '#y#..#YyyyyyyyyyyyyyyyoO#..#y#..',
  '#y#..#YyyyyyyyyyyyyyyyoO#..#y#..',
  '.#y#.#yyyyyyyyyyyyyyyyoO#.#y#...',
  '..#y##yyyyyyyyyyyyyyyyoO##y#....',
  '...#yy#yyyyyyyyyyyyyyooO#yy#....',
  '....##.#yyyyyyyyyyyyyoO#.##.....',
  '........#yyyyyyyyyyyoO#.........',
  '.........#yyyyyyyyyoO#..........',
  '..........##yyyyyoO##...........',
  '............#yyyoO#.............',
  '.............#yoO#..............',
  '.............#yoO#..............',
  '.............#yoO#..............',
  '............#yyoOO#.............',
  '..........##yyyyoOO##...........',
  '.........#yyyyyyyoOOO#..........',
  '........#############...........',
  '........#rrrrrrrrrrrrR#.........',
  '........#rWWWWWWWWWWrR#.........',
  '........#rrrrrrrrrrrrR#.........',
  '........###############.........',
];

function trophy(p: Paint, f: number): void {
  p.ascii(TROPHY32, {
    '#': INK, y: COL.gold[1], Y: 0xffffff, o: COL.gold[0], O: 0x9e4539,
    r: 0x6b3e75, R: 0x45293f, W: 0xa884f3,
  }, 3, 4);
  if (f === 1) {
    for (const [x, y] of [[12, 7], [11, 8], [12, 8], [13, 8], [12, 9], [8, 1], [26, 2]] as const) p.px(x, y, 0xffffff);
    p.px(8, 0, COL.gold[2]);
    p.px(26, 1, COL.gold[2]);
  }
}


// ---- extra HUD / FX pieces -------------------------------------------------------------------------

function stampPlate(p: Paint): void {
  // cut-corner gold plate with a dark face, so white display text reads on it
  const m = emptyMask(80, 28);
  for (let y = 0; y < 28; y++) {
    const inset = y < 4 ? 4 - y : y > 23 ? y - 23 : 0;
    for (let x = inset; x < 80 - inset; x++) m[y][x] = true;
  }
  p.mask(m, COL.gold[1], INK);
  for (let y = 3; y < 25; y++) for (let x = 3; x < 77; x++) if (p.has(x - 2, y) && p.has(x + 2, y) && p.has(x, y - 2) && p.has(x, y + 2)) p.px(x, y, 0x45293f);
  for (let x = 5; x < 75; x++) p.px(x, 1, COL.gold[2]);
}

function goalStripe(p: Paint): void {
  // hazard stripes (reserved danger look): yellow / ink diagonals
  for (let y = 0; y < 20; y++) for (let x = 0; x < 18; x++) p.px(x, y, ((x + y) >> 2) % 2 === 0 ? COL.gold[1] : INK);
}

function dashStreak(p: Paint, f: number): void {
  const c = [0xffffff, COL.pale[1], COL.pale[0]][f];
  const len = [24, 18, 12][f];
  const top = Math.floor((24 - len) / 2);
  for (const x of [1, 5, 9]) p.rect(x, top + (x === 5 ? 0 : 3), 2, len - (x === 5 ? 0 : 6), c);
}

// ---- frame list ----------------------------------------------------------------------------------

/** Every code-drawn frame, ART_NEEDS names (players p1..p4, so heats with P3/P4 work too). */
export function codeFrames(): FrameDef[] {
  const f: FrameDef[] = [];
  const add = (name: string, w: number, h: number, paint: (p: Paint) => void) => f.push({ name, w, h, paint });

  add('brick_color_a_0', 24, 20, (p) => colorBrick(p, COL.orange));
  add('brick_color_b_0', 24, 20, (p) => colorBrick(p, COL.red));
  add('brick_color_c_0', 24, 20, (p) => colorBrick(p, COL.yellow));
  add('brick_big_0', 24, 20, (p) => bigBrick(p, false));
  add('brick_big_1', 24, 20, (p) => bigBrick(p, true));
  add('brick_plank_0', 24, 20, (p) => plankBrick(p, false));
  add('brick_plank_1', 24, 20, (p) => plankBrick(p, true));
  add('brick_stone_0', 24, 20, stoneBrick);
  add('brick_x2_0', 24, 20, (p) => multBrick(p, '2'));
  add('brick_x3_0', 24, 20, (p) => multBrick(p, '3'));
  add('brick_jinx_0', 24, 20, jinxBrick);
  add('brick_wide_0', 24, 20, wideBrick);
  add('brick_twin_0', 24, 20, twinBrick);
  add('brick_tnt_0', 24, 20, (p) => tntBrick(p, 0));
  add('brick_tnt_1', 24, 20, (p) => tntBrick(p, 1));
  add('brick_flash_0', 24, 20, (p) => p.rect(0, 0, 24, 20, 0xffffff));
  for (let i = 0; i < 4; i++) add(`brick_poof_${i}`, 24, 20, (p) => poof(p, i));
  for (let i = 0; i < 4; i++) add(`brick_plank_sparkle_${i}`, 8, 8, (p) => sparkle(p, i));

  add('icon_x2', 16, 16, (p) => iconMult(p, '2'));
  add('icon_x3', 16, 16, (p) => iconMult(p, '3'));
  add('icon_jinx', 16, 16, iconJinx);
  add('icon_wide', 16, 16, iconWide);
  add('icon_twin', 16, 16, iconTwin);
  add('icon_tnt', 16, 16, iconTnt);

  for (let i = 0; i < 4; i++) {
    const n = i + 1;
    add(`shield_p${n}_cap_top`, 12, 12, (p) => shieldCap(p, i, true));
    add(`shield_p${n}_mid`, 12, 12, (p) => shieldMid(p, i));
    add(`shield_p${n}_cap_bottom`, 12, 12, (p) => shieldCap(p, i, false));
    for (const k of [0, 1, 2] as const) add(`ball_p${n}_${k}`, 12, 12, (p) => ballFrame(p, i, k));
    add(`trail_p${n}`, 5, 5, (p) => p.ascii(MARKS_SOLID[PLAYER_SHAPES[i]], { '#': PLAYER_COLORS[i] }));
  }
  add('ball_twin_ring_0', 20, 20, (p) => twinRing(p, 0));
  add('ball_twin_ring_1', 20, 20, (p) => twinRing(p, 1));
  add('launch_arrow_0', 16, 8, (p) => launchArrow(p, 0));
  add('launch_arrow_1', 16, 8, (p) => launchArrow(p, 1));

  add('bumper_0', 20, 20, (p) => bumper(p, 0));
  add('bumper_1', 20, 20, (p) => bumper(p, 1));
  add('bumper_hit', 20, 20, (p) => bumper(p, 2));

  add('hud_mult_x2', 24, 16, (p) => multBadge(p, '2'));
  add('hud_mult_x3', 24, 16, (p) => multBadge(p, '3'));
  add('hud_safety_clock_0', 24, 24, (p) => clock(p, 0));
  add('hud_safety_clock_1', 24, 24, (p) => clock(p, 1));
  for (const k of ['trophy', 'block', 'mult', 'goal', 'lost', 'total']) add(`card_icon_${k}`, 16, 16, (p) => cardIcon(p, k));
  add('card_crown', 24, 16, crown);
  add('card_stamp_plate', 80, 28, stampPlate);
  add('hud_timer_wide', 16, 16, iconWide);
  add('hud_timer_twin', 16, 16, iconTwin);
  add('fx_goal_stripe', 18, 20, goalStripe);
  for (let i = 0; i < 3; i++) add(`fx_dash_${i}`, 12, 24, (p) => dashStreak(p, i));

  add('strip_plank_a', 36, 8, (p) => stripPlank(p, 0));
  add('strip_plank_b', 36, 8, (p) => stripPlank(p, 1));
  add('strip_rope_post', 4, 20, ropePost);
  add('strip_trophy_0', 32, 32, (p) => trophy(p, 0));
  add('strip_trophy_1', 32, 32, (p) => trophy(p, 1));
  add('drone_0', 24, 24, (p) => drone(p, 0));
  add('drone_1', 24, 24, (p) => drone(p, 1));
  add('drone_hit', 24, 24, (p) => drone(p, 2));
  for (const a of ['canyon', 'rooftop', 'mansion', 'nakatomato', 'nostromop', 'volcano_lair', 'thunderdump'] as const) {
    add(`strip_${a}_ledge`, 36, 8, (p) => ledge(p, a));
    add(`strip_${a}_ledge_end`, 12, 16, (p) => ledgeEnd(p, a));
    add(`strip_${a}_rock`, 48, 24, (p) => rock(p, a));
  }
  return f;
}
