import { describe, expect, it } from 'vitest';
import { TUNING } from '@/games/bomb-squad/data/tuning';
import type { Bomb } from '@/games/bomb-squad/sim/types';
import { center, clearField, idle, input, makeSim, place } from './helpers';

const SPEED = TUNING.baseSpeed / 60;

function soloSim(arena = 'bunker') {
  const sim = makeSim(2, { arena });
  clearField(sim.state);
  // Park P2 out of the way (bottom-right spawn) so it never blocks.
  return sim;
}

describe('grid movement and corner assist', () => {
  it('moves at the base speed along an open lane', () => {
    const sim = soloSim();
    const p = sim.state.players[0];
    place(sim.state, 0, 3, 1);
    sim.step([input(1, 0), input()]);
    expect(p.x - center(3)).toBeCloseTo(SPEED, 6);
    expect(p.y).toBe(center(1));
  });

  it('blocks walking into a pillar', () => {
    const sim = soloSim();
    const p = sim.state.players[0];
    place(sim.state, 0, 4, 1); // (4,2) is a pillar
    for (let i = 0; i < 20; i++) sim.step([input(0, 1), input()]);
    expect(p.x).toBe(center(4));
    // The hitbox may touch the wall (9 px past the centre) but never enter it.
    expect(p.y).toBeLessThanOrEqual(center(1) + 9 + 1e-9);
  });

  it.each([4, 10, 14])('slides around a pillar corner when %i px off the lane', (off) => {
    const sim = soloSim();
    const p = sim.state.players[0];
    place(sim.state, 0, 3, 1);
    p.x = center(3) + off; // (4,2) pillar is down-right, (3,2) is open
    for (let i = 0; i < 40; i++) sim.step([input(0, 1), input()]);
    expect(p.x).toBe(center(3));
    expect(p.y).toBeGreaterThan(center(2));
  });

  it('does not pull a stationary hero sideways beyond 14 px', () => {
    const sim = soloSim();
    const p = sim.state.players[0];
    place(sim.state, 0, 3, 1);
    p.x += 15;
    sim.step([input(0, 1), input()]);
    expect(p.x).toBe(center(3) + 15);
  });

  it('never stops dead: an early perpendicular press turns at the next opening', () => {
    const sim = soloSim();
    const p = sim.state.players[0];
    place(sim.state, 0, 1, 1);
    // Walk down until a few px before the row-3 opening ((2,2) is a pillar).
    while (p.y < center(3) - 26) sim.step([input(0, 1), input()]);
    expect(Math.floor(p.y / 48)).toBe(2);
    for (let i = 0; i < 30; i++) sim.step([input(1, 0), input()]);
    expect(p.y).toBe(center(3));
    expect(p.x).toBeGreaterThan(center(1) + 20);
  });

  it('a diagonal staircases without zig-zagging back', () => {
    const sim = soloSim();
    const p = sim.state.players[0];
    place(sim.state, 0, 1, 1);
    let lx = p.x, ly = p.y;
    for (let i = 0; i < 300; i++) {
      sim.step([input(0.8, 0.8), input()]);
      expect(p.x).toBeGreaterThanOrEqual(lx - 1e-9);
      expect(p.y).toBeGreaterThanOrEqual(ly - 1e-9);
      lx = p.x;
      ly = p.y;
    }
    expect(p.x).toBeGreaterThan(center(4));
    expect(p.y).toBeGreaterThan(center(4));
  });

  it('keeps one axis on a lane centre at all times', () => {
    const sim = soloSim();
    const p = sim.state.players[0];
    place(sim.state, 0, 1, 1);
    sim.state.timeLeft = 1e9; // no sudden death during this walk
    let seed = 7;
    for (let i = 0; i < 2000; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      const dir = (seed >> 8) % 6;
      const f = dir === 0 ? input(1, 0) : dir === 1 ? input(-1, 0) : dir === 2 ? input(0, 1) : dir === 3 ? input(0, -1) : dir === 4 ? input(0.7, -0.7) : input();
      for (let k = 0; k < 10; k++) sim.step([f, input()]);
      const onX = Math.abs(p.x - center(Math.floor(p.x / 48))) < 1e-6;
      const onY = Math.abs(p.y - center(Math.floor(p.y / 48))) < 1e-6;
      expect(onX || onY).toBe(true);
      // Never inside a wall tile.
      expect(sim.state.tiles[Math.floor(p.y / 48) * 15 + Math.floor(p.x / 48)]).toBe(0);
    }
  });

  it('falls back to d-pad buttons when the move vector is zero', () => {
    const sim = soloSim();
    const p = sim.state.players[0];
    place(sim.state, 0, 3, 1);
    const f = input();
    f.held.right = true;
    sim.step([f, input()]);
    expect(p.x).toBeGreaterThan(center(3));
  });
});

