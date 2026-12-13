import { describe, expect, it } from 'vitest';
import { compileTrack, noteToMidi, parseChord, parseOrderEntry } from '@/core/audio/notation';
import { MAX_LATE, Sequencer, loopSeconds, secPerStep, trackSeconds } from '@/core/audio/sequencer';
import type { ScheduledStep } from '@/core/audio/sequencer';
import type { TrackDef } from '@/core/audio/types';

const inst = { lead: { kind: 'tone', volume: 0.3 }, bass: { kind: 'tone', volume: 0.5 }, arp: { kind: 'arp', volume: 0.1, arp: { rate: 2, mode: 'up' } }, drums: { kind: 'drums', volume: 0.5 } } as TrackDef['instruments'];

function track(over: Partial<TrackDef> = {}): TrackDef {
  return {
    id: 't',
    title: 't',
    key: 'C',
    bpm: 120,
    instruments: inst,
    patterns: {
      I: { lead: 'C5:16' },
      A: { lead: 'C5:4 E5:4 G5:8 | A5:2 - . B5:12', drums: 'k...s...k...s... | k.k.s...k...s...' },
    },
    order: ['I', 'A'],
    loopFrom: 1,
    ...over,
  };
}

function collect(seq: Sequencer, now: number, look: number): ScheduledStep[] {
  const out: ScheduledStep[] = [];
  seq.advance(now, look, (s) => out.push(s));
  return out;
}

describe('notation', () => {
  it('parses notes and chords', () => {
    expect(noteToMidi('C4')).toBe(60);
    expect(noteToMidi('A4')).toBe(69);
    expect(noteToMidi('F#3')).toBe(54);
    expect(noteToMidi('Bb2')).toBe(46);
    expect(noteToMidi('H2')).toBeNull();
    expect(parseChord('A3m')).toEqual([57, 60, 64]);
    expect(parseChord('G37')).toEqual([55, 59, 62, 65]);
    expect(parseChord('A35')).toEqual([57, 64, 69]);
    expect(parseOrderEntry('B+2')).toEqual({ name: 'B', transpose: 2 });
    expect(parseOrderEntry('A2-12')).toEqual({ name: 'A2', transpose: -12 });
  });

  it('compiles lengths, ties, rests and loop start', () => {
    const c = compileTrack(track());
    expect(c.totalSteps).toBe(48);
    expect(c.loopStartStep).toBe(16);
    const a5 = c.events[16 + 16].find((e) => e.channel === 'lead')!;
    expect(a5.midi).toBe(81);
    expect(a5.lenSteps).toBe(3); // A5:2 plus one tie step
    expect(c.events[16 + 19].find((e) => e.channel === 'lead')).toBeUndefined(); // rest
    const drums = c.events.flat().filter((e) => e.drum);
    expect(drums.map((d) => d.drum).join('')).toBe('kskskksks');
  });

  it('transposes order entries but not drums', () => {
    const c = compileTrack(track({ order: ['A+2'], loopFrom: 0 }));
    expect(c.events[0].find((e) => e.channel === 'lead')!.midi).toBe(74);
    expect(c.events[0].find((e) => e.drum)!.drum).toBe('k');
  });

  it('expands arps at the instrument rate and keeps cycling through ties', () => {
    const c = compileTrack({ ...track(), patterns: { A: { arp: 'C4:4 -:4 .:8' } }, order: ['A'], loopFrom: 0 });
    const notes = c.events.flatMap((evs, step) => evs.map((e) => [step, e.midi]));
    expect(notes).toEqual([[0, 60], [2, 64], [4, 67], [6, 60]]);
  });

  it('records slides from the previous note', () => {
    const c = compileTrack({ ...track(), patterns: { A: { bass: 'C2:8 ^G2:8' } }, order: ['A'], loopFrom: 0 });
    expect(c.events[8][0].slideFrom).toBe(36);
  });
});

