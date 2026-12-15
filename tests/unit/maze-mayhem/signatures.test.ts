import { expect, it } from 'vitest';
import { TUNING } from '@/games/maze-mayhem/data/tuning';
import { mazeBot } from '@/games/maze-mayhem/sim/bot';
import { centre, tileOf } from '@/games/maze-mayhem/sim/maze';
import { createMazeSim } from '@/games/maze-mayhem/sim/sim';
import type { MazeEvent } from '@/games/maze-mayhem/sim/types';
import { advance, fixture, guard, place, walk } from './fixtures';

const VENTS = [
  '#######E#######',
  '#1...........2#',
  '###.#.#.#.#.###',
  '#V..#..G..#..V#',
  '###############',
];

it('vents: walking into one comes out of its partner, facing out, both stamped', () => {
  const sim = fixture(VENTS);
  const h = place(sim, 3, 3);
  const events: MazeEvent[] = [];
  for (let i = 0; i < 60 && !events.some((e) => e.type === 'vent'); i++) events.push(...sim.step([walk('left')]));
  const vent = events.find((e) => e.type === 'vent');
  expect(vent).toEqual({ type: 'vent', player: 0, fromC: 1, fromR: 3, toC: 13, toR: 3 });
  expect({ x: h.x, y: h.y, dir: h.dir }).toEqual({ x: centre(13), y: centre(3), dir: 'left' });
  const s = sim.state;
  expect(s.stamps[3 * 15 + 1]).toBe(0);
  expect(s.stamps[3 * 15 + 13]).toBe(0);
  // Standing in the vent you came out of does nothing; step out and back in to return.
  expect(advance(sim, 30).some((e) => e.type === 'vent')).toBe(false);
  advance(sim, 10, walk('left'));
  expect(tileOf(h.x)).toBe(12);
  const back: MazeEvent[] = [];
  for (let i = 0; i < 40 && !back.some((e) => e.type === 'vent'); i++) back.push(...sim.step([walk('right')]));
  expect(back.filter((e) => e.type === 'vent')).toHaveLength(1);
  expect({ c: tileOf(h.x), dir: h.dir }).toEqual({ c: 1, dir: 'right' });
});

it('vents: a chaser at the far end keeps the vent shut', () => {
  const sim = fixture(VENTS);
  const h = place(sim, 3, 3);
  // The drone hovers right over the far vent.
  guard(sim, 13, 3, 2).modeTicks = 9999;
  const events = advance(sim, 50, walk('left'));
  expect(events.some((e) => e.type === 'vent')).toBe(false);
  expect(tileOf(h.x)).toBe(1);
});

const BOOKCASE = [
  '#####E#####',
  '#1.......2#',
  '#.###S###.#',
  '#....G....#',
  '###########',
];

it('bookcases: heroes walk through, guards never do, and the door is never stamped', () => {
  const sim = fixture(BOOKCASE);
  const s = sim.state;
  const door = 2 * 11 + 5;
  expect(s.maze.tiles[door]).toBe('secret');
  // The door is not floor to stamp.
  expect(s.tilesTotal).toBe(s.maze.tiles.filter((k) => k === 'path').length);
  const h = place(sim, 5, 1);
  advance(sim, 40, walk('down'));
  expect({ c: tileOf(h.x), r: tileOf(h.y) }).toEqual({ c: 5, r: 3 });
  expect(s.stamps[door]).toBe(-1);
  // A guard below hunting a hero right above the door must walk around.
  const sim2 = fixture(BOOKCASE);
  place(sim2, 5, 1);
  const g = guard(sim2, 5, 3);
  for (let i = 0; i < 40; i++) {
    sim2.step([]);
    expect(tileOf(g.y) * 11 + tileOf(g.x)).not.toBe(door);
  }
  expect(g.dir === 'left' || g.dir === 'right').toBe(true);
});

it('bookcases: crates cannot be pushed into a door', () => {
  const sim = fixture([
    '#####E#####',
    '#1.......2#',
    '#.###S###.#',
    '#....C....#',
    '#.###.###.#',
    '#....G....#',
    '###########',
  ]);
  place(sim, 5, 4);
  const events = advance(sim, 20, walk('up'));
  expect(events.find((e) => e.type === 'crateBlocked')).toMatchObject({ reason: 'wall' });
});

