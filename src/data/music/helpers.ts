/**
 * Small helpers that keep track files short and readable. They only build notation strings
 * and instrument presets; the notation itself is described in README.md.
 */
import type { InstrumentDef } from '@/core/audio/types';
import { noteToMidi } from '@/core/audio/notation';

/** Joins bars with the bar separator. */
export const bars = (...b: string[]): string => b.join(' | ');
/** Repeats one bar n times. */
export const rep = (bar: string, n: number): string => Array.from({ length: n }, () => bar).join(' | ');

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** Transposes a note name: nt('A2', 12) -> 'A3'. */
export function nt(note: string, semis: number): string {
  const m = noteToMidi(note);
  if (m === null) throw new Error(`bad note ${note}`);
  const v = m + semis;
  return `${NAMES[v % 12]}${Math.floor(v / 12) - 1}`;
}

// ---- bass figures (one bar of 16 steps each) -------------------------------

/** Root / octave eighth notes. */
export const pump = (r: string): string => Array.from({ length: 4 }, () => `${r}:2 ${nt(r, 12)}:2`).join(' ');
/** Driving eighths on the root with an octave pop. */
export const drive = (r: string): string => `${r}:2 ${r}:2 ${r}:2 ${r}:2 ${r}:2 ${r}:2 ${nt(r, 12)}:2 ${r}:2`;
/** Root / fifth eighths. */
export const bounce = (r: string): string => Array.from({ length: 4 }, () => `${r}:2 ${nt(r, 7)}:2`).join(' ');
/** Eighth + two sixteenths, the "galloping" rock bass. */
export const gallop = (r: string): string => Array.from({ length: 4 }, () => `${r}:2 ${r}:1 ${r}:1`).join(' ');
/** Oom-pah: root and fifth on the beats, gaps for chord stabs. */
export const oompah = (r: string): string => `${r}:2 .:2 ${nt(r, -5)}:2 .:2 ${r}:2 .:2 ${nt(r, -5)}:2 .:2`;
/** March tuba: root on 1, fifth on 3. */
export const march = (r: string): string => `${r}:2 .:6 ${nt(r, 7)}:2 .:6`;

// ---- chord figures for arp channels in 'chord' mode -------------------------

/** Off-beat stabs (ska / oom-pah "pah"). */
export const offbeat = (ch: string): string => `.:2 ${ch}:2 .:2 ${ch}:2 .:2 ${ch}:2 .:2 ${ch}:2`;
/** Funky comp. */
export const comp = (ch: string): string => `.:2 ${ch}:2 .:4 ${ch}:2 .:2 ${ch}:2 .:2`;
/** Latin push (montuno-like anticipations). */
export const push = (ch: string): string => `${ch}:2 .:1 ${ch}:1 .:2 ${ch}:2 .:2 ${ch}:2 .:1 ${ch}:1 .:2`;

// ---- instruments -----------------------------------------------------------

export const lead = (o: Partial<InstrumentDef> = {}): InstrumentDef => ({
  kind: 'tone',
  wave: 'pulse',
  duty: 0.25,
  volume: 0.3,
  env: { a: 0.004, d: 0.1, s: 0.7, r: 0.07 },
  gate: 0.92,
  vibrato: { rate: 5.5, depth: 0.15, delay: 0.2 },
  echo: 0.25,
  pan: -0.08,
  range: [52, 96],
  ...o,
});

export const harmony = (o: Partial<InstrumentDef> = {}): InstrumentDef =>
  lead({ duty: 0.25, volume: 0.22, pan: 0.22, echo: 0.2, ...o });

export const bass = (o: Partial<InstrumentDef> = {}): InstrumentDef => ({
  kind: 'tone',
  wave: 'triangle',
  volume: 0.3,
  env: { a: 0.002, d: 0.05, s: 0.85, r: 0.03 },
  gate: 0.85,
  range: [28, 64],
  ...o,
});

export const arp = (o: Partial<InstrumentDef> = {}): InstrumentDef => ({
  kind: 'arp',
  wave: 'pulse',
  duty: 0.125,
  volume: 0.13,
  env: { a: 0.002, d: 0.04, s: 0.6, r: 0.03 },
  gate: 0.75,
  arp: { rate: 1, mode: 'up' },
  pan: 0.25,
  echo: 0.15,
  range: [40, 96],
  ...o,
});

export const stabs = (o: Partial<InstrumentDef> = {}): InstrumentDef => ({
  kind: 'arp',
  wave: 'pulse',
  duty: 0.25,
  volume: 0.07,
  env: { a: 0.002, d: 0.06, s: 0.5, r: 0.04 },
  gate: 0.6,
  arp: { rate: 1, mode: 'chord' },
  pan: 0.18,
  range: [40, 90],
  ...o,
});

export const kit = (volume = 0.55, o: Partial<InstrumentDef> = {}): InstrumentDef => ({ kind: 'drums', volume, ...o });

export const ECHO = { beats: 0.75, feedback: 0.3, wet: 0.3 };
