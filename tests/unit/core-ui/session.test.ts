import { describe, expect, it } from 'vitest';
import { neutralInput, type InputFrame } from '@/core/contracts';
import { Session } from '@/core/session/session';
import { CHARACTER_IDS } from '@/data/characters';

function makeSession(memory: Record<string, string> = {}) {
  const sampled: string[] = [];
  const s = new Session({
    characterIds: CHARACTER_IDS,
    sample: (id): InputFrame => {
      sampled.push(id);
      const f = neutralInput();
      f.moveX = 1;
      return f;
    },
    getLastCharacter: (d) => memory[d],
    setLastCharacter: (d, c) => {
      memory[d] = c;
    },
    random: () => 0.5,
  });
  return { s, sampled, memory };
}

describe('session seats', () => {
  it('joins devices into the first free seat, sorted by index', () => {
    const { s } = makeSession();
    expect(s.join('kb1')!.index).toBe(0);
    expect(s.join('pad0')!.index).toBe(1);
    s.leave(0);
    expect(s.join('pad1')!.index).toBe(0);
    expect(s.seats.map((x) => x.index)).toEqual([0, 1]);
  });

  it('one device = one seat', () => {
    const { s } = makeSession();
    s.join('kb1');
    expect(s.join('kb1')).toBeNull();
    expect(s.size).toBe(1);
  });

  it('holds at most 4 seats', () => {
    const { s } = makeSession();
    expect(s.join('a')).not.toBeNull();
    expect(s.join('b')).not.toBeNull();
    expect(s.addBot()).not.toBeNull();
    expect(s.join('c')).not.toBeNull();
    expect(s.full).toBe(true);
    expect(s.join('d')).toBeNull();
    expect(s.addBot()).toBeNull();
  });

  it('gives distinct default heroes and remembers per-device picks', () => {
    const { s, memory } = makeSession({ pad0: 'yeti' });
    const a = s.join('kb1')!;
    const b = s.join('pad0')!;
    expect(b.characterId).toBe('yeti');
    expect(a.characterId).not.toBe(b.characterId);
    s.setCharacter(a.index, 'gran');
    expect(memory.kb1).toBe('gran');
  });

  it('ignores unknown hero ids and stale memory', () => {
    const { s } = makeSession({ kb1: 'nobody' });
    const a = s.join('kb1')!;
    expect(CHARACTER_IDS).toContain(a.characterId);
    s.setCharacter(a.index, 'nobody');
    expect(CHARACTER_IDS).toContain(s.slot(a.index)!.characterId);
  });
});

describe('variants on duplicate picks', () => {
  it('assigns a unique variant per hero among seats', () => {
    const { s } = makeSession();
    const ids = ['a', 'b', 'c', 'd'].map((d) => s.join(d)!.index);
    for (const i of ids) s.setCharacter(i, 'tuxinator');
    const variants = s.seats.map((x) => x.variant).sort();
    expect(variants).toEqual([0, 1, 2, 3]);
  });

  it('keeps other seats stable and frees variants on change', () => {
    const { s } = makeSession();
    s.join('a');
    s.join('b');
    s.setCharacter(0, 'bones');
    s.setCharacter(1, 'bones');
    expect(s.slot(0)!.variant).toBe(0);
    expect(s.slot(1)!.variant).toBe(1);
    s.setCharacter(0, 'gran');
    expect(s.slot(0)!.variant).toBe(0);
    expect(s.slot(1)!.variant).toBe(1); // unchanged: only the picker's variant moves
    s.setCharacter(0, 'bones');
    expect(s.slot(0)!.variant).toBe(0); // 0 is free again
  });

  it('a joining device with a remembered duplicate gets a free variant', () => {
    const { s } = makeSession({ b: 'mcpain' });
    s.join('a'); // default mcpain
    const b = s.join('b')!;
    expect(b.characterId).toBe('mcpain');
    expect(b.variant).toBe(1);
  });

  it('cycles through the roster with wrap-around', () => {
    const { s } = makeSession();
    s.join('a');
    s.setCharacter(0, CHARACTER_IDS[0]);
    s.cycleCharacter(0, -1);
    expect(s.slot(0)!.characterId).toBe(CHARACTER_IDS[CHARACTER_IDS.length - 1]);
    s.cycleCharacter(0, 1);
    expect(s.slot(0)!.characterId).toBe(CHARACTER_IDS[0]);
  });
});

describe('bots and input', () => {
  it('bots pick an unused hero and get neutral input', () => {
    const { s, sampled } = makeSession();
    const h = s.join('kb1')!;
    const b = s.addBot(3)!;
    expect(b.isBot).toBe(true);
    expect(b.botLevel).toBe(3);
    expect(b.deviceId).toBeNull();
    expect(b.characterId).not.toBe(h.characterId);
    expect(s.inputFor(b).moveX).toBe(0);
    expect(s.inputFor(h).moveX).toBe(1);
    expect(sampled).toEqual(['kb1']);
  });

  it('disconnected seats get neutral input until reconnected', () => {
    const { s } = makeSession();
    const h = s.join('pad0')!;
    s.setConnected('pad0', false);
    expect(s.inputFor(h).moveX).toBe(0);
    s.setConnected('pad0', true);
    expect(s.inputFor(h).moveX).toBe(1);
  });

  it('notifies listeners and snapshots are copies', () => {
    const { s } = makeSession();
    let n = 0;
    const off = s.onChange(() => n++);
    s.join('a');
    s.addBot();
    off();
    s.leave(0);
    expect(n).toBe(2);
    const snap = s.snapshot();
    snap[0].characterId = 'changed';
    expect(s.seats[0].characterId).not.toBe('changed');
  });
});
