import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GAME_IDS } from '@/core/contracts';
import { CHARACTERS } from '@/data/characters';
import { ANNOUNCER, ANNOUNCER_REPEAT_MS, BARK_GAP_MS, VOICES, VOICE_EVENT_RULES, announceKey } from '@/data/voices';
import type { VoiceLine } from '@/data/voices';
import { VoiceDirector, estimateMs } from '@/core/audio/voiceDirector';
import { createAudioEngine } from '@/core/audio/engine';
import type { SubtitleLine } from '@/core/audio/types';
import { FakeAudioContext } from './fakeAudio';

const LINES: Record<string, VoiceLine[]> = {
  hero: [
    { id: 'a1', event: 'attack', text: 'Hah!' },
    { id: 'a2', event: 'attack', text: 'Hup!' },
    { id: 'a3', event: 'attack', text: 'Yah!' },
    { id: 'h1', event: 'hurt', text: 'Oof.' },
    { id: 's1', event: 'select', text: 'Ready.' },
    { id: 's2', event: 'select', text: 'Let us go.' },
    { id: 'sp', event: 'special', text: 'Special!' },
    { id: 'v1', event: 'victory', text: 'Won!' },
  ],
  rival: [
    { id: 'a1', event: 'attack', text: 'Ha!' },
    { id: 'sp', event: 'special', text: 'Boom!' },
    { id: 'v1', event: 'victory', text: 'Mine!' },
  ],
  third: [{ id: 'sp', event: 'special', text: 'Zap!' }, { id: 'v1', event: 'victory', text: 'Yes!' }],
  announcer: [{ id: 'go', event: 'go', text: 'GO!' }, { id: 'three', event: 'three', text: 'Three!' }],
};

function director(clock: { t: number }, rnd = () => 0) {
  return new VoiceDirector({
    lines: LINES,
    rules: VOICE_EVENT_RULES,
    announcerId: ANNOUNCER,
    barkGapMs: BARK_GAP_MS,
    announcerRepeatMs: ANNOUNCER_REPEAT_MS,
    now: () => clock.t,
    random: rnd,
  });
}

describe('voice data', () => {
  it('has the announcer keys and one per game', () => {
    const keys = new Set(VOICES.announcer.map((l) => l.event));
    for (const k of ['three', 'two', 'one', 'go', 'ko', 'winner', 'draw', 'game_over', 'sudden_death', 'new_record']) expect(keys.has(k), k).toBe(true);
    for (const g of GAME_IDS) expect(keys.has(announceKey(`game_${g}`)), g).toBe(true);
  });

  it('line ids are unique snake_case per speaker', () => {
    for (const [speaker, lines] of Object.entries(VOICES)) {
      const ids = lines.map((l) => l.id);
      expect(new Set(ids).size, speaker).toBe(ids.length);
      for (const id of ids) expect(id, speaker).toMatch(/^[a-z0-9_-]+$/); // file-name safe
    }
  });

  it('every character from the roster has an entry and tuxinator has samples', () => {
    expect(Object.keys(VOICES).length).toBe(CHARACTERS.length + 1); // heroes + announcer
    for (const c of CHARACTERS) expect(VOICES[c.id]?.length, c.id).toBeGreaterThan(20);
    expect(VOICES.tuxinator.length).toBeGreaterThan(5);
  });
});

