/**
 * "Champions of the Arcade" — tournament podium. The main-theme hook (5-5-1-3-2) as a big
 * D major anthem: fanfare intro, anthem (A), soaring bridge with a bVI-bVII lift (B),
 * anthem with harmony and two-octave arps (A2). Intro(4) + 24-bar loop at 112 BPM = 51.4 s.
 */
import type { TrackDef } from '@/core/audio/types';
import { ECHO, arp, bars, bass, harmony, kit, lead, pump, rep } from './helpers';

const LEAD_A = bars(
  'A4:3 A4:1 D5:4 F#5:6 E5:2',
  'D5:2 E5:2 F#5:2 A5:6 F#5:4',
  'G5:6 F#5:2 E5:4 B4:4',
  'C#5:6 E5:2 A5:8',
  'D5:3 D5:1 F#5:4 B5:6 A5:2',
  'G5:4 B5:4 D6:6 C#6:2',
  'B5:4 G5:4 A5:4 C#6:4',
  'D6:12 .:4',
);

const HARM_A = bars(
  'F#4:3 F#4:1 A4:4 D5:6 C#5:2',
  'A4:2 C#5:2 D5:2 F#5:6 D5:4',
  'B4:6 D5:2 C#5:4 G4:4',
  'A4:6 C#5:2 E5:8',
  'B4:3 B4:1 D5:4 F#5:6 F#5:2',
  'D5:4 G5:4 B5:6 A5:2',
  'G5:4 E5:4 E5:4 A5:4',
  'A5:12 .:4',
);

const BASS_A = bars(pump('D2'), pump('D2'), pump('G2'), pump('A1'), pump('B1'), pump('G1'), 'E2:2 E3:2 E2:2 E3:2 A1:2 A2:2 A1:2 A2:2', 'D2:2 D3:2 D2:2 D3:2 D2:2 A1:2 B1:2 C#2:2');
const ARP_A = bars('D4:16', 'D4:16', 'G3:16', 'A3:16', 'B3m:16', 'G3:16', 'E3m7:8 A37:8', 'D4:16');

const ANTHEM = 'k...s...k.k.s...';
const ANTHEM_FILL = 'k...s...k.s.tmff';

export const podium: TrackDef = {
  id: 'podium',
  title: 'Champions of the Arcade',
  key: 'D major',
  bpm: 112,
  volume: 0.74,
  echo: { ...ECHO, wet: 0.34 },
  instruments: {
    lead: lead({ duty: 0.25, volume: 0.3, detune: 8, vibrato: { rate: 5, depth: 0.2, delay: 0.25 } }),
    harm: harmony({ volume: 0.21, range: [55, 92] }),
    bass: bass({ volume: 0.31 }),
    arp: arp({ volume: 0.09, arp: { rate: 1, mode: 'up', octaves: 2 } }),
    drums: kit(0.58),
    hats: kit(0.44),
  },
  patterns: {
    I: {
      lead: bars(
        'D5:2 .:1 D5:1 D5:2 .:2 D5:2 .:1 D5:1 D5:4',
        'D5:2 .:1 D5:1 D5:2 .:2 F5:4 Bb5:4',
        'E5:2 .:1 E5:1 E5:2 .:2 G5:4 C6:4',
        'C#6:8 A5:4 E5:4',
      ),
      bass: bars('D2:2 .:1 D2:1 D2:2 .:2 D2:2 .:1 D2:1 D2:4', 'Bb1:2 .:1 Bb1:1 Bb1:2 .:2 Bb1:8', 'C2:2 .:1 C2:1 C2:2 .:2 C2:8', 'A1:8 A1:2 A1:2 A1:2 C#2:2'),
      arp: bars('D4:16', 'Bb3:16', 'C4:16', 'A3:16'),
      drums: bars('k.....k.k.....k.', 'k.....k.k.....k.', 'k.....k.k.....k.', 'f.f.m.m.ttttSSSS'),
      hats: bars('c...............', 'c...............', 'c...............', 'c...............'),
    },
    A: {
      lead: LEAD_A,
      bass: BASS_A,
      arp: ARP_A,
      drums: bars(rep(ANTHEM, 3), ANTHEM_FILL, rep(ANTHEM, 3), 'k...s...s.s.ssSS'),
      hats: bars('c.h.h.h.h.h.h.h.', rep('h.h.h.h.h.h.h.h.', 3), 'c.h.h.h.h.h.h.h.', rep('h.h.h.h.h.h.h.h.', 3)),
    },
    B: {
      lead: bars(
        'B5:4 A5:2 G5:2 D5:8',
        'C#6:4 B5:2 A5:2 E5:8',
        'A5:4 G#5:2 F#5:2 C#5:8',
        'D5:4 F#5:4 B5:8',
        'G5:4 B5:4 E6:8',
        'E6:4 D6:2 C#6:2 A5:8',
        'F5:4 Bb5:4 G5:4 C6:4',
        'D6:4 A5:4 F#5:4 A5:4',
      ),
      harm: bars(
        'D5:4 C#5:2 B4:2 G4:8',
        'E5:4 D5:2 C#5:2 A4:8',
        'C#5:4 B4:2 A4:2 F#4:8',
        'B4:4 D5:4 F#5:8',
        'E5:4 G5:4 B5:8',
        'C#6:4 B5:2 A5:2 E5:8',
        'D5:4 F5:4 E5:4 G5:4',
        'A5:4 F#5:4 D5:4 F#5:4',
      ),
      bass: bars(
        'G2:3 G2:3 G2:2 G3:2 G2:2 D3:2 G2:2',
        'A1:3 A1:3 A1:2 A2:2 A1:2 E2:2 A1:2',
        'F#2:3 F#2:3 F#2:2 F#3:2 F#2:2 C#3:2 F#2:2',
        'B1:3 B1:3 B1:2 B2:2 B1:2 F#2:2 B1:2',
        'E2:3 E2:3 E2:2 E3:2 E2:2 B2:2 E2:2',
        'A1:3 A1:3 A1:2 A2:2 A1:2 E2:2 A1:2',
        'Bb1:2 Bb2:2 Bb1:2 Bb2:2 C2:2 C3:2 C2:2 C3:2',
        pump('D2'),
      ),
      arp: bars('G3:16', 'A3:16', 'F#3m:16', 'B3m:16', 'E4m:16', 'A3:16', 'Bb3:8 C4:8', 'D4:16'),
      drums: bars(rep('k.....k.s.......', 3), 'k.....k.s...tmff', rep('k.....k.s.......', 2), 'k.k.s.k.k.k.s.k.', 'f.f.m.m.ssssSSSS'),
      hats: bars('c.o.h.o.h.o.h.o.', rep('h.o.h.o.h.o.h.o.', 3), 'c.o.h.o.h.o.h.o.', rep('h.o.h.o.h.o.h.o.', 3)),
    },
    A2: {
      lead: LEAD_A,
      harm: HARM_A,
      bass: BASS_A,
      arp: ARP_A,
      drums: bars(rep('k...s...k.k.s..k', 3), ANTHEM_FILL, rep('k...s...k.k.s..k', 3), 'k...s...s.s.ssSS'),
      hats: bars(rep('c.h.h.h.h.h.h.h.', 2), rep('hhh.hhh.hhh.hhh.', 2), rep('c.h.h.h.h.h.h.h.', 2), rep('hhh.hhh.hhh.hhh.', 2)),
    },
  },
  order: ['I', 'A', 'B', 'A2'],
  loopFrom: 1,
};
