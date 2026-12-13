import { describe, expect, it } from 'vitest';
import { COYOTE_TICKS, HEAVY_HOLD, JUMP_BUFFER } from '@/games/action-arena/sim/constants';
import { makeSim, place, step, tap } from './helpers';

function airborneAt(sim: ReturnType<typeof makeSim>['sim'], y: number, x = 160) {
  const f = sim.state.fighters[0];
  place(sim, 0, x, 1, y);
  f.grounded = false; f.groundId = -1; f.act = 'air'; f.vy = 4;
  return f;
}

describe('jumps and forgiving inputs', () => {
  it('full jump is higher than a short hop, double jump adds height', () => {
    const { sim, pads } = makeSim();
    const f = sim.state.fighters[0];
    place(sim, 0, 160);
    pads[0].hold('a');
    let minY = 420;
    for (let i = 0; i < 60; i++) { step(sim, pads); minY = Math.min(minY, f.y); }
    pads[0].clear();
    const full = 420 - minY;
    step(sim, pads, 30);
    place(sim, 0, 160);
    tap(sim, pads, 0, 'a');
    minY = 420;
    for (let i = 0; i < 60; i++) { step(sim, pads); minY = Math.min(minY, f.y); }
    const hop = 420 - minY;
    expect(full).toBeGreaterThan(80);
    expect(hop).toBeLessThan(full * 0.7);
    expect(hop).toBeGreaterThan(20);
    step(sim, pads, 30);
    place(sim, 0, 160);
    pads[0].hold('a');
    step(sim, pads, 14);
    pads[0].release('a');
    step(sim, pads, 1);
    pads[0].hold('a');
    minY = 420;
    for (let i = 0; i < 60; i++) { step(sim, pads); minY = Math.min(minY, f.y); }
    expect(420 - minY).toBeGreaterThan(full + 30);
    expect(f.jumpsLeft).toBe(1); // refreshed on landing
  });

  it(`jump buffer: A pressed up to ${JUMP_BUFFER} ticks before landing still jumps`, () => {
    const { sim, pads } = makeSim();
    const f = airborneAt(sim, 400);
    f.jumpsLeft = 0;
    f.vy = 4;
    // ~5 ticks from the floor at vy 4+
    pads[0].hold('a');
    step(sim, pads, 1);
    pads[0].release('a');
    let jumped = false;
    for (let i = 0; i < 12; i++) {
      const ev = step(sim, pads);
      if (ev.some((e) => e.type === 'motion' && e.kind === 'jump')) jumped = true;
    }
    expect(jumped).toBe(true);
  });

  it('a press long before landing is not buffered', () => {
    const { sim, pads } = makeSim();
    const f = airborneAt(sim, 200);
    f.jumpsLeft = 0;
    tap(sim, pads, 0, 'a');
    let jumped = false;
    for (let i = 0; i < 60; i++) {
      const ev = step(sim, pads);
      if (ev.some((e) => e.type === 'motion' && e.kind === 'jump')) jumped = true;
    }
    expect(jumped).toBe(false);
  });

  it(`coyote time: a ground jump is allowed ${COYOTE_TICKS} ticks after walking off`, () => {
    const { sim, pads } = makeSim();
    const f = sim.state.fighters[0];
    place(sim, 0, 822, 1);
    pads[0].stick(1, 0);
    let t = 0;
    while (f.grounded && t++ < 30) step(sim, pads);
    expect(f.grounded).toBe(false);
    step(sim, pads, 2);
    const ev = tap(sim, pads, 0, 'a');
    expect(ev.some((e) => e.type === 'motion' && e.kind === 'jump')).toBe(true);
    expect(f.jumpsLeft).toBe(1); // still has the double jump
  });

  it('after coyote time the press is a double jump', () => {
    const { sim, pads } = makeSim();
    const f = sim.state.fighters[0];
    place(sim, 0, 822, 1);
    pads[0].stick(1, 0);
    while (f.grounded) step(sim, pads);
    step(sim, pads, COYOTE_TICKS + 2);
    const ev = tap(sim, pads, 0, 'a');
    expect(ev.some((e) => e.type === 'motion' && e.kind === 'doubleJump')).toBe(true);
  });

  it('fast fall raises fall speed', () => {
    const { sim, pads } = makeSim();
    const f = airborneAt(sim, 100);
    f.vy = 0;
    step(sim, pads, 5);
    pads[0].stick(0, 1);
    step(sim, pads, 3);
    expect(f.fastFall).toBe(true);
    expect(f.vy).toBeGreaterThan(sim.kits[0].stats.maxFall);
  });

  it('only one air dodge per airtime', () => {
    const { sim, pads } = makeSim();
    const f = airborneAt(sim, 60);
    f.vy = -2;
    const a = tap(sim, pads, 0, 'b');
    expect(a.some((e) => e.type === 'motion' && e.kind === 'airDodge')).toBe(true);
    step(sim, pads, 30);
    const b = tap(sim, pads, 0, 'b');
    expect(b.some((e) => e.type === 'motion' && e.kind === 'airDodge')).toBe(false);
    expect(f.airDodgeUsed).toBe(true);
  });
});

