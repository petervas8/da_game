import { describe, expect, it } from 'vitest';
import { LAYOUTS } from '@/games/bridge-brawl/data/layouts';
import { validateLayout } from '@/games/bridge-brawl/data/validate';
import type { LayoutDef } from '@/games/bridge-brawl/data/types';
import type { BridgeState } from '@/games/bridge-brawl/sim/types';
import { eventsOf, idleSteps, makeSim, placeBall, shelveBall, T } from './helpers';

const COLS = 24;
const rowOf = (s: BridgeState, row: number, c0: number, c1: number) =>
  Array.from({ length: c1 - c0 + 1 }, (_, i) => s.bricks[row * COLS + c0 + i]?.type ?? '.');

/** Elevator Shaft = ladder level 9: bands on rows 4 / 6 (and 17 / 15) between columns 8 and 15. */
const elevator = (seed = 1) => makeSim({ arena: 'by_level', startLevel: 9, levels: 1 }, seed);

describe('sliding bricks (movers)', () => {
  it('a band rotates one cell every `every` ticks and wraps round', () => {
    const sim = elevator();
    shelveBall(sim.state, 0);
    shelveBall(sim.state, 1);
    const before4 = rowOf(sim.state, 4, 8, 15);
    const before6 = rowOf(sim.state, 6, 8, 15);
    const ev = idleSteps(sim, 48);
    expect(eventsOf(ev, 'row_shift').map((e) => e.row).sort((a, b) => a - b)).toEqual([4, 6, 15, 17]);
    const a4 = rowOf(sim.state, 4, 8, 15);
    expect(a4).toEqual([before4[7], ...before4.slice(0, 7)]); // dir +1: right, last cell wraps to the first
    const a6 = rowOf(sim.state, 6, 8, 15);
    expect(a6).toEqual([...before6.slice(1), before6[0]]); // dir -1: left
    idleSteps(sim, 48 * 7);
    expect(rowOf(sim.state, 4, 8, 15)).toEqual(before4); // eight shifts of an 8 cell band = a full turn
  });

  it('keeps every brick: shifting never creates, drops or merges one', () => {
    const sim = elevator(3);
    shelveBall(sim.state, 0);
    shelveBall(sim.state, 1);
    const count = () => sim.state.bricks.filter(Boolean).length;
    const n = count();
    for (let i = 0; i < 20; i++) {
      idleSteps(sim, 48);
      expect(count()).toBe(n);
    }
  });

  it('the mirrored partner band slides the other way (point symmetry keeps it fair)', () => {
    const sim = elevator();
    shelveBall(sim.state, 0);
    shelveBall(sim.state, 1);
    const ev = idleSteps(sim, 48);
    const dir = (row: number) => eventsOf(ev, 'row_shift').find((e) => e.row === row)!.dir;
    expect(dir(4)).toBe(-dir(17));
    expect(dir(6)).toBe(-dir(15));
  });

  it('a band waits while a ball is inside it, then goes on', () => {
    const sim = elevator();
    shelveBall(sim.state, 1);
    // park the ball in the shaft, on the empty row between the two bands (row 5 is clear), moving slowly sideways
    idleSteps(sim, 40);
    const rowTop = T.grid.y0 + 4 * T.grid.cellH;
    const b = placeBall(sim.state, 0, 420, rowTop + 10, 0, 0, 40);
    b.vx = 0; b.vy = 0;
    const holdRow = () => { b.x = 420; b.y = rowTop + 10; b.vx = 0; b.vy = 0; b.anchorX = b.x; b.anchorTick = sim.state.levelTick; };
    let shifted = 0;
    for (let i = 0; i < 40; i++) { holdRow(); shifted += eventsOf(sim.step([]), 'row_shift').filter((e) => e.row === 4).length; }
    expect(shifted).toBe(0); // due since tick 48, but the ball sits in the band's row
    // the wait is capped: a ball that never leaves cannot freeze the belt forever
    for (let i = 0; i < T.moverMaxWait + 5; i++) { holdRow(); shifted += eventsOf(sim.step([]), 'row_shift').filter((e) => e.row === 4).length; }
    expect(shifted).toBe(1);
  });

  it('the ball is never left inside a brick after a shift', () => {
    const sim = elevator(5);
    for (let i = 0; i < 6000 && !sim.over; i++) {
      sim.step([]);
      if (sim.state.phase !== 'playing') break;
      for (const b of sim.state.balls) {
        if (b.mode !== 'live') continue;
        const c = Math.floor((b.x - T.grid.x0) / T.grid.cellW);
        const r = Math.floor((b.y - T.grid.y0) / T.grid.cellH);
        // the ball CENTRE is never inside a brick cell (push-out and the wait rule keep it out)
        if (c >= 0 && c < COLS && r >= 0 && r < 22) expect(sim.state.bricks[r * COLS + c], `tick ${i}`).toBeNull();
      }
    }
  });

  it('the validator rejects bad bands', () => {
    const base = LAYOUTS.find((l) => l.id === 'nakatomato_elevator')!;
    const bad = (movers: LayoutDef['movers']): string => validateLayout({ ...base, id: 'bad', movers }).join('\n');
    expect(bad([{ row: 4, c0: 8, c1: 15, dir: 1, every: 48 }])).toMatch(/no mirrored partner/);
    expect(bad([{ row: 40, c0: 8, c1: 15, dir: 1, every: 48 }])).toMatch(/outside the grid/);
    expect(bad([{ row: 4, c0: 8, c1: 15, dir: 1, every: 5 }, { row: 17, c0: 8, c1: 15, dir: -1, every: 5 }])).toMatch(/every=5/);
    expect(bad([{ row: 0, c0: 2, c1: 21, dir: 1, every: 40 }, { row: 21, c0: 2, c1: 21, dir: -1, every: 40 }])).toMatch(/empty/);
  });
});

