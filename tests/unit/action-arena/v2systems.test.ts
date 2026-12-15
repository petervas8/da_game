/** Arena v2 fight-engine systems (ARENA_V2 sections 1-2): one describe per system. */
import { describe, expect, it } from 'vitest';
import { getKit } from '@/games/action-arena/kits';
import { abilityMods } from '@/games/action-arena/kits/v2';
import { arenaBot } from '@/games/action-arena/sim/bot';
import { comboScale } from '@/games/action-arena/sim/combat';
import {
  COMBO_SCALE_MIN, FINISH_WINDOW, JUGGLE_MAX, MOTION_GRACE, MOTION_WINDOW, REGEN_CAP, SUPER_MAX, THROW_BREAK_TICKS,
} from '@/games/action-arena/sim/constants';
import { buttonMatches, detectMotion, dirOf, easyDir, motionAge } from '@/games/action-arena/sim/motion';
import type { AbilityMods, ArenaEvent, KitDef } from '@/games/action-arena/sim/types';
import { makeSim, motion, place, step, tap, type MakeOpts } from './helpers';

const types = (ev: ArenaEvent[]): string[] => ev.map((e) => e.type);
/** The default kit with other ability numbers (kit data is shared, so copy it). */
const withMods = (mods: Partial<AbilityMods>, base = getKit('default')): KitDef => ({ ...base, id: `${base.id}_mod`, mods: { ...base.mods, ...mods } });

describe('motion parser', () => {
  it('maps the stick to numpad directions relative to facing', () => {
    expect(dirOf(0, 0, 1)).toBe(5);
    expect(dirOf(1, 0, 1)).toBe(6);
    expect(dirOf(1, 0, -1)).toBe(4);
    expect(dirOf(0, 1, 1)).toBe(2);
    expect(dirOf(0, -1, 1)).toBe(8);
    expect(dirOf(0.7, 0.7, 1)).toBe(3);
    expect(dirOf(0.7, 0.7, -1)).toBe(1);
    expect(dirOf(-0.7, -0.7, 1)).toBe(7);
    // a tiny tilt is neutral
    expect(dirOf(0.2, 0.1, 1)).toBe(5);
  });

  it('finds the two-direction motions, newest first', () => {
    expect(detectMotion([5, 2, 2, 3, 6])).toBe('df');
    expect(detectMotion([5, 2, 1, 4])).toBe('db');
    expect(detectMotion([5, 4, 4, 5, 6])).toBe('bf');
    // down, back, forward finishes both df and bf on the same tick: ties go df, db, bf
    expect(detectMotion([2, 1, 4, 6])).toBe('df');
    expect(detectMotion([2, 1, 4, 6], ['bf', 'db'])).toBe('bf');
    expect(detectMotion([5, 5, 6, 6])).toBeNull();
  });

  it('holding one diagonal is not a motion; the first direction must differ', () => {
    expect(motionAge([3, 3, 3, 3], 'df')).toBe(-1);
    expect(motionAge([1, 1, 1], 'db')).toBe(-1);
  });

  it(`buffers: first direction up to ${MOTION_WINDOW} ticks old, second up to ${MOTION_GRACE}`, () => {
    const late = [2, ...Array(MOTION_WINDOW + 2).fill(5), 6];
    expect(motionAge(late, 'df')).toBe(-1);
    const ok = [2, 5, 5, 5, 6];
    expect(motionAge(ok, 'df')).toBe(0);
    const stale = [2, 6, ...Array(MOTION_GRACE).fill(5)];
    expect(motionAge(stale, 'df')).toBe(-1);
    expect(motionAge([2, 6, 5, 5], 'df')).toBe(2);
  });

  it('button classes and Easy specials directions', () => {
    expect(buttonMatches('p', 'hp')).toBe(true);
    expect(buttonMatches('p', 'lk')).toBe(false);
    expect(buttonMatches('k', 'hk')).toBe(true);
    expect(buttonMatches('any', 'lp')).toBe(true);
    expect(buttonMatches('lk', 'hk')).toBe(false);
    expect([1, 2, 3].map(easyDir)).toEqual(['d', 'd', 'd']);
    expect([6, 9].map(easyDir)).toEqual(['f', 'f']);
    expect([4, 7].map(easyDir)).toEqual(['b', 'b']);
    expect([5, 8].map(easyDir)).toEqual(['', '']);
  });
});

