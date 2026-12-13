/**
 * "Step Right Up, Agent" — Trigger Frenzy. A fast spy riff in D minor over carnival oom-pah,
 * a calliope-style F major section, and a stop-and-shoot breakdown on the Andalusian cadence.
 * 32 bars at 160 BPM = 48 s.
 */
import type { TrackDef } from '@/core/audio/types';
import { bars, bass, harmony, kit, lead, offbeat, oompah, rep, stabs } from './helpers';

const LEAD_A = bars(
  'D5:2 E5:2 F5:2 D5:2 A5:4 G#5:2 A5:2',
  'Bb5:2 A5:2 G5:2 F5:2 E5:2 F5:2 D5:4',
  'G5:2 A5:2 Bb5:2 G5:2 D6:4 C#6:2 D6:2',
  'E6:2 D6:2 C#6:2 Bb5:2 A5:2 G5:2 E5:4',
  'D5:2 E5:2 F5:2 D5:2 A5:4 G#5:2 A5:2',
  'D6:4 C6:2 Bb5:2 F5:4 D5:4',
  'G5:2 Bb5:2 D6:2 Bb5:2 A5:2 C#6:2 E6:2 C#6:2',
  'D6:4 A5:2 F5:2 D5:4 .:4',
);

const BASS_A = bars(oompah('D3'), oompah('D3'), oompah('G2'), oompah('A2'), oompah('D3'), oompah('Bb2'), 'G2:2 .:2 D2:2 .:2 A2:2 .:2 E2:2 .:2', oompah('D3'));
const STAB_A = bars(
  offbeat('D4m'), offbeat('D4m'), offbeat('G3m'), offbeat('A37'),
  offbeat('D4m'), offbeat('Bb3'), '.:2 G3m:2 .:2 G3m:2 .:2 A37:2 .:2 A37:2', offbeat('D4m'),
);

const SPY = 'k...s...k..ks...';
const POLKA = 'k.s.k.s.k.s.k.s.';
const RIDE = 'h.hhh.hhh.hhh.hh';

export const trigger: TrackDef = {
  id: 'trigger',
  title: 'Step Right Up, Agent',
  key: 'D minor',
  bpm: 160,
  volume: 0.93,
  echo: { beats: 0.5, feedback: 0.22, wet: 0.2 },
  instruments: {
    lead: lead({ duty: 0.125, volume: 0.32, gate: 0.85, vibrato: { rate: 6.5, depth: 0.2, delay: 0.15 } }),
    twang: harmony({ duty: 0.25, octave: -1, volume: 0.18, slide: 0.04, range: [48, 84] }),
    bass: bass({ gate: 0.6, volume: 0.31 }),
    stab: stabs({ volume: 0.075, duty: 0.25, gate: 0.45 }),
    drums: kit(0.5),
    hats: kit(0.4),
  },
  patterns: {
    A: {
      lead: LEAD_A,
      bass: BASS_A,
      stab: STAB_A,
      drums: bars(rep(SPY, 3), 'k...s...k.s.tmff', rep(SPY, 3), 'k...s...s.s.ssSS'),
      hats: bars('c.hhh.hhh.hhh.hh', rep(RIDE, 7)),
    },
    B: {
      lead: bars(
        'C5:2 F5:2 A5:2 C6:2 A5:2 F5:2 C5:4',
        'Bb4:2 E5:2 G5:2 Bb5:2 G5:2 E5:2 C5:4',
        'C6:3 Bb5:1 A5:2 G5:2 F5:2 E5:2 D5:2 C5:2',
        'F5:4 A5:4 F5:4 .:4',
        'C5:2 F5:2 A5:2 C6:2 F6:4 E6:2 D6:2',
        'D6:2 C6:2 Bb5:2 F5:2 D5:4 F5:4',
        'E5:2 G5:2 C6:2 E6:2 D6:2 C6:2 Bb5:2 G5:2',
        'F5:8 C5:4 A4:4',
      ),
      bass: bars(oompah('F2'), oompah('C3'), oompah('C3'), oompah('F2'), oompah('F2'), oompah('Bb2'), oompah('C3'), oompah('F2')),
      stab: bars(
        offbeat('F4'), offbeat('C47'), offbeat('C47'), offbeat('F4'),
        offbeat('F4'), offbeat('Bb3'), offbeat('C47'), offbeat('F4'),
      ),
      drums: bars(rep(POLKA, 7), 'k.s.k.s.s.s.ssSS'),
      hats: bars('c...............', rep('................', 7)),
    },
    A2: {
      lead: LEAD_A,
      twang: LEAD_A,
      bass: BASS_A,
      stab: STAB_A,
      drums: bars(rep(SPY, 3), 'k...s...k.s.tmff', rep(SPY, 3), 'k...s...s.s.ssSS'),
      hats: bars('c.hhh.hhh.hhh.hh', rep('hhhhhhhhhhhhhhhh', 3), 'c.hhh.hhh.hhh.hh', rep('hhhhhhhhhhhhhhhh', 3)),
    },
    C: {
      lead: bars(
        'D6:2 .:2 D6:2 .:2 C6:2 A5:2 .:4',
        'C6:2 .:2 C6:2 .:2 Bb5:2 G5:2 .:4',
        'Bb5:2 .:2 Bb5:2 .:2 A5:2 F5:2 .:4',
        'A5:2 C#6:2 E6:2 C#6:2 A5:8',
        'D6:2 .:2 D6:2 .:2 C6:2 A5:2 .:4',
        'C6:2 .:2 C6:2 .:2 Bb5:2 G5:2 .:4',
        'Bb5:2 .:2 Bb5:2 .:2 A5:2 F5:2 .:4',
        'A5:2 G5:2 F5:2 E5:2 D5:2 C#5:2 A4:4',
      ),
      bass: bars(
        'D2:4 .:4 D2:2 .:6', 'C2:4 .:4 C2:2 .:6', 'Bb1:4 .:4 Bb1:2 .:6', 'A1:4 .:4 A1:2 A1:2 C#2:2 E2:2',
        'D2:4 .:4 D2:2 .:6', 'C2:4 .:4 C2:2 .:6', 'Bb1:4 .:4 Bb1:2 .:6', 'A1:2 A1:2 A1:2 A1:2 A1:2 A1:2 A1:2 A1:2',
      ),
      stab: bars('D4m:4 .:12', 'C4:4 .:12', 'Bb3:4 .:12', 'A3:4 .:12', 'D4m:4 .:12', 'C4:4 .:12', 'Bb3:4 .:12', 'A37:4 .:12'),
      drums: bars(rep('K.......s.....k.', 3), 'K.......s.s.s.s.', rep('K.......s.....k.', 3), 's.s.s.s.ssssSSSS'),
      hats: bars(rep('x.x.x.x.x.x.x.x.', 7), 'c...............'),
    },
  },
  order: ['A', 'B', 'A2', 'C'],
};
