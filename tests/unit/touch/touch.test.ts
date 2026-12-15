import { describe, expect, it } from 'vitest';
import { detectTouchDevice, resolveTouchControls } from '@/core/touch/detect';
import { FloatingStick, STICK_DEAD, STICK_RADIUS } from '@/core/touch/stick';
import { TouchController } from '@/core/touch/controller';
import { TOUCH_DEVICE_ID } from '@/core/input';
import { createSettings } from '@/core/settings';
import { makeRig, MemStorage } from '../core-input/helpers';

describe('touch detection', () => {
  it('a phone: coarse pointer, touch points, no fine pointer', () => {
    expect(detectTouchDevice({ coarse: true, anyFine: false, maxTouchPoints: 5 })).toBe(true);
  });
  it('touch points alone are enough when there is no fine pointer', () => {
    expect(detectTouchDevice({ coarse: false, anyFine: false, maxTouchPoints: 2 })).toBe(true);
  });
  it('a laptop with a touch screen and a trackpad is not a phone', () => {
    expect(detectTouchDevice({ coarse: false, anyFine: true, maxTouchPoints: 10 })).toBe(false);
    expect(detectTouchDevice({ coarse: true, anyFine: true, maxTouchPoints: 10 })).toBe(false);
  });
  it('a desktop with a mouse is not a phone', () => {
    expect(detectTouchDevice({ coarse: false, anyFine: true, maxTouchPoints: 0 })).toBe(false);
  });
  it('nothing known means no touch controls', () => {
    expect(detectTouchDevice({ coarse: false, anyFine: false, maxTouchPoints: 0 })).toBe(false);
  });

  it('the setting overrides detection', () => {
    expect(resolveTouchControls('on', false)).toBe(true);
    expect(resolveTouchControls('off', true)).toBe(false);
    expect(resolveTouchControls('auto', true)).toBe(true);
    expect(resolveTouchControls('auto', false)).toBe(false);
  });
});

describe('floating stick', () => {
  it('measures the pull from where the thumb landed', () => {
    const s = new FloatingStick();
    expect(s.begin(1, 200, 200)).toBe(true);
    const v = s.move(1, 200 + STICK_RADIUS, 200)!;
    expect(v.x).toBeCloseTo(1, 5);
    expect(v.y).toBeCloseTo(0, 5);
  });

  it('clamps to the unit circle however far the thumb goes', () => {
    const s = new FloatingStick();
    s.begin(1, 0, 0);
    const v = s.move(1, 500, 500)!;
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(1, 5);
    expect(v.x).toBeCloseTo(v.y, 5);
    expect(Math.hypot(s.thumb.x, s.thumb.y)).toBeCloseTo(STICK_RADIUS, 5);
  });

  it('a resting thumb inside the dead zone reads zero, and the edge of it starts from zero', () => {
    const s = new FloatingStick();
    s.begin(1, 0, 0);
    expect(s.move(1, STICK_RADIUS * (STICK_DEAD - 0.01), 0)).toEqual({ x: 0, y: 0 });
    const just = s.move(1, STICK_RADIUS * (STICK_DEAD + 0.05), 0)!;
    expect(just.x).toBeGreaterThan(0);
    expect(just.x).toBeLessThan(0.1);
  });

  it('ignores a second finger while one holds the stick, and other fingers lifting', () => {
    const s = new FloatingStick();
    s.begin(1, 0, 0);
    expect(s.begin(2, 50, 50)).toBe(false);
    expect(s.move(2, 90, 90)).toBeNull();
    expect(s.end(2)).toBe(false);
    expect(s.active).toBe(true);
    expect(s.end(1)).toBe(true);
    expect(s.active).toBe(false);
    expect(s.value).toEqual({ x: 0, y: 0 });
  });
});

function fakeDevice() {
  const moves: [number, number][] = [];
  const held = new Set<string>();
  const events: string[] = [];
  return {
    moves, held, events,
    dev: {
      id: 'touch',
      setButton: (b: string, down: boolean) => { events.push(`${b}:${down}`); if (down) held.add(b); else held.delete(b); },
      tap: () => {},
      setMove: (x: number, y: number) => { moves.push([x, y]); },
      setAim: () => {},
      reset: () => { held.clear(); moves.push([0, 0]); },
    },
  };
}

