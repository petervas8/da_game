import { expect, it } from 'vitest';
import { createMazeSim } from '@/games/maze-mayhem/sim/sim';
import { centre, tileOf } from '@/games/maze-mayhem/sim/maze';
import { advance, fixture, guard, LOOP, place, walk } from './fixtures';

it('releases the three chasers in sequence and keeps waiting guards harmless', () => {
  const sim = fixture(undefined, 1, { releaseTicks: [60, 240, 360] });
  place(sim, 6, 3);
  expect(advance(sim, 59).some(e => e.type === 'capture')).toBe(false);
  for (const [i, ticks] of [1, 180, 120].entries()) {
    expect(advance(sim, ticks).filter(e => e.type === 'release')).toEqual([{ type: 'release', chaser: i }]);
  }
});

it('Bulldog chooses the nearest walker by route and Ambusher cuts off the track leader', () => {
  const sim = fixture(undefined, 2);
  place(sim, 4, 3);
  place(sim, 7, 1, 1).tracks = 10;
  const dog = guard(sim, 6, 3);
  const ambusher = guard(sim, 6, 3, 1);
  sim.step([walk('left'), walk('right')]);
  expect(dog).toMatchObject({ targetPlayer: 0, targetTile: { c: 4, r: 3 }, dir: 'left' });
  expect(ambusher).toMatchObject({ targetPlayer: 1, targetTile: { c: 10, r: 1 }, dir: 'up' });
});

it.each([['easy', 0.85], ['normal', 0.95], ['hard', 1.03]] as const)(
  'uses the specified %s speed', (difficulty, fraction) => {
    const sim = createMazeSim({ settings: { difficulty }, seed: 1, players: 2 });
    expect(sim.state.guardSpeed).toBeCloseTo(2.5 * fraction);
    expect(sim.state.droneSpeed).toBeCloseTo(1.75);
  },
);

it('Hawk-Eye locks its aim and sweeps straight over walls and crates, then hovers 90 ticks', () => {
  const sim = fixture([
    '#########E#',
    '#1........#',
    '###.#####.#',
    '#.G.#.C...#',
    '###########',
  ]);
  const h = place(sim, 9, 3);
  const drone = guard(sim, 2, 3, 2);
  drone.modeTicks = 1;
  sim.step([]);
  expect(drone).toMatchObject({ mode: 'sweep', targetPlayer: 0, aimX: centre(9), aimY: centre(3) });
  h.y = centre(1);
  const crossed = new Set<number>();
  for (let i = 0; i < 192; i++) {
    sim.step([]);
    expect(drone.y).toBe(centre(3));
    crossed.add(tileOf(drone.x));
  }
  expect([...crossed]).toContain(4);
  expect([...crossed]).toContain(6);
  expect(drone).toMatchObject({ mode: 'hover', modeTicks: 90, targetPlayer: -1, x: centre(9) });
  advance(sim, 89);
  expect(drone.mode).toBe('hover');
  sim.step([]);
  expect(drone.mode).toBe('sweep');
});

it.each([
  ['easy', 8, 3, 120], ['normal', 8, 3, 90], ['hard', 6, 2, 60],
] as const)('on %s the drone aims at column %i (wall-capped at %i) and rests %i ticks', (difficulty, lead, capped, rest) => {
  for (const [col, expected] of [[8, lead], [3, capped]]) {
    const sim = createMazeSim({
      players: 1, settings: { levels: 1, difficulty }, seed: 1, customMazes: [LOOP],
      tuning: { releaseTicks: [99999, 99999, 99999] },
    });
    place(sim, col, 1);
    const drone = guard(sim, 6, 3, 2);
    drone.modeTicks = 1;
    sim.step([walk('left')]);
    expect(drone).toMatchObject({ mode: 'sweep', targetPlayer: 0, targetTile: { c: expected, r: 1 } });
    for (let i = 0; i < 240 && drone.mode === 'sweep'; i++) sim.step([]);
    expect(drone).toMatchObject({ mode: 'hover', modeTicks: rest, x: centre(expected), y: centre(1) });
  }
});

it('keeps waiting heroes safe and sends lingering guards away from the pen mouth', () => {
  const sim = fixture(undefined, 1, { penLeashTicks: 1 });
  const dog = guard(sim, 2, 1);
  expect(sim.step([])).toContainEqual({ type: 'patrol', chaser: 0 });
  expect(dog).toMatchObject({ mode: 'patrol', dir: 'right', targetPlayer: -1 });
  guard(sim, 2, 1, 2);
  for (let t = 0; t < 900; t++) {
    sim.step([]);
    for (const ch of sim.state.chasers) {
      expect(sim.state.maze.tiles[tileOf(ch.y) * 13 + tileOf(ch.x)]).not.toBe('pen');
    }
  }
  expect(sim.state.lives).toBe(3);
  guard(sim, 2, 1, 2);
  advance(sim, 20, walk('right'));
  expect(sim.state.heroes[0].captures).toBe(0);
});

it('waits 90 ticks after capture, preserves grace in the pen and ends solo on the third capture', () => {
  const sim = fixture(undefined, 1, {}, 5);
  const s = sim.state;
  const h = place(sim, 4, 1);
  for (const livesLeft of [2, 1, 0]) {
    guard(sim, 4, 1, 2);
    expect(sim.step([])).toContainEqual({
      type: 'capture', chaser: 2, player: 0, livesLeft, x: centre(4), y: centre(1),
    });
    expect(h).toMatchObject({ status: 'caught', waitTicks: 90, inPen: true, x: centre(1) });
    if (!livesLeft) break;
    advance(sim, 89, walk('right'));
    expect(h.status).toBe('caught');
    expect(sim.step([])).toContainEqual({ type: 'penRelease', player: 0 });
    advance(sim, 100);
    expect(h.graceTicks).toBe(90);
    guard(sim, 2, 1, 2);
    advance(sim, 20, walk('right'));
    expect(h.status).toBe('active');
    expect(h.graceTicks).toBeGreaterThan(0);
    place(sim, 4, 1);
  }
  expect(s).toMatchObject({ lives: 0, phase: 'intermission', lastReason: 'outOfLives' });
  advance(sim, 360);
  expect(sim.over).toBe(true);
  expect(s.history).toHaveLength(1);
});

it('versus counts captures without spending a life or ending the match', () => {
  const sim = fixture(undefined, 2);
  for (let i = 0; i < 4; i++) {
    place(sim, 4, 1);
    guard(sim, 4, 1);
    advance(sim, 91);
  }
  expect(sim.state).toMatchObject({ phase: 'play', lives: null });
  expect(sim.state.heroes[0]).toMatchObject({ captures: 4, totalCaptures: 4 });
});
