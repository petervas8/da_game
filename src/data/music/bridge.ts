/**
 * "Full Court Press" — Bridge Brawl. Bright A major sports-arcade drive with a chant-like
 * B section and a half-time build (C). 32 bars at 140 BPM = 54.9 s.
 */
import type { TrackDef } from '@/core/audio/types';
import { arp, bars, bass, drive, harmony, kit, lead, rep } from './helpers';

const LEAD_A = bars(
  'E5:2 E5:2 A5:2 E5:2 C#6:4 B5:2 A5:2',
  'B5:4 G#5:2 E5:2 B4:4 E5:4',
  'C#5:2 C#5:2 F#5:2 C#5:2 A5:4 G#5:2 F#5:2',
  'F#5:4 E5:2 D5:2 A4:8',
  'E5:2 E5:2 A5:2 E5:2 C#6:4 D6:2 E6:2',
  'D6:4 B5:2 G#5:2 E5:4 G#5:4',
  'A5:2 F#5:2 D5:2 F#5:2 A5:2 B5:2 C#6:2 D6:2',
  'E5:2 F#5:2 G#5:2 B5:2 E6:4 .:4',
);

const HARM_A = bars(
  'C#5:2 C#5:2 E5:2 C#5:2 A5:4 G#5:2 E5:2',
  'G#5:4 E5:2 B4:2 G#4:4 B4:4',
  'A4:2 A4:2 C#5:2 A4:2 F#5:4 E5:2 C#5:2',
  'D5:4 C#5:2 A4:2 F#4:8',
  'C#5:2 C#5:2 E5:2 C#5:2 A5:4 B5:2 C#6:2',
  'B5:4 G#5:2 E5:2 B4:4 E5:4',
  'F#5:2 D5:2 A4:2 D5:2 F#5:2 G#5:2 A5:2 B5:2',
  'B4:2 D5:2 E5:2 G#5:2 B5:4 .:4',
);

const BASS_A = bars(drive('A2'), drive('E2'), drive('F#2'), drive('D2'), drive('A2'), drive('E2'), drive('D2'), drive('E2'));
const ARP_A = bars('A35:16', 'E35:16', 'F#35:16', 'D35:16', 'A35:16', 'E35:16', 'D35:16', 'E35:16');

const ROCK = 'k...S...k.k.S...';
const ROCK_FILL = 'k...S...k.S.tmff';
const HATS = 'h.h.h.h.h.h.h.h.';

export const bridge: TrackDef = {
  id: 'bridge',
  title: 'Full Court Press',
  key: 'A major',
  bpm: 140,
  volume: 0.71,
  echo: { beats: 0.75, feedback: 0.25, wet: 0.22 },
  instruments: {
    lead: lead({ duty: 0.25, volume: 0.3 }),
    harm: harmony({ duty: 0.25, volume: 0.26, range: [52, 90] }),
    bass: bass({ volume: 0.31, gate: 0.7 }),
    arp: arp({ volume: 0.1, duty: 0.25 }),
    drums: kit(0.56),
    hats: kit(0.45),
  },
  patterns: {
    A: {
      lead: LEAD_A,
      bass: BASS_A,
      arp: ARP_A,
      drums: bars(rep(ROCK, 3), ROCK_FILL, rep(ROCK, 3), 'k...S...S.S.SSSS'),
      hats: bars('c.h.h.h.h.h.h.h.', rep(HATS, 3), 'c.h.h.h.h.h.h.h.', rep(HATS, 3)),
    },
    B: {
      lead: bars(
        'F#5:3 F#5:3 F#5:2 E5:2 D5:2 E5:4',
        'G#5:3 G#5:3 G#5:2 F#5:2 E5:2 B4:4',
        'E5:3 E5:3 E5:2 G#5:2 C#6:2 B5:4',
        'A5:4 G#5:2 F#5:2 C#5:8',
        'A5:3 A5:3 A5:2 B5:2 A5:2 F#5:4',
        'G#5:3 G#5:3 G#5:2 A5:2 B5:2 E5:4',
        'D5:2 F#5:2 B5:4 A5:2 F#5:2 D5:4',
        'E5:2 G#5:2 B5:2 D6:2 E6:8',
      ),
      bass: bars(
        'D2:3 D2:3 D2:2 D3:2 D2:2 A2:2 D2:2',
        'E2:3 E2:3 E2:2 E3:2 E2:2 B2:2 E2:2',
        'C#2:3 C#2:3 C#2:2 C#3:2 C#2:2 G#2:2 C#2:2',
        'F#2:3 F#2:3 F#2:2 F#3:2 F#2:2 C#3:2 F#2:2',
        'D2:3 D2:3 D2:2 D3:2 D2:2 A2:2 D2:2',
        'E2:3 E2:3 E2:2 E3:2 E2:2 B2:2 E2:2',
        'B1:3 B1:3 B1:2 B2:2 B1:2 F#2:2 B1:2',
        drive('E2'),
      ),
      arp: bars('D4:16', 'E4:16', 'C#4m:16', 'F#3m:16', 'D4:16', 'E4:16', 'B3m:16', 'E47:16'),
      drums: bars(rep('k.k.S..kk.k.S...', 7), 'k.k.S..kS.S.SSSS'),
      hats: bars('c.o.h.o.h.o.h.o.', rep('h.o.h.o.h.o.h.o.', 7)),
    },
    A2: {
      lead: LEAD_A,
      harm: HARM_A,
      bass: BASS_A,
      arp: ARP_A,
      drums: bars(rep(ROCK, 3), ROCK_FILL, rep(ROCK, 3), 'k...S...S.S.SSSS'),
      hats: bars('c.h.h.h.h.h.h.h.', rep('hhh.hhh.hhh.hhh.', 3), 'c.h.h.h.h.h.h.h.', rep('hhh.hhh.hhh.hhh.', 3)),
    },
    C: {
      lead: bars(
        'C#6:8 B5:4 A5:4',
        'A5:8 F#5:8',
        'E5:8 C#5:4 E5:4',
        'G#5:8 B5:8',
        'C#6:8 E6:4 C#6:4',
        'D6:8 C#6:4 A5:4',
        'B5:16',
        'E5:2 E5:2 E5:2 E5:2 G#5:2 G#5:2 B5:2 B5:2',
      ),
      bass: bars(
        'F#2:8 F#2:8', 'D2:8 D2:8', 'A2:8 A2:8', 'E2:8 E2:8',
        drive('F#2'), drive('D2'), drive('E2'), 'E2:1 E2:1 E2:1 E2:1 E2:1 E2:1 E2:1 E2:1 E2:2 E2:2 E2:2 E2:2',
      ),
      arp: bars('F#4m:16', 'D4:16', 'A4:16', 'E4:16', 'F#4m:16', 'D4:16', 'E4:16', 'E47:16'),
      drums: bars(rep('k.......S.......', 4), rep('k...S...k...S...', 2), 'k.k.S.k.k.k.S.k.', 'S.S.S.S.SSSSSSSS'),
      hats: bars(rep('h...h...h...h...', 4), rep(HATS, 3), 'hhhhhhhhhhhhhhhh'),
    },
  },
  order: ['A', 'B', 'A2', 'C'],
};
