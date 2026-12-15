import { describe, expect, it } from 'vitest';
import { Rng } from '@/core/rng';
import { FLOOR_SPECS } from '@/games/maze-mayhem/data/floorSpecs';
import { FURN_KITS, layoutFurniture } from '@/games/maze-mayhem/data/furniture';
import { MAZE_LADDER, MAZE_LEVELS } from '@/games/maze-mayhem/data/ladder';
import { mazeMayhemDef } from '@/games/maze-mayhem/def';
import { ALL_MAZES, mazeById, planLadder, THEMES } from '@/games/maze-mayhem/sim/levels';
import { parseMaze, validateMazeRows } from '@/games/maze-mayhem/sim/maze';

const grid = (mazeId: string) => parseMaze(mazeById(mazeId)!.rows);
const count = (mazeId: string, ch: string) => mazeById(mazeId)!.rows.join('').split(ch).length - 1;
type Level = (typeof MAZE_LEVELS)[number];

describe('the 40 floor plans', () => {
  for (const map of ALL_MAZES) {
    it(`${map.id}: safe pens, connected paths, fair spawn, reachable exit, valid doors and tricks`, () => {
      expect(validateMazeRows(map.rows)).toEqual([]);
    });
  }

  it('every floor fills the whole 29 x 15 grid (32 px tiles, 928 x 480)', () => {
    for (const m of ALL_MAZES) {
      const g = parseMaze(m.rows);
      expect([g.cols, g.rows], m.id).toEqual([29, 15]);
    }
  });

  it('every furniture piece fits its footprint and exists in every building kit', () => {
    for (const m of ALL_MAZES) {
      for (const b of THEMES) {
        const { pieces, errors } = layoutFurniture(m.rows, b);
        expect(errors, `${m.id} as ${b}`).toEqual([]);
        const kit = FURN_KITS[b];
        const names = new Set<string>([...kit.small, ...kit.wide, kit.tall]);
        for (const p of pieces) expect(names.has(p.name), `${m.id} ${p.name}`).toBe(true);
      }
      expect(layoutFurniture(m.rows, m.theme).pieces.length, m.id).toBeGreaterThan(5);
    }
  });

  it('reads as a floor plan: doors, furniture and loops on every floor', () => {
    for (const m of ALL_MAZES) {
      const g = parseMaze(m.rows);
      const doors = g.door.filter(Boolean).length;
      expect(doors, m.id).toBeGreaterThanOrEqual(4);
      // loops: a maze with no loops has (walkable - 1) links; count the links over that
      let tiles = 0, links = 0;
      g.tiles.forEach((t, i) => {
        if (t === 'wall') return;
        tiles++;
        const c = i % g.cols;
        if (c + 1 < g.cols && g.tiles[i + 1] !== 'wall') links++;
        if (i + g.cols < g.tiles.length && g.tiles[i + g.cols] !== 'wall') links++;
      });
      expect(links - (tiles - 1), m.id).toBeGreaterThanOrEqual(3);
    }
  });

  it('the generator specs match the floors one to one, with unique ids and layouts', () => {
    expect(FLOOR_SPECS.map((s) => s.id)).toEqual(ALL_MAZES.map((m) => m.id));
    expect(new Set(ALL_MAZES.map((m) => m.rows.join('\n'))).size).toBe(40);
  });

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

  it('keeps a top or bottom exit of a full-height floor in the centre column, clear of the HUD', () => {
    const top = ALL_MAZES.find((m) => m.rows[0].includes('E'))!.rows;
    expect(validateMazeRows(top).join()).not.toContain('centre column');
    const col = top[0].indexOf('E');
    const moved = [...top];
    moved[0] = `${top[0].slice(0, col)}#${top[0][col + 1]}E${top[0].slice(col + 3)}`;
    expect(validateMazeRows(moved).join()).toContain('centre column');
  });

  it('rejects bad vents, bookcases, doors and smoke machines', () => {
    const base = [
      '#######E#######',
      '#1...........2#',
      '###.#.#.#.#.###',
      '#V..#..G..#..V#',
      '###############',
    ];
    expect(validateMazeRows(base, false)).toEqual([]);
    const odd = base.map((r, i) => (i === 3 ? '#V..#..G..#...#' : r));
    expect(validateMazeRows(odd, false).join()).toContain('odd number of vents');
    const corridor = base.map((r, i) => (i === 1 ? '#1....V......2#' : r));
    expect(validateMazeRows(corridor, false).join()).toContain('not a dead end');
    const close = base.map((r, i) => (i === 2 ? '#####.#.#.#.###' : i === 3 ? '#V.V#..G..#...#' : r));
    expect(validateMazeRows(close, false).join()).toContain('apart');
    const bookcase = base.map((r, i) => (i === 3 ? '#V..#S.G..#..V#' : r));
    expect(validateMazeRows(bookcase, false).join()).toContain('bookcase');
    const door = base.map((r, i) => (i === 1 ? '#1...+.......2#' : r));
    expect(validateMazeRows(door, false).join()).toContain('not in a wall line');
    const doorOk = base.map((r, i) => (i === 2 ? '###.#.#+#.#.###' : r));
    expect(validateMazeRows(doorOk, false)).toEqual([]);
    const smokeSpawn = base.map((r, i) => (i === 3 ? '#V..#.MG..#..V#' : r));
    expect(validateMazeRows(smokeSpawn, false).join()).toContain('smoke cloud');
    const smokeMouth = base.map((r, i) => (i === 1 ? '#1.....M.....2#' : r));
    expect(validateMazeRows(smokeMouth, false).join()).toContain('smoke machine on a pen/exit mouth');
  });

  it('offers By level first and as default, then random and the five buildings', () => {
    expect(mazeMayhemDef).toMatchObject({
      minPlayers: 1, maxPlayers: 4, supportsBots: true, kind: 'versus/co-op',
      sceneKey: 'MazeMayhem', musicKey: 'maze', previewKey: 'preview_maze_mayhem',
    });
    expect(mazeMayhemDef.settings.map(({ choices }) => choices.map((c) => c.value))).toEqual([
      [1, 3, 5], ['easy', 'normal', 'hard'], ['ladder', 'random', ...THEMES],
    ]);
    expect(THEMES).toEqual(['nakatomato', 'doomas_manor', 'nostromop', 'incontinental', 'tropic_blunder']);
    expect(mazeMayhemDef.settings[2].default).toBe('ladder');
  });
});

