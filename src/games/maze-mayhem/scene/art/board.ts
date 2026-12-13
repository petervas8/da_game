/**
 * The static maze: floor, chunky walls, pens and the chaser hatch, painted once per maze into one
 * 912x528 texture. Everything dynamic (prints, pickups, crates, heroes) sits on top of it.
 */
import type * as Phaser from 'phaser';
import { PLAYER_COLORS, PLAYER_SHAPES } from '@/core/contracts';
import { TILE } from '../../data/tuning';
import type { MazeGrid } from '../../sim/types';
import { Buf, bufTexture, hash2, INK } from './buf';
import { THEME_ART, type ThemeArt } from './themes';

export const BOARD_W = 912;
export const BOARD_H = 528;
const FRONT = 10;

export function boardKey(grid: MazeGrid): string {
  return `mm_board_${grid.id}`;
}

function paintFloor(b: Buf, th: ThemeArt, x0: number, y0: number, c: number, r: number): void {
  b.rect(x0, y0, TILE, TILE, th.floor);
  const h = hash2(c, r);
  for (let i = 0; i < 4; i++) {
    const hh = hash2(c * 7 + i, r * 13 + i, 5);
    const x = x0 + 3 + (hh % 40);
    const y = y0 + 3 + ((hh >>> 8) % 40);
    const col = th.specks[(hh >>> 16) % th.specks.length];
    b.px(x, y, col);
    if ((hh >>> 20) % 3 === 0) b.px(x + 1, y, col);
  }
  if (th.seam !== null) {
    b.rect(x0, y0 + TILE - 1, TILE, 1, th.seam);
    b.rect(x0 + TILE - 1, y0, 1, TILE, th.seam);
    if (h % 4 === 0) b.rect(x0 + 6 + (h % 20), y0 + 10, 9, 1, th.seam);
  }
}

function paintWall(b: Buf, th: ThemeArt, grid: MazeGrid, x0: number, y0: number, c: number, r: number, theme: MazeGrid['theme']): void {
  const isWall = (cc: number, rr: number): boolean => {
    if (cc < 0 || rr < 0 || cc >= grid.cols || rr >= grid.rows) return true;
    const k = grid.tiles[rr * grid.cols + cc];
    return k === 'wall' || k === 'exit';
  };
  const up = isWall(c, r - 1);
  const down = isWall(c, r + 1);
  const left = isWall(c - 1, r);
  const right = isWall(c + 1, r);
  const front = down ? 0 : FRONT;
  const topH = TILE - front;
  b.rect(x0, y0, TILE, topH, th.wallTop);
  if (theme === 'jungle') {
    // Layer short, staggered sprays so connected tiles read as a single hedge.
    for (let row = 0; row < topH - 5; row += 6) {
      for (let col = 0; col < TILE; col += 8) {
        const h = hash2(x0 + col, y0 + row, 91);
        const x = x0 + col + h % 3;
        const y = y0 + row + 1 + (h >>> 8) % 2;
        const atEdge = row < 6 && !up;
        const leaf = atEdge ? 0xb2ba90 : h % 3 === 0 ? th.wallLight : th.wallTop;
        if (!atEdge && h % 5 === 0) continue;
        b.rect(x, y + 2, 5, 2, th.wallFront);
        b.rect(x + 2, y + 3, 2, 2, th.wallFront);
        b.rect(x, y, 3, 2, leaf);
        b.rect(x + 1, y + 1, 2, 2, leaf);
        b.rect(x + 4, y + 1, 2, 2, th.wallTop);
        if (h % 13 === 0) b.rect(x + 3, y, 2, 1, 0xb2ba90);
      }
    }
  } else {
    for (let i = 0; i < 14; i++) {
      const hh = hash2(c * 11 + i, r * 17 + i, 9);
      const x = x0 + 2 + (hh % 42);
      const y = y0 + 2 + ((hh >>> 8) % (topH - 5));
      if (theme === 'ruins') {
        if (i % 5 === 0) b.rect(x, y, 4, 1, th.wallDark);
        else b.px(x, y, th.wallLight);
      } else if (i % 2 === 0) b.rect(x, y, 3, 1, th.wallLight);
      else b.px(x, y, th.wallFront);
    }
  }
  if (theme === 'ruins') {
    // stone block seams
    b.rect(x0, y0 + 23, TILE, 1, th.wallDark);
    b.rect(x0 + 15 + ((c + r) % 2) * 17, y0, 1, 23, th.wallDark);
    b.rect(x0 + 8 + ((c + r) % 2) * 20, y0 + 24, 1, Math.max(0, topH - 24), th.wallDark);
    if (hash2(c, r, 3) % 5 === 0) b.rect(x0 + 18, y0 + 11, 12, 2, th.deco[0]);
  }
  if (theme === 'snow' && hash2(c, r, 4) % 6 === 0) {
    b.rect(x0 + 20, y0 + 6, 4, 14, th.deco[2]);
    b.rect(x0 + 20, y0 + 6, 4, 3, INK);
  }
  // light top-left edges where the wall meets open floor
  if (!up) b.rect(x0, y0, TILE, 3, th.wallLight);
  if (!left) b.rect(x0, y0, 3, topH, th.wallLight);
  if (!right) b.rect(x0 + TILE - 2, y0, 2, topH, th.wallFront);
  if (front > 0) {
    b.rect(x0, y0 + topH, TILE, front, th.wallFront);
    b.rect(x0, y0 + topH, TILE, 2, th.wallDark);
    for (let i = 0; i < 6; i++) {
      const v = hash2(c, i, r) % 4;
      const x = x0 + 2 + i * 8;
      b.rect(x, y0 + topH, 5, v + 2, theme === 'jungle' ? th.wallTop : th.wallDark);
      b.rect(x + 1, y0 + topH + 2, 2, v + 2, th.wallDark);
    }
  }
  // ink on every edge facing the corridor
  if (!up) b.rect(x0, y0, TILE, 1, INK);
  if (!left) b.rect(x0, y0, 1, TILE, INK);
  if (!right) b.rect(x0 + TILE - 1, y0, 1, TILE, INK);
  if (!down) b.rect(x0, y0 + TILE - 1, TILE, 1, INK);
  // inner corners (both neighbours are wall but the diagonal is open)
  const diag = (dc: number, dr: number): boolean => !isWall(c + dc, r + dr);
  if (up && left && diag(-1, -1)) b.rect(x0, y0, 2, 2, INK);
  if (up && right && diag(1, -1)) b.rect(x0 + TILE - 2, y0, 2, 2, INK);
  if (down && left && diag(-1, 1)) b.rect(x0, y0 + TILE - 2, 2, 2, INK);
  if (down && right && diag(1, 1)) b.rect(x0 + TILE - 2, y0 + TILE - 2, 2, 2, INK);
}

