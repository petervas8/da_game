/**
 * "Conga Catastrophe" — Chaos Crew. Latin party in A minor: tumbao bass with anticipations,
 * montuno arpeggio, two-voice "horn" line, congas, cowbell, clave. B is a major-key chant,
 * C a percussion break with horn hits. 32 bars at 124 BPM = 61.9 s.
 */
import type { TrackDef } from '@/core/audio/types';
import { arp, bars, bass, harmony, kit, lead, rep } from './helpers';

const HORN_A = bars(
  'E5:2 .:1 E5:1 .:2 E5:2 D5:2 C5:2 B4:2 A4:2',
  'F5:2 .:1 F5:1 .:2 F5:2 E5:2 D5:2 C5:2 A4:2',
  'D5:2 .:1 D5:1 .:2 D5:2 G5:4 F5:2 D5:2',
  'E5:4 C5:2 G4:2 C5:4 .:4',
  'A5:2 .:1 A5:1 .:2 A5:2 G5:2 F5:2 E5:2 C5:2',
  'D5:2 .:1 D5:1 .:2 F5:2 A5:4 G5:2 F5:2',
  'E5:2 G#5:2 B5:2 D6:2 C6:2 B5:2 G#5:2 E5:2',
  'A5:4 E5:2 C5:2 A4:4 .:4',
);

const HORN2_A = bars(
  'C5:2 .:1 C5:1 .:2 C5:2 B4:2 A4:2 G4:2 E4:2',
  'D5:2 .:1 D5:1 .:2 D5:2 C5:2 A4:2 A4:2 F4:2',
  'B4:2 .:1 B4:1 .:2 B4:2 D5:4 D5:2 B4:2',
  'C5:4 G4:2 E4:2 G4:4 .:4',
  'F5:2 .:1 F5:1 .:2 F5:2 E5:2 C5:2 C5:2 A4:2',
  'A4:2 .:1 A4:1 .:2 D5:2 F5:4 E5:2 D5:2',
  'B4:2 E5:2 G#5:2 B5:2 A5:2 G#5:2 E5:2 B4:2',
  'E5:4 C5:2 A4:2 E4:4 .:4',
);

/** Tumbao: root, fifth on "2-and", next chord's root anticipated on beat 4. */
const tumbao = (r: string, f: string, next: string) => `${r}:3 .:3 ${f}:2 .:4 ${next}:4`;

const BASS_A = bars(
  tumbao('A2', 'E2', 'D2'), tumbao('D2', 'A2', 'G2'), tumbao('G2', 'D2', 'C2'), tumbao('C2', 'G2', 'F2'),
  tumbao('F2', 'C2', 'D2'), tumbao('D2', 'A2', 'E2'), tumbao('E2', 'B2', 'A2'), 'A2:3 .:3 E2:2 .:2 G#2:2 A2:4',
);

const MONTUNO_A = bars('A4m:16', 'D4m:16', 'G4:16', 'C5:16', 'F4:16', 'D4m:16', 'E47:16', 'A4m:16');

const KICK = 'k.....k.k.....k.';
const CONGA = 'n..b.bn.n..b.bnn';
const BELL = 'w...w.w.w...w.w.';
const CLAVE = 'x..x..x...x.x...';
const SHAKE = 'z.zzz.zzz.zzz.zz';