describe('attack inputs', () => {
  it('X taps chain the 3-hit jab combo', () => {
    const { sim, pads } = makeSim();
    const f = sim.state.fighters[0];
    place(sim, 0, 300); place(sim, 1, 700, -1);
    const seen = new Set<string>();
    for (let i = 0; i < 3; i++) {
      tap(sim, pads, 0, 'x');
      for (let k = 0; k < 6; k++) { step(sim, pads); seen.add(f.moveId); }
    }
    expect([...seen]).toEqual(expect.arrayContaining(['jab1', 'jab2', 'jab3']));
  });

  it(`holding X for ${HEAVY_HOLD} ticks turns the jab into the charged Heavy`, () => {
    const { sim, pads } = makeSim();
    const f = sim.state.fighters[0];
    place(sim, 0, 300); place(sim, 1, 700, -1);
    pads[0].hold('x');
    step(sim, pads, HEAVY_HOLD + 1);
    expect(f.moveId).toBe('heavy');
    step(sim, pads, 50);
    expect(f.chargeLevel).toBe(3);
    pads[0].release('x');
    step(sim, pads, 1);
    expect(f.moveId).toBe('heavy');
  });

  it('attack buffer: X pressed during landing lag fires after it', () => {
    const { sim, pads } = makeSim();
    const f = sim.state.fighters[0];
    place(sim, 0, 300);
    f.act = 'land'; f.landLag = 4;
    tap(sim, pads, 0, 'x');
    step(sim, pads, 5);
    expect(['jab1', 'jab2']).toContain(f.moveId);
  });

  it('Up+X launcher, air X neutral air, Down+X dive', () => {
    const { sim, pads } = makeSim();
    const f = sim.state.fighters[0];
    place(sim, 0, 300);
    pads[0].stick(0, -1);
    tap(sim, pads, 0, 'x');
    expect(f.moveId).toBe('launcher');
    pads[0].clear();
    step(sim, pads, 40);
    airborneAt(sim, 150);
    tap(sim, pads, 0, 'x');
    expect(f.moveId).toBe('nair');
    step(sim, pads, 40);
    airborneAt(sim, 100);
    pads[0].stick(0, 1);
    tap(sim, pads, 0, 'x');
    expect(f.moveId).toBe('dive');
  });

  it('specials by direction', () => {
    const { sim, pads } = makeSim();
    const f = sim.state.fighters[0];
    const dirs: [number, number, string][] = [[0, 0, 'nspec'], [1, 0, 'sspec'], [0, -1, 'uspec'], [0, 1, 'dspec']];
    for (const [x, y, slot] of dirs) {
      place(sim, 0, 300);
      f.cooldowns = {};
      pads[0].stick(x, y);
      tap(sim, pads, 0, 'y');
      expect(f.moveId).toBe(slot);
      pads[0].clear();
      step(sim, pads, 90);
    }
  });

  it('special cooldowns block reuse', () => {
    const { sim, pads } = makeSim();
    const f = sim.state.fighters[0];
    place(sim, 0, 300);
    tap(sim, pads, 0, 'y');
    expect(f.moveId).toBe('nspec');
    step(sim, pads, 30);
    tap(sim, pads, 0, 'y');
    expect(f.act).not.toBe('attack');
    expect(f.cooldowns.nspec).toBeGreaterThan(0);
  });
});
