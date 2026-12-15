import { describe, expect, it } from 'vitest';
import { hitstunFor, knockback } from '@/games/action-arena/sim/combat';
import {
  COMBO_DECAY_MIN, DI_MAX_DEG, GETUP_TICKS, HITSTUN_CAP, ROLL_INVULN,
} from '@/games/action-arena/sim/constants';
import type { HitDef } from '@/games/action-arena/sim/types';
import { makeSim, place, step, tap, type Pad } from './helpers';
import type { ArenaSim } from '@/games/action-arena/sim/arenaSim';

/** Forward + heavy punch (the signature overhead) from player `who`, who faces right. */
function signature(sim: ArenaSim, pads: Pad[], who: number): void {
  pads[who].stick(1, 0);
  tap(sim, pads, who, 'y');
  pads[who].stick(0, 0);
}

const H: HitDef = { damage: 10, kbBase: 30, kbGrowth: 100, angle: 45 };

describe('knockback maths (GAME_DESIGN 6.3)', () => {
  it('matches kb = (base + growth * % / 100) * 200 / (weight + 100)', () => {
    expect(knockback(H, 0, 100)).toBeCloseTo(30);
    expect(knockback(H, 100, 100)).toBeCloseTo(130);
    expect(knockback(H, 100, 85)).toBeCloseTo(130 * 200 / 185);
    expect(knockback(H, 100, 118)).toBeCloseTo(130 * 200 / 218);
  });

  it('grows with percent and shrinks with weight', () => {
    expect(knockback(H, 120, 100)).toBeGreaterThan(knockback(H, 60, 100));
    expect(knockback(H, 80, 85)).toBeGreaterThan(knockback(H, 80, 100));
    expect(knockback(H, 80, 100)).toBeGreaterThan(knockback(H, 80, 118));
  });

  it('fixed knockback ignores percent', () => {
    const push: HitDef = { ...H, fixedKb: 20 };
    expect(knockback(push, 0, 100)).toBe(knockback(push, 300, 100));
  });

  it(`hit-stun is 0.4 * kb, capped at ${HITSTUN_CAP}, and decays within a combo`, () => {
    expect(hitstunFor(50, 1, 1)).toBe(20);
    expect(hitstunFor(500, 1, 1)).toBe(HITSTUN_CAP);
    expect(hitstunFor(50, 4, 1)).toBeLessThan(hitstunFor(50, 1, 1));
    expect(hitstunFor(200, 99, 1)).toBe(Math.round(HITSTUN_CAP * COMBO_DECAY_MIN));
    // the same move a third time in a row collapses its stun so nothing loops forever
    expect(hitstunFor(50, 3, 3)).toBeLessThan(hitstunFor(50, 3, 2) * 0.5);
  });
});