function paintPen(b: Buf, th: ThemeArt, x0: number, y0: number, owner: number, used: boolean): void {
  b.rect(x0 + 2, y0 + 2, TILE - 4, TILE - 4, INK);
  b.rect(x0 + 3, y0 + 3, TILE - 6, TILE - 6, used ? 0x9babb2 : 0x625565);
  b.rect(x0 + 3, y0 + 3, TILE - 6, 2, used ? 0xc7dcd0 : 0x7f708a);
  b.rect(x0 + 3, y0 + 3, 2, TILE - 6, used ? 0xc7dcd0 : 0x7f708a);
  b.rect(x0 + 6, y0 + 6, TILE - 12, TILE - 12, used ? 0xc7dcd0 : 0x7f708a);
  for (const [dx, dy] of [[7, 7], [TILE - 13, 7], [7, TILE - 13], [TILE - 13, TILE - 13]]) b.rect(x0 + dx, y0 + dy, 6, 2, th.shade, 160);
  if (used) b.shape(PLAYER_SHAPES[owner], x0 + 24, y0 + 24, 9, PLAYER_COLORS[owner]);
  else for (let i = 0; i < 4; i++) b.rect(x0 + 10 + i * 8, y0 + 12 + i * 5, 6, 3, 0xf9c22b, 120);
}

function paintHatch(b: Buf, x0: number, y0: number): void {
  // The hatch is walkable. Keep it flatter and lighter than a prop.
  b.rect(x0 + 7, y0 + 8, 34, 32, 0xab947a);
  b.rect(x0 + 8, y0 + 9, 32, 30, 0x9babb2);
  for (let i = 0; i < 4; i++) {
    b.rect(x0 + 12, y0 + 14 + i * 6, 24, 2, 0x625565);
    b.rect(x0 + 12, y0 + 16 + i * 6, 24, 1, 0xc7dcd0);
  }
}

