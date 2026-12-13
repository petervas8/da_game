import { describe, expect, it, vi } from 'vitest';
import { createSettings, defaultSettings, SETTINGS_STORAGE_KEY, settings } from '@/core/settings';
import { MemStorage } from './helpers';

describe('settings', () => {
  it('has the documented defaults', () => {
    const s = createSettings(null);
    expect(s.get('masterVolume')).toBe(0.8);
    expect(s.get('musicVolume')).toBe(0.6);
    expect(s.get('sfxVolume')).toBe(0.8);
    expect(s.get('voiceVolume')).toBe(0.9);
    expect(s.get('subtitles')).toBe(true);
    expect(s.get('screenShake')).toBe(1);
    expect(s.get('flashes')).toBe(true);
    expect(s.get('reducedMotion')).toBe(false);
    expect(s.get('highContrastTags')).toBe(false);
    expect(s.get('integerScaling')).toBe(false);
    expect(s.get('rumble')).toBe(true);
    expect(s.get('bindings')).toBeNull();
  });

  it('the singleton works in node without localStorage', () => {
    expect(settings.get('subtitles')).toBe(true);
    settings.set('subtitles', false);
    expect(settings.get('subtitles')).toBe(false);
    settings.reset();
  });

  it('persists and reloads', () => {
    const st = new MemStorage();
    const a = createSettings(st);
    a.set('musicVolume', 0.3);
    a.set('reducedMotion', true);
    a.set('lastCharacterByDevice', { pad0: 'hero' });
    const raw = JSON.parse(st.getItem(SETTINGS_STORAGE_KEY)!);
    expect(raw.version).toBe(1);
    const b = createSettings(st);
    expect(b.get('musicVolume')).toBe(0.3);
    expect(b.get('reducedMotion')).toBe(true);
    expect(b.get('lastCharacterByDevice')).toEqual({ pad0: 'hero' });
  });

  it('survives corrupt, wrong-typed, or wrong-version data', () => {
    const st = new MemStorage();
    st.setItem(SETTINGS_STORAGE_KEY, '{not json');
    expect(createSettings(st).snapshot()).toEqual(defaultSettings());
    st.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ version: 1, data: { musicVolume: 'loud', subtitles: 3, sfxVolume: 7, flashes: false, bindings: { kb1: 5 } } }));
    const s = createSettings(st);
    expect(s.get('musicVolume')).toBe(0.6);
    expect(s.get('subtitles')).toBe(true);
    expect(s.get('sfxVolume')).toBe(1); // clamped
    expect(s.get('flashes')).toBe(false);
    expect(s.get('bindings')).toBeNull();
    st.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ version: 99, data: { flashes: false } }));
    expect(createSettings(st).get('flashes')).toBe(true);
  });

  it('survives storage that throws', () => {
    const bad = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } };
    const s = createSettings(bad);
    expect(s.get('rumble')).toBe(true);
    expect(() => s.set('rumble', false)).not.toThrow();
    expect(s.get('rumble')).toBe(false);
  });

  it('notifies on change and reset; unsubscribe works; get returns copies', () => {
    const s = createSettings(null);
    const cb = vi.fn();
    const off = s.onChange(cb);
    s.set('flashes', false);
    expect(cb).toHaveBeenCalledWith('flashes');
    s.set('flashes', false); // no change -> no notify
    expect(cb).toHaveBeenCalledTimes(1);
    s.reset();
    expect(cb.mock.calls.length).toBeGreaterThan(5);
    off();
    cb.mockClear();
    s.set('flashes', false);
    expect(cb).not.toHaveBeenCalled();
    const m = s.get('lastMatchSettings');
    m['bomb-squad'] = { rounds: 3 };
    expect(s.get('lastMatchSettings')).toEqual({});
  });
});
