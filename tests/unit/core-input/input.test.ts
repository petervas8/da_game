import { describe, expect, it, vi } from 'vitest';
import { MENU_REPEAT_DELAY_MS, MENU_REPEAT_INTERVAL_MS } from '@/core/input/manager';
import { defaultBindings } from '@/core/input/bindings';
import { createSettings } from '@/core/settings';
import { InputManagerCore } from '@/core/input/manager';
import { makeRig, MemStorage, pad } from './helpers';

describe('edge latching (sample)', () => {
  it('a tap between two samples is pressed exactly once, then released', () => {
    const r = makeRig();
    r.input.sample('kb1'); // establish sampling
    r.advance(5);
    r.keys.down('KeyF');
    r.advance(3);
    r.keys.up('KeyF');
    r.advance(8);
    const f1 = r.input.sample('kb1');
    expect(f1.pressed.a).toBe(true);
    expect(f1.held.a).toBe(true);
    r.advance(16);
    const f2 = r.input.sample('kb1');
    expect(f2.pressed.a).toBe(false);
    expect(f2.held.a).toBe(false);
    expect(f2.released.a).toBe(true);
    r.advance(16);
    expect(r.input.sample('kb1').released.a).toBe(false);
  });

  it('a hold across samples is pressed once and held after', () => {
    const r = makeRig();
    r.input.sample('kb1');
    r.keys.down('KeyF');
    r.advance(16);
    const f1 = r.input.sample('kb1');
    expect(f1.pressed.a && f1.held.a).toBe(true);
    for (let i = 0; i < 5; i++) {
      r.advance(16);
      const f = r.input.sample('kb1');
      expect(f.held.a).toBe(true);
      expect(f.pressed.a).toBe(false);
    }
    r.keys.up('KeyF');
    r.advance(16);
    const f3 = r.input.sample('kb1');
    expect(f3.released.a).toBe(true);
    expect(f3.held.a).toBe(false);
  });

  it('two samples in one frame do not double the press', () => {
    const r = makeRig();
    r.input.sample('kb1');
    r.keys.down('KeyF');
    r.advance(30);
    expect(r.input.sample('kb1').pressed.a).toBe(true);
    expect(r.input.sample('kb1').pressed.a).toBe(false);
  });

  it('a release-and-repress between samples counts as a new press', () => {
    const r = makeRig();
    r.input.sample('kb1');
    r.keys.down('KeyF');
    r.advance(16);
    r.input.sample('kb1');
    r.keys.up('KeyF');
    r.keys.down('KeyF');
    r.advance(16);
    expect(r.input.sample('kb1').pressed.a).toBe(true);
  });

  it('a tapped direction still moves for one sample', () => {
    const r = makeRig();
    r.input.sample('kb2');
    r.keys.down('ArrowLeft');
    r.keys.up('ArrowLeft');
    r.advance(16);
    const f = r.input.sample('kb2');
    expect(f.moveX).toBe(-1);
    expect(f.pressed.left).toBe(true);
    r.advance(16);
    expect(r.input.sample('kb2').moveX).toBe(0);
  });

  it('stale presses from long before the first sample are dropped; old holds are not presses', () => {
    const r = makeRig();
    r.keys.down('KeyF'); // e.g. the A that started the match
    r.advance(1000);
    const f = r.input.sample('kb1');
    expect(f.held.a).toBe(true);
    expect(f.pressed.a).toBe(false);
    r.keys.down('KeyG');
    r.keys.up('KeyG');
    r.advance(1000);
    expect(r.input.sample('kb1').pressed.x).toBe(false);
    r.keys.down('KeyH'); // recent press after a long gap still counts
    r.advance(10);
    expect(r.input.sample('kb1').pressed.y).toBe(true);
  });

  it('unknown device -> neutral frame; diagonal keys normalised', () => {
    const r = makeRig();
    expect(r.input.sample('nope').held.a).toBe(false);
    r.keys.down('KeyW');
    r.keys.down('KeyD');
    const f = r.input.sample('kb1');
    expect(Math.hypot(f.moveX, f.moveY)).toBeCloseTo(1);
    expect(f.moveX).toBeGreaterThan(0);
    expect(f.moveY).toBeLessThan(0);
  });

  it('stick and d-pad combine, larger magnitude wins, held directions from both', () => {
    const r = makeRig();
    r.setPads([pad(0, { axesVals: [0.55, 0, 0, 0] })]);
    r.frame();
    let f = r.input.sample('pad0');
    expect(f.moveX).toBeGreaterThan(0.3);
    expect(f.moveX).toBeLessThan(0.5);
    expect(f.held.right).toBe(false); // 0.4 after rescale < 0.5 threshold
    r.setPads([pad(0, { axesVals: [0.55, 0, 0, 0], pressed: [14] })]); // d-pad left
    r.frame();
    f = r.input.sample('pad0');
    expect(f.moveX).toBe(-1);
    expect(f.held.left).toBe(true);
    r.setPads([pad(0, { axesVals: [0, 1, 0, 0] })]);
    r.frame();
    f = r.input.sample('pad0');
    expect(f.held.down).toBe(true);
    expect(f.moveY).toBeCloseTo(1);
  });
});

