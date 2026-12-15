import { describe, expect, it } from 'vitest';
import { ARENAS, ARENA_IDS } from '@/games/chaos-crew/data/arenas';
import { validateAllArenas, validateArena } from '@/games/chaos-crew/data/validate';
import { createObstacles, motionAt, updateObstacles } from '@/games/chaos-crew/sim/geometry';
import type { ArenaDef } from '@/games/chaos-crew/sim/types';
import { FIELD } from '@/games/chaos-crew/data/tuning';

const clone = (a: ArenaDef): ArenaDef => JSON.parse(JSON.stringify(a)) as ArenaDef;

describe('arena data', () => {
  it('has the three arenas of the design doc, the empty level-1 hall and the four story maps', () => {
    expect([...ARENA_IDS].sort()).toEqual([
      'doomas_manor', 'incontinental', 'nakatomato', 'rooftop_party', 'street_parade', 'volcano_lair', 'wedding_hall', 'wedding_open',
    ]);
    expect(ARENAS.wedding_open.obstacles).toEqual([]);
    expect(ARENAS.wedding_hall.obstacles.some((o) => o.id === 'cake' && o.x === 480 && o.y === 288)).toBe(true);
    expect(ARENAS.rooftop_party.obstacles.some((o) => o.id === 'pool')).toBe(true);
    expect(ARENAS.street_parade.obstacles.filter((o) => o.move).length).toBeGreaterThanOrEqual(2);
  });

  it('every arena passes the validator (spawns, clear roads, no pockets, connected floor, open doors)', () => {
    expect(validateAllArenas()).toEqual([]);
  });

  it('the playfield is the documented rectangle', () => {
    expect(FIELD).toEqual({ x: 24, y: 48, w: 912, h: 480 });
  });

  it('moving obstacles are slow, pause at the ends and stay on their lane', () => {
    for (const o of ARENAS.street_parade.obstacles) {
      if (!o.move) continue;
      expect(o.move.speed).toBeLessThanOrEqual(40);
      expect(o.move.dwellSec).toBeGreaterThanOrEqual(1.2);
      let paused = 0;
      let prev = motionAt(o.move, 0);
      for (let t = 1; t < 60 * 120; t++) {
        const m = motionAt(o.move, t / 60);
        expect(m.y).toBeCloseTo(o.move.ay, 6);
        expect(Math.hypot(m.x - prev.x, m.y - prev.y)).toBeLessThan(o.move.speed / 60 + 1e-6);
        if (m.vx === 0 && m.vy === 0) paused++;
        prev = m;
      }
      expect(paused).toBeGreaterThan(60 * 8); // every cycle has two dwells at the lane ends
    }
  });

  it('runtime obstacles follow the level clock', () => {
    const arena = ARENAS.street_parade;
    const list = createObstacles(arena);
    const a0 = list.find((o) => o.id === 'float_a')!.x;
    updateObstacles(list, arena, 600);
    expect(list.find((o) => o.id === 'float_a')!.x).not.toBe(a0);
    expect(list.find((o) => o.id === 'hydrant_w')!.moving).toBe(false);
  });
});

describe('validator catches bad arenas', () => {
  it('spawn inside a prop', () => {
    const a = clone(ARENAS.wedding_hall);
    a.obstacles.push({ id: 'oops', shape: 'circle', sprite: 'x', x: a.spawns[0].x + 30, y: a.spawns[0].y, r: 20 });
    expect(validateArena(a).join('\n')).toMatch(/spawn 0/);
  });

  it('a slot between a prop and a wall that is too narrow to turn in', () => {
    const a = clone(ARENAS.wedding_hall);
    const sp = a.obstacles.find((o) => o.id === 'speaker_n');
    if (sp && sp.shape === 'rect') sp.y = 75; // leaves an 18 px slot above it (a mini hero is 10 px wide)
    expect(validateArena(a).join('\n')).toMatch(/too narrow/);
  });

  it('wrong spawn count, overlapping props and speedy floats', () => {
    const a = clone(ARENAS.street_parade);
    a.spawns.pop();
    expect(validateArena(a).join('\n')).toMatch(/4 spawns/);
    const b = clone(ARENAS.wedding_hall);
    b.obstacles.push({ id: 'dup', shape: 'circle', sprite: 'x', x: 480, y: 288, r: 10 });
    expect(validateArena(b).join('\n')).toMatch(/overlaps/);
    const c = clone(ARENAS.street_parade);
    const f = c.obstacles.find((o) => o.move);
    if (f?.move) f.move.speed = 90;
    expect(validateArena(c).join('\n')).toMatch(/faster than 30/);
  });

  it('a float that blocks a lane wall to wall', () => {
    const a = clone(ARENAS.street_parade);
    const f = a.obstacles.find((o) => o.move);
    if (f?.move && f.shape === 'rect') {
      f.move.ax = 80;
      f.move.bx = 880;
    }
    expect(validateArena(a).length).toBeGreaterThan(0);
  });
});
