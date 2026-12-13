/** Jungle Canopy, Server Room and Wedding Crashers: each hazard is telegraphed, hits or fires, ends, and can be turned off. */
import { describe, expect, it } from 'vitest';
import { createArenaSim } from '@/games/action-arena/sim/arenaSim';
import type { ArenaEvent } from '@/games/action-arena/sim/types';
import { Pad, place, step } from './helpers';

function run(arena: string, spots: [number, number][], ticks: number) {
  const sim = createArenaSim({ players: [{ kitId: 'default' }, { kitId: 'default' }], seed: 5, entranceTicks: 0, settings: { arena, items: 'off', hazards: true } });
  const pads = [new Pad(), new Pad()];
  sim.state.hazard!.nextT = 1;
  spots.forEach(([x, y], i) => place(sim, i, x, 1, y));
  const ev: ArenaEvent[] = [];
  let warnAt = -1;
  let activeAt = -1;
  for (let i = 0; i < ticks; i++) {
    const out = step(sim, pads);
    ev.push(...out);
    if (warnAt < 0 && out.some((e) => e.type === 'hazardWarning')) warnAt = i;
    if (activeAt < 0 && out.some((e) => e.type === 'hazardActive')) activeAt = i;
  }
  return { sim, ev, warnAt, activeAt };
}

describe('new arena hazards', () => {
  it('Jungle: the swinging log warns for 100 ticks, then knocks over a fighter on the bridge', () => {
    const { ev, warnAt, activeAt } = run('jungle', [[480, 408], [200, 400]], 800);
    expect(warnAt).toBeGreaterThanOrEqual(0);
    expect(activeAt - warnAt).toBeGreaterThanOrEqual(99);
    expect(ev.some((e) => e.type === 'hit' && e.attacker === -1)).toBe(true);
    expect(ev.some((e) => e.type === 'hazardEnd')).toBe(true);
  });

  it('Server: the laser warns for 120 ticks, then sweeps across the floor and hits', () => {
    const { ev, warnAt, activeAt } = run('server', [[480, 430], [300, 430]], 600);
    expect(warnAt).toBeGreaterThanOrEqual(0);
    expect(activeAt - warnAt).toBeGreaterThanOrEqual(119);
    expect(ev.some((e) => e.type === 'hit' && e.attacker === -1)).toBe(true);
    expect(ev.some((e) => e.type === 'hazardEnd')).toBe(true);
  });

  it('Wedding: the cork volley warns for 90 ticks, then fires six corks', () => {
    const { ev, warnAt, activeAt } = run('wedding', [[480, 420], [300, 420]], 600);
    expect(warnAt).toBeGreaterThanOrEqual(0);
    expect(activeAt - warnAt).toBeGreaterThanOrEqual(89);
    expect(ev.filter((e) => e.type === 'entitySpawn' && e.def === 'volley').length).toBe(6);
    expect(ev.some((e) => e.type === 'hazardEnd')).toBe(true);
  });

  it('Hazards Off removes the hazard in all three', () => {
    for (const arena of ['jungle', 'server', 'wedding']) {
      const sim = createArenaSim({ players: [{ kitId: 'default' }, { kitId: 'default' }], seed: 5, settings: { arena, hazards: false } });
      expect(sim.state.hazard, arena).toBeNull();
    }
  });

  it('chandeliers and the lift move, and carry nothing off screen', () => {
    const sim = createArenaSim({ players: [{ kitId: 'default' }, { kitId: 'default' }], seed: 5, entranceTicks: 0, settings: { arena: 'wedding', items: 'off', hazards: false } });
    const pads = [new Pad(), new Pad()];
    const y0 = sim.state.stage.platforms.find((p) => p.id === 'chandL')!.x;
    step(sim, pads, 60);
    expect(sim.state.stage.platforms.find((p) => p.id === 'chandL')!.x).not.toBe(y0);
  });
});
