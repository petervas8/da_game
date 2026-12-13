import { describe, expect, it } from 'vitest';
import { createArenaSim } from '@/games/action-arena/sim/arenaSim';
import { findSupport, moveBody } from '@/games/action-arena/sim/physics';
import { createPlatforms, platformPos, stepPlatforms } from '@/games/action-arena/sim/stage';
import type { ArenaDef, PlatformState } from '@/games/action-arena/sim/types';
import { makeSim, Pad, place, step } from './helpers';

const plat = (kind: 'solid' | 'thin', x: number, y: number, w: number, h: number): PlatformState => ({
  id: `${kind}${x}`, kind, x, y, w, h, dx: 0, dy: 0, active: true, crumble: '', crumbleT: 0, entity: -1, sprite: '',
});

describe('physics: swept AABB', () => {
  it('lands on a floor from any speed without tunnelling', () => {
    const plats = [plat('solid', 0, 400, 960, 40)];
    for (const dy of [3, 17, 60, 250, 900]) {
      const r = moveBody(plats, 480, 100, 36, 56, 0, dy + 300, { ignoreThin: false });
      expect(r.y).toBe(400);
      expect(r.floor).toBe(0);
    }
  });

  it('stops at walls at knockback speed', () => {
    const plats = [plat('solid', 600, 0, 40, 500)];
    const r = moveBody(plats, 400, 300, 36, 56, 500, 0, { ignoreThin: false, ledgePop: 0 });
    expect(r.x).toBe(600 - 18);
    expect(r.wall).toBe(1);
    const l = moveBody(plats, 800, 300, 36, 56, -900, 0, { ignoreThin: false, ledgePop: 0 });
    expect(l.x).toBe(640 + 18);
    expect(l.wall).toBe(-1);
  });

  it('a thin platform 8 px thick still catches a body falling 40 px per tick', () => {
    const plats = [plat('thin', 400, 300, 120, 8)];
    let y = 100;
    let landed = false;
    for (let i = 0; i < 20 && !landed; i++) {
      const r = moveBody(plats, 460, y, 36, 56, 0, 40, { ignoreThin: false });
      y = r.y;
      landed = r.floor === 0;
    }
    expect(landed).toBe(true);
    expect(y).toBe(300);
  });

  it('passes up through thin platforms and bumps solid ceilings', () => {
    const plats = [plat('thin', 400, 300, 120, 8), plat('solid', 0, 100, 960, 20)];
    const r = moveBody(plats, 460, 340, 36, 56, 0, -60, { ignoreThin: false });
    expect(r.y).toBe(280);
    expect(r.floor).toBe(-1);
    const c = moveBody(plats, 460, 200, 36, 56, 0, -100, { ignoreThin: false });
    expect(c.ceiling).toBe(true);
    expect(c.y).toBe(120 + 56);
  });

  it('ignoreThin drops through thin platforms but not solids', () => {
    const plats = [plat('thin', 400, 300, 120, 8), plat('solid', 0, 420, 960, 40)];
    const r = moveBody(plats, 460, 300, 36, 56, 0, 200, { ignoreThin: true });
    expect(r.y).toBe(420);
  });

  it('ledge assist pops a body onto a low step', () => {
    const plats = [plat('solid', 0, 420, 960, 60), plat('solid', 500, 404, 200, 16)];
    const r = moveBody(plats, 470, 420, 36, 56, 30, 0, { ignoreThin: false });
    expect(r.popped).toBe(true);
    expect(r.y).toBe(404);
    expect(r.x).toBe(500);
  });

  it('findSupport uses the feet span on thin platforms', () => {
    const plats = [plat('thin', 400, 300, 120, 8)];
    expect(findSupport(plats, 400 - 8, 300, 36, false)).toBe(0); // 9 px feet half-span still overlaps
    expect(findSupport(plats, 400 - 12, 300, 36, false)).toBe(-1);
    expect(findSupport(plats, 460, 300, 36, true)).toBe(-1);
  });
});

describe('physics: fighters on the stage', () => {
  it('falls and lands on the roof, then on a thin platform', () => {
    const { sim, pads } = makeSim();
    const f = sim.state.fighters[0];
    place(sim, 0, 160, 1, 200);
    f.grounded = false; f.act = 'air';
    step(sim, pads, 80);
    expect(f.grounded).toBe(true);
    expect(f.y).toBe(420);
    place(sim, 0, 295, 1, 250);
    f.grounded = false; f.act = 'air';
    step(sim, pads, 40);
    expect(f.y).toBe(320);
    expect(sim.state.stage.platforms[f.groundId].kind).toBe('thin');
  });

  it('holding down drops through a thin platform; down+A too', () => {
    const { sim, pads } = makeSim();
    const f = sim.state.fighters[0];
    place(sim, 0, 295, 1, 320);
    f.groundId = 1;
    pads[0].stick(0, 1);
    step(sim, pads, 40);
    expect(f.y).toBe(420);
    pads[0].clear();
    place(sim, 0, 295, 1, 320);
    f.groundId = 1;
    step(sim, pads, 2);
    pads[0].stick(0, 1).hold('a');
    step(sim, pads, 1);
    pads[0].clear();
    expect(f.grounded).toBe(false);
    step(sim, pads, 40);
    expect(f.y).toBe(420);
  });

  it('a fighter launched at 30 px/tick into the roof never ends up inside it', () => {
    const { sim, pads } = makeSim();
    const f = sim.state.fighters[0];
    place(sim, 0, 480, 1, 300);
    f.grounded = false; f.act = 'hitstun'; f.hitstun = 30;
    f.lvx = 3; f.lvy = 30;
    step(sim, pads, 5);
    expect(f.y).toBeLessThanOrEqual(420);
    expect(f.grounded).toBe(true);
  });

  it('walking off an edge makes the fighter airborne', () => {
    const { sim, pads } = makeSim();
    const f = sim.state.fighters[0];
    place(sim, 0, 820, 1);
    pads[0].stick(1, 0);
    step(sim, pads, 20);
    expect(f.grounded).toBe(false);
  });
});

