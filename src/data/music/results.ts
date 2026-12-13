/**
 * "Scoreboard Strut" — results screens. Upbeat Bb major fanfare (A), a bouncy answer (B),
 * fanfare with harmony (A2). 24 bars at 128 BPM = 45 s.
 */
import type { TrackDef } from '@/core/audio/types';
import { arp, bars, bass, harmony, kit, lead, pump, rep } from './helpers';

const LEAD_A = bars(
  'F5:2 F5:1 F5:1 Bb5:4 D6:6 C6:2',
  'Bb5:4 G5:4 Eb5:8',
  'F5:2 F5:1 F5:1 A5:4 C6:6 Bb5:2',
  'D6:6 C6:2 Bb5:8',
  'G5:2 G5:1 G5:1 Bb5:4 D6:6 Eb6:2',
  'G6:4 Eb6:4 Bb5:8',
  'A5:2 C6:2 F6:4 Eb6:2 C6:2 A5:4',
  'F5:2 .:2 F5:2 .:2 F5:2 G5:2 A5:2 C6:2',
);

const HARM_A = bars(
  'D5:2 D5:1 D5:1 F5:4 Bb5:6 A5:2',
  'G5:4 Eb5:4 Bb4:8',
  'C5:2 C5:1 C5:1 F5:4 A5:6 F5:2',
  'Bb5:6 A5:2 F5:8',
  'D5:2 D5:1 D5:1 G5:4 Bb5:6 Bb5:2',
  'Eb6:4 Bb5:4 G5:8',
  'F5:2 A5:2 C6:4 C6:2 A5:2 F5:4',
  'C5:2 .:2 C5:2 .:2 C5:2 Eb5:2 F5:2 A5:2',
);

const BASS_A = bars(pump('A#1'), pump('D#2'), pump('F2'), pump('A#1'), pump('G1'), pump('D#2'), pump('F2'), 'F2:2 .:2 F2:2 .:2 F2:2 G2:2 A2:2 C3:2');
const ARP_A = bars('Bb3:16', 'Eb4:16', 'F3:16', 'Bb3:16', 'G3m:16', 'Eb4:16', 'F3:16', 'F37:16');

const BEAT = 'k...s...k.k.s...';

export const results: TrackDef = {
  id: 'results',
  title: 'Scoreboard Strut',
  key: 'Bb major',
  bpm: 128,
  volume: 0.78,
  echo: { beats: 0.75, feedback: 0.3, wet: 0.28 },
  instruments: {
    lead: lead({ duty: 0.25, volume: 0.28 }),
    harm: harmony({ volume: 0.20, range: [55, 92] }),
    bass: bass(),
    arp: arp({ volume: 0.1, arp: { rate: 1, mode: 'updown' } }),
    drums: kit(0.52),
    hats: kit(0.44),
  },
  patterns: {
    A: {
      lead: LEAD_A,
      bass: BASS_A,
      arp: ARP_A,
      drums: bars(rep(BEAT, 7), 'k...s...s.s.ssSS'),
      hats: bars('c.h.h.h.h.h.h.h.', rep('h.h.h.h.h.h.h.h.', 7)),
    },
    B: {
      lead: bars(
        'G5:2 Bb5:2 .:2 G5:2 Eb5:4 .:4',
        'A5:2 C6:2 .:2 A5:2 F5:4 .:4',
        'F5:2 A5:2 .:2 F5:2 D5:4 .:4',
        'D5:2 G5:2 Bb5:2 D6:2 C6:2 Bb5:2 A5:2 G5:2',
        'G5:2 Bb5:2 .:2 Eb6:2 D6:4 C6:4',
        'A5:2 C6:2 .:2 F6:2 Eb6:4 C6:4',
        'D6:4 Bb5:4 F5:4 D5:4',
        'Eb5:2 F5:2 G5:2 A5:2 C6:4 .:4',
      ),
      bass: bars(
        'Eb2:3 Eb2:3 Eb2:2 Eb3:2 Eb2:2 Bb2:2 Eb2:2',
        'F2:3 F2:3 F2:2 F3:2 F2:2 C3:2 F2:2',
        'D2:3 D2:3 D2:2 D3:2 D2:2 A2:2 D2:2',
        'G1:3 G1:3 G1:2 G2:2 G1:2 D2:2 G1:2',
        'Eb2:3 Eb2:3 Eb2:2 Eb3:2 Eb2:2 Bb2:2 Eb2:2',
        'F2:3 F2:3 F2:2 F3:2 F2:2 C3:2 F2:2',
        pump('A#1'),
        'F2:2 F3:2 F2:2 F3:2 F2:2 G2:2 A2:2 C3:2',
      ),
      arp: bars('Eb4:16', 'F3:16', 'D3m:16', 'G3m:16', 'Eb4:16', 'F3:16', 'Bb3:16', 'F37:16'),
      drums: bars(rep('k.....k.s.......', 7), 'k.....k.s.s.ssSS'),
      hats: rep('h.o.h.o.h.o.h.o.', 8),
    },
    A2: {
      lead: LEAD_A,
      harm: HARM_A,
      bass: BASS_A,
      arp: ARP_A,
      drums: bars(rep('k...s...k.k.s..k', 7), 'k...s...s.s.ssSS'),
      hats: bars('c.h.h.h.h.h.h.h.', rep('hhh.hhh.hhh.hhh.', 3), 'c.h.h.h.h.h.h.h.', rep('hhh.hhh.hhh.hhh.', 3)),
    },
  },
  order: ['A', 'B', 'A2'],
};
