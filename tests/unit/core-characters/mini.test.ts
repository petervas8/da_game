import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHARACTER_FRAMES, CHAR_MINI_CELL, CHAR_MINI_FEET_X, CHAR_MINI_FEET_Y, CHAR_MINI_HEIGHT } from '@/core/contracts';
import { CHARACTER_SCALES, atlasKeyAt, loadMiniCharacterAssets, miniAtlasKeyFor } from '@/core/characters/anims';
import { CHARACTERS, CHARACTER_VARIANTS, atlasKeyFor } from '@/data/characters';

const DIR = 'public/assets/characters';

describe('mini hero helper', () => {
  it('names mini atlases next to the full ones', () => {
    expect(miniAtlasKeyFor('mcpain')).toBe('mcpain_mini');
    expect(miniAtlasKeyFor('mcpain', 2)).toBe('mcpain_mini_v2');
    expect(atlasKeyAt('full', 'mcpain', 1)).toBe(atlasKeyFor('mcpain', 1));
  });

  it('keeps the mini constants consistent', () => {
    expect(CHARACTER_SCALES.mini).toEqual({ cell: CHAR_MINI_CELL, feetX: CHAR_MINI_FEET_X, feetY: CHAR_MINI_FEET_Y, infix: '_mini' });
    // About 2/3 of the full hero, with room under the feet for the shadow.
    expect(CHAR_MINI_CELL).toBe(64);
    expect(CHAR_MINI_HEIGHT).toBeLessThan(CHAR_MINI_FEET_Y);
    expect(CHAR_MINI_FEET_Y).toBeLessThan(CHAR_MINI_CELL);
  });

  it('queues each hero that has shipped mini art, with its palette variants and one shared json', () => {
    const calls: [string, string, string][] = [];
    loadMiniCharacterAssets({ atlas: (k: string, img: string, json: string) => calls.push([k, img, json]) } as never, 'a/');
    // Heroes without a shipped mini atlas are skipped (no 404) and get a stand-in instead.
    const withArt = CHARACTERS.filter((c) => existsSync(`${DIR}/${c.id}_mini.json`));
    expect(calls).toHaveLength(withArt.length * CHARACTER_VARIANTS);
    expect(calls).toContainEqual(['mcpain_mini', 'a/characters/mcpain_mini.png', 'a/characters/mcpain_mini.json']);
    expect(calls).toContainEqual(['mcpain_mini_v3', 'a/characters/mcpain_mini_v3.png', 'a/characters/mcpain_mini.json']);
  });

  it('matches the shipped atlases for every hero that has one', () => {
    let shipped = 0;
    for (const c of CHARACTERS) {
      const json = `${DIR}/${c.id}_mini.json`;
      if (!existsSync(json)) continue; // new heroes get their mini atlas when their art ships
      shipped++;
      const atlas = JSON.parse(readFileSync(json, 'utf8')) as {
        frames: Record<string, { frame: { w: number; h: number } }>;
        meta: { size: { w: number; h: number } };
      };
      expect(Object.keys(atlas.frames)).toEqual([...CHARACTER_FRAMES]);
      for (const f of Object.values(atlas.frames)) expect(f.frame).toMatchObject({ w: CHAR_MINI_CELL, h: CHAR_MINI_CELL });
      expect(atlas.meta.size).toEqual({ w: CHAR_MINI_CELL * 6, h: CHAR_MINI_CELL * 3 });
      for (let v = 0; v < CHARACTER_VARIANTS; v++) expect(existsSync(`${DIR}/${c.id}_mini${v ? `_v${v}` : ''}.png`)).toBe(true);
    }
    expect(shipped).toBeGreaterThanOrEqual(20);
  });
});