describe('voice director', () => {
  it('avoids immediate repeats', () => {
    const clock = { t: 0 };
    const d = director(clock, () => 0);
    let prev = '';
    for (let i = 0; i < 6; i++) {
      clock.t += 10_000;
      const r = d.request({ speakerId: 'hero', event: 'attack' })!;
      expect(r.line.id).not.toBe(prev);
      prev = r.line.id;
    }
  });

  it('rate-limits barks per speaker and across speakers', () => {
    const clock = { t: 0 };
    const d = director(clock);
    expect(d.request({ speakerId: 'hero', event: 'attack', playerIndex: 0 })).not.toBeNull();
    clock.t += 1500;
    expect(d.request({ speakerId: 'hero', event: 'attack', playerIndex: 0 })).toBeNull(); // own cooldown
    clock.t = 10_000;
    expect(d.request({ speakerId: 'hero', event: 'hurt', playerIndex: 0 })).not.toBeNull();
    clock.t += BARK_GAP_MS / 2;
    expect(d.request({ speakerId: 'rival', event: 'attack', playerIndex: 1 })).toBeNull(); // global bark gap
    clock.t += BARK_GAP_MS;
    expect(d.request({ speakerId: 'rival', event: 'attack', playerIndex: 1 })).not.toBeNull();
  });

  it('force bypasses cooldowns', () => {
    const clock = { t: 0 };
    const d = director(clock);
    d.request({ speakerId: 'hero', event: 'special' });
    clock.t = 100;
    expect(d.request({ speakerId: 'hero', event: 'special' })).toBeNull();
    expect(d.request({ speakerId: 'hero', event: 'special', force: true })).not.toBeNull();
  });

  it('select and victory always play, cutting the speaker’s previous line', () => {
    const clock = { t: 0 };
    const d = director(clock);
    const first = d.request({ speakerId: 'hero', event: 'select', playerIndex: 0 })!;
    clock.t += 200;
    const second = d.request({ speakerId: 'hero', event: 'select', playerIndex: 0 })!;
    expect(second).not.toBeNull();
    expect(second.cut.map((c) => c.id)).toEqual([first.handle.id]);
    expect(d.speaking().length).toBe(1);
  });

  it('one line per speaker: a bark cannot interrupt a normal line', () => {
    const clock = { t: 0 };
    const d = director(clock);
    d.request({ speakerId: 'hero', event: 'special', playerIndex: 0 });
    clock.t += 100;
    expect(d.request({ speakerId: 'hero', event: 'attack', playerIndex: 0 })).toBeNull();
  });

  it('at most two voices; higher priority cuts the lowest, equal priority waits', () => {
    const clock = { t: 0 };
    const d = director(clock);
    const a = d.request({ speakerId: 'hero', event: 'special', playerIndex: 0 })!;
    const b = d.request({ speakerId: 'rival', event: 'special', playerIndex: 1 })!;
    expect(a && b).toBeTruthy();
    expect(d.request({ speakerId: 'third', event: 'special', playerIndex: 2 })).toBeNull();
    const v = d.request({ speakerId: 'third', event: 'victory', playerIndex: 2 })!;
    expect(v).not.toBeNull();
    expect(v.cut.map((c) => c.id)).toEqual([a.handle.id]); // oldest of the lowest priority
    expect(d.speaking().length).toBe(2);
  });

  it('lines expire after their length', () => {
    const clock = { t: 0 };
    const d = director(clock);
    const r = d.request({ speakerId: 'hero', event: 'special' })!;
    expect(r.ms).toBe(estimateMs('Special!'));
    clock.t += r.ms + 1;
    expect(d.speaking().length).toBe(0);
  });

  it('uses manifest clip lengths, and survives a missing or broken manifest', () => {
    const clock = { t: 0 };
    const d = director(clock);
    d.setManifest(null);
    expect(d.request({ speakerId: 'announcer', event: 'go' })!.clip).toBeNull();
    d.setManifest({ announcer: { three: { file: 'three.ogg', ms: 640 } } });
    const r = d.request({ speakerId: 'announcer', event: 'three' })!;
    expect(r.clip?.file).toBe('three.ogg');
    expect(r.ms).toBe(640);
    d.setManifest('garbage' as never);
    clock.t += 1000;
    expect(d.request({ speakerId: 'announcer', event: 'three' })!.clip).toBeNull();
  });

  it('returns null for unknown speakers or events', () => {
    const d = director({ t: 0 });
    expect(d.request({ speakerId: 'nobody', event: 'select' })).toBeNull();
    expect(d.request({ speakerId: 'hero', event: 'laugh' })).toBeNull();
  });
});

