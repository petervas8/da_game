import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BUS_TRIM, LOOKAHEAD, busGains, createAudioEngine, volumeToGain } from '@/core/audio/engine';
import { TRACKS, JINGLES } from '@/data/music';
import { Lru } from '@/core/audio/lru';
import { FakeAudioContext, FakeSettings } from './fakeAudio';

describe('volume maths', () => {
  it('maps sliders to gains with a squared curve and clamps', () => {
    expect(volumeToGain(0)).toBe(0);
    expect(volumeToGain(1)).toBe(1);
    expect(volumeToGain(0.5)).toBeCloseTo(0.25);
    expect(volumeToGain(2)).toBe(1);
    expect(volumeToGain(-1)).toBe(0);
    expect(volumeToGain(Number.NaN)).toBe(1);
  });

  it('computes bus targets from settings and the mute flag', () => {
    const s = new FakeSettings();
    s.data = { masterVolume: 0.5, musicVolume: 1, sfxVolume: 0.5, voiceVolume: 0 };
    const g = busGains(s, false);
    expect(g.master).toBeCloseTo(0.25);
    expect(g.music).toBeCloseTo(BUS_TRIM.music);
    expect(g.sfx).toBeCloseTo(0.25 * BUS_TRIM.sfx);
    expect(g.voice).toBe(0);
    expect(busGains(s, true).master).toBe(0);
    expect(busGains(null, false).master).toBeCloseTo(0.64); // sane default without settings
  });
});