describe('combo strings', () => {
  it('a wrong button breaks the string: X then A is two plain normals', () => {
    const { sim, pads } = makeSim();
    place(sim, 0, 400, 1); place(sim, 1, 430, -1);
    const ev = [...tap(sim, pads, 0, 'x'), ...step(sim, pads, 6), ...tap(sim, pads, 0, 'a'), ...step(sim, pads, 30)];
    expect(types(ev)).not.toContain('string');
  });

  it('a string ender is its own move (McPain: X, A, B = Duct Tape Special)', () => {
    const { sim, pads } = makeSim({ kits: ['mcpain', 'default'] });
    place(sim, 0, 400, 1); place(sim, 1, 430, -1);
    const f = sim.state.fighters[0];
    const ids: string[] = [];
    const ev = [];
    for (const b of ['x', 'a', 'b'] as const) {
      ev.push(...tap(sim, pads, 0, b));
      for (let i = 0; i < 7; i++) { ev.push(...step(sim, pads)); if (ids[ids.length - 1] !== f.moveId && f.moveId) ids.push(f.moveId); }
    }
    expect(ids).toEqual(['lp', 'lk', 'str2']);
    const last = ev.filter((e) => e.type === 'string').pop();
    expect(last).toMatchObject({ name: 'Duct Tape Special', step: 2 });
  });
});

describe('damage scaling and juggle limit', () => {
  it('combo damage scales down from the third hit, never below the floor', () => {
    expect(comboScale(1)).toBe(1);
    expect(comboScale(2)).toBe(1);
    expect(comboScale(3)).toBeLessThan(1);
    expect(comboScale(5)).toBeLessThan(comboScale(4));
    expect(comboScale(99)).toBe(COMBO_SCALE_MIN);
  });

  it(`after ${JUGGLE_MAX} airborne hits in one combo the victim cannot be hit until they land`, () => {
    const { sim, pads } = makeSim();
    place(sim, 0, 400, 1); place(sim, 1, 430, -1);
    const v = sim.state.fighters[1];
    tap(sim, pads, 0, 'x');
    for (let i = 0; i < 6 && v.act !== 'hitstun'; i++) step(sim, pads);
    expect(v.act).toBe('hitstun');
    // pretend the combo already juggled them JUGGLE_MAX - 1 times, airborne
    v.juggle = JUGGLE_MAX - 1; v.grounded = false; v.groundId = -1; v.y = 380; v.vy = 0; v.hitstun = 40;
    step(sim, pads, 8);
    tap(sim, pads, 0, 'x');
    step(sim, pads, 6);
    expect(v.juggleLock).toBe(true);
    const before = v.damage;
    tap(sim, pads, 0, 'x');
    const ev = step(sim, pads, 6);
    expect(ev.some((e) => e.type === 'hit' && e.victim === 1)).toBe(false);
    expect(v.damage).toBe(before);
    step(sim, pads, 120);
    expect(v.juggleLock).toBe(false);
  });
});

