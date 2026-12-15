import { describe, expect, it } from 'vitest';
import { Rng } from '@/core/rng';
import { LAYOUTS } from '@/games/bridge-brawl/data/layouts';
import {
  MIN_PLANKS_PER_HALF,
  MIN_PLANKS_TOTAL,
  countChars,
  expandLayout,
  pickLayouts,
  plankCounts,
  reachableCells,
  renderLayoutAscii,
  validateAllLayouts,
  validateLayout,
} from '@/games/bridge-brawl/data/validate';
import type { LayoutDef } from '@/games/bridge-brawl/data/types';
import { TUNING } from '@/games/bridge-brawl/data/tuning';

const GOOD_ROWS = LAYOUTS[0].rows;
const bad = (patch: Partial<LayoutDef>): LayoutDef => ({ ...LAYOUTS[0], id: 'bad', ...patch });

describe('layout set', () => {
  it('has at least nine layouts, three per classic arena, two per story map, unique ids', () => {
    expect(LAYOUTS.length).toBeGreaterThanOrEqual(9);
    for (const arena of ['canyon', 'rooftop', 'mansion']) {
      expect(LAYOUTS.filter((l) => l.arena === arena && !l.ladderOnly).length).toBeGreaterThanOrEqual(3);
    }
    for (const arena of ['nakatomato', 'nostromop', 'volcano_lair', 'thunderdump']) {
      expect(LAYOUTS.filter((l) => l.arena === arena && !l.ladderOnly).length).toBeGreaterThanOrEqual(2);
    }
    expect(new Set(LAYOUTS.map((l) => l.id)).size).toBe(LAYOUTS.length);
  });

  it('every layout passes the validator', () => {
    expect(validateAllLayouts()).toEqual([]);
  });

  for (const def of LAYOUTS) {
    describe(def.id, () => {
      const lay = expandLayout(def);

      it('is 24x22, symmetric left-right and (for quadrant data) top-bottom', () => {
        expect(lay.cells).toHaveLength(22);
        for (const row of lay.cells) {
          expect(row).toHaveLength(24);
          expect(row).toBe(row.split('').reverse().join(''));
        }
        if (def.rows.length === 11) expect(lay.cells).toEqual(lay.cells.slice().reverse());
      });

      it('has more planks than any steps setting needs, for each player', () => {
        const p = plankCounts(lay);
        for (const steps of [6, 8, 10]) {
          expect(p.total).toBeGreaterThan(steps);
          expect(p.left).toBeGreaterThanOrEqual(MIN_PLANKS_PER_HALF);
          expect(p.right).toBeGreaterThanOrEqual(MIN_PLANKS_PER_HALF);
        }
        expect(p.total).toBeGreaterThanOrEqual(MIN_PLANKS_TOTAL);
      });

      it('has some variety: colour, big or special bricks, not only planks', () => {
        expect(countChars(lay, (t) => t === 'color')).toBeGreaterThan(4);
        // Ladder level 1 is a plain wall on purpose (colour + planks only).
        if (def.id === 'bb_plain') return;
        expect(countChars(lay, (t) => t !== 'color' && t !== 'plank' && t !== 'stone')).toBeGreaterThan(0);
      });

      it('keeps every plank reachable', () => {
        const reach = reachableCells(lay);
        lay.cells.forEach((row, r) => [...row].forEach((ch, c) => {
          if (ch === 'P') expect(reach.has(r * 24 + c)).toBe(true);
        }));
      });
    });
  }
});

describe('arena twists', () => {
  it('Rooftop Gap: two stone walls with a gap, and moving bumpers', () => {
    for (const def of LAYOUTS.filter((l) => l.arena === 'rooftop' && !l.ladderOnly)) {
      const lay = expandLayout(def);
      expect(def.bumpers?.length ?? 0).toBeGreaterThanOrEqual(2);
      // A stone column that spans several rows but not all of them = a wall with a gap.
      const wallCols: number[] = [];
      for (let c = 0; c < 24; c++) {
        const stones = lay.cells.filter((row) => row[c] === '#').length;
        if (stones >= 6 && stones < 22) wallCols.push(c);
      }
      if (def.id === 'rooftop_billboard') continue; // the billboard uses ledges, not a wall
      expect(wallCols.length, def.id).toBeGreaterThanOrEqual(2);
      const left = wallCols.filter((c) => c < 12);
      const right = wallCols.filter((c) => c >= 12);
      expect(left.length).toBeGreaterThan(0);
      expect(right.length).toBeGreaterThan(0);
      for (const c of wallCols) {
        const gapRows = lay.cells.filter((row) => row[c] !== '#').length;
        expect(gapRows).toBeGreaterThanOrEqual(4);
      }
    }
  });

  it('Rooftop layouts: bumpers sit on the field and never touch the paddles', () => {
    for (const def of LAYOUTS.filter((l) => l.arena === 'rooftop' && !l.ladderOnly)) {
      for (const b of def.bumpers ?? []) {
        expect(b.y - b.amp - TUNING.bumper.radius).toBeGreaterThanOrEqual(TUNING.field.top);
        expect(b.y + b.amp + TUNING.bumper.radius).toBeLessThanOrEqual(TUNING.field.bottom);
        expect(b.x).toBeGreaterThan(TUNING.paddle.leftX + 100);
        expect(b.x).toBeLessThan(TUNING.paddle.rightX - 100);
        expect(b.period).toBeGreaterThan(60);
      }
    }
  });

  it('Mansion Hall: a diamond wall with a stone core', () => {
    const lay = expandLayout(LAYOUTS.find((l) => l.id === 'mansion_diamond')!);
    const ascii = renderLayoutAscii(lay);
    // Stone core in the middle of the room...
    const mid = [10, 11].map((r) => lay.cells[r].slice(8, 16));
    expect(mid.every((row) => [...row].some((ch) => ch === '#'))).toBe(true);
    // ...inside a ring of breakable bricks that widens toward the middle rows.
    const width = (r: number) => [...lay.cells[r]].filter((ch) => ch !== '.' && ch !== '#').length;
    expect(width(1)).toBeLessThan(width(5));
    expect(width(5)).toBeLessThan(width(10));
    expect(ascii.split('\n')).toHaveLength(22);
  });
});

