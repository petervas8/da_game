/**
 * Audio data shapes. Pure types only, so data tables (src/data/music, src/data/voices)
 * and node tests can import them without touching Web Audio.
 */

// ---------------------------------------------------------------------------
// SFX recipes (sfxr-style, rendered at runtime)
// ---------------------------------------------------------------------------

export type Wave = 'pulse' | 'square' | 'triangle' | 'saw' | 'sine' | 'noise';
export type FilterKind = 'lowpass' | 'highpass' | 'bandpass';

/** One synth voice of a sound. Times are seconds, frequencies Hz. */
export interface SfxLayer {
  wave: Wave;
  /**
   * Start frequency. For `noise` this is the sample-and-hold rate: high (20000+) is white
   * hiss, low (1000-4000) is a darker, crunchier rumble.
   */
  freq: number;
  /** Slide target. The slide is exponential and lasts `slideTime` (default: whole layer). */
  freqEnd?: number;
  slideTime?: number;
  /** Pulse width for `pulse` (0.05..0.5). Ignored by other waves. */
  duty?: number;
  /** Layer level, 0..1 (default 1). */
  volume?: number;
  /** Envelope: linear attack, optional hold, exponential decay. */
  attack?: number;
  hold?: number;
  decay: number;
  /** Extra level right after the attack that falls back during `hold` (0..1). Adds "snap". */
  punch?: number;
  /** Pitch wobble: rate in Hz, depth in semitones. */
  vibrato?: { rate: number; depth: number };
  /** Pitch jumps in semitones relative to `freq`, one every `step` seconds (coin, power-up). */
  arp?: { semis: number[]; step: number };
  filter?: { type: FilterKind; freq: number; freqEnd?: number; q?: number };
  /** Start offset inside the sound. */
  delay?: number;
  /** Retrigger the layer: `count` total hits, `gain` multiplies the level per hit. */
  repeat?: { count: number; interval: number; gain?: number };
  pan?: number;
}

export interface SfxDef {
  layers: SfxLayer[];
  /** Overall level (default 1). */
  volume?: number;
  /** Random pitch spread in semitones (+/-) per play, so repeated sounds do not machine-gun. */
  pitchRand?: number;
  /** The same id fired again within this window is dropped (default 30 ms). */
  throttleMs?: number;
  /** Max simultaneous instances of this id; the oldest is stolen (default 4). */
  maxInstances?: number;
}

// ---------------------------------------------------------------------------
// Music tracks (see src/data/music/README.md for the notation)
// ---------------------------------------------------------------------------

export type ToneWave = 'pulse' | 'square' | 'triangle' | 'saw' | 'sine';

export interface InstrumentDef {
  /** tone = melody/bass notes, arp = chord symbols played as arpeggio or block chord, drums = kit letters. */
  kind: 'tone' | 'arp' | 'drums';
  wave?: ToneWave;
  duty?: number;
  /** Channel level 0..1. */
  volume: number;
  /** Piecewise-linear ADSR. a/d/r in seconds, s is the sustain level 0..1. */
  env?: { a: number; d: number; s: number; r: number };
  /** Part of the note length that is held before release (0..1, default 0.9). */
  gate?: number;
  /** Delayed vibrato: Hz, semitones, seconds before it starts. */
  vibrato?: { rate: number; depth: number; delay: number };
  /** Glide time in seconds for notes written with a `^` prefix (default 0.06). */
  slide?: number;
  pan?: number;
  /** Echo send 0..1 (uses the track's echo settings). */
  echo?: number;
  /** Adds a second oscillator detuned by this many cents (fatter sound). */
  detune?: number;
  /** Shifts every note of the channel by whole octaves (handy for doubling a line). */
  octave?: number;
  /** Arp channels: steps per arp note, order, and octave span. */
  arp?: { rate: number; mode: 'up' | 'down' | 'updown' | 'chord'; octaves?: 1 | 2 };
  /** Allowed MIDI range, checked by the validator (defaults depend on kind). */
  range?: [number, number];
}

/** One block of music: channel name -> notation string. Missing channels are silent. */
export type PatternDef = Record<string, string>;

export interface TrackDef {
  id: string;
  title: string;
  /** For docs and the debug page, e.g. "C major". */
  key: string;
  bpm: number;
  /** Grid resolution (default 4 = sixteenth notes). */
  stepsPerBeat?: number;
  /** Default 4. */
  beatsPerBar?: number;
  /** Delay of every off-beat step, as a fraction of a step (0..0.5). */
  swing?: number;
  /** false for jingles (play once). Default true. */
  loop?: boolean;
  /** Overall trim (default 1). Used to balance loudness between tracks. */
  volume?: number;
  echo?: { beats: number; feedback: number; wet: number };
  instruments: Record<string, InstrumentDef>;
  patterns: Record<string, PatternDef>;
  /** Pattern names in play order. `"A+2"` plays A two semitones up, `"B-12"` an octave down. */
  order: string[];
  /** Order index the loop returns to (default 0), so an intro plays once. */
  loopFrom?: number;
}

// ---------------------------------------------------------------------------
// Compiled music (output of notation.compileTrack)
// ---------------------------------------------------------------------------

export interface NoteEvent {
  channel: string;
  /** MIDI note number, or -1 for drum hits. */
  midi: number;
  drum?: string;
  lenSteps: number;
  vel: number;
  slideFrom?: number;
}

export interface CompiledTrack {
  def: TrackDef;
  id: string;
  bpm: number;
  stepsPerBeat: number;
  stepsPerBar: number;
  swing: number;
  loop: boolean;
  totalSteps: number;
  loopStartStep: number;
  /** events[step] = notes that start on that step. */
  events: NoteEvent[][];
}

// ---------------------------------------------------------------------------
// Voices
// ---------------------------------------------------------------------------

export interface VoiceManifestEntry {
  file: string;
  ms: number;
}
/** characterId -> lineId -> clip info. Only lines with a real file are listed. */
export type VoiceManifest = Record<string, Record<string, VoiceManifestEntry>>;

export interface SubtitleLine {
  /** Character id or 'announcer'. The UI maps it to a display name. */
  speaker: string;
  text: string;
  playerIndex?: number;
  ms: number;
}