describe('bomb solidity', () => {
  it('lets the owner walk off, then blocks', () => {
    const sim = soloSim();
    const s = sim.state;
    const p = s.players[0];
    place(s, 0, 1, 1);
    sim.step([input(0, 0, { a: true }), input()]);
    expect(s.bombs).toHaveLength(1);
    for (let i = 0; i < 40; i++) sim.step([input(1, 0), input()]);
    expect(p.x).toBeGreaterThan(center(2));
    for (let i = 0; i < 60; i++) sim.step([input(-1, 0), input()]);
    expect(p.x).toBeCloseTo(center(2) - 9, 6);
  });

  it('lets a second hero standing on the tile walk off too', () => {
    const sim = soloSim();
    const s = sim.state;
    place(s, 0, 3, 1);
    place(s, 1, 3, 1);
    sim.step([input(0, 0, { a: true }), input()]);
    expect(s.bombs[0].passers).toBe(0b11);
    for (let i = 0; i < 40; i++) sim.step([input(-1, 0), input(1, 0)]);
    expect(s.players[1].x).toBeGreaterThan(center(4));
    expect(s.players[0].x).toBeLessThan(center(2));
    expect(s.bombs[0].passers).toBe(0);
  });

  it('allows one bomb per tile and respects the bomb count', () => {
    const sim = soloSim();
    const s = sim.state;
    place(s, 0, 3, 1);
    sim.step([input(0, 0, { a: true }), input()]);
    sim.step([input(0, 0, { a: true }), input()]);
    expect(s.bombs).toHaveLength(1);
    s.players[0].maxBombs = 2;
    sim.step([input(0, 0, { a: true }), input()]);
    expect(s.bombs).toHaveLength(1); // same tile
  });
});

describe('arena twists', () => {
  it('Server Farm: heroes teleport between pads and walk on', () => {
    const sim = soloSim('server_farm');
    const s = sim.state;
    const p = s.players[0];
    expect(s.pads).toHaveLength(2);
    const [a, b] = s.pads;
    const ax = a % 15, ay = Math.floor(a / 15);
    const bx = b % 15, by = Math.floor(b / 15);
    place(s, 0, ax - 1, ay);
    const ev = [];
    for (let i = 0; i < 25; i++) ev.push(...sim.step([input(1, 0), input()]));
    const tp = ev.find((e) => e.type === 'teleport');
    expect(tp).toBeDefined();
    expect(Math.floor(p.y / 48)).toBe(by);
    for (let i = 0; i < 30; i++) ev.push(...sim.step([input(1, 0), input()]));
    expect(p.x).toBeGreaterThan(center(bx) + 20); // walked on, no ping-pong
    expect(ev.filter((e) => e.type === 'teleport')).toHaveLength(1);
  });

  it('Server Farm: kicked bombs teleport and keep sliding', () => {
    const sim = soloSim('server_farm');
    const s = sim.state;
    place(s, 0, 1, 9);
    place(s, 1, 13, 9);
    const [a, b] = s.pads;
    const ax = a % 15, ay = Math.floor(a / 15);
    const bx = b % 15, by = Math.floor(b / 15);
    const bomb: Bomb = { id: 99, owner: 0, x: center(ax - 1), y: center(ay), tx: ax - 1, ty: ay, fuse: 150, range: 1, slide: 'right', passers: 0, chained: false, padLock: -1 };
    s.bombs.push(bomb);
    s.players[0].activeBombs = 1;
    const ev = [];
    for (let i = 0; i < 100; i++) ev.push(...sim.step(idle(2)));
    expect(ev.some((e) => e.type === 'teleport' && e.who === 'bomb')).toBe(true);
    expect(bomb.ty).toBe(by);
    expect(bomb.tx).toBeGreaterThan(bx);
    expect(bomb.slide).toBeNull();
  });

  it('Ice Station: heroes cannot stop on ice', () => {
    const sim = soloSim('ice_station');
    const s = sim.state;
    const p = s.players[0];
    // Row 3: ice at x = 4..6, normal floor at 7.
    expect(s.ground[3 * 15 + 4]).toBe(1);
    place(s, 0, 3, 3);
    while (p.x < center(4)) sim.step([input(1, 0), input()]);
    for (let i = 0; i < 80; i++) sim.step(idle(2));
    expect(Math.floor(p.x / 48)).toBe(7); // slid off the patch, stopped on the floor
    const x = p.x;
    for (let i = 0; i < 10; i++) sim.step(idle(2));
    expect(p.x).toBe(x);
  });

  it('Ice Station: on normal floor heroes stop at once', () => {
    const sim = soloSim('ice_station');
    const p = sim.state.players[0];
    place(sim.state, 0, 1, 3);
    for (let i = 0; i < 5; i++) sim.step([input(1, 0), input()]);
    const x = p.x;
    sim.step(idle(2));
    expect(p.x).toBe(x);
  });

  it('Ice Station: kicked bombs slide faster on ice', () => {
    const sim = soloSim('ice_station');
    const s = sim.state;
    const bomb: Bomb = { id: 99, owner: 0, x: center(4), y: center(3), tx: 4, ty: 3, fuse: 150, range: 1, slide: 'right', passers: 0, chained: false, padLock: -1 };
    s.bombs.push(bomb);
    sim.step(idle(2));
    expect(bomb.x - center(4)).toBeCloseTo(TUNING.kickSpeed * TUNING.iceKickFactor, 6);
  });

  it('Jungle Camp: mud slows heroes by 30% and does not obstruct kicked bombs', () => {
    const sim = soloSim('jungle_camp');
    const s = sim.state;
    const p = s.players[0];
    expect(s.ground[1 * 15 + 7]).toBe(2);
    place(s, 0, 7, 1);
    sim.step([input(1, 0), input()]);
    expect(p.x - center(7)).toBeCloseTo(SPEED * TUNING.mudFactor, 6);
    place(s, 0, 1, 9);
    const bomb: Bomb = { id: 99, owner: 0, x: center(4), y: center(1), tx: 4, ty: 1, fuse: 150, range: 1, slide: 'right', passers: 0, chained: false, padLock: -1 };
    s.bombs.push(bomb);
    for (let i = 0; i < 60; i++) sim.step(idle(2));
    expect(bomb.tx).toBe(9);
    expect(bomb.slide).toBe("right");
  });
});
