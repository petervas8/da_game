import { describe, expect, it } from 'vitest';
import { createArenaSim } from '@/games/action-arena/sim/arenaSim';
import { BURGER_HEAL, DRINK_TICKS, ITEM_FIRST } from '@/games/action-arena/sim/constants';
import type { ArenaEvent, ItemKind } from '@/games/action-arena/sim/types';
import { makeSim, Pad, place, step, tap } from './helpers';

function dropItem(sim: ReturnType<typeof makeSim>['sim'], kind: ItemKind, x: number, y = 410) {
  const it = { id: sim.state.nextId++, kind, x, y, vx: 0, vy: 0, grounded: false, age: 0, heldBy: -1, thrownBy: -1, fuse: -1, dead: false };
  sim.state.items.push(it);
  return it;
}

describe('items', () => {
  it('the crane drops items on Low; nothing on Off', () => {
    const { sim, pads } = makeSim({ settings: { items: 'low' } });
    const ev: ArenaEvent[] = [];
    for (let i = 0; i < ITEM_FIRST.low + 400; i++) ev.push(...step(sim, pads));
    expect(ev.some((e) => e.type === 'craneStart')).toBe(true);
    expect(ev.some((e) => e.type === 'itemSpawn')).toBe(true);
    const off = makeSim({ settings: { items: 'off' } });
    const ev2 = step(off.sim, off.pads, ITEM_FIRST.low + 400);
    expect(ev2.some((e) => e.type === 'craneStart')).toBe(false);
  });

  it('High drops more often than Low', () => {
    const count = (items: string) => {
      const { sim, pads } = makeSim({ settings: { items } });
      return step(sim, pads, 60 * 60).filter((e) => e.type === 'itemSpawn').length;
    };
    expect(count('high')).toBeGreaterThan(count('low'));
  });

  it('Burger heals 25% (Knockout) or 25 HP (Deathmatch)', () => {
    const { sim, pads } = makeSim();
    const f = sim.state.fighters[0];
    place(sim, 0, 300);
    f.damage = 60;
    dropItem(sim, 'burger', 300);
    const ev = step(sim, pads, 5);
    expect(f.damage).toBe(60 - BURGER_HEAL);
    expect(ev.some((e) => e.type === 'itemPickup' && e.kind === 'burger')).toBe(true);
    const dm = makeSim({ settings: { mode: 'deathmatch', health: 100 } });
    place(dm.sim, 0, 300);
    dm.sim.state.fighters[0].hp = 50;
    dropItem(dm.sim, 'burger', 300);
    step(dm.sim, dm.pads, 5);
    expect(dm.sim.state.fighters[0].hp).toBe(75);
  });

  it('Energy Drink speeds the hero up for 8 s', () => {
    const run = (drink: boolean) => {
      const { sim, pads } = makeSim();
      place(sim, 0, 200);
      if (drink) { dropItem(sim, 'drink', 200); step(sim, pads, 3); }
      expect(sim.state.fighters[0].drinkT > 0).toBe(drink);
      pads[0].stick(1, 0);
      const x0 = sim.state.fighters[0].x;
      step(sim, pads, 40);
      return sim.state.fighters[0].x - x0;
    };
    expect(run(true)).toBeGreaterThan(run(false) * 1.15);
    expect(DRINK_TICKS).toBe(480);
  });

  it('Bubble blocks exactly one hit', () => {
    const { sim, pads } = makeSim();
    place(sim, 0, 400, 1); place(sim, 1, 430, -1);
    dropItem(sim, 'bubble', 430);
    step(sim, pads, 3);
    expect(sim.state.fighters[1].bubble).toBe(true);
    const ev = [...tap(sim, pads, 0, 'x'), ...step(sim, pads, 30)];
    expect(ev.some((e) => e.type === 'bubblePop')).toBe(true);
    expect(sim.state.fighters[1].bubble).toBe(false);
  });

  it('Prop Bomb: pick up with L1, throw with L1, explodes on a foe', () => {
    const { sim, pads } = makeSim();
    place(sim, 0, 300, 1); place(sim, 1, 460, -1);
    const bomb = dropItem(sim, 'bomb', 300);
    step(sim, pads, 5);
    const e1 = tap(sim, pads, 0, 'l');
    expect(e1.some((e) => e.type === 'itemPickup' && e.kind === 'bomb')).toBe(true);
    expect(sim.state.fighters[0].heldItem).toBe(bomb.id);
    step(sim, pads, 3);
    const ev = [...tap(sim, pads, 0, 'l'), ...step(sim, pads, 40)];
    expect(ev.some((e) => e.type === 'itemThrow')).toBe(true);
    expect(ev.some((e) => e.type === 'itemExplode')).toBe(true);
    expect(sim.state.fighters[1].damage).toBeGreaterThan(10);
  });

  it('a held bomb goes off by itself after its fuse', () => {
    const { sim, pads } = makeSim();
    place(sim, 0, 300, 1);
    dropItem(sim, 'bomb', 300);
    step(sim, pads, 5);
    tap(sim, pads, 0, 'l');
    const ev = step(sim, pads, 60 * 5 + 5);
    expect(ev.some((e) => e.type === 'itemExplode')).toBe(true);
    expect(sim.state.fighters[0].damage).toBeGreaterThan(10);
  });
});