const LIFT: ArenaDef = {
  id: 'lab_lift', name: 'Lab', envKey: 'lab',
  platforms: [
    { id: 'floor', kind: 'solid', x: 100, y: 460, w: 760, h: 80 },
    { id: 'lift', kind: 'thin', x: 400, y: 380, w: 120, h: 10, motion: { kind: 'path', points: [{ x: 0, y: 0 }, { x: 0, y: -160 }], period: 240 } },
    { id: 'swing', kind: 'thin', x: 0, y: 0, w: 100, h: 10, motion: { kind: 'swing', pivot: { x: 700, y: 60 }, length: 200, amplitude: 0.5, period: 200 } },
    { id: 'crumble', kind: 'thin', x: 120, y: 360, w: 100, h: 10, crumble: { stand: 30, shake: 20, gone: 60 } },
  ],
  blast: { x: -200, y: -240, w: 1360, h: 980 },
  spawns: [{ x: 300, y: 460 }, { x: 700, y: 460 }],
  respawns: [{ x: 480, y: 150 }],
  itemZone: { minX: 200, maxX: 700, y: 30 },
};

describe('moving and crumbling platforms', () => {
  it('platform paths are pure functions of the tick', () => {
    const lift = LIFT.platforms[1];
    expect(platformPos(lift, 0)).toEqual({ x: 400, y: 380 });
    expect(platformPos(lift, 120).y).toBeCloseTo(220);
    expect(platformPos(lift, 240).y).toBeCloseTo(380);
    const sw = LIFT.platforms[2];
    expect(platformPos(sw, 0).x).toBeCloseTo(650);
    expect(platformPos(sw, 50).x).toBeGreaterThan(650);
  });

  it('a lift carries a standing fighter up and down', () => {
    const sim = createArenaSim({ players: [{ kitId: 'default' }, { kitId: 'default' }], seed: 3, entranceTicks: 0, arenaDef: LIFT, settings: { items: 'off', hazards: false } });
    const pads = [new Pad(), new Pad()];
    const f = sim.state.fighters[0];
    place(sim, 0, 460, 1, 380);
    f.groundId = 1;
    step(sim, pads, 120);
    expect(f.grounded).toBe(true);
    expect(f.y).toBeCloseTo(sim.state.stage.platforms[1].y, 5);
    expect(f.y).toBeLessThan(240);
    step(sim, pads, 120);
    expect(f.y).toBeCloseTo(sim.state.stage.platforms[1].y, 5);
    expect(f.grounded).toBe(true);
  });

  it('a swinging platform carries its rider sideways', () => {
    const sim = createArenaSim({ players: [{ kitId: 'default' }, { kitId: 'default' }], seed: 3, entranceTicks: 0, arenaDef: LIFT, settings: { items: 'off', hazards: false } });
    const pads = [new Pad(), new Pad()];
    const f = sim.state.fighters[0];
    const p = sim.state.stage.platforms[2];
    place(sim, 0, p.x + 50, 1, p.y);
    f.groundId = 2;
    const x0 = f.x;
    step(sim, pads, 30);
    expect(f.grounded).toBe(true);
    expect(f.x - x0).toBeCloseTo(sim.state.stage.platforms[2].x - p.x + (p.x - (x0 - 50)), 0);
    expect(Math.abs(f.x - x0)).toBeGreaterThan(10);
  });

  it('crumbling platforms shake, fall away and regrow', () => {
    const plats = createPlatforms(LIFT);
    const ev: never[] = [];
    const events: { type: string; state?: string }[] = ev;
    const stood = plats.map((_, i) => i === 3);
    for (let t = 1; t <= 40; t++) stepPlatforms(LIFT, plats, t, stood, events as never);
    expect(plats[3].crumble).toBe('shake');
    for (let t = 41; t <= 60; t++) stepPlatforms(LIFT, plats, t, stood, events as never);
    expect(plats[3].active).toBe(false);
    for (let t = 61; t <= 130; t++) stepPlatforms(LIFT, plats, t, plats.map(() => false), events as never);
    expect(plats[3].active).toBe(true);
    expect(events.map((e) => e.state)).toEqual(['shake', 'gone', 'back']);
  });
});