describe('the security drone', () => {
  const drone = (seed = 1) => makeSim({ arena: 'by_level', startLevel: 11, levels: 1 }, seed);

  it('patrols a deterministic path inside the brick area, far from the shields', () => {
    const a = drone();
    const b = drone();
    shelveBall(a.state, 0); shelveBall(a.state, 1);
    shelveBall(b.state, 0); shelveBall(b.state, 1);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < 1500; i++) {
      a.step([]); b.step([]);
      const d = a.state.drones[0];
      expect(d.x).toBe(b.state.drones[0].x);
      expect(d.y).toBe(b.state.drones[0].y);
      minX = Math.min(minX, d.x); maxX = Math.max(maxX, d.x);
      minY = Math.min(minY, d.y); maxY = Math.max(maxY, d.y);
    }
    expect(minX).toBeGreaterThanOrEqual(T.drone.minX);
    expect(maxX).toBeLessThanOrEqual(T.drone.maxX);
    expect(minY).toBeGreaterThan(T.field.top);
    expect(maxY).toBeLessThan(T.field.bottom);
    expect(maxX - minX).toBeGreaterThan(300); // it really roams
  });

  it('bounces a ball it meets and says so, keeping the ball speed', () => {
    const sim = drone();
    shelveBall(sim.state, 1);
    for (const k of sim.state.bricks.keys()) sim.state.bricks[k] = null; // clear the way
    const d = sim.state.drones[0];
    d.ampX = 0; d.ampY = 0; // park it so the shot is certain
    sim.step([]);
    const speed = 300;
    const b = placeBall(sim.state, 0, d.x - 80, d.y, speed, 0);
    const events = [];
    for (let i = 0; i < 40; i++) events.push(...sim.step([]));
    const hits = eventsOf(events, 'drone_hit');
    expect(hits.length).toBeGreaterThanOrEqual(1);
    expect(hits[0].drone).toBe(0);
    expect(Math.hypot(b.vx, b.vy)).toBeCloseTo(b.speed, 3);
    expect(b.vx).toBeLessThan(0); // it came back
  });

  it('pushes a ball out when the drone moves onto it', () => {
    const sim = drone();
    shelveBall(sim.state, 1);
    sim.step([]);
    const d = sim.state.drones[0];
    const b = placeBall(sim.state, 0, d.x + 2, d.y + 2, 0, 1, 30);
    sim.step([]);
    const dist = Math.hypot(b.x - sim.state.drones[0].x, b.y - sim.state.drones[0].y);
    expect(dist).toBeGreaterThanOrEqual(T.ball.radius + T.drone.radius - 0.5);
  });

  it('the validator rejects a drone that leaves the field, nears a shield or is too fast', () => {
    const base = LAYOUTS.find((l) => l.id === 'volcano_drone')!;
    const bad = (d: NonNullable<LayoutDef['drones']>[number]): string => validateLayout({ ...base, id: 'bad', drones: [d] }).join('\n');
    expect(bad({ x: 480, y: 310, ampX: 420, ampY: 100, periodX: 600, periodY: 300, phase: 0 })).toMatch(/patrols outside/);
    expect(bad({ x: 480, y: 310, ampX: 100, ampY: 300, periodX: 600, periodY: 300, phase: 0 })).toMatch(/leaves the field/);
    expect(bad({ x: 480, y: 310, ampX: 300, ampY: 100, periodX: 100, periodY: 100, phase: 0 })).toMatch(/too fast/);
  });
});
