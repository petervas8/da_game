import { describe, expect, it } from 'vitest';
import { rimMask } from '@/core/fx/popMask';

/** RGBA image from rows of '#' (solid) and '.' (clear). */
function image(rows: string[]): { rgba: Uint8Array; w: number; h: number } {
  const h = rows.length;
  const w = rows[0].length;
  const rgba = new Uint8Array(w * h * 4);
  rows.forEach((r, y) => [...r].forEach((c, x) => { rgba[(y * w + x) * 4 + 3] = c === '#' ? 255 : c === '+' ? 100 : 0; }));
  return { rgba, w, h };
}

function show(mask: Uint8Array, w: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < mask.length; i += w) out.push([...mask.slice(i, i + w)].map((v) => (v ? 'o' : '.')).join(''));
  return out;
}

describe('pop rim mask', () => {
  it('draws a 1 px 8-neighbour ring around a single pixel, padded by 1', () => {
    const { rgba, w } = image(['#']);
    expect(show(rimMask(rgba, w, 0, 0, 1, 1, 1), 3)).toEqual(['ooo', 'o.o', 'ooo']);
  });

  it('never paints over the sprite, and ignores soft pixels below half alpha', () => {
    const { rgba, w } = image(['.#.', '###', '.+.']);
    expect(show(rimMask(rgba, w, 0, 0, 3, 3, 1), 5)).toEqual([
      '.ooo.',
      'oo.oo',
      'o...o',
      'ooooo',
      '.....',
    ]);
  });

  it('stays inside its own frame of an atlas (no bleed from the neighbour cell)', () => {
    // two 2x2 frames side by side; the right one is solid, the left one empty
    const { rgba, w } = image(['..##', '..##']);
    const left = rimMask(rgba, w, 0, 0, 2, 2, 1);
    expect([...left].every((v) => v === 0)).toBe(true);
    const right = rimMask(rgba, w, 2, 0, 2, 2, 1);
    expect(show(right, 4)).toEqual(['oooo', 'o..o', 'o..o', 'oooo']);
  });

  it('makes thicker rims with rounded corners', () => {
    const { rgba, w } = image(['#']);
    expect(show(rimMask(rgba, w, 0, 0, 1, 1, 2), 5)).toEqual([
      '.ooo.',
      'ooooo',
      'oo.oo',
      'ooooo',
      '.ooo.',
    ]);
  });
});
