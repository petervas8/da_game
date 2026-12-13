import { describe, expect, it } from 'vitest';
import { Rng } from '@/core/rng';
import { MAZES } from '@/games/maze-mayhem/data/mazes';
import { mazeMayhemDef } from '@/games/maze-mayhem/def';
import { planLevels, THEMES } from '@/games/maze-mayhem/sim/levels';
import { validateMazeRows } from '@/games/maze-mayhem/sim/maze';

describe('film sets', () => {
  for (const map of MAZES) {
    it(`${map.id} has safe pens, connected paths and a reachable exit with all crates in place`, () => {
      expect(validateMazeRows(map.rows)).toEqual([]);
    });
  }

  it('rejects broken edges, open squares, blocked paths, unsafe spawns and blocked pens', () => {
    const rows = ['###E###', '#1C.G.#', '##..#.#', '##.##.#', '##.####'];
    const errors = validateMazeRows(rows, false).join('\n');
    for (const issue of ['border tile', 'open 2x2', 'unreachable', 'tool on a pen/exit mouth']) {
      expect(errors).toContain(issue);
    }
    expect(validateMazeRows(['###E#', '#1.G#', '#####'], false).join()).toContain('too close');
    expect(validateMazeRows(['###', '#?#', '###'], false).join()).toContain('illegal char');
    expect(validateMazeRows(['###', '##', '###'], false).join()).toContain('length');
  });

  it('offers the match settings and scene keys expected by the shell', () => {
    expect(mazeMayhemDef).toMatchObject({
      minPlayers: 1, maxPlayers: 4, supportsBots: true, kind: 'versus/co-op',
      sceneKey: 'MazeMayhem', musicKey: 'maze', previewKey: 'preview_maze_mayhem',
    });
    expect(mazeMayhemDef.settings.map(({ choices }) => choices.map(c => c.value))).toEqual([
      [1, 3, 5], ['easy', 'normal', 'hard'], ['random', ...THEMES],
    ]);
  });

  for (const theme of [...THEMES, 'random']) {
    it(`${theme} has five distinct levels with increasing path and tool counts`, () => {
      const plan = planLevels(theme, 5, new Rng(1337));
      expect(new Set(plan.map(p => p.def?.id)).size).toBe(5);
      let paths = 0, tools = 0;
      for (const [i, p] of plan.entries()) {
        if (theme === 'random') expect(p.def?.theme).not.toBe(plan[i - 1]?.def?.theme);
        else expect(p.def?.theme).toBe(theme);
        const chars = [...p.rows.join('')];
        const open = chars.filter(x => '.GBHD'.includes(x)).length;
        const items = chars.filter(x => 'BHDC'.includes(x)).length;
        expect(open, p.def?.id).toBeGreaterThan(paths);
        expect(items, p.def?.id).toBeGreaterThan(tools);
        paths = open;
        tools = items;
      }
    });
  }
});