describe('hits in the sim', () => {
  it('a heavier fighter flies less far from the same hit at the same percent', () => {
    const dist = (kit: string) => {
      const { sim, pads } = makeSim({ kits: ['default', kit] });
      place(sim, 0, 400, 1); place(sim, 1, 440, -1);
      sim.state.fighters[1].damage = 80;
      signature(sim, pads, 0);
      step(sim, pads, 30);
      const x0 = sim.state.fighters[1].x;
      step(sim, pads, 40);
      return sim.state.fighters[1].x - x0;
    };
    const light = dist('deadfool');
    const mid = dist('mcpain');
    const heavy = dist('governator');
    expect(light).toBeGreaterThan(mid);
    expect(mid).toBeGreaterThan(heavy);
  });

  it('hit-stop freezes attacker and victim, then knockback starts', () => {
    const { sim, pads } = makeSim();
    place(sim, 0, 400, 1); place(sim, 1, 430, -1);
    let ev = tap(sim, pads, 0, 'x');
    for (let i = 0; i < 10 && !ev.some((e) => e.type === 'hit'); i++) ev = step(sim, pads);
    const hit = ev.find((e) => e.type === 'hit')!;
    expect(hit.type === 'hit' && hit.hitstop).toBeGreaterThanOrEqual(3);
    const [a, v] = sim.state.fighters;
    expect(a.hitstop).toBeGreaterThan(0);
    expect(v.hitstop).toBeGreaterThan(0);
    expect(v.pend).not.toBeNull();
    const x = v.x;
    step(sim, pads, 1);
    expect(v.x).toBe(x);
    step(sim, pads, 8);
    expect(v.pend).toBeNull();
  });

  it(`directional influence bends the launch by at most ${DI_MAX_DEG} degrees`, () => {
    const angleWith = (sx: number, sy: number) => {
      const { sim, pads } = makeSim();
      place(sim, 0, 400, 1); place(sim, 1, 440, -1);
      sim.state.fighters[1].damage = 60;
      signature(sim, pads, 0);
      const v = sim.state.fighters[1];
      // DI is read in hit-stop: tilt only once the hit lands (Up before it would just jump)
      for (let i = 0; i < 40 && v.hitstop === 0; i++) step(sim, pads);
      pads[1].stick(sx, sy);
      for (let i = 0; i < 40 && !(v.lvx || v.lvy); i++) step(sim, pads);
      return (Math.atan2(v.lvy, v.lvx) * 180) / Math.PI;
    };
    const none = angleWith(0, 0);
    const up = angleWith(0, -1);
    const down = angleWith(0, 1);
    expect(Math.abs(up - none)).toBeGreaterThan(5);
    expect(Math.abs(up - none)).toBeLessThanOrEqual(DI_MAX_DEG + 0.01);
    expect(Math.abs(down - none)).toBeLessThanOrEqual(DI_MAX_DEG + 0.01);
    expect(Math.sign(up - none)).toBe(-Math.sign(down - none));
  });

  it('combo counter grows while the victim is stunned and the stats keep the longest combo', () => {
    const { sim, pads } = makeSim();
    place(sim, 0, 400, 1); place(sim, 1, 430, -1);
    for (const b of ['x', 'x', 'y'] as const) { tap(sim, pads, 0, b); step(sim, pads, 6); }
    step(sim, pads, 20);
    expect(sim.state.fighters[0].stats.longestCombo).toBeGreaterThanOrEqual(2);
  });

  it('getting up after a knockdown is invulnerable', () => {
    const { sim, pads } = makeSim();
    place(sim, 1, 430, -1);
    const v = sim.state.fighters[1];
    v.act = 'knockdown'; v.actT = 0;
    step(sim, pads, 13);
    pads[1].stick(0, -1);
    step(sim, pads, 1);
    pads[1].clear();
    expect(v.act).toBe('getup');
    expect(v.invulnT).toBeGreaterThanOrEqual(GETUP_TICKS - 2);
  });
});

