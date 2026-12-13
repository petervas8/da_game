import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COMMON_SFX_IDS, SFX_RECIPES } from '@/core/audio/sfxRecipes';
import { DRUM_KIT } from '@/core/audio/drumKit';
import { renderSfx, sfxDuration, stats } from '@/core/audio/pcmSynth';
import { MAX_SFX, createAudioEngine } from '@/core/audio/engine';
import { FakeAudioContext, flush } from './fakeAudio';

const ARCH_LIST = 'ui_move ui_confirm ui_back ui_error ui_tick join leave ready countdown go pause step jump land dash whoosh hit_light hit_heavy block shoot explosion pickup powerup coin bounce break freeze alarm splash ko win lose cheer drumroll'.split(' ');

describe('sfx recipes', () => {
  it('covers every common id from ARCHITECTURE 4.4', () => {
    expect([...COMMON_SFX_IDS].sort()).toEqual([...ARCH_LIST].sort());
    for (const id of ARCH_LIST) expect(SFX_RECIPES[id as keyof typeof SFX_RECIPES], id).toBeDefined();
  });

  it('every recipe is short, audible and not clipping', () => {
    for (const id of COMMON_SFX_IDS) {
      const def = SFX_RECIPES[id];
      expect(def.layers.length, id).toBeGreaterThan(0);
      expect(def.layers.length, id).toBeLessThanOrEqual(4);
      expect(sfxDuration(def), id).toBeLessThan(2.2);
      const s = stats(renderSfx(def, 22050));
      expect(s.peak, id).toBeGreaterThan(0.1);
      expect(s.peak, id).toBeLessThan(1.6);
      expect(s.rmsDb, id).toBeGreaterThan(-40);
    }
  });

  it('recipes are distinct from each other', () => {
    const seen = new Set<string>();
    for (const id of COMMON_SFX_IDS) {
      const key = JSON.stringify(SFX_RECIPES[id].layers);
      expect(seen.has(key), id).toBe(false);
      seen.add(key);
    }
  });

  it('drum kit hits render', () => {
    for (const [ch, layers] of Object.entries(DRUM_KIT)) {
      const s = stats(renderSfx({ layers }, 22050));
      expect(s.peak, ch).toBeGreaterThan(0.05);
      expect(s.peak, ch).toBeLessThan(1.6);
    }
  });
});

describe('sfx playback (fake Web Audio)', () => {
  let clock = 0;
  let ctx: FakeAudioContext;

  beforeEach(() => {
    vi.useFakeTimers();
    clock = 0;
    ctx = new FakeAudioContext();
  });
  afterEach(() => vi.useRealTimers());

  async function engine() {
    const e = createAudioEngine({
      createContext: () => ctx as unknown as AudioContext,
      now: () => clock,
      random: () => 0.5,
      doc: null,
    });
    e.unlock();
    await vi.waitFor(() => expect(e.unlocked).toBe(true));
    return e;
  }

  it('is silent and safe before unlock and without Web Audio', () => {
    const none = createAudioEngine({ createContext: null, doc: null });
    expect(() => none.sfx('jump')).not.toThrow();
    expect(() => none.sfx('nope')).not.toThrow();
    const locked = createAudioEngine({ createContext: () => ctx as unknown as AudioContext, doc: null });
    locked.sfx('jump');
    expect(ctx.count('osc')).toBe(0);
  });

  it('plays a recipe through new oscillator nodes', async () => {
    const e = await engine();
    e.sfx('jump');
    expect(ctx.count('osc')).toBeGreaterThan(0);
    expect(e.state().sfxInstances).toBe(1);
  });

  it('throttles the same id fired within a few milliseconds', async () => {
    const e = await engine();
    e.sfx('coin');
    e.sfx('coin');
    clock += 5;
    e.sfx('coin');
    expect(e.state().sfxInstances).toBe(1);
    clock += 40;
    e.sfx('coin');
    expect(e.state().sfxInstances).toBe(2);
  });

  it('caps instances per id and overall (voice stealing)', async () => {
    const e = await engine();
    for (let i = 0; i < 10; i++) {
      clock += 100;
      e.sfx('hit_light');
    }
    expect(e.state().sfxInstances).toBe(4); // default maxInstances
    const ids = ['jump', 'land', 'dash', 'whoosh', 'block', 'shoot', 'pickup', 'coin', 'bounce', 'break', 'freeze', 'splash', 'win', 'lose', 'ko', 'explosion', 'powerup', 'ui_confirm', 'join', 'leave', 'ready', 'go'];
    for (const id of ids) {
      clock += 100;
      e.sfx(id);
    }
    expect(e.state().sfxInstances).toBeLessThanOrEqual(MAX_SFX);
  });

  it('registerSfx adds game recipes', async () => {
    const e = await engine();
    e.registerSfx('bomb_fuse', { layers: [{ wave: 'noise', freq: 9000, decay: 0.2 }] });
    const before = ctx.count('buffer');
    e.sfx('bomb_fuse');
    expect(ctx.count('buffer')).toBe(before + 1);
    await flush;
  });
});
