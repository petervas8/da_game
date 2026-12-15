import type { Rng } from '@/core/rng';
import { LAYOUTS } from './layouts';
import { TUNING } from './tuning';
import {
  ARENA_IDS,
  CLASSIC_ARENAS,
  type ArenaSetting,
  type BrickType,
  type ExpandedLayout,
  type LayoutDef,
  type LayoutPick,
} from './types';

const { cols: COLS, rows: ROWS } = TUNING.grid;
const HALF = COLS / 2;

/** ASCII character -> brick. `variant` is the colour index for colour bricks. */
export const BRICK_CHARS: Readonly<Record<string, { type: BrickType; variant: number }>> = {
  a: { type: 'color', variant: 0 },
  b: { type: 'color', variant: 1 },
  c: { type: 'color', variant: 2 },
  B: { type: 'big', variant: 0 },
  P: { type: 'plank', variant: 0 },
  '#': { type: 'stone', variant: 0 },
  '2': { type: 'x2', variant: 0 },
  '3': { type: 'x3', variant: 0 },
  J: { type: 'jinx', variant: 0 },
  W: { type: 'wide', variant: 0 },
  T: { type: 'twin', variant: 0 },
  X: { type: 'tnt', variant: 0 },
};

export const SPECIAL_CHARS = ['2', '3', 'J', 'W', 'T', 'X'] as const;

function isLegalChar(ch: string): boolean {
  return ch === '.' || ch in BRICK_CHARS;
}

function mirror(s: string): string {
  return s.split('').reverse().join('');
}

function remixChar(ch: string, remix: number): string {
  const i = (SPECIAL_CHARS as readonly string[]).indexOf(ch);
  if (i < 0 || remix === 0) return ch;
  return SPECIAL_CHARS[(i + remix) % SPECIAL_CHARS.length];
}

/** Build the full 24x22 grid from the left-half ASCII. Never throws; use validateLayout to check. */
export function expandLayout(def: LayoutDef, opts: { flipV?: boolean; remix?: number } = {}): ExpandedLayout {
  const remix = opts.remix ?? 0;
  const half: string[] = def.rows.map((r) =>
    r.split('').map((ch) => remixChar(ch, remix)).join('').padEnd(HALF, '.').slice(0, HALF),
  );
  let rows: string[];
  if (half.length * 2 === ROWS) {
    rows = [...half, ...half.slice().reverse()];
  } else {
    rows = half.slice();
    while (rows.length < ROWS) rows.push('.'.repeat(HALF));
    rows = rows.slice(0, ROWS);
    if (opts.flipV) rows = rows.slice().reverse();
  }
  const cells = rows.map((r) => r + mirror(r));
  const bumpers = (def.bumpers ?? []).map((b) => ({ ...b }));
  const movers = (def.movers ?? []).map((m) => ({ ...m }));
  const drones = (def.drones ?? []).map((d) => ({ ...d }));
  return { id: def.id, arena: def.arena, name: def.name, cols: COLS, rows: ROWS, cells, bumpers, movers, drones };
}

export function countChars(layout: ExpandedLayout, pred: (type: BrickType) => boolean): number {
  let n = 0;
  for (const row of layout.cells) {
    for (const ch of row) {
      const b = BRICK_CHARS[ch];
      if (b && pred(b.type)) n++;
    }
  }
  return n;
}

/** Plain-text picture of an expanded layout, for tests and debugging. */
export function renderLayoutAscii(layout: ExpandedLayout): string {
  return layout.cells.join('\n');
}

/** Planks in the layout, split by half (left columns, right columns). */
export function plankCounts(layout: ExpandedLayout): { total: number; left: number; right: number } {
  let left = 0;
  let right = 0;
  for (const row of layout.cells) {
    for (let c = 0; c < row.length; c++) {
      if (row[c] === 'P') (c < HALF ? left++ : right++);
    }
  }
  return { total: left + right, left, right };
}

/** Cells (as row*COLS+col) that are not stone and can be reached from the given side column. */
function floodFrom(layout: ExpandedLayout, startCol: number): Set<number> {
  const seen = new Set<number>();
  const queue: number[] = [];
  const open = (c: number, r: number) => layout.cells[r][c] !== '#';
  for (let r = 0; r < layout.rows; r++) {
    if (open(startCol, r)) {
      seen.add(r * COLS + startCol);
      queue.push(r * COLS + startCol);
    }
  }
  while (queue.length) {
    const idx = queue.pop()!;
    const c = idx % COLS;
    const r = Math.floor(idx / COLS);
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= COLS || nr >= layout.rows) continue;
      const ni = nr * COLS + nc;
      if (seen.has(ni) || !open(nc, nr)) continue;
      seen.add(ni);
      queue.push(ni);
    }
  }
  return seen;
}

