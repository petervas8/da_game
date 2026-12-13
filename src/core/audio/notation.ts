/**
 * Parser/compiler for the music notation documented in src/data/music/README.md.
 * Pure: no Web Audio, safe in node tests.
 */
import type { CompiledTrack, InstrumentDef, NoteEvent, TrackDef } from './types';

const LETTER: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "C4" -> 60, "F#3" -> 54, "Bb2" -> 46. Returns null when the text is not a note. */
export function noteToMidi(name: string): number | null {
  const m = /^([A-G])(#|b)?(\d)$/.exec(name);
  if (!m) return null;
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return (Number(m[3]) + 1) * 12 + LETTER[m[1]] + acc;
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Chord qualities, as semitones above the root. */
export const CHORDS: Record<string, number[]> = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  '5': [0, 7, 12],
  '7': [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  maj7: [0, 4, 7, 11],
  '6': [0, 4, 7, 9],
  m6: [0, 3, 7, 9],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  add9: [0, 4, 7, 14],
  m9: [0, 3, 7, 10, 14],
};

/** "A3m7" -> MIDI notes of the chord, or null. Octave is a single digit. */
export function parseChord(sym: string): number[] | null {
  const m = /^([A-G](?:#|b)?)(\d)([a-z0-9]*)$/.exec(sym);
  if (!m) return null;
  const root = noteToMidi(m[1] + m[2]);
  const q = CHORDS[m[3]];
  if (root === null || !q) return null;
  return q.map((s) => root + s);
}

export interface Token {
  kind: 'note' | 'chord' | 'tie' | 'rest';
  len: number;
  midi?: number;
  chord?: number[];
  slide?: boolean;
  vel: number;
  text: string;
}

export const ACCENT = 1.3;
export const SOFT = 0.6;

/** Splits a channel string into bars (by "|") and tokens. Throws with a readable message. */
export function tokenize(src: string, kind: InstrumentDef['kind']): { bars: Token[][] } {
  const bars: Token[][] = [];
  for (const barText of src.split('|')) {
    const bar: Token[] = [];
    const trimmed = barText.trim();
    if (kind === 'drums') {
      for (const ch of trimmed.replace(/\s+/g, '')) {
        if (ch === '.') bar.push({ kind: 'rest', len: 1, vel: 1, text: ch });
        else {
          const lower = ch.toLowerCase();
          bar.push({ kind: 'note', len: 1, vel: ch !== lower ? ACCENT : 1, text: lower });
        }
      }
    } else if (trimmed.length) {
      for (const raw of trimmed.split(/\s+/)) bar.push(parseToken(raw, kind));
    }
    bars.push(bar);
  }
  return { bars };
}

function parseToken(raw: string, kind: InstrumentDef['kind']): Token {
  let s = raw;
  let slide = false;
  let vel = 1;
  let len = 1;
  if (s.startsWith('^')) {
    slide = true;
    s = s.slice(1);
  }
  const colon = s.indexOf(':');
  if (colon >= 0) {
    let lenText = s.slice(colon + 1);
    s = s.slice(0, colon);
    const tail = /[!_]$/.exec(lenText);
    if (tail) {
      vel = tail[0] === '!' ? ACCENT : SOFT;
      lenText = lenText.slice(0, -1);
    }
    len = Number(lenText);
    if (!Number.isInteger(len) || len < 1) throw new Error(`bad length in "${raw}"`);
  }
  if (s.endsWith('!')) {
    vel = ACCENT;
    s = s.slice(0, -1);
  } else if (s.endsWith('_')) {
    vel = SOFT;
    s = s.slice(0, -1);
  }
  if (s === '-') return { kind: 'tie', len, vel, text: raw };
  if (s === '.') return { kind: 'rest', len, vel, text: raw };
  if (kind === 'arp') {
    const chord = parseChord(s);
    if (!chord) throw new Error(`bad chord "${raw}"`);
    return { kind: 'chord', len, chord, vel, slide, text: raw };
  }
  const midi = noteToMidi(s);
  if (midi === null) throw new Error(`bad note "${raw}"`);
  return { kind: 'note', len, midi, vel, slide, text: raw };
}

export function tokensLength(tokens: Token[]): number {
  let n = 0;
  for (const t of tokens) n += t.len;
  return n;
}

/** "B+2" -> { name: 'B', transpose: 2 }. */
export function parseOrderEntry(entry: string): { name: string; transpose: number } {
  const m = /^(.*?)([+-]\d+)?$/.exec(entry.trim())!;
  return { name: m[1], transpose: m[2] ? Number(m[2]) : 0 };
}

export function stepsPerBarOf(def: TrackDef): number {
  return (def.stepsPerBeat ?? 4) * (def.beatsPerBar ?? 4);
}

/** Length of a pattern in steps (longest channel). */
export function patternSteps(def: TrackDef, name: string): number {
  const pat = def.patterns[name];
  let max = 0;
  for (const ch of Object.keys(pat)) {
    const inst = def.instruments[ch];
    if (!inst) continue;
    const { bars } = tokenize(pat[ch], inst.kind);
    let n = 0;
    for (const b of bars) n += tokensLength(b);
    max = Math.max(max, n);
  }
  return max;
}

/** Compiles a track definition to per-step note events. Throws on notation errors. */
export function compileTrack(def: TrackDef): CompiledTrack {
  const stepsPerBeat = def.stepsPerBeat ?? 4;
  const stepsPerBar = stepsPerBarOf(def);
  const events: NoteEvent[][] = [];
  const lastMidi: Record<string, number | undefined> = {};
  let cursor = 0;
  let loopStartStep = 0;
  const loopFrom = def.loopFrom ?? 0;

  def.order.forEach((entry, orderIndex) => {
    if (orderIndex === loopFrom) loopStartStep = cursor;
    const { name, transpose } = parseOrderEntry(entry);
    const pat = def.patterns[name];
    if (!pat) throw new Error(`${def.id}: unknown pattern "${name}"`);
    const len = patternSteps(def, name);
    for (let s = 0; s < len; s++) events[cursor + s] ??= [];

    for (const ch of Object.keys(pat)) {
      const inst = def.instruments[ch];
      if (!inst) throw new Error(`${def.id}/${name}: unknown channel "${ch}"`);
      const octave = (inst.octave ?? 0) * 12;
      const { bars } = tokenize(pat[ch], inst.kind);
      let step = cursor;
      let open: NoteEvent[] = [];
      for (const bar of bars) {
        for (const tok of bar) {
          if (tok.kind === 'tie') {
            if (!open.length) throw new Error(`${def.id}/${name}/${ch}: tie "-" with no note before it`);
            for (const ev of open) ev.lenSteps += tok.len;
            if (inst.kind === 'arp') extendArp(inst, open, tok.len, step, events);
          } else if (tok.kind === 'rest') {
            open = [];
          } else if (inst.kind === 'drums') {
            const ev: NoteEvent = { channel: ch, midi: -1, drum: tok.text, lenSteps: 1, vel: tok.vel };
            events[step].push(ev);
            open = [];
          } else if (inst.kind === 'arp') {
            const notes = tok.chord!.map((n) => n + transpose + octave);
            open = emitArp(ch, inst, notes, tok.len, tok.vel, step, events);
          } else {
            const midi = tok.midi! + transpose + octave;
            const ev: NoteEvent = { channel: ch, midi, lenSteps: tok.len, vel: tok.vel };
            if (tok.slide && lastMidi[ch] !== undefined) ev.slideFrom = lastMidi[ch];
            events[step].push(ev);
            lastMidi[ch] = midi;
            open = [ev];
          }
          step += tok.len;
        }
      }
    }
    cursor += len;
  });

  return {
    def,
    id: def.id,
    bpm: def.bpm,
    stepsPerBeat,
    stepsPerBar,
    swing: def.swing ?? 0,
    loop: def.loop ?? true,
    totalSteps: cursor,
    loopStartStep,
    events,
  };
}

/** Arp state is carried on the event array so ties can continue the figure. */
interface ArpEvent extends NoteEvent {
  _chord?: number[];
  _idx?: number;
  _vel?: number;
  _endStep?: number;
}

function arpSequence(inst: InstrumentDef, notes: number[]): number[] {
  const oct = inst.arp?.octaves ?? 1;
  let seq = [...notes];
  if (oct === 2) seq = seq.concat(notes.map((n) => n + 12));
  const mode = inst.arp?.mode ?? 'up';
  if (mode === 'down') seq.reverse();
  if (mode === 'updown' && seq.length > 2) seq = seq.concat(seq.slice(1, -1).reverse());
  return seq;
}

function emitArp(
  ch: string,
  inst: InstrumentDef,
  notes: number[],
  len: number,
  vel: number,
  start: number,
  events: NoteEvent[][],
): NoteEvent[] {
  if ((inst.arp?.mode ?? 'up') === 'chord') {
    return notes.map((midi) => {
      const ev: NoteEvent = { channel: ch, midi, lenSteps: len, vel };
      events[start].push(ev);
      return ev;
    });
  }
  const seq = arpSequence(inst, notes);
  const rate = inst.arp?.rate ?? 1;
  let last: ArpEvent | null = null;
  let idx = 0;
  for (let s = 0; s < len; s += rate) {
    const ev: ArpEvent = { channel: ch, midi: seq[idx % seq.length], lenSteps: Math.min(rate, len - s), vel };
    events[start + s].push(ev);
    idx++;
    last = ev;
  }
  // Remember where the figure stopped so a tie keeps cycling instead of holding one note.
  const marker: ArpEvent = last ?? { channel: ch, midi: notes[0], lenSteps: 0, vel };
  marker._chord = seq;
  marker._idx = idx;
  marker._vel = vel;
  marker._endStep = start + len;
  return [marker];
}

function extendArp(inst: InstrumentDef, open: NoteEvent[], len: number, step: number, events: NoteEvent[][]): void {
  if ((inst.arp?.mode ?? 'up') === 'chord') return; // block chords just sustain (handled by lenSteps)
  const marker = open[0] as ArpEvent;
  if (!marker._chord) return;
  // Undo the generic lenSteps extension: arp notes keep their own length.
  marker.lenSteps -= len;
  const rate = inst.arp?.rate ?? 1;
  let idx = marker._idx ?? 0;
  let last: ArpEvent = marker;
  for (let s = 0; s < len; s += rate) {
    const ev: ArpEvent = {
      channel: marker.channel,
      midi: marker._chord[idx % marker._chord.length],
      lenSteps: Math.min(rate, len - s),
      vel: marker._vel ?? 1,
    };
    events[step + s].push(ev);
    idx++;
    last = ev;
  }
  last._chord = marker._chord;
  last._idx = idx;
  last._vel = marker._vel;
  open[0] = last;
}