/** `slots[i]` = player slot (colour, shape) of sim seat i; pens of missing seats are drawn closed. */
export function ensureBoard(scene: Phaser.Scene, grid: MazeGrid, slots: readonly number[]): string {
  const key = `${boardKey(grid)}_${slots.join('')}`;
  const th = THEME_ART[grid.theme];
  return bufTexture(scene, key, BOARD_W, BOARD_H, (b) => {
    for (let r = 0; r < grid.rows; r++) {
      for (let c = 0; c < grid.cols; c++) {
        const k = grid.tiles[r * grid.cols + c];
        const x0 = c * TILE;
        const y0 = r * TILE;
        if (k === 'wall' || k === 'exit') paintWall(b, th, grid, x0, y0, c, r, grid.theme);
        else paintFloor(b, th, x0, y0, c, r);
      }
    }
    // Cast shadow under each wall's front face, then pens and the hatch
    for (let r = 1; r < grid.rows; r++) {
      for (let c = 0; c < grid.cols; c++) {
        const k = grid.tiles[r * grid.cols + c];
        const above = grid.tiles[(r - 1) * grid.cols + c];
        if (k !== 'wall' && k !== 'exit' && above === 'wall') {
          b.rect(c * TILE, r * TILE, TILE, 2, grid.theme === 'jungle' ? 0xfca790 : th.specks[0]);
        }
      }
    }
    for (let r = 0; r < grid.rows; r++) {
      for (let c = 0; c < grid.cols; c++) {
        const i = r * grid.cols + c;
        if (grid.tiles[i] === 'pen') paintPen(b, th, c * TILE, r * TILE, slots[grid.penOwner[i]] ?? 0, grid.penOwner[i] < slots.length);
      }
    }
    paintHatch(b, grid.chaserSpawn.c * TILE, grid.chaserSpawn.r * TILE);
    if (grid.theme === 'jungle') {
      // A low rope fence and fronds live entirely on the outside wall.
      for (const side of [0, grid.cols - 1]) {
        const x = side * TILE;
        const post = x + (side === 0 ? 11 : 29);
        for (let row = 0; row < grid.rows; row++) {
          if (grid.tiles[row * grid.cols + side] === 'exit') continue;
          const y = row * TILE;
          b.rect(post + 2, y, 4, TILE, 0x313638);
          b.rect(post + 2, y, 2, TILE, 0x966c6c);
          b.rect(post - 1, y + 16, 10, 18, 0x3e3546);
          b.rect(post, y + 15, 8, 16, 0x625565);
          b.rect(post, y + 15, 8, 5, 0xab947a);
          for (const dy of [22, 26]) b.rect(post - 2, y + dy, 12, 2, 0x966c6c);
          const base = side === 0 ? x + 2 : x + 45;
          for (const slope of [-1, -0.5, 0, 0.6, 1.15]) {
            const len = 19 + hash2(row, Math.round(slope * 10)) % 14;
            for (let i = 0; i < len; i++) {
              const xx = base + (side === 0 ? i : -i);
              const yy = y + 15 + Math.round(i * slope * 0.52 + i * i * 0.014);
              const thick = Math.ceil(3 * Math.sin(i / len * Math.PI));
              b.rect(xx, yy - thick, 1, thick * 2 + 1, 0x374e4a);
              b.rect(xx, yy - thick, 1, thick, 0x547e64);
              if (i % 5 !== 0) b.px(xx, yy - thick, 0x92a984);
            }
          }
        }
      }
    }
  });
}

/** Dim, cool, quiet backdrop. Only the 24 px sides and 6 px top and bottom bands are ever visible. */
export function ensureBackdrop(scene: Phaser.Scene, theme: MazeGrid['theme']): string {
  const th = THEME_ART[theme];
  return bufTexture(scene, `mm_bg_${theme}`, 960, 540, (b) => {
    b.rect(0, 0, 960, 540, th.bgA);
    for (let i = 0; i < 90; i++) {
      const hh = hash2(i, 3, 77);
      b.ellipse(hh % 960, (hh >>> 10) % 540, 14 + (hh % 18), 8 + ((hh >>> 6) % 12), i % 3 === 0 ? th.bgC : th.bgB);
    }
    if (theme === 'jungle') return;
    for (let y = 0; y < 540; y += 6) {
      b.rect(0, y, 24, 1, th.bgC, 120);
      b.rect(936, y, 24, 1, th.bgC, 120);
    }
    for (let x = 0; x < 24; x += 8) {
      b.rect(x, 0, 1, 540, th.bgC, 110);
      b.rect(936 + x, 0, 1, 540, th.bgC, 110);
    }
  });
}