/** Cells a ball can get to (breakable bricks count as passable). Used by the sim for plank respawns. */
export function reachableCells(layout: ExpandedLayout): Set<number> {
  const a = floodFrom(layout, 0);
  const b = floodFrom(layout, COLS - 1);
  const both = new Set<number>();
  for (const i of a) if (b.has(i)) both.add(i);
  return both;
}

/** Minimum planks in a layout: more than the largest steps setting, and a fair share per half. */
export const MIN_PLANKS_TOTAL = TUNING.steps.max + 2;
export const MIN_PLANKS_PER_HALF = Math.ceil(MIN_PLANKS_TOTAL / 2);

/**
 * Returns a list of problems (empty = valid). Checks: shape, legal characters, symmetry,
 * enough planks for each player to win at the biggest steps setting, every plank reachable
 * from both sides, a stone-free route from the left edge to the right edge, no stone overload.
 */
export function validateLayout(def: LayoutDef): string[] {
  const problems: string[] = [];
  const tag = def.id;
  if (def.rows.length !== ROWS / 2 && def.rows.length !== ROWS) {
    problems.push(`${tag}: needs 11 or 22 rows, has ${def.rows.length}`);
  }
  def.rows.forEach((r, i) => {
    if (r.length !== HALF) problems.push(`${tag}: row ${i} has ${r.length} characters, expected ${HALF}`);
    for (const ch of r) {
      if (!isLegalChar(ch)) problems.push(`${tag}: row ${i} has illegal character '${ch}'`);
    }
  });
  if (problems.length) return problems;

  const lay = expandLayout(def);

  // Symmetry (guaranteed by the loader, kept as a guard against future loader changes).
  for (const row of lay.cells) {
    if (row !== mirror(row)) problems.push(`${tag}: not left-right symmetric`);
  }

  const planks = plankCounts(lay);
  if (planks.total < MIN_PLANKS_TOTAL) {
    problems.push(`${tag}: only ${planks.total} planks, needs at least ${MIN_PLANKS_TOTAL}`);
  }
  if (planks.left < MIN_PLANKS_PER_HALF || planks.right < MIN_PLANKS_PER_HALF) {
    problems.push(`${tag}: planks per half ${planks.left}/${planks.right}, needs at least ${MIN_PLANKS_PER_HALF}`);
  }

  const stones = countChars(lay, (t) => t === 'stone');
  const bricks = countChars(lay, () => true);
  if (stones > bricks * 0.3) problems.push(`${tag}: too much stone (${stones} of ${bricks})`);
  if (bricks < 40 || bricks > 300) problems.push(`${tag}: ${bricks} bricks is outside 40..300`);

  const fromLeft = floodFrom(lay, 0);
  const fromRight = floodFrom(lay, COLS - 1);
  let crossing = false;
  for (let r = 0; r < ROWS; r++) {
    if (fromLeft.has(r * COLS + (COLS - 1))) crossing = true;
  }
  if (!crossing) problems.push(`${tag}: stone blocks every route from the left edge to the right edge`);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (lay.cells[r][c] === 'P' && !(fromLeft.has(r * COLS + c) && fromRight.has(r * COLS + c))) {
        problems.push(`${tag}: plank at col ${c} row ${r} cannot be reached from both sides`);
      }
    }
  }

  // Bumpers must stay on the field and away from the paddles.
  for (const [i, b] of (def.bumpers ?? []).entries()) {
    const r = TUNING.bumper.radius;
    if (b.y - b.amp - r < TUNING.field.top || b.y + b.amp + r > TUNING.field.bottom) {
      problems.push(`${tag}: bumper ${i} leaves the field`);
    }
    if (b.x < TUNING.grid.x0 - 60 || b.x > TUNING.grid.x0 + COLS * TUNING.grid.cellW + 60) {
      problems.push(`${tag}: bumper ${i} is outside the brick area`);
    }
  }

  // Sliding bands (Update 2). They must be on real rows, wide enough to look like a belt, free of
  // stone (stone never moves) and must not be so quick that a ball cannot follow them.
  const movers = def.movers ?? [];
  for (const [i, m] of movers.entries()) {
    if (m.row < 0 || m.row >= ROWS || m.c0 < 0 || m.c1 >= COLS || m.c1 - m.c0 < 3) {
      problems.push(`${tag}: mover ${i} is outside the grid or narrower than 4 cells`);
      continue;
    }
    if (m.every < 20 || m.every > 120) problems.push(`${tag}: mover ${i} every=${m.every} is outside 20..120 ticks`);
    const band = lay.cells[m.row].slice(m.c0, m.c1 + 1);
    if (band.includes('#')) problems.push(`${tag}: mover ${i} carries stone`);
    if (!/[^.]/.test(band)) problems.push(`${tag}: mover ${i} row ${m.row} is empty (nothing to slide)`);
    if (!band.includes('.')) problems.push(`${tag}: mover ${i} row ${m.row} is full (a full band cannot visibly slide)`);
  }
  // Point symmetry (a half turn of the field swaps the players): every mover has a partner on row 21-r
  // that slides the other way, so neither player gets the easier belt.
  for (const [i, m] of movers.entries()) {
    const twin = movers.find((o) => o.row === ROWS - 1 - m.row && o.c0 === COLS - 1 - m.c1 && o.c1 === COLS - 1 - m.c0);
    if (!twin || twin.dir !== -m.dir || twin.every !== m.every) {
      problems.push(`${tag}: mover ${i} (row ${m.row}) has no mirrored partner`);
    }
  }

  // Drones: whole patrol path inside the brick area (never near a shield), a bounded speed.
  for (const [i, d] of (def.drones ?? []).entries()) {
    const r = TUNING.drone.radius;
    const x0 = d.x - d.ampX - r;
    const x1 = d.x + d.ampX + r;
    if (x0 < TUNING.drone.minX || x1 > TUNING.drone.maxX) problems.push(`${tag}: drone ${i} patrols outside x ${TUNING.drone.minX}..${TUNING.drone.maxX}`);
    if (d.y - d.ampY - r < TUNING.field.top + 10 || d.y + d.ampY + r > TUNING.field.bottom - 10) {
      problems.push(`${tag}: drone ${i} leaves the field`);
    }
    // Speed of a triangle wave = 4 * amp / period px per tick on each axis.
    const sx = (4 * d.ampX) / d.periodX * 60;
    const sy = (4 * d.ampY) / d.periodY * 60;
    if (Math.hypot(sx, sy) > TUNING.drone.maxSpeed) problems.push(`${tag}: drone ${i} is too fast (${Math.hypot(sx, sy).toFixed(0)} px/s)`);
    if (d.periodX < 60 || d.periodY < 60) problems.push(`${tag}: drone ${i} has a period under 60 ticks`);
  }
  return problems;
}

