/**
 * The static floor: floor tiles, structural walls, furniture, doorways, slime and coin floor, pens
 * and the chaser hatch, stamped once per floor (and look and seat list) from the building kit into
 * one 928 x 480 texture. Everything dynamic (prints, pickups, crates, vents, bookcases, smoke
 * machines, the exit gate, heroes) sits on top of it.
 */
import type * as Phaser from 'phaser';
import { TILE } from '../../data/tuning';
import { layoutFurniture } from '../../data/furniture';
import type { MazeGrid, MazeTheme } from '../../sim/types';
import { bufTexture, hash2 } from './buf';
import { ensureKit, kitKey, TRICK_HOME } from './kit';
import { ensurePenArt, hatchKey, penMarkKey, PEN_SHUT } from './sprites';
import { THEME_ART } from './themes';

export function boardKey(grid: MazeGrid, slots: readonly number[]): string {
  return `mm_board_${grid.id}_${grid.theme}_${slots.join('')}`;
}

/** A structural wall (not furniture, not the exit or a bookcase door). */
export function isStructural(grid: MazeGrid, c: number, r: number): boolean {
  if (c < 0 || r < 0 || c >= grid.cols || r >= grid.rows) return false;
  const i = r * grid.cols + c;
  return grid.tiles[i] === 'wall' && grid.furn[i] === '';
}

/** Wall art frame by neighbour mask (N1 E2 S4 W8; out of bounds and non-walls do not count). */
export function wallMask(grid: MazeGrid, c: number, r: number): number {
  return (isStructural(grid, c, r - 1) ? 1 : 0) | (isStructural(grid, c + 1, r) ? 2 : 0)
    | (isStructural(grid, c, r + 1) ? 4 : 0) | (isStructural(grid, c - 1, r) ? 8 : 0);
}

/**
 * Floor frame per tile. Rooms (regions walled off by structural walls and doorways) get the main
 * floor with some wear; one-tile-wide corridors get the second finish with an accent now and then.
 */
export function floorFrames(grid: MazeGrid): string[] {
  const n = grid.tiles.length;
  const region = new Int32Array(n).fill(-1);
  const out = new Array<string>(n).fill('floor_2');
  const open = (i: number) => !(grid.tiles[i] === 'wall' && grid.furn[i] === '') && !grid.door[i]
    && grid.tiles[i] !== 'secret' && grid.tiles[i] !== 'exit';
  let next = 0;
  for (let s = 0; s < n; s++) {
    if (region[s] >= 0 || !open(s)) continue;
    const cells: number[] = [s];
    region[s] = next;
    for (let k = 0; k < cells.length; k++) {
      const i = cells[k];
      const c = i % grid.cols;
      const r = (i - c) / grid.cols;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc;
        const nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= grid.cols || nr >= grid.rows) continue;
        const j = nr * grid.cols + nc;
        if (region[j] < 0 && open(j)) {
          region[j] = next;
          cells.push(j);
        }
      }
    }
    let c0 = grid.cols;
    let c1 = 0;
    let r0 = grid.rows;
    let r1 = 0;
    for (const i of cells) {
      const c = i % grid.cols;
      const r = (i - c) / grid.cols;
      c0 = Math.min(c0, c);
      c1 = Math.max(c1, c);
      r0 = Math.min(r0, r);
      r1 = Math.max(r1, r);
    }
    const corridor = c0 === c1 || r0 === r1;
    for (const i of cells) {
      const c = i % grid.cols;
      const r = (i - c) / grid.cols;
      const h = hash2(c, r, 61);
      if (corridor) out[i] = c % 2 === 1 && r % 2 === 1 && h % 5 === 0 ? 'floor_3' : 'floor_2';
      else out[i] = h % 9 === 0 ? 'floor_1' : 'floor_0';
    }
    next++;
  }
  return out;
}

/** The furniture pieces of a floor, read back from the per-tile slot letters. */
export function furniturePieces(grid: MazeGrid, theme: MazeTheme) {
  const rows: string[] = [];
  for (let r = 0; r < grid.rows; r++) {
    let line = '';
    for (let c = 0; c < grid.cols; c++) line += grid.furn[r * grid.cols + c] || '.';
    rows.push(line);
  }
  return layoutFurniture(rows, theme).pieces;
}

/** `slots[i]` = player slot (colour, shape) of sim seat i; pens of missing seats are drawn shut. */
export function ensureBoard(scene: Phaser.Scene, grid: MazeGrid, slots: readonly number[]): string {
  const key = boardKey(grid, slots);
  if (scene.textures.exists(key)) return key;
  const b = grid.theme;
  ensureKit(scene, b);
  for (const home of Object.values(TRICK_HOME)) ensureKit(scene, home);
  ensurePenArt(scene);
  const dt = scene.textures.addDynamicTexture(key, grid.cols * TILE, grid.rows * TILE);
  if (!dt) return key;
  const at = (k: string, frame: string | undefined, c: number, r: number) =>
    dt.stamp(k, frame, c * TILE, r * TILE, { originX: 0, originY: 0 });
  const floors = floorFrames(grid);
  for (let r = 0; r < grid.rows; r++) {
    for (let c = 0; c < grid.cols; c++) {
      const i = r * grid.cols + c;
      if (isStructural(grid, c, r)) {
        at(kitKey(b, 'wall'), `wall_${wallMask(grid, c, r)}`, c, r);
        continue;
      }
      at(kitKey(b, 'floor'), floors[i], c, r);
      if (grid.slow[i]) at(kitKey(TRICK_HOME.slime, 'trick'), 'slime', c, r);
      else if (grid.safe[i]) at(kitKey(TRICK_HOME.coin, 'trick'), 'coin', c, r);
      if (grid.door[i]) at(kitKey(b, 'door'), c > 0 && grid.tiles[i - 1] === 'wall' ? 'ns' : 'ew', c, r);
      if (grid.tiles[i] === 'pen') {
        const owner = grid.penOwner[i];
        at(kitKey(b, 'pen'), undefined, c, r);
        at(owner < slots.length ? penMarkKey(slots[owner]) : PEN_SHUT, undefined, c, r);
      }
    }
  }
  for (const p of furniturePieces(grid, b)) at(kitKey(b, 'furn'), p.name, p.c, p.r);
  if (grid.chaserSpawn.c >= 0) at(hatchKey(), undefined, grid.chaserSpawn.c, grid.chaserSpawn.r);
  dt.render();
  return key;
}

/**
 * Dim, cool, quiet backdrop (code version; shipped `mm_bg_<place>` art wins). Only the HUD bands
 * and a 16 px frame show around the 928 x 480 floor.
 */
export function ensureBackdrop(scene: Phaser.Scene, theme: MazeTheme): string {
  const th = THEME_ART[theme];
  return bufTexture(scene, `mm_bg_${theme}`, 960, 540, (b) => {
    b.rect(0, 0, 960, 540, th.bgA);
    for (let i = 0; i < 90; i++) {
      const hh = hash2(i, 3, 77);
      b.ellipse(hh % 960, (hh >>> 10) % 540, 14 + (hh % 18), 8 + ((hh >>> 6) % 12), i % 3 === 0 ? th.bgC : th.bgB);
    }
  });
}
