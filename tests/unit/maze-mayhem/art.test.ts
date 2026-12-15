import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { BUILDINGS, MM_ART, TRICK_FRAMES } from '@/games/maze-mayhem/assets';
import { FURN_KITS } from '@/games/maze-mayhem/data/furniture';

const MD = 'src/games/maze-mayhem/ART_STATUS.md';
const DIR = 'public/assets/games/maze-mayhem';
const fileOf = (key: string): string => `${DIR}/${key.replace(/^mm_/, '')}.png`;

/** ART_STATUS.md is generated from MM_ART. Rewrite with `MAZE_ART_WRITE=1 npx vitest run tests/unit/maze-mayhem/art.test.ts`. */
function statusMarkdown(): string {
  const waiting = MM_ART.filter((e) => e.status === 'awaiting-art').length;
  const shipped = MM_ART.filter((e) => e.status === 'final-art').length;
  const code = MM_ART.length - waiting - shipped;
  return [
    '# Maze Mayhem art status',
    '',
    `${waiting} keys await art, ${shipped} use shipped art and ${code} use final code art (one is the board template). All keys have working fallbacks.`,
    'Maze v2 uses 32 px tiles. Each of the five buildings has a kit of atlases (`mz2_<building>_<part>`) from `art_src/specs/maze_v2_kits.md`.',
    'Heroes are the shared 64 px mini atlases from core.',
    '',
    'Each row describes one texture. Numbered keys are individual animation frames; atlases list their frame count.',
    'Replace a sprite with a transparent PNG in `public/assets/games/maze-mayhem/`.',
    'Drop the `mm_` prefix, for example `bulldog_mini_0.png`. An atlas also needs its `.json` (JSON hash, same frame names).',
    'The loader checks for each file separately. Keep a 1 px ink rim, light from the upper left and no baked shadow.',
    'The board is composed for each floor, building and occupied seat list. Shared hero atlases, badges, fonts and effects belong to core.',
    '',
    '| Texture key | Pixels | Frames | Status | Artist notes |',
    '|---|---|---:|---|---|',
    ...MM_ART.map((e) => `| \`${e.key}\` | ${e.w}×${e.h} | ${e.frames} | ${e.status} | ${e.note} |`),
    '',
  ].join('\n');
}

function atlasFrames(key: string): string[] {
  const data = JSON.parse(readFileSync(`${DIR}/${key}.json`, 'utf8')) as { frames: Record<string, unknown> | { filename: string }[] };
  return Array.isArray(data.frames) ? data.frames.map((f) => f.filename) : Object.keys(data.frames);
}

it('ART_STATUS.md matches the art table in assets.ts', () => {
  const md = statusMarkdown();
  if (process.env.MAZE_ART_WRITE) writeFileSync(MD, md);
  expect(readFileSync(MD, 'utf8')).toBe(md);
});

it('every key marked final-art is shipped', () => {
  for (const e of MM_ART) {
    if (e.key.includes('{')) continue;
    if (e.status !== 'final-art') continue;
    expect(existsSync(fileOf(e.key)), e.key).toBe(true);
    if (e.frames > 1) expect(existsSync(`${DIR}/${e.key}.json`), e.key).toBe(true);
  }
});

it('every building kit has the frames the board and scene ask for', () => {
  for (const b of BUILDINGS) {
    const k = `mz2_${b}`;
    expect(atlasFrames(`${k}_floor`), b).toEqual(['floor_0', 'floor_1', 'floor_2', 'floor_3']);
    expect(atlasFrames(`${k}_wall`), b).toEqual(Array.from({ length: 16 }, (_, i) => `wall_${i}`));
    expect(new Set(atlasFrames(`${k}_door`)), b).toEqual(new Set(['ns', 'ew']));
    expect(new Set(atlasFrames(`${k}_exit`)), b).toEqual(new Set(['closed', 'open']));
    const kit = FURN_KITS[b];
    expect(new Set(atlasFrames(`${k}_furn`)), b).toEqual(new Set([...kit.small, ...kit.wide, kit.tall]));
    expect(atlasFrames(`${k}_trick`), b).toEqual([...TRICK_FRAMES[b]]);
  }
});