describe('throws and throw breaks', () => {
  function grab(breakAt = -1, back = false) {
    const { sim, pads } = makeSim();
    place(sim, 0, 400, 1); place(sim, 1, 428, -1);
    pads[1].hold('r2');
    step(sim, pads, 3);
    if (back) pads[0].stick(-1, 0);
    const ev = [...tap(sim, pads, 0, 'l')];
    let grabbedAt = -1;
    for (let i = 0; i < 60; i++) {
      if (grabbedAt < 0 && sim.state.fighters[1].act === 'grabbed') grabbedAt = i;
      if (grabbedAt >= 0 && i - grabbedAt === breakAt) { pads[1].release('r2'); ev.push(...tap(sim, pads, 1, 'l')); continue; }
      ev.push(...step(sim, pads));
    }
    return { sim, ev, grabbedAt };
  }

  it('a throw beats a block and knocks down', () => {
    const { sim, ev, grabbedAt } = grab();
    expect(grabbedAt).toBeGreaterThanOrEqual(0);
    expect(ev.some((e) => e.type === 'hit' && e.victim === 1 && e.move === 'throw_f')).toBe(true);
    expect(sim.state.fighters[1].damage).toBeGreaterThan(8);
    expect(['knockdown', 'getup', 'hitstun', 'tumble', 'air']).toContain(sim.state.fighters[1].act);
  });

  it('holding back throws the other way', () => {
    const { ev } = grab(-1, true);
    expect(ev.some((e) => e.type === 'hit' && e.victim === 1 && e.move === 'throw_b')).toBe(true);
  });

  it(`L1 within ${THROW_BREAK_TICKS} ticks of being grabbed breaks the throw; later does not`, () => {
    const early = grab(4);
    expect(types(early.ev)).toContain('throwBreak');
    expect(early.sim.state.fighters[1].damage).toBe(0);
    const late = grab(THROW_BREAK_TICKS + 2);
    expect(types(late.ev)).not.toContain('throwBreak');
    expect(late.sim.state.fighters[1].damage).toBeGreaterThan(0);
  });
});

describe('weapon ammo', () => {
  function fire(sim: ReturnType<typeof makeSim>['sim'], pads: ReturnType<typeof makeSim>['pads'], n: number) {
    const ev = [];
    for (let i = 0; i < n; i++) { ev.push(...tap(sim, pads, 0, 'r'), ...step(sim, pads, 40)); }
    return ev;
  }

  it('each shot costs one; empty clicks; ammo refills over time', () => {
    const { sim, pads } = makeSim();
    place(sim, 0, 200, 1); place(sim, 1, 760, -1);
    const f = sim.state.fighters[0];
    const kit = sim.kits[0];
    expect(f.ammo).toBe(kit.weapon.ammo);
    const ev = fire(sim, pads, kit.weapon.ammo + 1);
    expect(ev.filter((e) => e.type === 'move' && e.move === kit.weapon.move).length).toBeGreaterThanOrEqual(kit.weapon.ammo - 1);
    // while firing, refills trickle in; spend everything, then the next press is empty
    f.ammo = 0; f.ammoT = 0;
    const dry = [...tap(sim, pads, 0, 'r'), ...step(sim, pads, 3)];
    expect(types(dry)).toContain('weaponEmpty');
    expect(dry.some((e) => e.type === 'move' && e.move === kit.weapon.move)).toBe(false);
    step(sim, pads, kit.weapon.refill + 2);
    expect(f.ammo).toBe(1);
  });

  it('the infiniteAmmo training rule never spends ammo', () => {
    const { sim, pads } = makeSim({ rules: { infiniteAmmo: [true, false] } });
    place(sim, 0, 200, 1); place(sim, 1, 760, -1);
    const f = sim.state.fighters[0];
    fire(sim, pads, 3);
    expect(f.ammo).toBe(sim.kits[0].weapon.ammo);
  });
});