describe('menu', () => {
  it('auto-repeats directions: 350 ms then every 120 ms', () => {
    const r = makeRig();
    const fires: number[] = [];
    const start = r.now;
    r.keys.down('ArrowDown');
    for (let i = 0; i < 60; i++) {
      r.frame(10);
      if (r.input.menu('kb2').down) fires.push(r.now - start);
    }
    expect(fires[0]).toBe(10);
    expect(fires[1]).toBe(10 + MENU_REPEAT_DELAY_MS);
    expect(fires[2]).toBe(10 + MENU_REPEAT_DELAY_MS + MENU_REPEAT_INTERVAL_MS);
    expect(fires).toEqual([10, 360, 480, 600]); // 60 frames of 10 ms
    r.keys.up('ArrowDown');
    r.frame(10);
    expect(r.input.menu('kb2').down).toBe(false);
  });

  it('buttons fire once per press; any merges devices; lastActiveDevice tracks', () => {
    const r = makeRig();
    r.keys.down('KeyK');
    r.frame();
    expect(r.input.menu('kb2').confirm).toBe(true);
    expect(r.input.menu('any').confirm).toBe(true);
    expect(r.input.lastActiveDevice()).toBe('kb2');
    r.frame();
    expect(r.input.menu('any').confirm).toBe(false);
    r.keys.down('KeyR');
    r.frame();
    expect(r.input.menu('kb1').back).toBe(true);
    expect(r.input.menu('kb2').back).toBe(false);
    expect(r.input.lastActiveDevice()).toBe('kb1');
  });

  it('quick tap between frames still fires a menu action', () => {
    const r = makeRig();
    r.keys.down('KeyF');
    r.keys.up('KeyF');
    r.frame();
    expect(r.input.menu('kb1').confirm).toBe(true);
    expect(r.input.joinPresses()).toEqual(['kb1']);
  });

  it('Space is an extra confirm for any (unbound); Enter/Escape/Backspace stay scheme keys', () => {
    const r = makeRig();
    r.keys.down('Space');
    r.frame();
    expect(r.input.menu('any').confirm).toBe(true);
    expect(r.input.menu('kb1').confirm).toBe(false);
    r.keys.down('Escape'); // kb1 start
    r.frame();
    const m = r.input.menu('any');
    expect(m.back).toBe(false);
    expect(m.start).toBe(true);
  });

  it('joinPresses lists a/start presses this frame', () => {
    const r = makeRig();
    r.setPads([pad(2, { pressed: [9] })]);
    r.keys.down('Enter'); // kb2 start
    r.frame();
    expect(r.input.joinPresses().sort()).toEqual(['kb2', 'pad2']);
    r.frame();
    expect(r.input.joinPresses()).toEqual([]);
  });
});

