/**
 * "Action Arcade" — main theme. Heroic C major with borrowed bVI/bVII chords.
 * Hook: the rising 5-5-1-3-2 figure in bar 1 (reused by lobby and podium).
 * Form: Intro(2) | A(8) | A+harmony(8) | B(8) | A finale(8) -> loops to A. 32-bar loop = 64 s.
 */
import type { TrackDef } from '@/core/audio/types';
import { ECHO, arp, bars, bass, harmony, kit, lead, pump, rep } from './helpers';

const LEAD_A = bars(
  'G4:3 G4 C5:4 E5:6 D5:2',
  'C5:2 D5:2 E5:2 G5:6 E5:4',
  'F5:6 E5:2 D5:4 Bb4:4',
  'C5:8 .:2 F4:2 A4:2 C5:2',
  'C5:3 C5 Eb5:4 Ab5:6 G5:2',
  'F5:4 D5:4 Bb4:4 D5:4',
  'B4:2 D5:2 G5:4 F5:2 D5:2 B4:4',
  'C5:12 .:4',
);

const HARM_A = bars(
  'E4:3 E4 G4:4 C5:6 B4:2',
  'G4:2 B4:2 C5:2 E5:6 C5:4',
  'D5:6 C5:2 Bb4:4 F4:4',
  'A4:8 .:2 C4:2 F4:2 A4:2',
  'Ab4:3 Ab4 C5:4 Eb5:6 Eb5:2',
  'D5:4 Bb4:4 F4:4 Bb4:4',
  'G4:2 B4:2 D5:4 D5:2 B4:2 G4:4',
  'G4:12 .:4',
);

const BASS_A = bars(
  pump('C2'), pump('C2'), pump('A#1'), pump('F2'),
  pump('G#1'), pump('A#1'), pump('G1'),
  'C2:2 C3:2 C2:2 C3:2 E2:2 D2:2 B1:2 G1:2',
);

const BASS_A2 = bars(
  pump('C2'), 'E2:2 E3:2 E2:2 E3:2 E2:2 E3:2 E2:2 E3:2', pump('A#1'), 'A1:2 A2:2 A1:2 A2:2 F2:2 F3:2 F2:2 F3:2',
  pump('G#1'), pump('A#1'), pump('G1'),
  'C2:2 C3:2 C2:2 C3:2 E2:2 D2:2 B1:2 G1:2',
);

const ARP_A = bars('C4:16', 'C4:16', 'Bb3:16', 'F3:16', 'Ab3:16', 'Bb3:16', 'G3:16', 'C4:16');

const BEAT = 'k...s...k.k.s...';
const BEAT2 = 'k...s...k.k.s..k';
const FILL = 'k...s...s.s.tmfs';
const FILL2 = 'k.s.s.s.ssssSSSS';
const HATS = 'h.h.h.h.h.h.h.h.';
const HATS_CRASH = 'c.h.h.h.h.h.h.h.';

export const menu: TrackDef = {
  id: 'menu',
  title: 'Action Arcade (Main Theme)',
  key: 'C major',
  bpm: 120,
  volume: 0.73,
  echo: ECHO,
  instruments: {
    lead: lead({ duty: 0.25, volume: 0.3 }),
    harm: harmony({ range: [55, 90] }),
    bass: bass(),
    arp: arp({ arp: { rate: 1, mode: 'updown' } }),
    drums: kit(0.55),
    hats: kit(0.5),
  },
  patterns: {
    I: {
      lead: bars('C5:2 .:1 C5:1 C5:2 .:2 Bb4:2 .:2 C5:4', 'B4:2 .:1 B4:1 B4:2 .:2 D5:2 .:2 G4:4'),
      bass: bars(pump('C2'), pump('G1')),
      arp: bars('C4:16', 'G3:16'),
      drums: bars('k...k...k...k...', 's.s.s.s.ssssSSSS'),
      hats: bars('c...............', '................'),
    },
    A: {
      lead: LEAD_A,
      bass: BASS_A,
      arp: ARP_A,
      drums: bars(rep(BEAT, 3), FILL, rep(BEAT, 3), FILL2),
      hats: bars(HATS_CRASH, rep(HATS, 7)),
    },
    AH: {
      lead: LEAD_A,
      harm: HARM_A,
      bass: BASS_A2,
      arp: ARP_A,
      drums: bars(BEAT, BEAT2, BEAT, FILL, BEAT, BEAT2, BEAT, FILL2),
      hats: bars(HATS_CRASH, rep(HATS, 3), HATS_CRASH, rep(HATS, 3)),
    },
    B: {
      lead: bars(
        'A4:4 C5:4 F5:8',
        'G5:4 F5:2 E5:2 D5:8',
        'E5:4 G5:4 B5:8',
        'A5:6 G5:2 E5:8',
        'F5:4 A5:4 C6:8',
        'B5:4 A5:2 G5:2 D5:8',
        'C6:4 Bb5:2 Ab5:2 Eb5:8',
        'F5:2 F5:2 F5:2 F5:2 G5:2 G5:2 A5:2 B5:2',
      ),
      harm: bars(
        '.:8 C5:2 A4:2 F4:2 A4:2',
        '.:8 B4:2 G4:2 D4:2 G4:2',
        '.:8 G4:2 B4:2 E5:2 B4:2',
        '.:8 C5:2 A4:2 E4:2 A4:2',
        '.:8 F5:2 C5:2 A4:2 C5:2',
        '.:8 G4:2 B4:2 D5:2 G5:2',
        '.:8 Ab4:2 C5:2 Eb5:2 C5:2',
        'D5:2 D5:2 D5:2 D5:2 D5:2 D5:2 F5:2 G5:2',
      ),
      bass: bars(
        'F2:3 F2:3 F2:2 F3:2 F2:2 C3:2 F2:2',
        'G2:3 G2:3 G2:2 G3:2 G2:2 D3:2 G2:2',
        'E2:3 E2:3 E2:2 E3:2 E2:2 B2:2 E2:2',
        'A1:3 A1:3 A1:2 A2:2 A1:2 E2:2 A1:2',
        'F2:3 F2:3 F2:2 F3:2 F2:2 C3:2 F2:2',
        'G2:3 G2:3 G2:2 G3:2 G2:2 D3:2 G2:2',
        'Ab1:3 Ab1:3 Ab1:2 Ab2:2 Ab1:2 Eb2:2 Ab1:2',
        'Bb1:2 Bb2:2 Bb1:2 Bb2:2 G1:2 G2:2 G1:2 B1:2',
      ),
      arp: bars('F3:16', 'G3:16', 'E3m:16', 'A3m:16', 'F3:16', 'G3:16', 'Ab3:16', 'Bb3:8 G3:8'),
      drums: bars(rep('k.....k.s.......', 3), 'k.....k.s...s.s.', rep('k.....k.s.......', 3), FILL2),
      hats: bars(rep('h.o.h.o.h.o.h.o.', 7), 'h.o.h.o.c.......'),
    },
    AF: {
      lead: LEAD_A,
      harm: HARM_A,
      bass: BASS_A2,
      arp: ARP_A,
      drums: bars(BEAT2, BEAT2, BEAT2, FILL, BEAT2, BEAT2, BEAT2, FILL2),
      hats: bars(HATS_CRASH, rep('hhh.hhh.hhh.hhh.', 3), HATS_CRASH, rep('hhh.hhh.hhh.hhh.', 3)),
    },
  },
  order: ['I', 'A', 'AH', 'B', 'AF'],
  loopFrom: 1,
};