describe('abilities (data-driven mods)', () => {
  it('every ability type maps to engine numbers', () => {
    expect(abilityMods({ type: 'none', name: '' }).extraAirJumps).toBe(0);
    expect(abilityMods({ type: 'tripleJump', name: 'x' }).extraAirJumps).toBe(1);
    expect(abilityMods({ type: 'wallJump', name: 'x' }).wallJump).toBe(true);
    expect(abilityMods({ type: 'glide', name: 'x' }).glideFall).toBeGreaterThan(0);
    expect(abilityMods({ type: 'airDash', name: 'x' }).airDashMul).toBeGreaterThan(1);
    expect(abilityMods({ type: 'meterGain', name: 'x', value: 1.5 }).meterMul).toBe(1.5);
    expect(abilityMods({ type: 'extraAmmo', name: 'x' }).ammoMul).toBeGreaterThan(1);
    expect(abilityMods({ type: 'regen', name: 'x' }).regen).toBeGreaterThan(0);
    expect(abilityMods({ type: 'lightLanding', name: 'x' }).landLagMul).toBeLessThan(1);
  });

  it('Triple jump (Wuhoo) has one more air jump', () => {
    const { sim } = makeSim({ kits: ['wuhoo', 'default'] });
    const [w, d] = sim.state.fighters;
    expect(w.jumpsLeft - d.jumpsLeft).toBe(1);
  });

  it('Belly Armour (Slay Claus) shrugs off a jab during a heavy wind-up', () => {
    const { sim, pads } = makeSim({ kits: ['default', 'slayclaus'] });
    place(sim, 0, 400, 1); place(sim, 1, 432, -1);
    const s = sim.state.fighters[1];
    tap(sim, pads, 1, 'y');
    const ev = [...tap(sim, pads, 0, 'x'), ...step(sim, pads, 5)];
    expect(ev.some((e) => e.type === 'hit' && e.victim === 1 && e.armored)).toBe(true);
    expect(s.moveId).toBe('hp');
  });

  it('Meter gain fills the meter faster', () => {
    const gain = (kit: KitDef) => {
      const { sim, pads } = makeSim({ kitDefs: [kit, getKit('default')] });
      place(sim, 0, 400, 1); place(sim, 1, 430, -1);
      tap(sim, pads, 0, 'x');
      step(sim, pads, 20);
      return sim.state.fighters[0].meter;
    };
    const base = gain(getKit('default'));
    expect(base).toBeGreaterThan(0);
    expect(gain(withMods({ meterMul: 1.3 }))).toBeCloseTo(base * 1.3, 1);
  });

  it('Glide caps the fall speed while Up is held with no jumps left', () => {
    const fall = (mods: Partial<AbilityMods>) => {
      const { sim, pads } = makeSim({ kitDefs: [withMods(mods), getKit('default')] });
      place(sim, 0, 480, 1, 40);
      const f = sim.state.fighters[0];
      f.grounded = false; f.groundId = -1; f.act = 'air'; f.jumpsLeft = 0; f.recUsed = true; f.coyote = 0;
      pads[0].stick(0, -1);
      let top = 0;
      for (let i = 0; i < 30; i++) { step(sim, pads); top = Math.max(top, f.vy); }
      return top;
    };
    const glide = fall({ glideFall: 2.2 });
    expect(glide).toBeLessThanOrEqual(2.2 + 1e-6);
    expect(fall({})).toBeGreaterThan(glide + 1);
  });

  it('Air dash makes the air dodge travel further', () => {
    const dist = (mods: Partial<AbilityMods>) => {
      const { sim, pads } = makeSim({ kitDefs: [withMods(mods), getKit('default')] });
      place(sim, 0, 300, 1, 200);
      const f = sim.state.fighters[0];
      f.grounded = false; f.groundId = -1; f.act = 'air';
      pads[0].stick(1, 0);
      tap(sim, pads, 0, 'r2');
      const x0 = f.x;
      step(sim, pads, 10);
      return f.x - x0;
    };
    expect(dist({ airDashMul: 1.7 })).toBeGreaterThan(dist({}) * 1.3);
  });

  it('Extra ammo gives a bigger clip', () => {
    const { sim } = makeSim({ kitDefs: [withMods({ ammoMul: 1.5 }), getKit('default')] });
    expect(sim.state.fighters[0].ammo).toBe(Math.round(getKit('default').weapon.ammo * 1.5));
  });

  it(`Regen heals slowly in Health mode, up to ${REGEN_CAP * 100}% of max`, () => {
    const { sim, pads } = makeSim({ kitDefs: [withMods({ regen: 1 }), getKit('default')], settings: { mode: 'deathmatch', health: 150 } });
    place(sim, 0, 200, 1); place(sim, 1, 760, -1);
    const f = sim.state.fighters[0];
    f.hp = 40;
    step(sim, pads, 60 * 8);
    expect(f.hp).toBeGreaterThan(40);
    f.hp = f.maxHp * REGEN_CAP - 0.5;
    step(sim, pads, 600);
    expect(f.hp).toBeLessThanOrEqual(f.maxHp * REGEN_CAP + 1e-6);
  });
});

