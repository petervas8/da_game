import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FLOOR_SPECS } from '@/games/maze-mayhem/data/floorSpecs';
import { FLOORS } from '@/games/maze-mayhem/data/floors';
import { generateFloor, type FloorDef } from '@/games/maze-mayhem/data/plan';

function build(): FloorDef[] {
  return FLOOR_SPECS.map((s) => ({ id: s.id, name: s.name, theme: s.building, tier: s.tier, rows: generateFloor(s) }));
}

function source(floors: readonly FloorDef[]): string {
  const body = floors.map((f) => [
    '  {',
    `    id: '${f.id}',`,
    `    name: ${f.name.includes("'") ? JSON.stringify(f.name) : `'${f.name}'`},`,
    `    theme: '${f.theme}',`,
    `    tier: ${f.tier},`,
    '    rows: [',
    ...f.rows.map((r) => `      '${r}',`),
    '    ],',
    '  },',
  ].join('\n'));
  return [
    "import type { FloorDef } from './plan';",
    '',
    '/**',
    ' * The 40 Maze v2 floors, frozen. Do not edit by hand: change data/floorSpecs.ts and refreeze with',
    ' * `MAZE_FREEZE=1 npx vitest run tests/unit/maze-mayhem/gen.test.ts`.',
    ' *',
    ' * Legend: #  wall           a-h w x y z  furniture (a wall; data/furniture.ts says which piece)',
    ' *         .  floor (stamped)  +  doorway (floor)   1-4  start pens   E  exit   G  chaser hatch',
    ' *         B  box   H  air horn   D  donut cart   C  crate   V  air vent   S  bookcase door',
    ' *         ~  slime floor   $  gold coin floor   M  smoke machine',
    ' */',
    'export const FLOORS: readonly FloorDef[] = [',
    ...body,
    '];',
    '',
  ].join('\n');
}

describe('frozen floor plans', () => {
  it('the generator still makes exactly the shipped floors', () => {
    const fresh = build();
    if (process.env.MAZE_FREEZE) writeFileSync('src/games/maze-mayhem/data/floors.ts', source(fresh));
    expect(FLOORS.map((f) => f.rows)).toEqual(fresh.map((f) => f.rows));
    expect(FLOORS.map((f) => [f.id, f.name, f.theme, f.tier])).toEqual(fresh.map((f) => [f.id, f.name, f.theme, f.tier]));
  });
});
