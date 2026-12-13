/**
 * "Tiptoe Chase" — Maze Mayhem. Sneaky E minor tiptoe (A), bouncy G major chase (B),
 * doubled A, and a Phrygian "sneak" break that builds back up (C).
 * 32 bars at 132 BPM = 58.2 s.
 */
import type { TrackDef } from '@/core/audio/types';
import { arp, bars, bass, bounce, harmony, kit, lead, rep } from './helpers';

const LEAD_A = bars(
  'B4:1 .:1 E5:1 .:1 G5:2 F#5:1 .:1 E5:2 .:2 B4:2 .:2',
  'C5:1 .:1 B4:1 .:1 A#4:1 .:1 B4:1 .:5 E4:2 .:2',
  'E5:1 .:1 G5:1 .:1 C6:2 B5:1 .:1 G5:2 .:2 E5:2 .:2',
  'D#5:2 F#5:2 A5:2 F#5:2 D#5:2 B4:2 .:4',
  'B4:1 .:1 E5:1 .:1 G5:2 F#5:1 .:1 E5:2 .:2 B4:2 .:2',
  'C5:1 .:1 B4:1 .:1 C5:1 .:1 D5:1 .:1 E5:2 G5:2 E5:2 D5:2',
  'C5:2 E5:2 A5:4 G5:2 F#5:2 E5:4',
  'F#5:2 .:2 D#5:2 .:2 B4:4 .:4',
);

const sneak = (r: string, o: string, a: string, b: string) => `${r}:2 .:2 ${o}:2 .:2 ${a}:2 .:2 ${b}:2 .:2`;

const BASS_A = bars(
  'E2:2 .:2 E3:2 .:2 D3:2 .:2 B2:2 A#2:2',
  'E2:2 .:2 E3:2 .:2 D3:2 .:2 B2:2 G2:2',
  'C2:2 .:2 C3:2 .:2 B2:2 .:2 G2:2 E2:2',
  'B1:2 .:2 B2:2 .:2 A2:2 .:2 F#2:2 D#2:2',
  'E2:2 .:2 E3:2 .:2 D3:2 .:2 B2:2 A#2:2',
  'E2:2 .:2 E3:2 .:2 D3:2 .:2 B2:2 G2:2',
  sneak('A1', 'A2', 'G2', 'E2'),
  'B1:2 .:2 B2:2 .:2 A2:2 .:2 F#2:2 D#2:2',
);

const ARP_A = bars('E4m:16', 'E4m:16', 'C4:16', 'B37:16', 'E4m:16', 'E4m:16', 'A3m:16', 'B37:16');

const DR_A = 'k...s..k..k.s...';
const DR_A_FILL = 'k...s..ks.s.tmff';
const HATS_A = 'h.hhh.hhh.hhh.hh';

export const maze: TrackDef = {
  id: 'maze',
  title: 'Tiptoe Chase',
  key: 'E minor',
  bpm: 132,
  volume: 0.93,
  echo: { beats: 0.5, feedback: 0.25, wet: 0.25 },
  instruments: {
    lead: lead({ duty: 0.25, volume: 0.3, gate: 0.7, env: { a: 0.002, d: 0.08, s: 0.55, r: 0.05 }, vibrato: { rate: 6, depth: 0.12, delay: 0.25 } }),
    dbl: harmony({ duty: 0.5, octave: -1, volume: 0.26, gate: 0.6, range: [48, 84] }),
    bass: bass({ gate: 0.55, volume: 0.31 }),
    arp: arp({ volume: 0.12, arp: { rate: 2, mode: 'updown' }, gate: 0.5 }),
    drums: kit(0.52),
    hats: kit(0.42),
  },
  patterns: {
    A: {
      lead: LEAD_A,
      bass: BASS_A,
      drums: bars(rep(DR_A, 3), DR_A_FILL, rep(DR_A, 3), 'k...s..ks.s.ssSS'),
      hats: bars('c.hhh.hhh.hhh.hh', rep(HATS_A, 7)),
    },
    B: {
      lead: bars(
        'G5:2 D5:2 B4:2 D5:2 G5:2 A5:2 B5:4',
        'A5:2 F#5:2 D5:2 F#5:2 A5:4 .:4',
        'G5:2 E5:2 B4:2 E5:2 G5:2 A5:2 B5:4',
        'C6:4 B5:2 A5:2 G5:4 E5:4',
        'D5:2 G5:2 B5:2 G5:2 D5:2 G5:2 B5:4',
        'A5:2 B5:2 A5:2 F#5:2 D5:4 .:4',
        'E5:2 G5:2 C6:2 G5:2 E5:2 C5:2 E5:2 G5:2',
        'F#5:4 D#5:4 B4:4 .:4',
      ),
      bass: bars(bounce('G2'), bounce('D2'), bounce('E2'), bounce('C2'), bounce('G2'), bounce('D2'), bounce('C2'), bounce('B1')),
      arp: bars('G4:16', 'D4:16', 'E4m:16', 'C4:16', 'G4:16', 'D4:16', 'C4:16', 'B37:16'),
      drums: bars(rep('k.k.s..kk.k.s...', 7), 'k.k.s..ks.s.SSSS'),
      hats: bars('c.o.h.o.h.o.h.o.', rep('h.o.h.o.h.o.h.o.', 7)),
    },
    A2: {
      lead: LEAD_A,
      dbl: LEAD_A,
      bass: BASS_A,
      arp: ARP_A,
      drums: bars(rep(DR_A, 3), DR_A_FILL, rep(DR_A, 3), 'k...s..ks.s.ssSS'),
      hats: bars('c.hhh.hhh.hhh.hh', rep(HATS_A, 7)),
    },
    C: {
      lead: bars(
        'E4:1 .:3 G4:1 .:3 B4:1 .:3 G4:1 .:3',
        'F4:1 .:3 A4:1 .:3 C5:1 .:3 A4:1 .:3',
        'E4:1 .:3 G4:1 .:3 B4:1 .:3 G4:1 .:3',
        'F4:1 .:3 A4:1 .:3 C5:1 .:3 A4:1 .:3',
        'E5:1 .:1 E5:1 .:1 G5:1 .:1 B5:1 .:1 E6:1 .:7',
        'F5:1 .:1 F5:1 .:1 A5:1 .:1 C6:1 .:1 F6:1 .:7',
        'B4:2 D#5:2 F#5:2 A5:2 B5:2 A5:2 F#5:2 D#5:2',
        'B5:8 .:8',
      ),
      bass: bars(
        'E2:1 .:7 E2:1 .:7', 'F2:1 .:7 F2:1 .:7', 'E2:1 .:7 E2:1 .:7', 'F2:1 .:7 F2:1 .:7',
        'E2:1 .:7 E2:1 .:7', 'F2:1 .:7 F2:1 .:7',
        'B1:2 .:2 B1:2 .:2 B1:2 .:2 B1:2 .:2', 'B1:2 B1:2 B1:2 B1:2 B1:2 B1:2 B1:2 B1:2',
      ),
      arp: bars('.:16', '.:16', '.:16', '.:16', 'E4m:16', 'F4:16', 'B37:16', 'B37:16'),
      drums: bars(rep('x...x...x...x...', 6), 'k...s...k...s...', 's.s.s.s.ssssSSSS'),
      hats: bars(rep('..h...h...h...h.', 6), 'h.h.h.h.h.h.h.h.', 'hhhhhhhhhhhhhhhh'),
    },
  },
  order: ['A', 'B', 'A2', 'C'],
};
