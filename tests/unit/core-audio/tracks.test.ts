import { describe, expect, it } from 'vitest';
import { JINGLES, TRACKS } from '@/data/music';
import { compileTrack } from '@/core/audio/notation';
import { renderTrack, stats } from '@/core/audio/pcmSynth';
import { loopSeconds, trackSeconds } from '@/core/audio/sequencer';
import { validateTrack } from '@/core/audio/validate';

const REQUIRED_TRACKS = ['menu', 'lobby', 'maze', 'bridge', 'trigger', 'chaos', 'bomb', 'bomb_hurry', 'arena', 'arena_alt', 'results', 'podium'];
const REQUIRED_JINGLES = ['jingle_win', 'jingle_lose', 'jingle_round', 'jingle_start'];

/** Track-level loudness target used to set each track's `volume` trim. */
const LOOP_TARGET_DB = -16;
const JINGLE_TARGET_DB = -15;
const TOLERANCE_DB = 2.5;
const SR = 22050;

describe('track registry', () => {
  it('has every required track and jingle', () => {
    for (const id of REQUIRED_TRACKS) expect(TRACKS[id], id).toBeDefined();
    for (const id of REQUIRED_JINGLES) expect(JINGLES[id], id).toBeDefined();
  });

  it('keys match ids', () => {
    for (const [k, def] of Object.entries({ ...TRACKS, ...JINGLES })) expect(def.id).toBe(k);
  });

  it('loops are 40-90 s and have an A and a B section (>= 2 distinct patterns)', () => {
    for (const def of Object.values(TRACKS)) {
      const c = compileTrack(def);
      expect(def.loop ?? true).toBe(true);
      expect(loopSeconds(c), def.id).toBeGreaterThanOrEqual(40);
      expect(loopSeconds(c), def.id).toBeLessThanOrEqual(90);
      const looped = new Set(def.order.slice(def.loopFrom ?? 0).map((e) => e.replace(/[+-]\d+$/, '')));
      expect(looped.size, def.id).toBeGreaterThanOrEqual(2);
    }
  });

  it('jingles are one-shots of 1-8 s', () => {
    for (const def of Object.values(JINGLES)) {
      expect(def.loop).toBe(false);
      const s = trackSeconds(compileTrack(def));
      expect(s).toBeGreaterThanOrEqual(1);
      expect(s).toBeLessThanOrEqual(8);
    }
  });

  it('bomb_hurry is faster and higher than bomb', () => {
    expect(TRACKS.bomb_hurry.bpm).toBeGreaterThan(TRACKS.bomb.bpm);
    const low = compileTrack(TRACKS.bomb).events.flat().filter((e) => e.channel === 'lead');
    const high = compileTrack(TRACKS.bomb_hurry).events.flat().filter((e) => e.channel === 'lead');
    expect(high[0].midi).toBeGreaterThan(low[0].midi);
  });

  it('arena_alt is in a different key from arena', () => {
    expect(TRACKS.arena_alt.key).not.toBe(TRACKS.arena.key);
  });
});

describe('track data validates', () => {
  for (const def of [...Object.values(TRACKS), ...Object.values(JINGLES)]) {
    it(def.id, () => {
      expect(validateTrack(def)).toEqual([]);
    });
  }

  it('the validator catches a bar with the wrong length', () => {
    const bad = { ...TRACKS.menu, patterns: { ...TRACKS.menu.patterns, A: { ...TRACKS.menu.patterns.A, lead: 'C5:3 | C5:16' } } };
    expect(validateTrack(bad).join('\n')).toMatch(/bar 1 has 3 steps/);
  });

  it('the validator catches notes out of range and unknown drums', () => {
    const bad = { ...TRACKS.menu, patterns: { ...TRACKS.menu.patterns, I: { lead: 'C8:16 | C5:16', drums: 'q...............|................' } } };
    const errs = validateTrack(bad).join('\n');
    expect(errs).toMatch(/bad note|unknown drum/);
  });
});

describe('offline render (pure maths)', () => {
  const results: { id: string; rmsDb: number; peak: number }[] = [];

  for (const def of [...Object.values(TRACKS), ...Object.values(JINGLES)]) {
    it(`${def.id} is audible, does not clip and sits near the loudness target`, () => {
      const c = compileTrack(def);
      const seconds = def.loop === false ? trackSeconds(c) : 24;
      const s = stats(renderTrack(c, seconds, SR));
      results.push({ id: def.id, rmsDb: s.rmsDb, peak: s.peak });
      expect(s.rmsDb).toBeGreaterThan(-30); // not silent
      expect(s.peak).toBeLessThan(1.4); // track level: the music bus (<= 0.6) and master limiter add headroom
      const target = def.loop === false ? JINGLE_TARGET_DB : LOOP_TARGET_DB;
      expect(Math.abs(s.rmsDb - target), `${def.id} rms ${s.rmsDb.toFixed(1)} dB`).toBeLessThan(TOLERANCE_DB);
    });
  }

  it('the loop section of every track renders without gaps at the loop point', () => {
    for (const def of Object.values(TRACKS)) {
      const c = compileTrack(def);
      const loopStart = trackSeconds(c);
      // Render across the first loop seam and check the 0.5 s after it is not silent.
      const buf = renderTrack(c, loopStart + 0.5, 8000);
      const after = stats(buf.subarray(Math.floor(loopStart * 8000)));
      expect(after.rms, def.id).toBeGreaterThan(0.01);
    }
  });
});
