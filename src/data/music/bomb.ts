/**
 * "Short Fuse March" — Bomb Squad. A tiptoeing G minor march (A), a cheeky Bb major
 * strut (B), the march with a fife on top (A2) and a ticking chromatic "which wire?" section (C).
 * Light textures so it can loop for minutes. 32 bars at 112 BPM = 68.6 s.
 *
 * `bomb_hurry` reuses the same patterns: 140 BPM, a tone higher, extra ticking and busier hats.
 */
import type { PatternDef, TrackDef } from '@/core/audio/types';
import { bars, bass, harmony, kit, lead, march, offbeat, rep, stabs } from './helpers';

const LEAD_A = bars(
  'D5:2 .:2 G5:2 .:2 Bb5:2 A5:2 G5:2 .:2',
  'F#5:2 .:2 A5:2 .:2 C6:2 Bb5:2 A5:2 .:2',
  'G5:2 D5:2 Bb4:2 D5:2 G5:2 A5:2 Bb5:4',
  'A5:2 .:2 F#5:2 .:2 D5:4 .:4',
  'D5:2 .:2 G5:2 .:2 Bb5:2 C6:2 D6:2 .:2',
  'Eb6:2 D6:2 C6:2 Bb5:2 G5:2 Eb5:2 C5:2 .:2',
  'D5:2 F#5:2 A5:2 C6:2 Bb5:2 A5:2 F#5:2 .:2',
  'G5:4 D5:2 Bb4:2 G4:4 .:4',
);

const BASS_A = bars(march('G2'), march('D2'), march('G2'), march('D2'), march('G2'), march('C2'), march('D2'), 'G2:2 .:2 D2:2 .:2 G1:4 .:4');
const STAB_A = bars(
  offbeat('G3m'), offbeat('D37'), offbeat('G3m'), offbeat('D37'),
  offbeat('G3m'), offbeat('C4m'), offbeat('D37'), 'G3m:2 .:14',
);

const MARCH = 'k...s..sk...s.ss';
const MARCH_FILL = 'k...s..sk.s.ssSS';

const PATTERNS: Record<string, PatternDef> = {
  A: {
    lead: LEAD_A,
    bass: BASS_A,
    stab: STAB_A,
    drums: bars(rep(MARCH, 3), MARCH_FILL, rep(MARCH, 3), 'k...s..sssssSSSS'),
    hats: rep('h.h.h.h.h.h.h.h.', 8),
  },
  B: {
    lead: bars(
      'F5:3 F5:1 F5:2 D5:2 Bb4:4 D5:4',
      'C5:3 C5:1 C5:2 F5:2 A5:4 F5:4',
      'G5:3 G5:1 G5:2 Bb5:2 D6:4 Bb5:4',
      'G5:4 F5:2 Eb5:2 Bb4:8',
      'F5:3 F5:1 F5:2 G5:2 A5:2 Bb5:2 C6:4',
      'A5:4 C6:4 F5:8',
      'G5:2 Bb5:2 Eb6:4 D6:2 C6:2 Bb5:4',
      'A5:2 .:2 F#5:2 .:2 D5:2 .:2 C5:2 A4:2',
    ),
    bass: bars(march('Bb1'), march('F2'), march('G2'), march('Eb2'), march('Bb1'), march('F2'), march('Eb2'), 'D2:2 .:2 D2:2 .:2 D2:2 .:2 F#2:2 A2:2'),
    stab: bars(
      offbeat('Bb3'), offbeat('F3'), offbeat('G3m'), offbeat('Eb4'),
      offbeat('Bb3'), offbeat('F3'), offbeat('Eb4'), offbeat('D37'),
    ),
    drums: bars(rep('k...s...k.s.s...', 7), 'k...s...s.s.ssSS'),
    hats: bars('c.h.h.h.h.h.h.h.', rep('h.h.h.h.h.h.h.h.', 7)),
  },
  A2: {
    lead: LEAD_A,
    fife: LEAD_A,
    bass: BASS_A,
    stab: STAB_A,
    drums: bars(rep(MARCH, 3), MARCH_FILL, rep(MARCH, 3), 'k...s..sssssSSSS'),
    hats: bars('c.h.h.h.h.h.h.h.', rep('h.h.h.h.h.h.h.h.', 7)),
  },
  C: {
    lead: bars(
      'G4:2 .:2 G4:2 .:2 G4:2 A4:2 Bb4:2 .:2',
      'Ab4:2 .:2 Ab4:2 .:2 Ab4:2 Bb4:2 C5:2 .:2',
      'D5:2 .:2 D5:2 .:2 D5:2 C5:2 Bb4:2 .:2',
      'Eb5:2 .:2 Eb5:2 .:2 Eb5:2 D5:2 C5:2 .:2',
      'G5:2 .:2 G5:2 .:2 G5:2 A5:2 Bb5:2 .:2',
      'Ab5:2 .:2 Ab5:2 .:2 Ab5:2 Bb5:2 C6:2 .:2',
      'D6:4 C6:4 A5:4 F#5:4',
      'D5:2 .:2 D5:2 .:2 D5:2 D5:2 D5:2 D5:2',
    ),
    bass: bars(
      'G1:2 .:6 G1:2 .:6', 'Ab1:2 .:6 Ab1:2 .:6', 'G1:2 .:6 G1:2 .:6', 'Ab1:2 .:6 Ab1:2 .:6',
      'G1:2 .:6 G1:2 .:6', 'Ab1:2 .:6 Ab1:2 .:6', 'D2:2 .:2 D2:2 .:2 D2:2 .:2 D2:2 .:2', 'D2:2 D2:2 D2:2 D2:2 D2:2 D2:2 D2:2 D2:2',
    ),
    drums: bars(rep('k.......k.......', 6), 'k...s...k...s...', 'ssssssssSSSSSSSS'),
    hats: bars(rep('x.x.x.x.x.x.x.x.', 6), 'h.h.h.h.h.h.h.h.', 'c...............'),
  },
};