describe('engine voices', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('emits subtitles even with no Web Audio and no manifest, then clears them', () => {
    let t = 0;
    const e = createAudioEngine({ createContext: null, doc: null, voices: VOICES, now: () => t, fetchFn: null });
    const seen: (SubtitleLine | null)[] = [];
    e.onSubtitle((l) => seen.push(l));
    e.init();
    expect(e.announce('three')).toBe(true);
    expect(seen[0]).toMatchObject({ speaker: 'announcer', text: 'Three!' });
    expect(e.announce('game_bomb-squad')).toBe(true); // GameId with a dash is normalised
    expect(seen[1]?.text).toMatch(/Bomb Squad/);
    expect(e.voice('tuxinator', 'select', { playerIndex: 0 })).toBe(true);
    expect(seen[2]).toMatchObject({ speaker: 'tuxinator', playerIndex: 0 });
    expect(e.voice('not_a_hero', 'select')).toBe(false); // no lines: nothing to say
    t += 10_000;
    vi.advanceTimersByTime(10_000);
    expect(seen[seen.length - 1]).toBeNull();
  });

});

describe('engine voice clips (real timers)', () => {
  const settle = () => new Promise((r) => setTimeout(r, 20));
  const LINES = { announcer: [{ id: 'go', event: 'go', text: 'GO!' }, { id: 'ko', event: 'ko', text: 'KO!' }] };

  it('a failing clip never throws and is fetched only once; the manifest is fetched once', async () => {
    const urls: string[] = [];
    const fetchFn = vi.fn((url: string) => {
      urls.push(url);
      if (url.endsWith('manifest.json'))
        return Promise.resolve(new Response(JSON.stringify({ announcer: { go: { file: 'go.ogg', ms: 500 } } })));
      return Promise.resolve(new Response('missing', { status: 404 }));
    });
    const ctx = new FakeAudioContext();
    let t = 0;
    const e = createAudioEngine({ createContext: () => ctx as unknown as AudioContext, doc: null, voices: LINES, fetchFn, now: () => t, voiceBaseUrl: 'v/' });
    e.init();
    e.init();
    e.unlock();
    await settle();
    expect(e.unlocked).toBe(true);
    expect(e.announce('go')).toBe(true);
    await settle();
    expect(urls).toContain('v/announcer/go.ogg');
    for (let i = 0; i < 5; i++) {
      t += 1000;
      expect(e.announce('go')).toBe(true);
      await settle();
    }
    expect(e.announce('ko')).toBe(true); // not in the manifest: no request at all
    await settle();
    expect(urls.filter((u) => u.endsWith('go.ogg')).length).toBe(1);
    expect(urls.filter((u) => u.endsWith('manifest.json')).length).toBe(1);
    expect(urls.some((u) => u.endsWith('ko.ogg'))).toBe(false);
  });

  it('plays a decoded clip on the voice bus and caches it', async () => {
    const fetchFn = vi.fn((url: string) =>
      Promise.resolve(url.endsWith('manifest.json') ? new Response(JSON.stringify({ announcer: { go: { file: 'go.ogg', ms: 500 } } })) : new Response(new ArrayBuffer(8))),
    );
    const ctx = new FakeAudioContext();
    let t = 0;
    const e = createAudioEngine({ createContext: () => ctx as unknown as AudioContext, doc: null, voices: LINES, fetchFn, now: () => t });
    e.init();
    e.unlock();
    await settle();
    e.announce('go');
    await settle();
    expect(ctx.count('buffer')).toBe(1);
    expect(e.state().cachedClips).toBe(1);
    t += 1000;
    e.announce('go');
    await settle();
    expect(ctx.count('buffer')).toBe(2);
    expect(fetchFn.mock.calls.filter((c) => String(c[0]).endsWith('go.ogg')).length).toBe(1);
  });

  it('a manifest that 404s leaves subtitles working', async () => {
    const fetchFn = vi.fn(() => Promise.reject(new Error('offline')));
    const e = createAudioEngine({ createContext: null, doc: null, voices: VOICES, fetchFn });
    e.init();
    await Promise.resolve();
    expect(e.announce('ko')).toBe(true);
  });
});
