/**
 * "Waiting Room Groove" — the main-theme hook re-harmonised as a lazy swung groove in F.
 * Form: A(8) | B(8) | A + bell double(8) | break(4). 28 bars at 104 BPM = 64.6 s.
 */
import type { TrackDef } from '@/core/audio/types';
import { bars, bass, comp, kit, lead, rep, stabs } from './helpers';

const LEAD_A = bars(
  'C5:3 C5:1 F5:4 A5:6 G5:2',
  'F5:4 .:2 D5:2 C5:4 A4:4',
  'Bb4:3 Bb4:1 D5:4 F5:6 E5:2',
  'D5:2 C5:2 Bb4:2 G4:2 C5:8',
  'C5:3 C5:1 E5:4 G5:6 F5:2',
  'F5:2 E5:2 D5:2 A4:2 C5:4 D5:4',
  'Bb4:4 D5:4 G5:4 F5:2 E5:2',
  'E5:2 D5:2 C5:2 Bb4:2 G4:4 .:4',
);

/** funk(root, third, fifth, octave, approach) */
const funk = (r: string, t: string, f: string, o: string, a: string) => `${r}:3 ${r}:1 .:2 ${r}:2 ${t}:2 ${f}:2 ${o}:2 ${a}:2`;

const BASS_A = bars(
  funk('F2', 'A2', 'C3', 'F3', 'E3'),
  funk('D2', 'F2', 'A2', 'D3', 'C#3'),
  funk('G2', 'Bb2', 'D3', 'G3', 'F3'),
  funk('C2', 'E2', 'G2', 'C3', 'E2'),
  funk('A2', 'C3', 'E3', 'A3', 'G3'),
  funk('D2', 'F2', 'A2', 'D3', 'C3'),
  funk('G2', 'Bb2', 'D3', 'G3', 'F3'),
  funk('C2', 'E2', 'G2', 'Bb2', 'E2'),
);

const COMP_A = bars(
  comp('F3maj7'), comp('D3m7'), comp('G3m7'), comp('C37'),
  comp('A3m7'), comp('D3m7'), comp('G3m7'), comp('C37'),
);

const GROOVE = 'k...x..k..k.x...';
const GROOVE_P = 'k...p..k..k.p...';
const HATS = 'h.h.h.h.h.h.h.h.';
const SHAKE = '.z.z.z.z.z.z.z.z';

export const lobby: TrackDef = {
  id: 'lobby',
  title: 'Waiting Room Groove',
  key: 'F major',
  bpm: 104,
  swing: 0.22,
  volume: 0.85,
  echo: { beats: 0.75, feedback: 0.28, wet: 0.28 },
  instruments: {
    lead: lead({ duty: 0.5, volume: 0.24, env: { a: 0.01, d: 0.15, s: 0.6, r: 0.1 }, vibrato: { rate: 5, depth: 0.18, delay: 0.25 } }),
    bell: lead({ wave: 'sine', octave: 1, volume: 0.17, gate: 0.6, env: { a: 0.002, d: 0.25, s: 0.2, r: 0.2 }, echo: 0.4, pan: 0.3, vibrato: undefined }),
    bass: bass({ volume: 0.33, gate: 0.75 }),
    comp: stabs({ volume: 0.07, duty: 0.5, gate: 0.5 }),
    drums: kit(0.5),
    hats: kit(0.38),
    perc: kit(0.4),
  },
  patterns: {
    A: {
      lead: LEAD_A,
      bass: BASS_A,
      comp: COMP_A,
      drums: bars(rep(GROOVE, 7), 'k...x..k..k.x.xx'),
      hats: rep(HATS, 8),
      perc: rep(SHAKE, 8),
    },
    B: {
      lead: bars(
        'D5:6 C5:2 A4:8',
        'E5:6 D5:2 C5:8',
        'Bb4:4 D5:4 F5:4 E5:2 D5:2',
        'C5:8 A4:4 .:4',
        'F5:6 E5:2 D5:8',
        'E5:4 G5:4 E5:4 C5:4',
        'D5:2 F5:2 Bb5:4 A5:2 G5:2 F5:4',
        'E5:4 .:2 C5:2 E5:2 G5:2 Bb5:4',
      ),
      bass: bars(
        funk('Bb1', 'D2', 'F2', 'Bb2', 'A2'),
        funk('A1', 'C2', 'E2', 'A2', 'G2'),
        funk('G1', 'Bb1', 'D2', 'G2', 'Gb2'),
        funk('F2', 'A2', 'C3', 'F3', 'E3'),
        funk('Bb1', 'D2', 'F2', 'Bb2', 'A2'),
        funk('A1', 'C2', 'E2', 'A2', 'G2'),
        funk('G1', 'Bb1', 'D2', 'G2', 'F2'),
        funk('C2', 'E2', 'G2', 'Bb2', 'B1'),
      ),
      comp: bars(
        comp('Bb3maj7'), comp('A3m7'), comp('G3m7'), comp('F3maj7'),
        comp('Bb3maj7'), comp('A3m7'), comp('G3m7'), comp('C37'),
      ),
      drums: bars(rep(GROOVE_P, 7), 'k...p..k..k.pppp'),
      hats: rep('h.o.h.o.h.o.h.o.', 8),
      perc: rep(SHAKE, 8),
    },
    A2: {
      lead: LEAD_A,
      bell: LEAD_A,
      bass: BASS_A,
      comp: COMP_A,
      drums: bars(rep(GROOVE, 7), 'k...x..k..k.x.xx'),
      hats: bars('c.h.h.h.h.h.h.h.', rep(HATS, 7)),
      perc: rep(SHAKE, 8),
    },
    BRK: {
      lead: bars('.:16', '.:16', '.:16', '.:12 A4:2 Bb4:2'),
      bass: bars(
        funk('F2', 'A2', 'C3', 'F3', 'E3'),
        funk('D2', 'F2', 'A2', 'D3', 'C#3'),
        funk('G2', 'Bb2', 'D3', 'G3', 'F3'),
        funk('C2', 'E2', 'G2', 'C3', 'E2'),
      ),
      comp: bars(comp('F3maj7'), comp('D3m7'), comp('G3m7'), comp('C37')),
      drums: bars('k.......x.......', 'k.......x.......', 'k.......x.......', 'k.......x..x.xxx'),
      perc: rep('zzz.zzz.zzz.zzz.', 4),
    },
  },
  order: ['A', 'B', 'A2', 'BRK'],
};
