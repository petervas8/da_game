/**
 * "Boss Swagger" — second Action Arena theme. Cocky D dorian funk-rock with sliding bass,
 * a brighter F major lift (B), and an arp-led breakdown (C). Different key and mood from
 * `arena` (E minor gallop). 32 bars at 136 BPM = 56.5 s.
 */
import type { TrackDef } from '@/core/audio/types';
import { arp, bars, bass, kit, lead, rep } from './helpers';

/** Funk bar: root, octave pop, b7 and fifth, slide back into the root. */
const slap = (r: string, o: string, s: string, f: string) => `${r}:3 ${r}:1 .:2 ${o}:2 .:2 ${s}:2 ${f}:2 ^${r}:2`;

const BASS_A = bars(
  slap('D2', 'D3', 'C3', 'A2'), slap('D2', 'D3', 'C3', 'A2'),
  slap('G2', 'G3', 'F3', 'D3'), slap('G2', 'G3', 'F3', 'D3'),
  slap('D2', 'D3', 'C3', 'A2'), slap('D2', 'D3', 'C3', 'A2'),
  slap('Bb1', 'Bb2', 'A2', 'F2'), 'A1:3 A1:1 .:2 A2:2 .:2 G2:2 E2:2 C#2:2',
);

const LEAD_A = bars(
  'A5:2 C6:2 .:2 A5:2 G5:2 F5:2 D5:4',
  '.:4 F5:2 G5:2 A5:2 .:2 ^C6:4',
  'B5:2 D6:2 .:2 B5:2 A5:2 G5:2 F5:4',
  '.:4 G5:2 A5:2 B5:2 .:2 ^D6:4',
  'A5:2 C6:2 .:2 A5:2 G5:2 F5:2 D5:4',
  'E5:2 F5:2 E5:2 D5:2 C5:2 D5:2 A4:4',
  'D5:2 F5:2 A5:2 D6:2 C6:2 A5:2 F5:4',
  'E5:2 G5:2 C#6:2 E6:2 C#6:4 .:4',
);

const ARP_A = bars('D4m7:16', 'D4m7:16', 'G37:16', 'G37:16', 'D4m7:16', 'D4m7:16', 'Bb3maj7:16', 'A37:16');

const FUNK = 'k..k..S..kk...S.';
const FUNK_FILL = 'k..k..S..kS.S.SS';
const HATS = 'h.h.h.o.h.h.h.o.';

export const arena_alt: TrackDef = {
  id: 'arena_alt',
  title: 'Boss Swagger',
  key: 'D dorian',
  bpm: 136,
  volume: 0.98,
  echo: { beats: 0.75, feedback: 0.3, wet: 0.25 },
  instruments: {
    lead: lead({ wave: 'square', volume: 0.24, slide: 0.08, vibrato: { rate: 6.5, depth: 0.25, delay: 0.15 } }),
    bass: bass({ wave: 'saw', volume: 0.17, gate: 0.8, slide: 0.07, env: { a: 0.003, d: 0.12, s: 0.55, r: 0.04 } }),
    sub: bass({ volume: 0.22, gate: 0.8, slide: 0.07 }),
    arp: arp({ volume: 0.1, duty: 0.25, arp: { rate: 1, mode: 'up' } }),
    drums: kit(0.56),
    hats: kit(0.42),
  },
  patterns: {
    A: {
      lead: LEAD_A,
      bass: BASS_A,
      sub: BASS_A,
      drums: bars(rep(FUNK, 3), FUNK_FILL, rep(FUNK, 3), 'k..k..S.S.S.SSSS'),
      hats: bars('c.h.h.o.h.h.h.o.', rep(HATS, 7)),
    },
    B: {
      lead: bars(
        'A5:3 A5:3 C6:2 .:2 A5:2 G5:2 F5:2',
        'G5:3 G5:3 E5:2 .:2 C5:2 D5:2 E5:2',
        'F5:3 F5:3 Bb5:2 .:2 A5:2 G5:2 F5:2',
        'D5:4 F5:4 E5:4 G5:4',
        'A5:3 A5:3 C6:2 .:2 D6:2 C6:2 A5:2',
        'G5:3 G5:3 C6:2 .:2 E6:2 D6:2 C6:2',
        'D6:4 Bb5:4 F5:4 D5:4',
        'C#6:2 .:2 C#6:2 .:2 E6:2 .:2 A5:4',
      ),
      bass: bars(
        slap('F2', 'F3', 'E3', 'C3'), slap('C2', 'C3', 'Bb2', 'G2'), slap('G2', 'G3', 'F3', 'D3'),
        'Bb1:3 Bb1:1 .:2 Bb2:2 C2:3 C2:1 .:2 C3:2',
        slap('F2', 'F3', 'E3', 'C3'), slap('C2', 'C3', 'Bb2', 'G2'), slap('Bb1', 'Bb2', 'A2', 'F2'),
        'A1:3 A1:1 .:2 A2:2 .:2 G2:2 E2:2 C#2:2',
      ),
      arp: bars('F4maj7:16', 'C4:16', 'G3m7:16', 'Bb3:8 C4:8', 'F4maj7:16', 'C4:16', 'Bb3:16', 'A37:16'),
      drums: bars(rep('k...S..kk...S.k.', 7), 'k...S..kS.S.SSSS'),
      hats: bars('c.h.h.h.h.h.h.h.', rep('hhhhhhhhhhhhhhhh', 7)),
    },
    A2: {
      lead: LEAD_A,
      bass: BASS_A,
      sub: BASS_A,
      arp: ARP_A,
      drums: bars(rep(FUNK, 3), FUNK_FILL, rep(FUNK, 3), 'k..k..S.S.S.SSSS'),
      hats: bars('c.h.h.o.h.h.h.o.', rep(HATS, 7)),
    },
    C: {
      lead: bars('.:16', '.:12 D6:2 C6:2', '.:16', '.:12 B5:2 A5:2', 'D6:8 C6:8', 'A5:8 F5:8', 'D6:8 F6:8', 'E6:4 C#6:4 A5:4 E5:4'),
      bass: BASS_A,
      arp: ARP_A,
      drums: bars(rep('k.......S.......', 4), rep(FUNK, 3), 's.s.s.s.ssssSSSS'),
      hats: bars(rep('h.h.h.h.h.h.h.h.', 4), rep(HATS, 3), 'hhhhhhhhc.......'),
    },
  },
  order: ['A', 'B', 'A2', 'C'],
};