describe('the 40-level ladder', () => {
  const first = (has: (l: Level) => boolean) => MAZE_LEVELS.findIndex(has) + 1;

  it('has 40 levels with stable ids, short names and honest intro lines', () => {
    expect(MAZE_LEVELS).toHaveLength(40);
    expect(mazeMayhemDef.ladder).toEqual(MAZE_LADDER);
    MAZE_LEVELS.forEach((l, i) => {
      expect(l.id).toBe(`maze_${String(i + 1).padStart(2, '0')}`);
      expect(l.name.length, l.id).toBeLessThanOrEqual(18);
      expect(l.intro.length, l.id).toBeLessThanOrEqual(56);
      expect(mazeById(l.maze), l.id).toBeDefined();
      expect(mazeById(l.maze)!.theme, l.id).toBe(l.location);
      expect(mazeById(l.maze)!.name, l.id).toBe(l.name);
    });
    expect(new Set(MAZE_LEVELS.map((l) => l.maze)).size).toBe(40);
    expect(ALL_MAZES).toHaveLength(40);
  });

  it('walks the five buildings in order, eight floors each', () => {
    THEMES.forEach((b, k) => {
      expect(MAZE_LEVELS.slice(k * 8, k * 8 + 8).every((l) => l.location === b), b).toBe(true);
    });
  });

  it('starts gentle: level 1 has no chasers, no tools and no tricks', () => {
    const l1 = MAZE_LEVELS[0];
    expect(l1.chasers).toEqual([]);
    expect(l1.stars).toBe(1);
    for (const ch of 'BHDCVS~$M') expect(count(l1.maze, ch), ch).toBe(0);
  });

  it('adds one thing at a time, in the planned order', () => {
    const has = (ch: string) => (l: Level) => count(l.maze, ch) > 0;
    const chaser = (id: string) => (l: Level) => l.chasers.includes(id as never);
    const order = {
      guard: first(chaser('bulldog')),
      box: first(has('B')),
      vents: first(has('V')),
      cart: first(has('D')),
      horn: first(has('H')),
      crate: first(has('C')),
      bookcase: first(has('S')),
      ambusher: first(chaser('ambusher')),
      drone: first(chaser('hawkeye')),
      slime: first(has('~')),
      coins: first(has('$')),
      smoke: first(has('M')),
    };
    expect(order).toEqual({
      guard: 2, box: 3, vents: 4, cart: 5, horn: 6, crate: 7, bookcase: 9, ambusher: 10, drone: 14, slime: 17, coins: 25, smoke: 33,
    });
    expect(new Set(Object.values(order)).size).toBe(Object.keys(order).length);
    // once a tool is in, every later floor has it
    for (const ch of 'BHDC') {
      const from = first(has(ch));
      for (const l of MAZE_LEVELS.slice(from)) expect(count(l.maze, ch), `${l.id} ${ch}`).toBeGreaterThan(0);
    }
  });

  it('never gets easier: stars, chaser line-up and chaser speed only go up', () => {
    for (let i = 1; i < MAZE_LEVELS.length; i++) {
      const [a, b] = [MAZE_LEVELS[i - 1], MAZE_LEVELS[i]];
      expect(b.stars, b.id).toBeGreaterThanOrEqual(a.stars);
      expect(b.chasers.length, b.id).toBeGreaterThanOrEqual(a.chasers.length);
      if (a.chasers.length > 0) expect(b.speed, b.id).toBeGreaterThanOrEqual(a.speed);
    }
    const last = MAZE_LEVELS[39];
    expect(last.speed).toBe(Math.max(...MAZE_LEVELS.filter((l) => l.chasers.length > 0).map((l) => l.speed)));
    expect(last.chasers).toEqual(['bulldog', 'ambusher', 'hawkeye']);
    expect(last.stars).toBe(5);
    // The first guard is slow: hard difficulty never makes a level-2 guard as fast as you.
    expect(1.03 + MAZE_LEVELS[1].speed).toBeLessThan(0.8);
  });

  it('gives each building its own trick, and only that building', () => {
    const trick: Record<string, string> = { nakatomato: 'V', doomas_manor: 'S', nostromop: '~', incontinental: '$', tropic_blunder: 'M' };
    for (const [place, ch] of Object.entries(trick)) {
      const levels = MAZE_LEVELS.filter((l) => l.location === place);
      expect(levels, place).toHaveLength(8);
      // Nakatomato teaches the tools first: vents arrive on its fourth floor.
      const start = place === 'nakatomato' ? 3 : 0;
      for (const l of levels.slice(start)) expect(count(l.maze, ch), l.id).toBeGreaterThan(0);
      for (const l of MAZE_LEVELS) if (l.location !== place) expect(count(l.maze, ch), l.id).toBe(0);
    }
  });

  it('plans matches from the start level, clamps at the end and lets the Set change only the look', () => {
    const rng = new Rng(5);
    const mid = planLadder('ladder', 16, 3, rng);
    expect(mid.map((p) => p.level?.id)).toEqual(['maze_16', 'maze_17', 'maze_18']);
    expect(mid.map((p) => p.ladderNo)).toEqual([16, 17, 18]);
    expect(mid.map((p) => p.theme)).toEqual(['doomas_manor', 'nostromop', 'nostromop']);
    expect(planLadder('ladder', 39, 5, rng).map((p) => p.ladderNo)).toEqual([39, 40]);
    expect(planLadder('ladder', 99, 1, rng).map((p) => p.ladderNo)).toEqual([40]);
    const tropic = planLadder('tropic_blunder', 6, 3, rng);
    expect(tropic.map((p) => p.theme)).toEqual(['tropic_blunder', 'tropic_blunder', 'tropic_blunder']);
    expect(tropic[0].rows).toBe(mazeById('f06_christmas_party')!.rows);
    const random = planLadder('random', 1, 40, rng);
    for (let i = 1; i < random.length; i++) expect(random[i].theme).not.toBe(random[i - 1].theme);
    expect(new Set(random.map((p) => p.theme)).size).toBe(5);
  });
});