export const chaos: TrackDef = {
  id: 'chaos',
  title: 'Conga Catastrophe',
  key: 'A minor',
  bpm: 124,
  volume: 0.8,
  echo: { beats: 0.75, feedback: 0.22, wet: 0.2 },
  instruments: {
    horn: lead({ duty: 0.5, volume: 0.24, gate: 0.8, env: { a: 0.006, d: 0.08, s: 0.7, r: 0.05 }, vibrato: { rate: 5.5, depth: 0.12, delay: 0.25 } }),
    horn2: harmony({ duty: 0.25, volume: 0.20, gate: 0.8, pan: 0.25, range: [52, 90] }),
    bass: bass({ volume: 0.33, gate: 0.8 }),
    montuno: arp({ volume: 0.1, duty: 0.25, gate: 0.55, arp: { rate: 2, mode: 'updown' }, pan: -0.25 }),
    drums: kit(0.5),
    congas: kit(0.5),
    bell: kit(0.42),
    clave: kit(0.4),
    shaker: kit(0.32),
  },
  patterns: {
    A: {
      horn: HORN_A,
      horn2: HORN2_A,
      bass: BASS_A,
      montuno: MONTUNO_A,
      drums: bars(rep(KICK, 7), 'k.....k.k.p.p.pp'),
      congas: rep(CONGA, 8),
      bell: rep(BELL, 8),
      clave: rep(CLAVE, 8),
      shaker: rep(SHAKE, 8),
    },
    B: {
      horn: bars(
        'G5:4 E5:2 G5:2 .:2 E5:2 G5:4',
        'A5:4 F5:2 A5:2 .:2 F5:2 A5:4',
        'B5:4 G5:2 B5:2 .:2 G5:2 D6:4',
        'C6:6 B5:2 G5:4 E5:4',
        'A5:4 C6:2 A5:2 .:2 F5:2 A5:4',
        'B5:4 D6:2 B5:2 .:2 G5:2 B5:4',
        'G#5:2 B5:2 D6:2 B5:2 G#5:2 E5:2 D5:2 B4:2',
        'E5:4 .:2 E5:2 E5:2 .:2 E5:4',
      ),
      horn2: bars(
        'E5:4 C5:2 E5:2 .:2 C5:2 E5:4',
        'F5:4 C5:2 F5:2 .:2 C5:2 F5:4',
        'G5:4 D5:2 G5:2 .:2 D5:2 B5:4',
        'G5:6 G5:2 E5:4 C5:4',
        'F5:4 A5:2 F5:2 .:2 C5:2 F5:4',
        'G5:4 B5:2 G5:2 .:2 D5:2 G5:4',
        'E5:2 G#5:2 B5:2 G#5:2 E5:2 B4:2 B4:2 G#4:2',
        'B4:4 .:2 B4:2 B4:2 .:2 B4:4',
      ),
      bass: bars(
        tumbao('C2', 'G2', 'F2'), tumbao('F2', 'C3', 'G2'), tumbao('G2', 'D3', 'C3'), tumbao('C3', 'G2', 'F2'),
        tumbao('F2', 'C3', 'G2'), tumbao('G2', 'D3', 'E2'), tumbao('E2', 'B2', 'E2'), 'E2:3 .:3 B2:2 .:2 G#2:2 A2:4',
      ),
      montuno: bars('C5:16', 'F4:16', 'G4:16', 'C5:16', 'F4:16', 'G4:16', 'E47:16', 'E47:16'),
      drums: bars(rep('k...p.k.k...p.k.', 7), 'k...p.k.p.p.pppp'),
      congas: rep('n..b.bn.n.bb.bnn', 8),
      bell: rep('w.w.w.w.w.w.w.w.', 8),
      clave: rep(CLAVE, 8),
      shaker: rep(SHAKE, 8),
    },
    A2: {
      horn: HORN_A,
      horn2: HORN2_A,
      bass: BASS_A,
      montuno: MONTUNO_A,
      drums: bars(rep('k.....k.k...p.k.', 7), 'k.....k.k.p.p.pp'),
      congas: rep(CONGA, 8),
      bell: rep('w.w.w.w.w.w.w.w.', 8),
      clave: rep(CLAVE, 8),
      shaker: rep(SHAKE, 8),
    },
    C: {
      horn: bars(
        '.:16', '.:16', '.:16', '.:16',
        'A5:2 .:6 A5:2 .:6',
        'A5:2 .:6 A5:2 .:6',
        'G#5:2 .:2 G#5:2 .:2 B5:2 .:2 D6:2 .:2',
        'E6:2 .:2 E6:2 .:2 E6:4 .:4',
      ),
      horn2: bars(
        '.:16', '.:16', '.:16', '.:16',
        'E5:2 .:6 E5:2 .:6',
        'F5:2 .:6 F5:2 .:6',
        'E5:2 .:2 E5:2 .:2 G#5:2 .:2 B5:2 .:2',
        'B5:2 .:2 B5:2 .:2 B5:4 .:4',
      ),
      bass: bars(
        tumbao('A2', 'E2', 'D2'), tumbao('D2', 'A2', 'E2'), tumbao('E2', 'B2', 'A2'), tumbao('A2', 'E2', 'A2'),
        tumbao('A2', 'E2', 'D2'), tumbao('D2', 'A2', 'E2'), tumbao('E2', 'B2', 'E2'), 'E2:3 .:3 B2:2 .:2 G#2:2 A2:4',
      ),
      montuno: bars('A4m:16', 'D4m:16', 'E47:16', 'A4m:16', 'A4m:16', 'D4m:16', 'E47:16', 'E47:16'),
      drums: bars(rep('k.......k.......', 6), 'k.....k.k.....k.', 'k.....k.k.p.p.pp'),
      congas: bars('n..b.bn.n..b.bnn', 'bbnbn.bnbbnnb.nN', 'n..b.bn.n..b.bnn', 'bbnbn.bnbbnnb.nN', 'n.bbn.bbn.bbnnbb', 'n.bbn.bbn.bbnnbb', 'bnbnbnbnbnbnbnbn', 'BNBN............'),
      bell: bars(rep('................', 4), rep(BELL, 4)),
      clave: rep(CLAVE, 8),
      shaker: bars(rep(SHAKE, 6), 'e.e.e.e.eeeeEEEE', 'c...............'),
    },
  },
  order: ['A', 'B', 'A2', 'C'],
};