describe('super meter and super', () => {
  it('hits fill both meters; a full meter announces itself', () => {
    const { sim, pads } = makeSim();
    place(sim, 0, 400, 1); place(sim, 1, 430, -1);
    const [a, v] = sim.state.fighters;
    a.meter = SUPER_MAX - 1;
    tap(sim, pads, 0, 'x');
    const ev = step(sim, pads, 10);
    expect(a.meter).toBe(SUPER_MAX);
    expect(v.meter).toBeGreaterThan(0);
    expect(ev.some((e) => e.type === 'meterFull' && e.player === 0)).toBe(true);
  });

  it('L2 with a full meter fires the super: freeze frame, meter spent; L2 without meter does nothing', () => {
    const { sim, pads } = makeSim();
    place(sim, 0, 300, 1); place(sim, 1, 420, -1);
    const [a, v] = sim.state.fighters;
    const none = [...tap(sim, pads, 0, 'l2'), ...step(sim, pads, 3)];
    expect(types(none)).not.toContain('super');
    a.meter = SUPER_MAX;
    const ev = tap(sim, pads, 0, 'l2');
    expect(ev.find((e) => e.type === 'super')).toMatchObject({ player: 0 });
    expect(a.meter).toBe(0);
    expect(sim.state.freezeT).toBeGreaterThan(0);
    // the world holds still during the freeze
    pads[1].stick(-1, 0);
    const vx = v.x;
    step(sim, pads, 10);
    expect(v.x).toBe(vx);
    pads[1].stick(0, 0);
    const after = step(sim, pads, 120);
    expect(after.some((e) => e.type === 'hit' && e.victim === 1)).toBe(true);
  });

  it('the meterFull training rule keeps the meter full', () => {
    const { sim, pads } = makeSim({ rules: { meterFull: [true, false] } });
    place(sim, 0, 300, 1); place(sim, 1, 700, -1);
    tap(sim, pads, 0, 'l2');
    step(sim, pads, 100);
    expect(sim.state.fighters[0].meter).toBe(SUPER_MAX);
  });
});