describe('validator', () => {
  it('accepts a good layout', () => {
    expect(validateLayout(LAYOUTS[0])).toEqual([]);
  });
  it('rejects wrong row counts and widths', () => {
    expect(validateLayout(bad({ rows: GOOD_ROWS.slice(0, 5) })).join('\n')).toMatch(/needs 11 or 22 rows/);
    expect(validateLayout(bad({ rows: GOOD_ROWS.map((r) => r + '.') })).join('\n')).toMatch(/expected 12/);
  });
  it('rejects illegal characters', () => {
    const rows = GOOD_ROWS.slice();
    rows[1] = '..aaaaaaaaaZ';
    expect(validateLayout(bad({ rows })).join('\n')).toMatch(/illegal character 'Z'/);
  });
  it('rejects too few planks (a level that cannot be won)', () => {
    const rows = GOOD_ROWS.map((r) => r.replace(/P/g, 'a'));
    expect(validateLayout(bad({ rows })).join('\n')).toMatch(/planks/);
    // Just under the limit: 2 planks per quadrant = 8 total
    const few = GOOD_ROWS.map((r, i) => (i === 2 ? r : r.replace(/P/g, 'a')));
    expect(validateLayout(bad({ rows: few })).join('\n')).toMatch(/only 8 planks/);
  });
  it('rejects planks that cannot be reached, and a field cut in two by stone', () => {
    const wall = GOOD_ROWS.map((_, i) => (i === 0 ? '.....#......' : '.....#......'));
    // Full-height stone column in the left half and its mirror: the middle is sealed off.
    const sealed = GOOD_ROWS.map((r) => r.slice(0, 5) + '#' + r.slice(6));
    const problems = validateLayout(bad({ rows: sealed })).join('\n');
    expect(problems).toMatch(/stone blocks every route|cannot be reached/);
    void wall;
  });
  it('rejects bumpers that leave the field', () => {
    const l = bad({ bumpers: [{ x: 480, y: 100, amp: 200, period: 300, phase: 0 }] });
    expect(validateLayout(l).join('\n')).toMatch(/bumper 0 leaves the field/);
  });
  it('rejects too much stone', () => {
    const rows = GOOD_ROWS.map((r) => r.replace(/[abc]/g, '#'));
    expect(validateLayout(bad({ rows })).join('\n')).toMatch(/too much stone|blocks every route/);
  });
});

describe('layout picking', () => {
  it('random: distinct layouts across up to nine levels, deterministic by seed', () => {
    const a = pickLayouts('random', 9, new Rng(7)).map((p) => p.layout.id);
    const b = pickLayouts('random', 9, new Rng(7)).map((p) => p.layout.id);
    const c = pickLayouts('random', 9, new Rng(8)).map((p) => p.layout.id);
    expect(new Set(a).size).toBe(9);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });
  it('fixed arena: only that arena; repeats come back remixed', () => {
    const p = pickLayouts('mansion', 5, new Rng(1));
    expect(p.every((x) => x.layout.arena === 'mansion')).toBe(true);
    expect(p[3].layout.id).toBe(p[0].layout.id);
    expect(p[0].remix).toBe(0);
    expect(p[3].remix).toBe(1);
  });
  it('remix rotates special bricks and keeps everything else', () => {
    const def = LAYOUTS.find((l) => l.id === 'canyon_alley')!;
    const a = expandLayout(def).cells.join('');
    const b = expandLayout(def, { remix: 1 }).cells.join('');
    expect(a).not.toBe(b);
    expect(a.replace(/[23JWTX]/g, '?')).toBe(b.replace(/[23JWTX]/g, '?'));
  });
});
