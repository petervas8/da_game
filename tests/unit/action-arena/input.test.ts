import { describe, expect, it } from 'vitest';
import { COYOTE_TICKS, JUMP_BUFFER } from '@/games/action-arena/sim/constants';
import type { Pad } from './helpers';
import { makeSim, motion, place, step, tap } from './helpers';

/** v2: Up on the stick jumps (a fresh push each time). */
const up = (pad: Pad) => pad.stick(0, -1);
const neutral = (pad: Pad) => pad.stick(0, 0);
function tapUp(sim: ReturnType<typeof makeSim>['sim'], pads: Pad[], who: number) {
  up(pads[who]);
  const ev = step(sim, pads, 1);
  neutral(pads[who]);
  return ev;
}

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
    up(pads[0]);
    let minY = 420;
    for (let i = 0; i < 60; i++) { step(sim, pads); minY = Math.min(minY, f.y); }
    pads[0].clear();
    const full = 420 - minY;
    step(sim, pads, 30);
    place(sim, 0, 160);
    tapUp(sim, pads, 0);
    minY = 420;
    for (let i = 0; i < 60; i++) { step(sim, pads); minY = Math.min(minY, f.y); }
    const hop = 420 - minY;
    expect(full).toBeGreaterThan(80);
    expect(hop).toBeLessThan(full * 0.7);
    expect(hop).toBeGreaterThan(20);
    step(sim, pads, 30);
    place(sim, 0, 160);
    up(pads[0]);
    step(sim, pads, 14);
    neutral(pads[0]);
    step(sim, pads, 1);
    up(pads[0]);
    minY = 420;
    for (let i = 0; i < 60; i++) { step(sim, pads); minY = Math.min(minY, f.y); }
    neutral(pads[0]);
    expect(420 - minY).toBeGreaterThan(full + 30);
    step(sim, pads, 60);
    expect(f.jumpsLeft).toBe(1); // refreshed on landing
  });

  it(`jump buffer: Up pushed up to ${JUMP_BUFFER} ticks before landing still jumps`, () => {
    const { sim, pads } = makeSim();
    const f = airborneAt(sim, 400);
    f.jumpsLeft = 0;
    f.recUsed = true;
    f.vy = 4;
    // ~5 ticks from the floor at vy 4+
    tapUp(sim, pads, 0);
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
    f.recUsed = true;
    tapUp(sim, pads, 0);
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
    pads[0].stick(1, -1);
    const ev = step(sim, pads, 1);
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
    pads[0].stick(1, -1);
    const ev = step(sim, pads, 1);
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

  it('only one air dodge (R2 in the air) per airtime', () => {
    const { sim, pads } = makeSim();
    const f = airborneAt(sim, 60);
    f.vy = -2;
    const a = tap(sim, pads, 0, 'r2');
    expect(a.some((e) => e.type === 'motion' && e.kind === 'airDodge')).toBe(true);
    step(sim, pads, 30);
    const b = tap(sim, pads, 0, 'r2');
    expect(b.some((e) => e.type === 'motion' && e.kind === 'airDodge')).toBe(false);
    expect(f.airDodgeUsed).toBe(true);
  });
});