describe('engine wiring (fake Web Audio)', () => {
  let ctx: FakeAudioContext;
  let settings: FakeSettings;

  beforeEach(() => {
    vi.useFakeTimers();
    ctx = new FakeAudioContext();
    settings = new FakeSettings();
  });
  afterEach(() => vi.useRealTimers());

  function make(extra: Record<string, unknown> = {}) {
    return createAudioEngine({
      settings,
      createContext: () => ctx as unknown as AudioContext,
      doc: null,
      tracks: { ...TRACKS, ...JINGLES },
      ...extra,
    });
  }

  /** The engine builds master, music, duck, sfx, voice in this order. */
  function buses() {
    const gains = ctx.created.filter((n) => n.kind === 'gain');
    return { master: gains[0], music: gains[1], duck: gains[2], sfx: gains[3], voice: gains[4] };
  }

  it('does not create an AudioContext before unlock (no autoplay warning)', () => {
    const create = vi.fn(() => ctx as unknown as AudioContext);
    const e = createAudioEngine({ createContext: create, doc: null });
    e.init();
    e.music('menu');
    e.sfx('jump');
    expect(create).not.toHaveBeenCalled();
    e.unlock();
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('binds bus gains to settings and follows live changes', async () => {
    settings.data = { masterVolume: 0.5, musicVolume: 0.8, sfxVolume: 1, voiceVolume: 0.6 };
    const e = make();
    e.init();
    e.unlock();
    const b = buses();
    expect(b.master.gain.value).toBeCloseTo(0.25);
    expect(b.music.gain.value).toBeCloseTo(0.64 * BUS_TRIM.music);
    expect(b.sfx.gain.value).toBeCloseTo(BUS_TRIM.sfx);
    expect(b.voice.gain.value).toBeCloseTo(0.36);
    settings.set('musicVolume', 0);
    expect(b.music.gain.value).toBe(0);
    expect(b.music.gain.calls.at(-1)?.[0]).toBe('target'); // smoothed, no click
    settings.set('masterVolume', 1);
    expect(b.master.gain.value).toBe(1);
  });

  it('honours ?mute=1 (muted dep) and setMuted', () => {
    const e = make({ muted: true });
    e.init();
    e.unlock();
    expect(buses().master.gain.value).toBe(0);
    e.setMuted(false);
    expect(buses().master.gain.value).toBe(1);
    expect(e.state().muted).toBe(false);
  });

  it('routes buses through compressor and limiter to the speakers', () => {
    const e = make();
    e.unlock();
    const comps = ctx.created.filter((n) => n.kind === 'compressor');
    expect(comps.length).toBe(2);
    const { master, music, duck, sfx, voice } = buses();
    expect(duck.connections).toContain(music);
    for (const bus of [music, sfx, voice]) expect(bus.connections).toContain(comps[0]);
    expect(comps[0].connections).toContain(comps[1]);
    expect(comps[1].connections).toContain(master);
    expect(master.connections).toContain(ctx.destination);
  });

  it('starts the requested track once unlocked, and does not restart it', async () => {
    const e = make();
    e.init();
    e.music('menu');
    expect(e.currentTrack()).toBe('menu');
    expect(ctx.count('osc')).toBe(0);
    e.unlock();
    await vi.waitFor(() => expect(e.state().players).toBe(1));
    const oscs = ctx.count('osc');
    expect(oscs).toBeGreaterThan(0); // first look-ahead window scheduled
    e.music('menu');
    expect(e.state().players).toBe(1);
  });

  it('cross-fades between tracks and stops with null', async () => {
    const e = make();
    e.unlock();
    await vi.waitFor(() => expect(e.unlocked).toBe(true));
    e.music('menu');
    e.music('maze', { fadeMs: 500 });
    expect(e.state().players).toBe(2); // old one fading out
    // advance the audio clock past the fade
    for (let i = 0; i < 40; i++) {
      ctx.currentTime += 0.025;
      vi.advanceTimersByTime(25);
    }
    expect(e.state().players).toBe(1);
    expect(e.currentTrack()).toBe('maze');
    e.music(null, { fadeMs: 200 });
    for (let i = 0; i < 20; i++) {
      ctx.currentTime += 0.025;
      vi.advanceTimersByTime(25);
    }
    expect(e.state().players).toBe(0);
    expect(e.currentTrack()).toBeNull();
  });

  it('keeps scheduling ahead as the clock advances (never in the past)', async () => {
    const e = make();
    e.unlock();
    await vi.waitFor(() => expect(e.unlocked).toBe(true));
    e.music('arena');
    for (let i = 0; i < 200; i++) {
      ctx.currentTime += 0.025;
      vi.advanceTimersByTime(25);
    }
    const starts = ctx.created.filter((n) => n.kind === 'osc').flatMap((n) => n.started);
    expect(starts.length).toBeGreaterThan(100);
    expect(Math.max(...starts)).toBeLessThanOrEqual(ctx.currentTime + LOOKAHEAD + 0.1);
  });

  it('jingles duck the music and unknown ids only warn', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const e = make();
    e.unlock();
    await vi.waitFor(() => expect(e.unlocked).toBe(true));
    e.music('menu');
    e.jingle('jingle_win');
    expect(buses().duck.gain.calls.some((c) => c[0] === 'lin' && c[1] < 0.5)).toBe(true);
    expect(() => e.music('does_not_exist')).not.toThrow();
    expect(() => e.jingle('nope')).not.toThrow();
    expect(e.currentTrack()).toBe('menu');
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('duckMusic dips and restores the duck gain', async () => {
    const e = make();
    e.unlock();
    e.duckMusic(1000);
    const calls = buses().duck.gain.calls;
    expect(calls.some((c) => c[0] === 'lin' && Math.abs(c[1] - 0.35) < 1e-9)).toBe(true);
    expect(calls.at(-1)).toEqual(['lin', 1, expect.any(Number)]);
  });

  it('suspends on hidden tab and resumes when visible', async () => {
    const listeners: Record<string, () => void> = {};
    const doc = { hidden: false, addEventListener: (k: string, f: () => void) => (listeners[k] = f), removeEventListener: () => {} };
    const e = make({ doc });
    e.init();
    listeners.keydown();
    await vi.waitFor(() => expect(e.unlocked).toBe(true));
    doc.hidden = true;
    listeners.visibilitychange();
    expect(ctx.suspendCalls).toBe(1);
    doc.hidden = false;
    listeners.visibilitychange();
    expect(ctx.state).toBe('running');
  });

  it('is a complete no-op when Web Audio is missing', () => {
    const e = createAudioEngine({ createContext: () => null, doc: null, tracks: TRACKS });
    e.init();
    e.unlock();
    e.music('menu');
    e.sfx('explosion', { volume: 2, pan: 3 });
    e.duckMusic(500);
    e.jingle('menu');
    expect(e.state().hasContext).toBe(false);
  });
});

describe('lru', () => {
  it('evicts the least recently used entry', () => {
    const l = new Lru<string, number>(2);
    l.set('a', 1);
    l.set('b', 2);
    l.get('a');
    l.set('c', 3);
    expect(l.keys()).toEqual(['a', 'c']);
  });
});