const SLIME = [
  '######E######',
  '#1~~~~~~~~~2#',
  '###.##.##.###',
  '#.....G.....#',
  '#.#.##.##.#.#',
  '#...........#',
  '#############',
];

it('slime slows heroes and guards on foot to the tuned share', () => {
  const sim = fixture(SLIME);
  const h = place(sim, 3, 1);
  advance(sim, 10, walk('right'));
  expect(h.x - centre(3)).toBeCloseTo(10 * TUNING.heroSpeed * TUNING.slimeSpeedMul);
  const sim2 = fixture(SLIME);
  place(sim2, 10, 1);
  const g = guard(sim2, 3, 1);
  const x0 = g.x;
  sim2.step([]);
  expect(g.x - x0).toBeCloseTo(sim2.state.guardSpeed * TUNING.slimeSpeedMul);
  // Off the slime the same guard walks at full speed.
  const sim3 = fixture(SLIME);
  place(sim3, 10, 5);
  const g3 = guard(sim3, 3, 5);
  sim3.step([]);
  expect(Math.abs(g3.x - centre(3)) + Math.abs(g3.y - centre(5))).toBeCloseTo(sim3.state.guardSpeed);
});

const COINS = [
  '######E######',
  '#1...$.....2#',
  '###.##.##.###',
  '#.....G.....#',
  '#.#.##.##.#.#',
  '#...........#',
  '#############',
];

it('coin floor: a hero standing on it cannot be hunted or caught; one step off and it can', () => {
  const sim = fixture(COINS);
  const h = place(sim, 4, 1);
  advance(sim, 19, walk('right'));
  expect(tileOf(h.x)).toBe(5);
  advance(sim, 10);
  expect(h.safe).toBe(true);
  const g = guard(sim, 5, 1);
  const events = advance(sim, 30);
  expect(events.some((e) => e.type === 'capture')).toBe(false);
  expect(g.targetPlayer).toBe(-1);
  // Step off right under a hovering drone: caught at once.
  guard(sim, 6, 1, 2).modeTicks = 9999;
  const caught: MazeEvent[] = [];
  for (let i = 0; i < 40 && !caught.length; i++) caught.push(...sim.step([walk('right')]).filter((e) => e.type === 'capture'));
  expect(caught).toHaveLength(1);
  expect(h.safe).toBe(false);
});

it('ladder levels bring their own chaser line-up and speed', () => {
  const at = (startLevel: number, difficulty = 'normal') =>
    createMazeSim({ players: 2, settings: { levels: 1, difficulty, startLevel }, seed: 1 }).state;
  expect(at(1).chasers).toEqual([]);
  const l2 = at(2);
  expect(l2.chasers.map((c) => c.id)).toEqual(['bulldog']);
  expect(l2.guardSpeed).toBeCloseTo(TUNING.heroSpeed * (0.95 - 0.3));
  expect(at(11).chasers.map((c) => c.id)).toEqual(['bulldog', 'ambusher']);
  const l40 = at(40, 'hard');
  expect(l40.chasers.map((c) => c.id)).toEqual(['bulldog', 'ambusher', 'hawkeye']);
  expect(l40.guardSpeed).toBeCloseTo(TUNING.heroSpeed * (1.03 - 0.03));
  expect(l40.droneSpeed).toBeCloseTo(TUNING.heroSpeed * (0.7 - 0.03));
});

it('a level with no chasers is a calm walk: a bot stamps it all and walks out', () => {
  const sim = createMazeSim({ players: 1, settings: { levels: 1, startLevel: 1 }, seed: 4 });
  const s = sim.state;
  while (s.history.length === 0 && s.tick < 6000) sim.step([mazeBot(s, 0, 1)]);
  expect(s.lastReason).toBe('exit');
  expect(s.heroes[0].captures).toBe(0);
  expect(s.ladderNo).toBe(1);
});
