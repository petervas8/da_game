import { TILE } from '../data/tuning';
import type { Dir, MazeGrid, MazeTheme, Tile, TileKind } from './types';

export const DIRS: readonly Dir[] = ['up', 'left', 'down', 'right'];
export const DX: Record<Dir, number> = { up: 0, down: 0, left: -1, right: 1 };
export const DY: Record<Dir, number> = { up: -1, down: 1, left: 0, right: 0 };
export const OPPOSITE: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };

export function isHorizontal(d: Dir): boolean {
  return d === 'left' || d === 'right';
}

/** Pixel centre of a tile column / row. */
export function centre(n: number): number {
  return n * TILE + TILE / 2;
}

export function tileOf(px: number): number {
  return Math.floor(px / TILE);
}

const LEGAL = new Set(['#', '.', '1', '2', '3', '4', 'E', 'G', 'B', 'H', 'D', 'C']);

export interface ParseMeta {
  id?: string;
  name?: string;
  theme?: MazeTheme;
  tier?: number;
}

/** Parses ASCII rows (see data/mazes.ts for the legend). Throws on malformed input. */
export function parseMaze(rows: readonly string[], meta: ParseMeta = {}): MazeGrid {
  const nRows = rows.length;
  const nCols = rows[0]?.length ?? 0;
  if (nRows < 3 || nCols < 3) throw new Error('maze too small');
  const tiles: TileKind[] = [];
  const penOwner: number[] = [];
  const pens: Tile[] = [0, 1, 2, 3].map(() => ({ c: -1, r: -1 }));
  let exit: Tile = { c: -1, r: -1 };
  let chaserSpawn: Tile = { c: -1, r: -1 };
  const boxes: Tile[] = [];
  const horns: Tile[] = [];
  const carts: Tile[] = [];
  const crates: Tile[] = [];
  for (let r = 0; r < nRows; r++) {
    if (rows[r].length !== nCols) throw new Error(`row ${r} has length ${rows[r].length}`);
    for (let c = 0; c < nCols; c++) {
      const ch = rows[r][c];
      if (!LEGAL.has(ch)) throw new Error(`illegal char '${ch}' at ${c},${r}`);
      let kind: TileKind = 'path';
      let owner = -1;
      if (ch === '#') kind = 'wall';
      else if (ch >= '1' && ch <= '4') {
        kind = 'pen';
        owner = Number(ch) - 1;
        pens[owner] = { c, r };
      } else if (ch === 'E') {
        kind = 'exit';
        exit = { c, r };
      } else if (ch === 'G') chaserSpawn = { c, r };
      else if (ch === 'B') boxes.push({ c, r });
      else if (ch === 'H') horns.push({ c, r });
      else if (ch === 'D') carts.push({ c, r });
      else if (ch === 'C') crates.push({ c, r });
      tiles.push(kind);
      penOwner.push(owner);
    }
  }
  const grid: MazeGrid = {
    id: meta.id ?? 'custom',
    name: meta.name ?? 'Custom',
    theme: meta.theme ?? 'jungle',
    tier: meta.tier ?? 1,
    cols: nCols,
    rows: nRows,
    tiles,
    penOwner,
    pens,
    penMouths: [],
    exit,
    exitMouth: { c: -1, r: -1 },
    chaserSpawn,
    boxes,
    horns,
    carts,
    crates,
  };
  grid.penMouths = pens.map((p) => (p.c < 0 ? { c: -1, r: -1 } : firstPathNeighbour(grid, p)));
  grid.exitMouth = exit.c < 0 ? { c: -1, r: -1 } : firstPathNeighbour(grid, exit);
  return grid;
}

function firstPathNeighbour(g: MazeGrid, t: Tile): Tile {
  for (const d of DIRS) {
    const c = t.c + DX[d];
    const r = t.r + DY[d];
    if (inBounds(g, c, r) && g.tiles[r * g.cols + c] === 'path') return { c, r };
  }
  return { c: -1, r: -1 };
}

export function inBounds(g: { cols: number; rows: number }, c: number, r: number): boolean {
  return c >= 0 && r >= 0 && c < g.cols && r < g.rows;
}

/**
 * Breadth-first distances (in tiles) from `start` over tiles where `pass(index)` is true.
 * The start tile is always included. Unreached tiles stay -1.
 */
export function bfs(
  g: { cols: number; rows: number },
  starts: readonly Tile[],
  pass: (i: number) => boolean,
  out?: Int16Array,
): Int16Array {
  const n = g.cols * g.rows;
  const dist = out ?? new Int16Array(n);
  dist.fill(-1);
  const queue = new Int16Array(n);
  let head = 0;
  let tail = 0;
  for (const s of starts) {
    if (!inBounds(g, s.c, s.r)) continue;
    const i = s.r * g.cols + s.c;
    if (dist[i] !== -1) continue;
    dist[i] = 0;
    queue[tail++] = i;
  }
  while (head < tail) {
    const i = queue[head++];
    const c = i % g.cols;
    const r = (i - c) / g.cols;
    for (let k = 0; k < 4; k++) {
      const nc = c + (k === 1 ? -1 : k === 3 ? 1 : 0);
      const nr = r + (k === 0 ? -1 : k === 2 ? 1 : 0);
      if (nc < 0 || nr < 0 || nc >= g.cols || nr >= g.rows) continue;
      const j = nr * g.cols + nc;
      if (dist[j] !== -1 || !pass(j)) continue;
      dist[j] = dist[i] + 1;
      queue[tail++] = j;
    }
  }
  return dist;
}