describe('sequencer', () => {
  const c = compileTrack(track());
  const sps = secPerStep(120, 4); // 0.125 s

  it('spaces steps by the tempo grid', () => {
    const seq = new Sequencer(c, 1);
    const s = collect(seq, 1, 0.5);
    expect(s.map((x) => x.absStep)).toEqual([0, 1, 2, 3]);
    s.forEach((x, i) => expect(x.time).toBeCloseTo(1 + i * sps, 9));
  });

  it('wraps to loopFrom, so the intro plays once and the loop is seamless', () => {
    const seq = new Sequencer(c, 0);
    const s = collect(seq, 0, 100 * sps);
    expect(s[47].songStep).toBe(47);
    expect(s[48].songStep).toBe(16);
    expect(s[80].songStep).toBe(16);
    // No gap or overlap across the loop point.
    expect(s[48].time - s[47].time).toBeCloseTo(sps, 9);
    expect(trackSeconds(c)).toBeCloseTo(6, 9);
    expect(loopSeconds(c)).toBeCloseTo(4, 9);
  });

  it('only schedules inside the look-ahead window and never in the past', () => {
    const seq = new Sequencer(c, 0);
    let now = 0;
    let last = -1;
    for (let i = 0; i < 400; i++) {
      // Irregular timer ticks like a real browser.
      now += 0.01 + ((i * 7) % 5) * 0.01;
      for (const s of collect(seq, now, 0.15)) {
        expect(s.time).toBeGreaterThanOrEqual(now);
        expect(s.time).toBeLessThan(now + 0.15 + c.swing * sps + 1e-9);
        expect(s.absStep).toBe(last + 1);
        last = s.absStep;
      }
    }
  });

  it('clamps slightly late steps to now and skips steps after a long stall', () => {
    const seq = new Sequencer(c, 0);
    collect(seq, 0, 0.1); // schedules steps 0 (t=0)
    const late = collect(seq, 0.13, 0.05); // step 1 was due at 0.125 -> clamped
    expect(late[0].absStep).toBe(1);
    expect(late[0].time).toBeCloseTo(0.13, 9);
    const stalled = collect(seq, 2, 0.1); // frozen tab: ~14 steps missed
    expect(stalled.length).toBeGreaterThan(0);
    for (const s of stalled) expect(s.time).toBeGreaterThanOrEqual(2);
    expect(stalled[0].absStep).toBe(16); // stays on the grid (16 * 0.125 = 2.0)
    expect(MAX_LATE).toBeLessThan(sps * 2);
  });

  it('changes tempo without a jump in time', () => {
    const seq = new Sequencer(c, 0);
    const a = collect(seq, 0, 0.5); // steps 0..3 at 0.125
    seq.setTempo(60);
    const b = collect(seq, 0.4, 2);
    expect(b[0].absStep).toBe(a[a.length - 1].absStep + 1);
    expect(b[0].time).toBeCloseTo(0.5, 9);
    expect(b[1].time - b[0].time).toBeCloseTo(0.25, 9);
    expect(b[0].secPerStep).toBeCloseTo(0.25, 9);
  });

  it('applies swing to off-beat steps only', () => {
    const sw = compileTrack(track({ swing: 0.3 }));
    const s = collect(new Sequencer(sw, 0), 0, 0.5);
    expect(s[0].time).toBeCloseTo(0, 9);
    expect(s[1].time).toBeCloseTo(sps * 1.3, 9);
    expect(s[2].time).toBeCloseTo(sps * 2, 9);
  });

  it('finishes one-shot tracks', () => {
    const j = compileTrack(track({ loop: false, order: ['I'], loopFrom: 0 }));
    const seq = new Sequencer(j, 0);
    const s = collect(seq, 0, 10);
    expect(s.length).toBe(16);
    expect(seq.finished).toBe(true);
    expect(collect(seq, 5, 10).length).toBe(0);
  });
});