describe("finisher (Health mode, last two heroes)", () => {
  /** A Health duel where player 0 has just knocked player 1 to 0 HP. */
  function window(o: MakeOpts = {}) {
    const made = makeSim({ settings: { mode: 'deathmatch', health: 150 }, ...o });
    const { sim, pads } = made;
    place(sim, 0, 400, 1); place(sim, 1, 430, -1);
    sim.state.fighters[1].hp = 2;
    const ev = [...tap(sim, pads, 0, 'x'), ...step(sim, pads, 10)];
    return { ...made, ev };
  }

  it("0 HP in a duel opens the FINISH 'EM window: the loser is dazed", () => {
    const { sim, ev } = window();
    expect(ev.find((e) => e.type === 'finishWindow')).toMatchObject({ winner: 0, victim: 1, ticks: FINISH_WINDOW });
    expect(sim.state.phase).toBe('finish');
    expect(sim.state.fighters[1].act).toBe('dazed');
    expect(sim.over).toBe(false);
  });

  it('the finisher motion plays the gag and ends the match', () => {
    const { sim, pads } = window();
    const fin = sim.kits[0].finisher;
    const ev = motion(sim, pads, 0, [[0, 1], [1, 0]], 'y');
    for (let i = 0; i < 400 && !sim.over; i++) ev.push(...step(sim, pads));
    expect(ev.find((e) => e.type === 'finisher')).toMatchObject({ player: 0, victim: 1, name: fin.name, caption: fin.caption });
    expect(ev.filter((e) => e.type === 'finisherStep').length).toBe(fin.steps.length);
    expect(ev.find((e) => e.type === 'matchEnd')).toMatchObject({ winner: 0, reason: 'finisher' });
    expect(sim.state.endReason).toBe('finisher');
    // the winner never got hit: No Scratch
    expect(types(ev)).toContain('noScratch');
  });

  it('L2 also does the finisher (the easy way)', () => {
    const { sim, pads } = window();
    const ev = tap(sim, pads, 0, 'l2');
    for (let i = 0; i < 400 && !sim.over; i++) ev.push(...step(sim, pads));
    expect(ev.find((e) => e.type === 'matchEnd')).toMatchObject({ reason: 'finisher' });
  });

  it('missing the window just ends the match', () => {
    const { sim, pads } = window();
    const ev = step(sim, pads, FINISH_WINDOW + 2);
    expect(types(ev)).toContain('finisherMissed');
    expect(ev.find((e) => e.type === 'matchEnd')).toMatchObject({ winner: 0, reason: 'last-standing' });
  });

  it('a winner carried off the screen during the window still wins', () => {
    const { sim, pads } = window();
    const w = sim.state.fighters[0];
    w.x = -260; w.y = 300; w.grounded = false; w.act = 'air';
    const ev = step(sim, pads, 2);
    expect(ev.find((e) => e.type === 'matchEnd')).toMatchObject({ winner: 0 });
    expect(w.eliminated).toBe(false);
    expect(sim.placements()[0]).toMatchObject({ playerIndex: 0, rank: 1 });
  });

  it('no window when the loser is not over the stage (a 0 HP launch off the side is a plain KO)', () => {
    const made = makeSim({ settings: { mode: 'deathmatch', health: 150 } });
    const { sim, pads } = made;
    const b = sim.state.stage.platforms.find((p) => p.kind === 'solid')!;
    place(sim, 0, b.x + b.w - 20, 1); place(sim, 1, b.x + b.w + 30, -1, b.y - 6);
    const v = sim.state.fighters[1];
    v.grounded = false; v.groundId = -1; v.act = 'air'; v.vy = -3; v.hp = 2;
    const ev = [...tap(sim, pads, 0, 'r'), ...step(sim, pads, 40)];
    expect(ev.some((e) => e.type === 'hit' && e.victim === 1)).toBe(true);
    expect(types(ev)).not.toContain('finishWindow');
    expect(v.eliminated).toBe(true);
  });

  it('the loser cannot act and cannot be hurt while dazed', () => {
    const { sim, pads } = window();
    const v = sim.state.fighters[1];
    const x = v.x;
    pads[1].stick(1, 0);
    tap(sim, pads, 1, 'x');
    step(sim, pads, 20);
    expect(v.act).toBe('dazed');
    expect(Math.abs(v.x - x)).toBeLessThan(2);
    const ev = [...tap(sim, pads, 0, 'x'), ...step(sim, pads, 10)];
    expect(ev.some((e) => e.type === 'hit' && e.victim === 1)).toBe(false);
  });

  it('the noFinisher rule turns 0 HP into a plain knockout', () => {
    const { sim, ev } = window({ rules: { noFinisher: true } });
    expect(types(ev)).not.toContain('finishWindow');
    expect(sim.over).toBe(true);
  });

  it('a level-2 bot finds the finisher', () => {
    let done = 0;
    for (const seed of [1, 2, 3, 4]) {
      const { sim, pads } = window({ seed });
      for (let i = 0; i < FINISH_WINDOW + 400 && !sim.over; i++) {
        for (const e of sim.step([arenaBot(sim.state, 0, 2), pads[1].frame()])) if (e.type === 'finisher') done++;
      }
    }
    expect(done).toBeGreaterThanOrEqual(3);
  });
});

describe('training hook', () => {
  it('refillHealth heals once the combo is over; rules can change between steps', () => {
    const { sim, pads } = makeSim({ settings: { mode: 'deathmatch', health: 150 } });
    place(sim, 0, 400, 1); place(sim, 1, 430, -1);
    sim.rules.refillHealth[1] = true;
    const v = sim.state.fighters[1];
    tap(sim, pads, 0, 'x');
    step(sim, pads, 10);
    expect(v.hp).toBeLessThan(v.maxHp);
    step(sim, pads, 120);
    expect(v.hp).toBe(v.maxHp);
  });
});