describe('v2 attack inputs', () => {
  const moveAfter = (setup: (s: ReturnType<typeof makeSim>) => void) => {
    const m = makeSim();
    place(m.sim, 0, 300, 1); place(m.sim, 1, 700, -1);
    setup(m);
    return m.sim.state.fighters[0].moveId;
  };

  it('four buttons: X punch, Y heavy punch, A kick, B heavy kick', () => {
    expect(moveAfter(({ sim, pads }) => tap(sim, pads, 0, 'x'))).toBe('lp');
    expect(moveAfter(({ sim, pads }) => tap(sim, pads, 0, 'y'))).toBe('hp');
    expect(moveAfter(({ sim, pads }) => tap(sim, pads, 0, 'a'))).toBe('lk');
    expect(moveAfter(({ sim, pads }) => tap(sim, pads, 0, 'b'))).toBe('hk');
  });

  it('crouching normals: down + Y is the uppercut, down + B the sweep (a low that knocks down)', () => {
    expect(moveAfter(({ sim, pads }) => { pads[0].stick(0, 1); step(sim, pads, 2); tap(sim, pads, 0, 'y'); })).toBe('cr_hp');
    expect(moveAfter(({ sim, pads }) => { pads[0].stick(0, 1); step(sim, pads, 2); tap(sim, pads, 0, 'b'); })).toBe('cr_hk');
    const { sim } = makeSim();
    const sweep = sim.kits[0].moves.cr_hk.phases.flatMap((p) => p.hitboxes ?? []);
    expect(sweep[0].hit.level).toBe('low');
    expect(sweep[0].hit.knockdown).toBe(true);
    expect(sim.kits[0].moves.cr_hp.phases[1].hitboxes![0].hit.angle).toBeGreaterThan(80);
  });

  it('air normals, forward + heavy punch (signature) and back + heavy kick (roundhouse)', () => {
    expect(moveAfter(({ sim, pads }) => { tapUp(sim, pads, 0); step(sim, pads, 4); tap(sim, pads, 0, 'a'); })).toBe('j_lk');
    expect(moveAfter(({ sim, pads }) => { pads[0].stick(1, 0); tap(sim, pads, 0, 'y'); })).toBe('f_hp');
    expect(moveAfter(({ sim, pads }) => { pads[0].stick(-1, 0); tap(sim, pads, 0, 'b'); })).toBe('b_hk');
  });

  it('a combo string: X, X, Y dials in step by step inside the cancel windows', () => {
    const { sim, pads } = makeSim();
    place(sim, 0, 400, 1); place(sim, 1, 430, -1);
    const f = sim.state.fighters[0];
    const seen: string[] = [];
    let last = { id: '', t: 0 };
    const ev = [];
    const watch = () => {
      if (f.moveId && (f.moveId !== last.id || f.moveT < last.t)) seen.push(f.moveId);
      last = { id: f.moveId, t: f.moveT };
    };
    for (const b of ['x', 'x', 'y'] as const) {
      ev.push(...tap(sim, pads, 0, b));
      watch();
      for (let i = 0; i < 6; i++) { ev.push(...step(sim, pads)); watch(); }
    }
    for (let i = 0; i < 30; i++) { ev.push(...step(sim, pads)); watch(); }
    expect(seen).toEqual(['lp', 'lp', 'hp']);
    expect(ev.some((e) => e.type === 'string' && e.name === 'One-Two-Three')).toBe(true);
    expect(ev.filter((e) => e.type === 'hit' && e.attacker === 0).length).toBe(3);
  });

  it('a button pressed too late after the window starts a fresh normal, not the string', () => {
    const { sim, pads } = makeSim();
    place(sim, 0, 400, 1); place(sim, 1, 700, -1);
    tap(sim, pads, 0, 'x');
    step(sim, pads, 30);
    const ev = tap(sim, pads, 0, 'y');
    expect(sim.state.fighters[0].moveId).toBe('hp');
    expect(sim.state.fighters[0].strIdx).toBe(-1);
    expect(ev.some((e) => e.type === 'string')).toBe(false);
  });

  it('attack buffer: a button pressed during landing lag fires after it', () => {
    const { sim, pads } = makeSim();
    const f = airborneAt(sim, 410);
    f.vy = 6;
    step(sim, pads, 2);
    tap(sim, pads, 0, 'x');
    step(sim, pads, 6);
    expect(f.moveId).toBe('lp');
  });

  it('motion specials: back-forward + P, down-back + K, down-forward + K (derived kit)', () => {
    const fire = (sticks: [number, number][], b: 'x' | 'a') => moveAfter(({ sim, pads }) => motion(sim, pads, 0, sticks, b));
    expect(fire([[-1, 0], [1, 0]], 'x')).toBe('sp1');
    expect(fire([[0, 1], [-1, 1], [-1, 0]], 'a')).toBe('sp2');
    expect(fire([[0, 1], [1, 1], [1, 0]], 'a')).toBe('sp3');
    // wrong button family: just a normal
    expect(fire([[-1, 0], [1, 0]], 'a')).toBe('lk');
  });

  it('Easy specials: forward / back / down + R1; neutral R1 fires the weapon; off = always the weapon', () => {
    const easy = (sx: number, sy: number, on = true) => {
      const m = makeSim({ settings: { easySpecials: on } });
      place(m.sim, 0, 300, 1); place(m.sim, 1, 700, -1);
      m.pads[0].stick(sx, sy);
      tap(m.sim, m.pads, 0, 'r');
      return m.sim.state.fighters[0].moveId;
    };
    expect(easy(1, 0)).toBe('sp1');
    expect(easy(-1, 0)).toBe('sp2');
    expect(easy(0, 1)).toBe('sp3');
    expect(easy(0, 0)).toBe('weapon');
    expect(easy(1, 0, false)).toBe('weapon');
  });

  it('special cooldowns block reuse', () => {
    const { sim, pads } = makeSim();
    place(sim, 0, 300, 1); place(sim, 1, 700, -1);
    pads[0].stick(1, 0);
    tap(sim, pads, 0, 'r');
    step(sim, pads, 40);
    tap(sim, pads, 0, 'r');
    expect(sim.state.fighters[0].moveId).not.toBe('sp1');
  });

  it('specials cancel a normal on contact, not on a whiff', () => {
    const run = (x1: number) => {
      const { sim, pads } = makeSim();
      place(sim, 0, 400, 1); place(sim, 1, x1, -1);
      tap(sim, pads, 0, 'y');
      step(sim, pads, 8);
      pads[0].stick(1, 0);
      tap(sim, pads, 0, 'r');
      pads[0].stick(0, 0);
      step(sim, pads, 5);
      return sim.state.fighters[0].moveId;
    };
    expect(run(434)).toBe('sp1');
    expect(run(700)).toBe('hp');
  });

  it('down twice drops through a thin platform; holding down just crouches', () => {
    const { sim, pads } = makeSim();
    const f = sim.state.fighters[0];
    place(sim, 0, 295, 1, 320);
    f.groundId = 1;
    pads[0].stick(0, 1);
    step(sim, pads, 30);
    expect(f.act).toBe('crouch');
    expect(f.y).toBe(320);
    for (let k = 0; k < 2; k++) { pads[0].stick(0, 0); step(sim, pads, 2); pads[0].stick(0, 1); step(sim, pads, 2); }
    expect(f.grounded).toBe(false);
    pads[0].clear();
    step(sim, pads, 40);
    expect(f.y).toBe(420);
  });

  it('ground fighters face the nearest rival; walking away is a slower back walk', () => {
    const { sim, pads } = makeSim();
    place(sim, 0, 400, -1); place(sim, 1, 600, -1);
    step(sim, pads, 1);
    expect(sim.state.fighters[0].facing).toBe(1);
    pads[0].stick(-1, 0);
    step(sim, pads, 30);
    const back = Math.abs(sim.state.fighters[0].vx);
    expect(sim.state.fighters[0].facing).toBe(1);
    expect(back).toBeLessThan(sim.kits[0].stats.runSpeed);
    expect(back).toBeGreaterThan(sim.kits[0].stats.runSpeed * 0.7);
  });

  it('Up in the air with no jumps left starts the recovery, once per airtime', () => {
    const { sim, pads } = makeSim();
    const f = airborneAt(sim, 200, 480);
    f.jumpsLeft = 1;
    tapUp(sim, pads, 0);
    expect(f.jumpsLeft).toBe(0);
    step(sim, pads, 2);
    tapUp(sim, pads, 0);
    expect(f.moveId).toBe('rec');
  });
});