const INSTRUMENTS: TrackDef['instruments'] = {
  lead: lead({ duty: 0.25, volume: 0.28, gate: 0.75, env: { a: 0.003, d: 0.08, s: 0.6, r: 0.05 } }),
  // Triangle an octave up: soft piccolo/fife colour (a pulse up there would be shrill).
  fife: harmony({ wave: 'triangle', octave: 1, volume: 0.26, gate: 0.6, echo: 0.3, vibrato: { rate: 6, depth: 0.1, delay: 0.1 }, range: [60, 102] }),
  bass: bass({ wave: 'pulse', duty: 0.5, volume: 0.20, gate: 0.7, env: { a: 0.004, d: 0.1, s: 0.6, r: 0.05 } }),
  stab: stabs({ volume: 0.065, duty: 0.25, gate: 0.45 }),
  drums: kit(0.5),
  hats: kit(0.36),
  tick: kit(0.36),
};

export const bomb: TrackDef = {
  id: 'bomb',
  title: 'Short Fuse March',
  key: 'G minor',
  bpm: 112,
  volume: 1.21,
  echo: { beats: 0.5, feedback: 0.2, wet: 0.18 },
  instruments: INSTRUMENTS,
  patterns: PATTERNS,
  order: ['A', 'B', 'A2', 'C'],
};

/** Adds a ticking lane and busier hats to every pattern. */
function hurried(src: Record<string, PatternDef>): Record<string, PatternDef> {
  const out: Record<string, PatternDef> = {};
  for (const [name, p] of Object.entries(src)) {
    const barsCount = p.lead.split('|').length;
    out[name] = {
      ...p,
      tick: rep('x...x...x...x...', barsCount),
      hats: name === 'C' ? p.hats : rep('hhh.hhh.hhh.hhh.', barsCount),
    };
  }
  return out;
}

export const bomb_hurry: TrackDef = {
  ...bomb,
  id: 'bomb_hurry',
  title: 'Short Fuse March (Hurry!)',
  key: 'A minor',
  bpm: 140,
  volume: 1.15,
  patterns: hurried(PATTERNS),
  order: ['A+2', 'B+2', 'A2+2', 'C+2'],
};
