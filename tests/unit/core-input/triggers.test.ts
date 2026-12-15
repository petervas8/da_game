import { describe, expect, it } from 'vitest';
import { BUTTON_IDS, emptyButtons } from '@/core/contracts';
import { defaultBindings } from '@/core/input/bindings';
import { readPad, TRIGGER_THRESHOLD } from '@/core/input/gamepad';
import { touchButtonsFor } from '@/core/touch/buttons';
import { makeRig, MemStorage, pad } from './helpers';

/** A pad whose trigger buttons (6, 7) report an analog value but no `pressed` flag. */
function analogPad(values: Record<number, number>, extra: Partial<Parameters<typeof pad>[1]> = {}) {
  const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: false, value: values[i] ?? 0 }));
  return pad(0, { buttons, ...extra });
}

describe('L2 / R2 on a gamepad', () => {
  it('standard buttons 6 and 7 are l2 and r2, and only those', () => {
    const l = readPad(pad(0, { pressed: [6] })).buttons;
    expect(l.l2).toBe(true);
    expect({ ...l, l2: false }).toEqual(emptyButtons());
    const r = readPad(pad(0, { pressed: [7] })).buttons;
    expect(r.r2).toBe(true);
    expect({ ...r, r2: false }).toEqual(emptyButtons());
  });

  it('LB / RB stay l and r (L1 / R1)', () => {
    const b = readPad(pad(0, { pressed: [4, 5] })).buttons;
    expect(b.l && b.r).toBe(true);
    expect(b.l2 || b.r2).toBe(false);
  });

  it('an analog trigger counts as pressed from the threshold up', () => {
    expect(readPad(analogPad({ 7: TRIGGER_THRESHOLD - 0.05 })).buttons.r2).toBe(false);
    expect(readPad(analogPad({ 7: TRIGGER_THRESHOLD + 0.05 })).buttons.r2).toBe(true);
    expect(readPad(analogPad({ 6: 1 })).buttons.l2).toBe(true);
    expect(readPad(analogPad({ 6: 0.1, 7: 0.2 })).buttons.l2).toBe(false);
  });

  it('the threshold is lower than the 0.5 other buttons use, so a light squeeze blocks', () => {
    expect(TRIGGER_THRESHOLD).toBeLessThan(0.5);
    expect(readPad(analogPad({ 4: 0.4 })).buttons.l).toBe(false); // a shoulder button still needs 0.5
  });

  it('the browser pressed flag alone is enough', () => {
    const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: i === 7, value: 0 }));
    expect(readPad(pad(0, { buttons })).buttons.r2).toBe(true);
  });

  it('a non-standard pad guesses the same indexes', () => {
    const b = readPad(pad(0, { mapping: '', pressed: [6, 7] })).buttons;
    expect(b.l2 && b.r2).toBe(true);
  });

  it('reaches the sim frame as held and pressed, and does not touch menu l / r', () => {
    const r = makeRig();
    r.setPads([pad(0)]);
    r.frame();
    r.input.sample('pad0');
    r.setPads([analogPad({ 7: 0.8 })]);
    r.frame();
    expect(r.input.menu('pad0').r).toBe(false);
    const f = r.input.sample('pad0');
    expect(f.held.r2).toBe(true);
    expect(f.pressed.r2).toBe(true);
    expect(f.held.l2).toBe(false);
    r.setPads([pad(0)]);
    r.frame();
    expect(r.input.sample('pad0').released.r2).toBe(true);
  });
});

describe('L2 / R2 on the keyboard', () => {
  it('has default keys in both schemes', () => {
    expect(defaultBindings('kb1').l2).toEqual(['KeyZ']);
    expect(defaultBindings('kb1').r2).toEqual(['KeyX']);
    expect(defaultBindings('kb2').l2).toEqual(['Comma']);
    expect(defaultBindings('kb2').r2).toEqual(['Period']);
  });

  it('no key code is bound to two jobs, within or across schemes', () => {
    const seen = new Map<string, string>();
    for (const scheme of ['kb1', 'kb2'] as const) {
      const t = defaultBindings(scheme);
      for (const b of BUTTON_IDS) {
        for (const code of t[b]) {
          expect(seen.get(code), `${code} used twice (${scheme}.${b})`).toBeUndefined();
          seen.set(code, `${scheme}.${b}`);
        }
      }
    }
  });

  it('pressing the keys drives only that scheme\'s device', () => {
    const r = makeRig();
    r.input.sample('kb1');
    r.input.sample('kb2');
    r.keys.down('KeyZ');
    r.keys.down('Period');
    r.advance(16);
    const k1 = r.input.sample('kb1');
    const k2 = r.input.sample('kb2');
    expect(k1.held.l2).toBe(true);
    expect(k1.held.r2).toBe(false);
    expect(k2.held.r2).toBe(true);
    expect(k2.held.l2).toBe(false);
    expect(r.input.menu('kb1').l).toBe(false);
  });

  it('can be remapped like any other button, and the old owner of the key loses it', () => {
    const r = makeRig(new MemStorage());
    r.input.setBinding('kb1', 'l2', ['KeyV']);
    expect(r.input.getBindings('kb1').l2).toEqual(['KeyV']);
    r.input.setBinding('kb2', 'r2', ['KeyV']);
    expect(r.input.getBindings('kb1').l2).toEqual([]);
    expect(r.input.getBindings('kb2').r2).toEqual(['KeyV']);
  });

  it('keys saved before L2/R2 existed still load, and do not steal a key they use now', () => {
    const storage = new MemStorage();
    const first = makeRig(storage);
    // Player moved Attack to Z and saved (an old save has no l2 / r2 entries).
    first.input.setBinding('kb1', 'x', ['KeyZ']);
    const raw = JSON.parse(storage.getItem('action-arcade.settings.v1')!);
    for (const s of ['kb1', 'kb2']) {
      delete raw.data.bindings[s].l2;
      delete raw.data.bindings[s].r2;
    }
    storage.setItem('action-arcade.settings.v1', JSON.stringify(raw));
    const again = makeRig(storage);
    expect(again.input.getBindings('kb1').x).toEqual(['KeyZ']);
    expect(again.input.getBindings('kb1').l2).toEqual([]); // Z is taken, so no default
    expect(again.input.getBindings('kb1').r2).toEqual(['KeyX']);
    expect(again.input.getBindings('kb2').l2).toEqual(['Comma']);
  });
});

describe('touch buttons a game asks for', () => {
  it('nothing optional for the old controls lists', () => {
    expect(touchButtonsFor([{ button: 'move' }, { button: 'a' }, { button: 'x' }, { button: 'y' }, { button: 'b' }]))
      .toEqual({ shoulders: false, triggers: false });
  });
  it('shoulders only', () => {
    expect(touchButtonsFor([{ button: 'a' }, { button: 'l' }, { button: 'r' }])).toEqual({ shoulders: true, triggers: false });
  });
  it('one trigger is enough to show both', () => {
    expect(touchButtonsFor([{ button: 'r2' }])).toEqual({ shoulders: false, triggers: true });
  });
  it('Action Arena v2: face buttons plus L1, R1, L2, R2', () => {
    expect(touchButtonsFor(['x', 'y', 'a', 'b', 'l', 'r', 'l2', 'r2'].map((button) => ({ button } as { button: 'x' }))))
      .toEqual({ shoulders: true, triggers: true });
  });
});