describe('devices', () => {
  it('hot-plug emits events and keeps the id', () => {
    const r = makeRig();
    const con = vi.fn();
    const dis = vi.fn();
    r.input.on('connected', con);
    r.input.on('disconnected', dis);
    r.setPads([null, pad(1, { id: 'DualSense Wireless Controller' })]);
    r.frame();
    expect(con).toHaveBeenCalledWith('pad1');
    expect(r.input.device('pad1')).toMatchObject({ kind: 'gamepad', glyphs: 'playstation', connected: true, label: 'PlayStation Controller 2' });
    r.setPads([pad(1, { id: 'DualSense Wireless Controller', pressed: [0] })]);
    r.frame();
    r.setPads([]);
    r.frame();
    expect(dis).toHaveBeenCalledWith('pad1');
    expect(r.input.device('pad1')?.connected).toBe(false);
    expect(r.input.sample('pad1').held.a).toBe(false);
    expect(r.input.menu('pad1').confirm).toBe(false);
    r.setPads([null, pad(1, { id: 'DualSense Wireless Controller' })]);
    r.frame();
    expect(con).toHaveBeenCalledTimes(2);
    expect(con).toHaveBeenLastCalledWith('pad1');
    expect(r.input.devices().filter((d) => d.kind === 'gamepad').map((d) => d.id)).toEqual(['pad1']);
    r.input.off('connected', con);
  });

  it('two keyboards and two pads are four independent devices', () => {
    const r = makeRig();
    r.setPads([pad(0, { pressed: [1] }), pad(1, { axesVals: [-1, 0, 0, 0] })]);
    r.keys.down('KeyF');
    r.keys.down('ArrowUp');
    r.frame();
    const ids = r.input.devices().map((d) => d.id);
    expect(ids).toEqual(['kb1', 'kb2', 'pad0', 'pad1']);
    const k1 = r.input.sample('kb1');
    const k2 = r.input.sample('kb2');
    const p0 = r.input.sample('pad0');
    const p1 = r.input.sample('pad1');
    expect(k1.held.a).toBe(true);
    expect(k1.held.up || k1.held.b).toBe(false);
    expect(k2.held.up && !k2.held.a).toBe(true);
    expect(p0.held.b && !p0.held.a && p0.moveX === 0).toBe(true);
    expect(p1.held.left && !p1.held.a && !p1.held.b).toBe(true);
    expect(p1.moveX).toBeCloseTo(-1);
  });

  it('virtual devices behave like real ones', () => {
    const r = makeRig();
    const con = vi.fn();
    r.input.on('connected', con);
    const v = r.input.addVirtualDevice();
    expect(v.id).toBe('virt0');
    expect(con).toHaveBeenCalledWith('virt0');
    r.input.sample(v.id);
    v.tap('a');
    r.frame();
    expect(r.input.joinPresses()).toContain('virt0');
    expect(r.input.menu('virt0').confirm).toBe(true);
    const f = r.input.sample(v.id);
    expect(f.pressed.a).toBe(true);
    r.frame();
    r.frame();
    expect(r.input.sample(v.id).released.a).toBe(true);
    v.setMove(0, -1);
    r.frame();
    expect(r.input.menu('virt0').up).toBe(true);
    expect(r.input.sample(v.id)).toMatchObject({ moveY: -1, held: expect.objectContaining({ up: true }) });
    v.setAim(3, 4);
    expect(r.input.sample(v.id).aimX).toBeCloseTo(0.6);
    v.setButton('x', true);
    expect(r.input.sample(v.id).held.x).toBe(true);
    v.reset();
    expect(r.input.sample(v.id).held.x).toBe(false);
    const named = r.input.addVirtualDevice('bot7');
    expect(named.id).toBe('bot7');
    r.input.removeVirtualDevice('bot7');
    expect(r.input.device('bot7')).toBeUndefined();
    expect(() => r.input.addVirtualDevice('kb1')).toThrow();
  });

  it('tap with frames=1 is still seen by the menu', () => {
    const r = makeRig();
    const v = r.input.addVirtualDevice();
    v.tap('b', 1);
    r.frame();
    expect(r.input.menu(v.id).back).toBe(true);
  });

  it('blur releases all keys', () => {
    const r = makeRig();
    r.input.sample('kb1');
    r.keys.down('KeyF');
    r.advance(16);
    expect(r.input.sample('kb1').held.a).toBe(true);
    r.keys.blur();
    r.advance(16);
    const f = r.input.sample('kb1');
    expect(f.held.a).toBe(false);
    expect(f.released.a).toBe(true);
  });

  it('prevents browser defaults for bound and nasty keys only', () => {
    const r = makeRig();
    r.keys.down('ArrowUp');
    r.keys.down('Tab');
    r.keys.down('Space');
    r.keys.down('KeyZ');
    expect(r.keys.prevented).toEqual(['ArrowUp', 'Tab', 'Space']);
  });

  it('rumble calls the actuator only when enabled', () => {
    const r = makeRig();
    const playEffect = vi.fn(() => Promise.resolve());
    r.setPads([pad(0, { vibrationActuator: { playEffect } })]);
    r.frame();
    r.input.rumble('pad0', 0.5, 200);
    expect(playEffect).toHaveBeenCalledWith('dual-rumble', expect.objectContaining({ duration: 200, strongMagnitude: 0.5 }));
    r.settings.set('rumble', false);
    r.input.rumble('pad0', 0.5, 200);
    expect(playEffect).toHaveBeenCalledTimes(1);
    expect(() => r.input.rumble('kb1', 1, 100)).not.toThrow();
  });
});

describe('bindings', () => {
  it('defaults match the spec', () => {
    const r = makeRig();
    expect(r.input.getBindings('kb1')).toEqual(defaultBindings('kb1'));
    expect(r.input.getBindings('kb2').a).toEqual(['KeyK', 'Numpad1']);
    expect(r.input.getBindings('kb1').select).toEqual(['Tab']);
  });

  it('remap round-trips through settings and storage, and removes clashes', () => {
    const st = new MemStorage();
    const r = makeRig(st);
    r.input.setBinding('kb1', 'a', ['Space']);
    r.input.setBinding('kb2', 'b', ['KeyF']); // KeyF is free again: kb1 a moved to Space
    r.input.setBinding('kb1', 'x', ['KeyO']); // steals KeyO from kb2 b default
    expect(r.input.getBindings('kb2').b).toEqual(['KeyF']);
    expect(r.input.getBindings('kb2').b).not.toContain('KeyO');
    r.keys.down('Space');
    expect(r.input.sample('kb1').held.a).toBe(true);
    // fresh manager on the same storage
    const s2 = createSettings(st);
    const m2 = new InputManagerCore({ settings: s2 });
    expect(m2.getBindings('kb1').a).toEqual(['Space']);
    expect(m2.getBindings('kb1').x).toEqual(['KeyO']);
    expect(m2.getBindings('kb2').b).toEqual(['KeyF']);
    m2.resetBindings();
    expect(s2.get('bindings')).toBeNull();
    expect(m2.getBindings('kb1').a).toEqual(['KeyF']);
  });

  it('settings.reset() restores default bindings', () => {
    const r = makeRig();
    r.input.setBinding('kb1', 'a', ['KeyZ']);
    r.settings.reset();
    expect(r.input.getBindings('kb1').a).toEqual(['KeyF']);
  });
});
