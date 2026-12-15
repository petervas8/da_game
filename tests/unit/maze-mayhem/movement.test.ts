import { expect, it } from 'vitest';
import { neutralInput } from '@/core/contracts';
import { centre } from '@/games/maze-mayhem/sim/maze';
import { advance, fixture, place, walk } from './fixtures';

it('walks at 120 pixels/s, reverses in one tick and stops on release', () => {
  const sim = fixture();
  const h = sim.state.heroes[0];
  advance(sim, 60, walk('right'));
  expect(h.x).toBe(centre(1) + 120);
  sim.step([walk('left')]);
  expect(h.x).toBe(centre(1) + 118);
  advance(sim, 10);
  expect(h.x).toBe(centre(1) + 118);
  expect(h.moving).toBe(false);
});

it('remembers a tapped turn for eight ticks while approaching the next junction', () => {
  const sim = fixture();
  const h = place(sim, 2, 1);
  advance(sim, 8, walk('right'));
  sim.step([walk('down')]);
  expect(h.bufTicks).toBe(8);
  expect(h.dir).toBe('right');
  advance(sim, 6);
  expect(h.dir).toBe('down');
  expect(h.y).toBeGreaterThan(centre(1));
  expect(h.bufDir).toBeNull();
});

it('expires a turn that was tapped too early', () => {
  const sim = fixture();
  const h = place(sim, 2, 1);
  sim.step([walk('right')]);
  sim.step([walk('down')]);
  advance(sim, 8);
  expect(h).toMatchObject({ y: centre(1), bufTicks: 0, moving: false });
});

it('nudges a late turn onto the vertical lane, then stops at the wall', () => {
  const sim = fixture();
  const h = place(sim, 3, 1);
  // 8 px past the lane: inside the 9 px corner assist
  advance(sim, 4, walk('right'));
  advance(sim, 5, walk('down'));
  expect(h).toMatchObject({ x: centre(3), y: centre(1) + 10 });
  advance(sim, 100, walk('down'));
  expect(h).toMatchObject({ x: centre(3), y: centre(5), moving: false });
});

it('accepts a digital turn and keeps a held diagonal moving down an open lane', () => {
  const sim = fixture();
  const h = place(sim, 2, 1);
  const input = neutralInput();
  input.held.right = input.held.down = true;
  advance(sim, 25, input);
  expect(h.x).toBe(centre(3));
  expect(h.y).toBeGreaterThan(centre(1));
});

it('awards each stamp once, including a same-tick race, and blocks rival pens', () => {
  const sim = fixture(undefined, 2);
  const a = place(sim, 5, 1);
  const b = place(sim, 7, 1, 1);
  const count = sim.state.tilesLeft;
  const events = advance(sim, 10, walk('right'), walk('left'));
  expect(events.filter(e => e.type === 'stamp' && e.c === 6)).toEqual([
    { type: 'stamp', c: 6, r: 1, player: 0, tilesLeft: count - 3 },
  ]);
  expect([a.tracks, b.tracks]).toEqual([2, 1]);
  advance(sim, 200, walk('right'), walk('left'));
  expect([a.x, b.x]).toEqual([centre(10), centre(2)]);
  expect(sim.state.stamps[19]).toBe(0);
  expect(a.tracks + b.tracks).toBe(9);
});
