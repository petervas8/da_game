import { InputManagerCore } from '@/core/input/manager';
import { createSettings, type StorageLike } from '@/core/settings';
import type { GamepadSnapshot, KeyEventLike, KeyEventTarget } from '@/core/input/types';

export class MemStorage implements StorageLike {
  map = new Map<string, string>();
  getItem(k: string) { return this.map.has(k) ? this.map.get(k)! : null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
}

export class FakeKeys implements KeyEventTarget {
  private cbs: Record<string, Set<(e: KeyEventLike) => void>> = { keydown: new Set(), keyup: new Set(), blur: new Set() };
  prevented: string[] = [];
  addEventListener(type: string, cb: (e: KeyEventLike) => void) { this.cbs[type]!.add(cb); }
  removeEventListener(type: string, cb: (e: KeyEventLike) => void) { this.cbs[type]!.delete(cb); }
  private fire(type: string, code: string, repeat = false) {
    const e: KeyEventLike = { code, repeat, preventDefault: () => this.prevented.push(code) };
    for (const cb of this.cbs[type]!) cb(e);
  }
  down(code: string, repeat = false) { this.fire('keydown', code, repeat); }
  up(code: string) { this.fire('keyup', code); }
  blur() { this.fire('blur', ''); }
}

export function pad(index: number, opts: Partial<GamepadSnapshot> & { pressed?: number[]; axesVals?: number[] } = {}): GamepadSnapshot {
  const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: !!opts.pressed?.includes(i), value: opts.pressed?.includes(i) ? 1 : 0 }));
  return {
    index,
    id: opts.id ?? 'Xbox 360 Controller (XInput STANDARD GAMEPAD)',
    mapping: opts.mapping ?? 'standard',
    connected: opts.connected ?? true,
    axes: opts.axesVals ?? [0, 0, 0, 0],
    buttons: opts.buttons ?? buttons,
    vibrationActuator: opts.vibrationActuator,
  };
}

export function makeRig(storage: StorageLike | null = null) {
  let now = 1000;
  const keys = new FakeKeys();
  let pads: (GamepadSnapshot | null)[] = [];
  const settings = createSettings(storage);
  const input = new InputManagerCore({ settings, keys, clock: () => now, gamepads: () => pads });
  return {
    input, keys, settings,
    get now() { return now; },
    advance(ms: number) { now += ms; },
    setPads(p: (GamepadSnapshot | null)[]) { pads = p; },
    /** One rendered frame of ~16.7 ms followed by update(). */
    frame(ms = 1000 / 60) { now += ms; input.update(); },
  };
}