/**
 * Checks a hand-made map. Returns a list of problems (empty = valid).
 * `shipped` adds the rules for real levels: 19x11, all four pens, every tool type present.
 */
export function validateMazeRows(rows: readonly string[], shipped = true): string[] {
  const errs: string[] = [];
  let g: MazeGrid;
  try {
    g = parseMaze(rows);
  } catch (e) {
    return [(e as Error).message];
  }
  const at = (c: number, r: number) => rows[r][c];
  const isPath = (c: number, r: number) => g.tiles[r * g.cols + c] === 'path';
  const count = (ch: string) => rows.reduce((n, row) => n + [...row].filter((x) => x === ch).length, 0);

  if (shipped && (g.cols !== 19 || g.rows !== 11)) errs.push(`size ${g.cols}x${g.rows}, want 19x11`);
  for (const ch of shipped ? ['1', '2', '3', '4', 'E', 'G'] : ['1', 'E', 'G']) {
    if (count(ch) !== 1) errs.push(`need exactly one '${ch}', found ${count(ch)}`);
  }
  if (shipped) for (const ch of ['B', 'H', 'D', 'C']) if (count(ch) < 1) errs.push(`no '${ch}' tool`);

  // Border: walls only, apart from the exit (not in a corner).
  for (let r = 0; r < g.rows; r++) {
    for (let c = 0; c < g.cols; c++) {
      const border = r === 0 || c === 0 || r === g.rows - 1 || c === g.cols - 1;
      if (!border) continue;
      const ch = at(c, r);
      if (ch !== '#' && ch !== 'E') errs.push(`border tile ${c},${r} is '${ch}'`);
    }
  }
  if (g.exit.c >= 0) {
    const e = g.exit;
    const onBorder = e.r === 0 || e.c === 0 || e.r === g.rows - 1 || e.c === g.cols - 1;
    if (!onBorder) errs.push('exit is not on the border');
    if (walkableNeighbours(g, e).length !== 1 || g.exitMouth.c < 0) errs.push('exit needs exactly one path neighbour');
  }

  // Pens: one way in, through a path tile.
  g.pens.forEach((p, i) => {
    if (p.c < 0) return;
    const nb = walkableNeighbours(g, p);
    if (nb.length !== 1 || g.penMouths[i].c < 0) errs.push(`pen ${i + 1} needs exactly one path neighbour`);
  });

  // No 2x2 fully open path block.
  for (let r = 0; r + 1 < g.rows; r++) {
    for (let c = 0; c + 1 < g.cols; c++) {
      if (isPath(c, r) && isPath(c + 1, r) && isPath(c, r + 1) && isPath(c + 1, r + 1)) {
        errs.push(`open 2x2 block at ${c},${r}`);
      }
    }
  }

  // Connectivity for heroes, both with crates (as placed) and without.
  const crateSet = new Set(g.crates.map((t) => t.r * g.cols + t.c));
  const walk = (i: number) => g.tiles[i] !== 'wall';
  const walkNoCrate = (i: number) => walk(i) && !crateSet.has(i);
  const firstPen = g.pens.find((p) => p.c >= 0);
  if (firstPen) {
    for (const [label, pass] of [
      ['', walk],
      [' (with crates)', walkNoCrate],
    ] as const) {
      const d = bfs(g, [firstPen], pass);
      for (let i = 0; i < d.length; i++) {
        if (pass(i) && d[i] < 0) {
          errs.push(`tile ${i % g.cols},${Math.floor(i / g.cols)} unreachable${label}`);
          break;
        }
      }
    }
  }

  // Chasers can reach every path tile (pens and exit are not theirs).
  if (g.chaserSpawn.c >= 0) {
    const guard = (i: number) => g.tiles[i] === 'path' && !crateSet.has(i);
    const d = bfs(g, [g.chaserSpawn], guard);
    for (let i = 0; i < d.length; i++) {
      if (guard(i) && d[i] < 0) {
        errs.push('a path tile cannot be reached by chasers');
        break;
      }
    }
    // Pens are safe: the chaser spawn is far from every pen mouth.
    g.penMouths.forEach((m, i) => {
      if (m.c < 0) return;
      const dm = d[m.r * g.cols + m.c];
      if (dm >= 0 && dm < 5) errs.push(`chaser spawn too close to pen ${i + 1} (${dm} tiles)`);
    });
  }

  // Tools never sit on a pen mouth or the exit mouth (a crate there could seal a pen).
  const mouths = new Set([...g.penMouths, g.exitMouth].map((t) => t.r * g.cols + t.c));
  for (const t of [...g.crates, ...g.carts, ...g.boxes, ...g.horns]) {
    if (mouths.has(t.r * g.cols + t.c)) errs.push(`tool on a pen/exit mouth at ${t.c},${t.r}`);
  }
  return errs;
}

function walkableNeighbours(g: MazeGrid, t: Tile): Tile[] {
  const out: Tile[] = [];
  for (const d of DIRS) {
    const c = t.c + DX[d];
    const r = t.r + DY[d];
    if (inBounds(g, c, r) && g.tiles[r * g.cols + c] !== 'wall') out.push({ c, r });
  }
  return out;
}

/** Direction of a one-tile step from a to b (null if they are the same tile). */
export function dirBetween(a: Tile, b: Tile): Dir | null {
  if (b.c > a.c) return 'right';
  if (b.c < a.c) return 'left';
  if (b.r > a.r) return 'down';
  if (b.r < a.r) return 'up';
  return null;
}

export function isOppositeOrSame(a: Dir, b: Dir): boolean {
  return a === b || OPPOSITE[a] === b;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
