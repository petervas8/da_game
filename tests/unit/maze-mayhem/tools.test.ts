import { expect, it } from 'vitest';
import { centre } from '@/games/maze-mayhem/sim/maze';
import { advance, fixture, guard, LOOP, place, walk } from './fixtures';

const tools = [...LOOP];
tools[1] = '#1.B..D..H.2#';

it('a box fools each chaser only once per disguise for five seconds and respawns after 20', () => {
  const sim = fixture(tools);
  const h = place(sim, 3, 1);
  guard(sim, 3, 1);
  guard(sim, 3, 1, 1);
  guard(sim, 4, 1, 2);
  const events = sim.step([walk('right')]);
  expect(events).toContainEqual({ type: 'pickup', kind: 'box', c: 3, r: 1, player: 0, pickup: 0 });
  expect(events.filter(e => e.type === 'fooled')).toHaveLength(3);
  expect(h).toMatchObject({ fooled: 3, disguiseTicks: 300, captures: 0 });
  expect(sim.state.chasers.every(ch => ch.targetPlayer === -1)).toBe(true);
  advance(sim, 299);
  expect(h).toMatchObject({ fooled: 3, disguiseTicks: 1, captures: 0 });
  expect(sim.step([])).toContainEqual({ type: 'disguiseEnd', player: 0 });
  advance(sim, 899);
  expect(sim.state.pickups[0].present).toBe(false);
  expect(sim.step([])).toContainEqual({ type: 'pickupRespawn', pickup: 0, kind: 'box' });
});

it('both ground guards go to the spilled donuts, eat for four seconds and leave the drone alone', () => {
  const sim = fixture(tools);
  const h = place(sim, 6, 1);
  guard(sim, 3, 1);
  guard(sim, 9, 1, 1);
  const events = sim.step([walk('right')]);
  expect(events.filter(e => e.type === 'lured')).toHaveLength(2);
  expect(events.filter(e => e.type === 'lureSpill')).toHaveLength(1);
  expect(h.lured).toBe(2);
  expect(sim.state.chasers.map(ch => ch.mode)).toEqual(['lured', 'lured', 'waiting']);
  expect(sim.state.carts[0]).toMatchObject({ full: false, refillTicks: 900 });
  const dog = sim.state.chasers[0];
  const walkTicks = Math.ceil(144 / sim.state.guardSpeed);
  expect(advance(sim, walkTicks - 1).filter(e => e.type === 'eatStart')).toHaveLength(2);
  expect(dog).toMatchObject({ x: centre(6), y: centre(1), mode: 'eating', modeTicks: 240 });
  advance(sim, 239);
  expect(h.captures).toBe(0);
  expect(sim.step([]).filter(e => e.type === 'eatEnd')).toHaveLength(2);
  advance(sim, 900 - walkTicks - 240);
  expect(sim.state.carts[0].full).toBe(false);
  expect(sim.step([])).toContainEqual({ type: 'cartRefill', cart: 0 });
});

it.each([0, 1, 2])('carries one horn until contact, then scares chaser %i away for five seconds', index => {
  const sim = fixture(tools);
  const h = place(sim, 9, 1);
  sim.step([walk('left')]);
  advance(sim, 600);
  expect(h.hasHorn).toBe(true);
  const ch = guard(sim, 9, 1, index);
  expect(sim.step([])).toContainEqual({ type: 'scared', player: 0, chaser: index });
  expect(h).toMatchObject({ scared: 1, captures: 0, hasHorn: false });
  expect(ch).toMatchObject({ mode: 'scared', modeTicks: 300, targetPlayer: -1 });
  expect(ch.targetTile!.c).toBeLessThan(5);
  advance(sim, 299);
  expect(ch.mode).toBe('scared');
  expect(h.captures).toBe(0);
  expect(sim.step([])).toContainEqual({ type: 'scareEnd', chaser: index });
});