describe('block, guard crush and dodges (ARENA_V2 1)', () => {
  /** Player 1 blocks (R2), crouching when `low`; player 0 then does `attack`. */
  function blocked(attack: (sim: ArenaSim, pads: Pad[]) => void, low = false, gap = 30) {
    const { sim, pads } = makeSim();
    place(sim, 0, 400, 1); place(sim, 1, 400 + gap, -1);
    pads[1].hold('r2');
    if (low) pads[1].stick(0, 1);
    step(sim, pads, 3);
    const ev = [];
    attack(sim, pads);
    ev.push(...step(sim, pads, 30));
    return { sim, pads, ev, v: sim.state.fighters[1] };
  }
  const jab = (sim: ArenaSim, pads: Pad[]) => { tap(sim, pads, 0, 'x'); };
  const shin = (sim: ArenaSim, pads: Pad[]) => { pads[0].stick(0, 1); step(sim, pads, 2); tap(sim, pads, 0, 'a'); };

  it('holding R2 blocks a mid hit: no damage, a block event, a little pushback', () => {
    const { ev, v } = blocked(jab);
    expect(ev.some((e) => e.type === 'block' && e.victim === 1)).toBe(true);
    expect(v.damage).toBe(0);
    expect(v.act).toBe('shield');
  });

  it('a low hit beats a standing block; a crouching block stops it', () => {
    const stand = blocked(shin);
    expect(stand.v.damage).toBeGreaterThan(0);
    const crouch = blocked(shin, true);
    expect(crouch.v.crouching).toBe(true);
    expect(crouch.v.damage).toBe(0);
    expect(crouch.ev.some((e) => e.type === 'block' && e.crouching)).toBe(true);
  });

  it('the signature overhead crushes a guard into a long stun', () => {
    const { ev, v } = blocked((sim, pads) => signature(sim, pads, 0), false, 40);
    expect(ev.some((e) => e.type === 'guardCrush')).toBe(true);
    expect(v.act).toBe('shieldbreak');
  });

  it('a crouching block loses to an overhead (jump-in heavy punch)', () => {
    const { v } = blocked((sim, pads) => {
      const a = sim.state.fighters[0];
      a.grounded = false; a.act = 'air'; a.groundId = -1; a.y = 380; a.vy = 1;
      tap(sim, pads, 0, 'y');
    }, true, 34);
    expect(v.damage).toBeGreaterThan(0);
  });

  it('blocking never runs out: holding R2 for ten seconds is fine', () => {
    const { sim, pads } = makeSim();
    place(sim, 1, 430, -1);
    pads[1].hold('r2');
    const ev = step(sim, pads, 600);
    expect(ev.some((e) => e.type === 'guardCrush' || e.type === 'shieldBreak')).toBe(false);
    expect(sim.state.fighters[1].act).toBe('shield');
  });

  it('specials chip a blocker but chip can never finish anyone in Health', () => {
    const { sim, pads } = makeSim({ settings: { mode: 'deathmatch' } });
    place(sim, 0, 300, 1); place(sim, 1, 340, -1);
    const v = sim.state.fighters[1];
    v.hp = 3;
    pads[1].hold('r2');
    step(sim, pads, 3);
    // a rush super is all chip hits
    sim.state.fighters[0].meter = 100;
    tap(sim, pads, 0, 'l2');
    const ev = step(sim, pads, 120);
    expect(ev.some((e) => e.type === 'block' && e.victim === 1 && e.chip > 0)).toBe(true);
    expect(v.hp).toBeGreaterThanOrEqual(1);
    expect(v.eliminated).toBe(false);
  });

  it('projectiles die on a block', () => {
    const { sim, pads } = makeSim();
    place(sim, 0, 300, 1); place(sim, 1, 480, -1);
    pads[1].hold('r2');
    const ev = [...tap(sim, pads, 0, 'r'), ...step(sim, pads, 60)];
    expect(ev.some((e) => e.type === 'entityEnd' && e.reason === 'shield')).toBe(true);
    // a shot chips a fifth of its damage
    expect(sim.state.fighters[1].damage).toBeLessThan(1);
  });

  it('block + left or right rolls with invulnerable frames', () => {
    const { sim, pads } = makeSim();
    place(sim, 1, 430, -1);
    const v = sim.state.fighters[1];
    pads[1].hold('r2');
    step(sim, pads, 2);
    pads[1].stick(1, 0);
    step(sim, pads, 1);
    expect(v.act).toBe('roll');
    step(sim, pads, ROLL_INVULN[0] + 1);
    place(sim, 0, v.x - 30, 1);
    const ev = [...tap(sim, pads, 0, 'x'), ...step(sim, pads, 5)];
    expect(ev.some((e) => e.type === 'hit' && e.victim === 1)).toBe(false);
    pads[1].clear();
    step(sim, pads, 30);
    expect(v.x).toBeGreaterThan(470);
  });

  it('air dodge has invulnerable frames', () => {
    const { sim, pads } = makeSim();
    place(sim, 1, 430, -1, 300);
    const v = sim.state.fighters[1];
    v.grounded = false; v.act = 'air'; v.groundId = -1;
    tap(sim, pads, 1, 'r2');
    step(sim, pads, 3);
    place(sim, 0, v.x - 30, 1, v.y);
    const a = sim.state.fighters[0];
    a.grounded = false; a.act = 'air';
    const ev = [...tap(sim, pads, 0, 'x'), ...step(sim, pads, 6)];
    expect(ev.some((e) => e.type === 'hit' && e.victim === 1)).toBe(false);
  });

  it('two equal jabs at the same time clash instead of trading', () => {
    const { sim, pads } = makeSim();
    place(sim, 0, 400, 1); place(sim, 1, 440, -1);
    pads[0].hold('x'); pads[1].hold('x');
    const ev = step(sim, pads, 8);
    expect(ev.some((e) => e.type === 'clash')).toBe(true);
    expect(sim.state.fighters[0].damage + sim.state.fighters[1].damage).toBe(0);
  });
});
