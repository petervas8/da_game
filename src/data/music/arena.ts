/**
 * "Main Event" — Action Arena. Hard-driving E minor: galloping bass, low pulse "guitar" riff,
 * heroic minor lead, a G major lift (B) and a half-time breakdown with soaring lead (C).
 * Intro(2) then a 32-bar loop at 150 BPM = 51.2 s.
 */
import type { TrackDef } from '@/core/audio/types';
import { arp, bars, bass, gallop, kit, lead, rep } from './helpers';

const RIFF = 'E3:2 E3:1 E3:1 G3:2 E3:1 E3:1 A3:2 E3:1 E3:1 G3:2 F#3:2';
const RIFF_C = 'C3:2 C3:1 C3:1 E3:2 C3:1 C3:1 G3:2 C3:1 C3:1 E3:2 D3:2';
const RIFF_D = 'D3:2 D3:1 D3:1 F#3:2 D3:1 D3:1 A3:2 D3:1 D3:1 F#3:2 E3:2';
const RIFF_B = 'B2:2 B2:1 B2:1 D#3:2 B2:1 B2:1 F#3:2 B2:1 B2:1 A3:2 F#3:2';

const LEAD_A = bars(
  'B4:4 E5:4 G5:6 F#5:2',
  'E5:2 D5:2 E5:2 F#5:2 G5:4 A5:2 B5:2',
  'C6:6 B5:2 G5:4 E5:4',
  'D5:2 E5:2 F#5:2 A5:2 D6:6 C6:2',
  'B5:4 G5:4 E5:6 G5:2',
  'F#5:2 E5:2 D5:2 E5:2 B4:8',
  'C5:2 E5:2 G5:2 C6:2 B5:2 G5:2 E5:2 G5:2',
  'F#5:4 B5:4 D#6:8',
);

const BASS_A = bars(gallop('E2'), gallop('E2'), gallop('C2'), gallop('D2'), gallop('E2'), gallop('E2'), gallop('C2'), gallop('B1'));
const RIFF_A = bars(RIFF, RIFF, RIFF_C, RIFF_D, RIFF, RIFF, RIFF_C, RIFF_B);

const DRIVE = 'k..kS..kk..kS...';
const DRIVE_FILL = 'k..kS..kS.S.tmff';
const HATS = 'h.h.h.h.h.h.h.h.';

export const arena: TrackDef = {
  id: 'arena',
  title: 'Main Event',
  key: 'E minor',
  bpm: 150,
  volume: 0.68,
  echo: { beats: 0.75, feedback: 0.28, wet: 0.22 },
  instruments: {
    lead: lead({ duty: 0.25, volume: 0.3, detune: 10, vibrato: { rate: 6, depth: 0.2, delay: 0.18 } }),
    riff: lead({ duty: 0.5, volume: 0.13, gate: 0.7, vibrato: undefined, echo: 0, pan: 0.2, range: [40, 70], env: { a: 0.002, d: 0.06, s: 0.7, r: 0.03 } }),
    bass: bass({ volume: 0.31, gate: 0.75 }),
    arp: arp({ volume: 0.12, arp: { rate: 1, mode: 'up', octaves: 2 } }),
    drums: kit(0.58),
    hats: kit(0.45),
  },
  patterns: {
    I: {
      riff: bars(RIFF, RIFF),
      bass: bars('E2:16', gallop('E2')),
      drums: bars('k...k...k...k...', 'k.k.k.k.SSSSSSSS'),
      hats: bars('h.h.h.h.h.h.h.h.', 'h.h.h.h.c.......'),
    },
    A: {
      lead: LEAD_A,
      riff: RIFF_A,
      bass: BASS_A,
      drums: bars(rep(DRIVE, 3), DRIVE_FILL, rep(DRIVE, 3), 'k..kS..kSSSSSSSS'),
      hats: bars('c.h.h.h.h.h.h.h.', rep(HATS, 3), 'c.h.h.h.h.h.h.h.', rep(HATS, 3)),
    },
    B: {
      lead: bars(
        'G5:2 G5:2 G5:2 A5:2 B5:4 D6:4',
        'A5:2 A5:2 A5:2 B5:2 C6:2 B5:2 A5:4',
        'B5:2 B5:2 B5:2 C6:2 D6:4 E6:4',
        'E6:4 D6:2 C6:2 G5:8',
        'G5:2 G5:2 G5:2 A5:2 B5:4 G5:4',
        'F#5:2 F#5:2 F#5:2 G5:2 A5:4 D5:4',
        'E5:2 G5:2 C6:2 E6:2 D6:2 C6:2 G5:4',
        'F#5:4 A5:4 B5:4 D#6:4',
      ),
      bass: bars(gallop('G2'), gallop('D2'), gallop('E2'), gallop('C2'), gallop('G2'), gallop('D2'), gallop('C2'), 'D2:2 D2:1 D2:1 D2:2 D2:1 D2:1 B1:2 B1:1 B1:1 B1:2 B1:1 B1:1'),
      arp: bars('G4:16', 'D4:16', 'E4m:16', 'C4:16', 'G4:16', 'D4:16', 'C4:16', 'D4:8 B3:8'),
      drums: bars(rep('k.k.S.k.k.k.S.k.', 7), 'k.k.S.k.SSSSSSSS'),
      hats: bars('c.o.h.o.h.o.h.o.', rep('h.o.h.o.h.o.h.o.', 3), 'c.o.h.o.h.o.h.o.', rep('h.o.h.o.h.o.h.o.', 3)),
    },
    A2: {
      lead: LEAD_A,
      riff: RIFF_A,
      bass: BASS_A,
      arp: bars('E4m:16', 'E4m:16', 'C4:16', 'D4:16', 'E4m:16', 'E4m:16', 'C4:16', 'B3:16'),
      drums: bars(rep(DRIVE, 3), DRIVE_FILL, rep(DRIVE, 3), 'k..kS..kSSSSSSSS'),
      hats: bars('c.h.h.h.h.h.h.h.', rep('hhhhhhhhhhhhhhhh', 3), 'c.h.h.h.h.h.h.h.', rep('hhhhhhhhhhhhhhhh', 3)),
    },
    C: {
      lead: bars('E6:8 C6:8', 'B5:16', 'A5:8 C6:8', 'B5:8 G5:8', 'G5:8 C6:8', 'D6:8 A5:8', 'B5:16', 'D#6:2 .:2 D#6:2 .:2 F#6:2 .:2 F#6:2 .:2'),
      riff: bars(
        'A2:2 A2:1 A2:1 C3:2 A2:1 A2:1 E3:2 A2:1 A2:1 C3:2 B2:2', RIFF,
        'A2:2 A2:1 A2:1 C3:2 A2:1 A2:1 E3:2 A2:1 A2:1 C3:2 B2:2', RIFF,
        RIFF_C, RIFF_D, RIFF_B, RIFF_B,
      ),
      bass: bars('A1:16', 'E2:16', 'A1:16', 'E2:16', 'C2:16', 'D2:16', gallop('B1'), gallop('B1')),
      arp: bars('A3m:16', 'E4m:16', 'A3m:16', 'E4m:16', 'C4:16', 'D4:16', 'B3:16', 'B3:16'),
      drums: bars(rep('k.......S.......', 6), 'k...S...k...S...', 's.s.s.s.ssssSSSS'),
      hats: bars(rep(HATS, 6), 'hhhhhhhhhhhhhhhh', 'hhhhhhhhc.......'),
    },
  },
  order: ['I', 'A', 'B', 'A2', 'C'],
  loopFrom: 1,
};
