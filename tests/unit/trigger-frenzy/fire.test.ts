import { describe, expect, it } from 'vitest';
import { TUNING } from '@/games/trigger-frenzy/data';
import { addThing, evOf, fire, frame, idle, makeSim, place, quietPlay, stepN } from './helpers';

const F = TUNING.fire;

describe('fire rate, buffer and hose', () => {
  it('does not fire during the level intro', () => {
    const sim = makeSim(1);
    expect(sim.state.phase).toBe('intro');
    const ev = fire(sim);
    expect(evOf(ev, 'shot')).toHaveLength(0);
    expect(sim.state.players[0].ammo).toBe(TUNING.ammo.start);
  });

  it('one press is one shot and costs one paintball', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const ev = fire(sim);
    expect(evOf(ev, 'shot')).toHaveLength(1);
    expect(sim.state.players[0].ammo).toBe(19);
    expect(sim.state.players[0].shots).toBe(1);
  });

  it('both A and X fire', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const ev = sim.step([frame({ pressed: ['x'] })]);
    expect(evOf(ev, 'shot')).toHaveLength(1);
  });

  it('holding the button without the hose does not repeat', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const ev = stepN(sim, 120, () => frame({ held: ['a'] }));
    expect(evOf(ev, 'shot')).toHaveLength(0);
    const ev2 = sim.step([frame({ pressed: ['a'] })]);
    expect(evOf(ev2, 'shot')).toHaveLength(1);
    const ev3 = stepN(sim, 60, () => frame({ held: ['a'] }));
    expect(evOf(ev3, 'shot')).toHaveLength(0);
  });

  it('mashing is capped at 4 shots per second', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const ev = stepN(sim, 60, () => frame({ pressed: ['a'] }));
    const shots = evOf(ev, 'shot');
    expect(shots.length).toBe(4);
  });

  it('shots are exactly 15 ticks apart', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const ticks: number[] = [];
    for (let i = 0; i < 90; i++) {
      const ev = sim.step([frame({ pressed: ['a'] })]);
      if (evOf(ev, 'shot').length) ticks.push(sim.state.tick);
    }
    for (let i = 1; i < ticks.length; i++) expect(ticks[i] - ticks[i - 1]).toBe(F.cooldown);
  });

  it('a press made just before the cooldown ends is remembered (buffer)', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    fire(sim);
    stepN(sim, F.cooldown - 5); // 5 ticks left on the cooldown
    const ev = sim.step([frame({ pressed: ['a'] })]);
    expect(evOf(ev, 'shot')).toHaveLength(0);
    const later = stepN(sim, 6);
    expect(evOf(later, 'shot')).toHaveLength(1);
  });

  it('a press made too early is forgotten', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    fire(sim);
    sim.step([frame({ pressed: ['a'] })]); // 14 ticks left: more than the buffer
    const later = stepN(sim, F.cooldown + 5);
    expect(evOf(later, 'shot')).toHaveLength(0);
  });

  it('the hose target gives 5 s of hold-to-fire with no ammo cost', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const hose = addThing(sim, 'hose', 1, 300, 250, { r: 20 });
    place(sim, 0, 300, 250);
    const first = fire(sim);
    expect(evOf(first, 'hose_start')).toHaveLength(1);
    expect(hose.phase).toBe('hit');
    expect(sim.state.players[0].hose).toBeGreaterThan(280);
    const ammoBefore = sim.state.players[0].ammo;
    const ev = stepN(sim, 120, () => frame({ held: ['a'] }));
    expect(evOf(ev, 'shot')).toHaveLength(8); // 4 per second for 2 s
    expect(evOf(ev, 'shot').every((e) => e.hose)).toBe(true);
    expect(sim.state.players[0].ammo).toBe(ammoBefore);
  });

  it('the hose ends after 5 seconds and holding stops firing', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    sim.state.players[0].hose = F.hoseTicks;
    const ev = stepN(sim, F.hoseTicks + 1, () => frame({ held: ['a'] }));
    expect(evOf(ev, 'hose_end')).toHaveLength(1);
    expect(evOf(ev, 'shot').length).toBe(F.hoseTicks / F.cooldown);
    const after = stepN(sim, 60, () => frame({ held: ['a'] }));
    expect(evOf(after, 'shot')).toHaveLength(0);
  });
});

describe('ammo, dry clicks, drip and refills', () => {
  it('empty launcher clicks dry, rate limited, and does not count as a shot', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    sim.state.players[0].ammo = 0;
    const ev = stepN(sim, 60, () => frame({ pressed: ['a'] }));
    const dry = evOf(ev, 'dry');
    expect(dry.length).toBeGreaterThanOrEqual(4);
    expect(dry.length).toBeLessThanOrEqual(6);
    expect(evOf(ev, 'shot')).toHaveLength(0);
    expect(sim.state.players[0].shots).toBe(0);
  });

  it('drips +5 after 4 seconds at zero ammo, once, and then resets the timer', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    sim.state.players[0].ammo = 0;
    const ev1 = stepN(sim, TUNING.ammo.dripAfter - 2);
    expect(evOf(ev1, 'refill')).toHaveLength(0);
    const ev2 = stepN(sim, 3);
    const refill = evOf(ev2, 'refill');
    expect(refill).toHaveLength(1);
    expect(refill[0].source).toBe('drip');
    expect(sim.state.players[0].ammo).toBe(5);
    const ev3 = stepN(sim, 100);
    expect(evOf(ev3, 'refill')).toHaveLength(0);
  });

  it('the drip timer resets when ammo comes back', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const p = sim.state.players[0];
    p.ammo = 0;
    stepN(sim, 200);
    p.ammo = 3;
    stepN(sim, 5);
    expect(p.empty).toBe(0);
    p.ammo = 0;
    const ev = stepN(sim, 100);
    expect(evOf(ev, 'refill')).toHaveLength(0);
  });

  it('the ammo crate gives +10, the paint bucket +5, capped at the maximum; the shot cost is paid first', () => {
    const sim = makeSim(2);
    quietPlay(sim);
    addThing(sim, 'crate', 1, 200, 100, { r: 22 });
    addThing(sim, 'bucket', 1, 600, 222, { r: 16 });
    place(sim, 0, 200, 100);
    place(sim, 1, 600, 222);
    sim.state.players[0].ammo = 5;
    sim.state.players[1].ammo = 28;
    const ev = fire(sim, [0, 1]);
    expect(evOf(ev, 'refill')).toHaveLength(2);
    expect(sim.state.players[0].ammo).toBe(5 - 1 + 10);
    expect(sim.state.players[1].ammo).toBe(Math.min(TUNING.ammo.max, 28 - 1 + 5));
  });

  it('refills do not give points but count as hits for accuracy', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    addThing(sim, 'bucket', 1, 600, 222, { r: 16 });
    place(sim, 0, 600, 222);
    fire(sim);
    const p = sim.state.players[0];
    expect(p.score).toBe(0);
    expect(p.hits).toBe(1);
    expect(p.shots).toBe(1);
  });

  it('shot and dry events carry the crosshair position', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    place(sim, 0, 123, 321);
    const ev = fire(sim);
    const s = evOf(ev, 'shot')[0];
    expect([s.x, s.y]).toEqual([123, 321]);
    expect(s.ammo).toBe(19);
  });

  it('idle inputs do nothing', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const ev = stepN(sim, 30, () => idle());
    expect(evOf(ev, 'shot')).toHaveLength(0);
  });
});