describe('touch controller (fingers to device)', () => {
  it('stick finger moves the device, lifting it centres the stick', () => {
    const f = fakeDevice();
    const c = new TouchController(f.dev);
    c.stickDown(7, 100, 100);
    c.stickMove(7, 100 + STICK_RADIUS, 100);
    expect(f.moves.at(-1)![0]).toBeCloseTo(1, 5);
    c.pointerUp(7);
    expect(f.moves.at(-1)).toEqual([0, 0]);
  });

  it('a button stays down until every finger on it is lifted (multi-touch)', () => {
    const f = fakeDevice();
    const c = new TouchController(f.dev);
    c.buttonDown(1, 'a');
    c.buttonDown(2, 'a');
    c.pointerUp(1);
    expect(f.held.has('a')).toBe(true);
    c.pointerUp(2);
    expect(f.held.has('a')).toBe(false);
  });

  it('stick and a button work together; a lifted finger releases only its own control', () => {
    const f = fakeDevice();
    const c = new TouchController(f.dev);
    c.stickDown(1, 0, 0);
    c.buttonDown(2, 'x');
    c.stickMove(1, 0, -STICK_RADIUS);
    expect(f.moves.at(-1)![1]).toBeCloseTo(-1, 5);
    expect(c.held()).toEqual(['x']);
    c.pointerUp(2);
    expect(f.held.has('x')).toBe(false);
    expect(c.stick.active).toBe(true);
  });

  it('releaseAll lets go of everything (window lost focus)', () => {
    const f = fakeDevice();
    const c = new TouchController(f.dev);
    c.stickDown(1, 0, 0);
    c.buttonDown(2, 'b');
    c.releaseAll();
    expect(f.held.size).toBe(0);
    expect(c.stick.active).toBe(false);
    expect(c.held()).toEqual([]);
  });
});

describe('touch input device', () => {
  it('is a device of its own kind, listed with the others', () => {
    const rig = makeRig();
    rig.input.addTouchDevice();
    const info = rig.input.device(TOUCH_DEVICE_ID)!;
    expect(info.kind).toBe('touch');
    expect(info.connected).toBe(true);
    expect(rig.input.devices().map((d) => d.id)).toContain(TOUCH_DEVICE_ID);
  });

  it('a tap on A is a menu confirm and a join press, like any pad', () => {
    const rig = makeRig();
    const t = rig.input.addTouchDevice();
    t.setButton('a', true);
    rig.frame();
    expect(rig.input.menu('any').confirm).toBe(true);
    expect(rig.input.joinPresses()).toEqual([TOUCH_DEVICE_ID]);
    expect(rig.input.lastActiveDevice()).toBe(TOUCH_DEVICE_ID);
    t.setButton('a', false);
    rig.frame();
    expect(rig.input.menu('any').confirm).toBe(false);
  });

  it('a press and release inside one frame is not lost', () => {
    const rig = makeRig();
    const t = rig.input.addTouchDevice();
    t.setButton('a', true);
    t.setButton('a', false);
    rig.frame();
    expect(rig.input.menu(TOUCH_DEVICE_ID).confirm).toBe(true);
  });

  it('the stick drives movement and menu directions', () => {
    const rig = makeRig();
    const t = rig.input.addTouchDevice();
    t.setMove(0.8, 0);
    rig.frame();
    expect(rig.input.menu('any').right).toBe(true);
    const f = rig.input.sample(TOUCH_DEVICE_ID);
    expect(f.moveX).toBeCloseTo(0.8, 5);
    expect(f.held.right).toBe(true);
  });

  it('two calls give one device; removing it disconnects it', () => {
    const rig = makeRig();
    const seen: string[] = [];
    rig.input.on('connected', (id) => seen.push(`+${id}`));
    rig.input.on('disconnected', (id) => seen.push(`-${id}`));
    rig.input.addTouchDevice();
    rig.input.addTouchDevice();
    rig.input.removeTouchDevice();
    expect(seen).toEqual(['+touch', '-touch']);
    expect(rig.input.device(TOUCH_DEVICE_ID)).toBeUndefined();
  });

  it('removeVirtualDevice does not remove the touch device', () => {
    const rig = makeRig();
    rig.input.addTouchDevice();
    rig.input.removeVirtualDevice(TOUCH_DEVICE_ID);
    expect(rig.input.device(TOUCH_DEVICE_ID)).toBeDefined();
  });
});

describe('touch and rules settings', () => {
  it('default to Auto and Always', () => {
    const s = createSettings(null);
    expect(s.get('touchControls')).toBe('auto');
    expect(s.get('rulesCard')).toBe('always');
    expect(s.get('rulesSeen')).toEqual({});
  });

  it('are saved and loaded; junk values fall back to the defaults', () => {
    const store = new MemStorage();
    const a = createSettings(store);
    a.set('touchControls', 'off');
    a.set('rulesCard', 'first');
    expect(createSettings(store).get('touchControls')).toBe('off');
    expect(createSettings(store).get('rulesCard')).toBe('first');
    store.setItem('action-arcade.settings.v1', JSON.stringify({ version: 1, data: { touchControls: 'maybe', rulesCard: 7 } }));
    const b = createSettings(store);
    expect(b.get('touchControls')).toBe('auto');
    expect(b.get('rulesCard')).toBe('always');
  });
});
