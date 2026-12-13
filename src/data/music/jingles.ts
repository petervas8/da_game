/**
 * Short one-shot stings, played with `audio.jingle(id)` (loop: false, 1-8 s).
 */
import type { TrackDef } from '@/core/audio/types';
import { arp, bars, bass, harmony, kit, lead } from './helpers';

const common = {
  lead: lead({ duty: 0.25, volume: 0.32 }),
  harm: harmony({ volume: 0.23, range: [52, 92] as [number, number] }),
  bass: bass(),
  arp: arp({ volume: 0.1 }),
  drums: kit(0.55),
  hats: kit(0.45),
};

/** Match start: rising C major run to a held high C. ~3.4 s */
export const jingle_start: TrackDef = {
  id: 'jingle_start',
  title: 'Jingle: Start',
  key: 'C major',
  bpm: 140,
  loop: false,
  volume: 0.84,
  echo: { beats: 0.5, feedback: 0.25, wet: 0.25 },
  instruments: common,
  patterns: {
    J: {
      lead: bars('C5:2 E5:2 G5:2 C6:2 E6:2 .:2 D6:2 E6:2', 'C6:8 .:8'),
      harm: bars('G4:2 C5:2 E5:2 G5:2 C6:2 .:2 B5:2 C6:2', 'G5:8 .:8'),
      bass: bars('C2:2 C3:2 C2:2 C3:2 G1:2 G2:2 G1:2 G2:2', 'C2:8 .:8'),
      arp: bars('C4:8 G3:8', 'C4:8 .:8'),
      drums: bars('k...k...k.s.ssss', 'K...............'),
      hats: bars('h.h.h.h.h.h.h.h.', 'c...............'),
    },
  },
  order: ['J'],
};

/** Round start/end: quick two-chord "ta-da". ~2 s */
export const jingle_round: TrackDef = {
  id: 'jingle_round',
  title: 'Jingle: Round',
  key: 'G major',
  bpm: 132,
  loop: false,
  volume: 0.8,
  echo: { beats: 0.5, feedback: 0.25, wet: 0.25 },
  instruments: common,
  patterns: {
    J: {
      lead: 'D5:2 .:1 D5:1 G5:2 .:2 B5:8',
      harm: 'B4:2 .:1 B4:1 D5:2 .:2 G5:8',
      bass: 'D2:2 .:1 D2:1 G2:2 .:2 G1:8',
      arp: 'D4:4 G4:12',
      drums: 'k..kk...K.......',
      hats: '........c.......',
    },
  },
  order: ['J'],
};

/** Winner: bright original fanfare ending on a held tonic with a cymbal. ~4 s */
export const jingle_win: TrackDef = {
  id: 'jingle_win',
  title: 'Jingle: Win',
  key: 'C major',
  bpm: 130,
  loop: false,
  volume: 0.8,
  echo: { beats: 0.75, feedback: 0.3, wet: 0.3 },
  instruments: common,
  patterns: {
    J: {
      lead: bars('E5:2 G5:2 C6:4 B5:2 C6:2 D6:4', 'E6:12 .:4'),
      harm: bars('C5:2 E5:2 G5:4 G5:2 G5:2 B5:4', 'C6:12 .:4'),
      bass: bars('C2:2 C3:2 C2:2 C3:2 G1:2 G2:2 G1:2 G2:2', 'C2:12 .:4'),
      arp: bars('C4:8 G3:8', 'C4:16'),
      drums: bars('k...s...k.s.ssss', 'K...............'),
      hats: bars('c.h.h.h.h.h.h.h.', 'c...............'),
    },
  },
  order: ['J'],
};

/** Loser: wobbly chromatic "womp" descent, comic not cruel. ~4.8 s */
export const jingle_lose: TrackDef = {
  id: 'jingle_lose',
  title: 'Jingle: Lose',
  key: 'G minor',
  bpm: 100,
  loop: false,
  volume: 1.03,
  instruments: {
    lead: lead({ duty: 0.5, volume: 0.28, gate: 0.85, vibrato: { rate: 5, depth: 0.35, delay: 0.12 } }),
    bass: bass(),
    drums: kit(0.45),
  },
  patterns: {
    J: {
      lead: bars('Bb4:3 .:1 A4:3 .:1 Ab4:8', 'G4:12 .:4'),
      bass: bars('Bb2:3 .:1 A2:3 .:1 Ab2:8', 'G2:12 .:4'),
      drums: bars('................', 'x...............'),
    },
  },
  order: ['J'],
};