describe('hazards', () => {
  it('Rooftop blimp: warning first, then it crosses and bumps', () => {
    const sim = createArenaSim({ players: [{ kitId: 'default' }, { kitId: 'default' }], seed: 5, entranceTicks: 0, settings: { arena: 'rooftop', items: 'off', hazards: true } });
    const pads = [new Pad(), new Pad()];
    const h = sim.state.hazard!;
    h.nextT = 1;
    const ev: ArenaEvent[] = [];
    ev.push(...step(sim, pads, 2));
    expect(ev.some((e) => e.type === 'hazardWarning')).toBe(true);
    expect(h.phase).toBe('warn');
    // a fighter standing on the left thin platform sits in the blimp's path
    for (const i of [0, 1]) place(sim, i, 295 + i * 370, 1, 320);
    sim.state.fighters[0].groundId = 1; sim.state.fighters[1].groundId = 2;
    for (let i = 0; i < 700; i++) ev.push(...step(sim, pads));
    expect(ev.some((e) => e.type === 'hazardActive')).toBe(true);
    expect(ev.some((e) => e.type === 'hit' && e.attacker === -1)).toBe(true);
    expect(ev.some((e) => e.type === 'hazardEnd')).toBe(true);
    expect(h.phase).toBe('idle');
  });

  it('Lost Temple boulder rolls down the steps and hits', () => {
    const sim = createArenaSim({ players: [{ kitId: 'default' }, { kitId: 'default' }], seed: 5, entranceTicks: 0, settings: { arena: 'temple', items: 'off', hazards: true } });
    const pads = [new Pad(), new Pad()];
    const h = sim.state.hazard!;
    h.nextT = 1;
    step(sim, pads, 2);
    const left = h.variant === 0;
    const f = sim.state.fighters[0];
    f.x = left ? 220 : 740; f.y = 440; f.grounded = true; f.groundId = 0; f.act = 'idle';
    sim.state.fighters[1].x = left ? 700 : 260;
    const ev: ArenaEvent[] = [];
    for (let i = 0; i < 300; i++) ev.push(...step(sim, pads));
    expect(ev.some((e) => e.type === 'hit' && e.victim === 0 && e.attacker === -1)).toBe(true);
  });

  it('hazards Off means no hazard at all', () => {
    const sim = createArenaSim({ players: [{ kitId: 'default' }, { kitId: 'default' }], seed: 5, settings: { arena: 'temple', hazards: false } });
    expect(sim.state.hazard).toBeNull();
  });

  it('Lost Temple side platforms crumble under a fighter and regrow', () => {
    const sim = createArenaSim({ players: [{ kitId: 'default' }, { kitId: 'default' }], seed: 5, entranceTicks: 0, settings: { arena: 'temple', items: 'off', hazards: false } });
    const pads = [new Pad(), new Pad()];
    const f = sim.state.fighters[0];
    f.x = 120; f.y = 330; f.grounded = true; f.groundId = 4; f.act = 'idle';
    const ev = step(sim, pads, 140);
    expect(ev.some((e) => e.type === 'platform' && e.state === 'gone')).toBe(true);
    expect(f.y).toBeGreaterThan(330);
    const ev2 = step(sim, pads, 320);
    expect(ev2.some((e) => e.type === 'platform' && e.state === 'back')).toBe(true);
  });
});