export function validateAllLayouts(): string[] {
  const out: string[] = [];
  const ids = new Set<string>();
  for (const l of LAYOUTS) {
    if (ids.has(l.id)) out.push(`duplicate layout id ${l.id}`);
    ids.add(l.id);
    out.push(...validateLayout(l));
  }
  for (const arena of ARENA_IDS) {
    const need = (CLASSIC_ARENAS as readonly string[]).includes(arena) ? 3 : 2;
    const n = LAYOUTS.filter((l) => l.arena === arena && !l.ladderOnly).length;
    if (n < need) out.push(`arena ${arena} has fewer than ${need} layouts`);
  }
  return out;
}

/**
 * Choose one layout per level. A fixed arena cycles its layouts in a seeded order; after all of
 * them were used the layout returns with its special bricks remixed. Random takes distinct layouts
 * from every arena.
 */
export function pickLayouts(arena: ArenaSetting, count: number, rng: Rng): LayoutPick[] {
  // `by_level` never reaches here (the sim builds ladder picks); treat a stray one like random.
  const open = LAYOUTS.filter((l) => !l.ladderOnly);
  const pool = arena === 'random' || arena === 'by_level' ? open : open.filter((l) => l.arena === arena);
  rng.shuffle(pool);
  const picks: LayoutPick[] = [];
  for (let i = 0; i < count; i++) {
    const round = Math.floor(i / pool.length);
    picks.push({ layout: pool[i % pool.length], flipV: round % 2 === 1, remix: round });
  }
  return picks;
}
