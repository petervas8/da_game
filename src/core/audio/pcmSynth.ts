/**
 * Pure-maths offline renderer (no Web Audio). It mirrors the Web Audio synth closely enough to
 * check that tracks and sounds are not silent, do not clip and are balanced against each other.
 * Used by unit tests and by `audioDebug`. Mono output.
 */
import { DRUM_KIT } from './drumKit';
import { midiToFreq } from './notation';
import { Sequencer } from './sequencer';
import type { CompiledTrack, InstrumentDef, NoteEvent, SfxDef, SfxLayer, ToneWave, Wave } from './types';

export const DEFAULT_ENV = { a: 0.005, d: 0.08, s: 0.7, r: 0.06 };
export const DEFAULT_GATE = 0.9;
export const DEFAULT_SLIDE = 0.06;
/** Floor of the exponential SFX decay (matches exponentialRampToValueAtTime target). */
export const DECAY_FLOOR = 0.001;

export function layerLength(l: SfxLayer): number {
  return (l.attack ?? 0.002) + (l.hold ?? 0) + l.decay;
}

/** Full length of a layer including delay and repeats. */
export function layerSpan(l: SfxLayer): number {
  const reps = l.repeat ? (l.repeat.count - 1) * l.repeat.interval : 0;
  return (l.delay ?? 0) + reps + layerLength(l);
}

export function sfxDuration(def: SfxDef): number {
  let max = 0;
  for (const l of def.layers) max = Math.max(max, layerSpan(l));
  return max;
}

/** Linear Q used by our recipes -> Web Audio Q (dB for low/high-pass, linear for band-pass). */
export function defaultQ(type: string): number {
  return type === 'bandpass' ? 1 : Math.SQRT1_2;
}

/** Deterministic noise so renders are repeatable in tests. */
function makeNoise(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
  };
}

/**
 * Built-in square/saw are normalised by Web Audio so their band-limited edges (Gibbs overshoot)
 * peak at 1; EDGE_PEAK mirrors the resulting level so loudness numbers match the browser.
 */
export const EDGE_PEAK = 0.9;

function osc(wave: Wave | ToneWave, phase: number, duty: number): number {
  const p = phase - Math.floor(phase);
  switch (wave) {
    case 'sine':
      return Math.sin(2 * Math.PI * p);
    case 'triangle':
      return 1 - 4 * Math.abs(p - 0.5);
    case 'saw':
      return (2 * p - 1) * EDGE_PEAK;
    case 'square':
      return (p < 0.5 ? 1 : -1) * EDGE_PEAK;
    case 'pulse': {
      // Pulse waves are built without normalisation (webSynth.pulseWave): +-1 minus DC.
      const d = Math.min(0.95, Math.max(0.05, duty));
      return (p < d ? 1 : -1) - (2 * d - 1);
    }
    default:
      return 0;
  }
}

/** A mono source through a StereoPanner keeps half its power (equal-power law). */
export const PAN_GAIN = Math.SQRT1_2;

class Biquad {
  private b0 = 1; private b1 = 0; private b2 = 0; private a1 = 0; private a2 = 0;
  private x1 = 0; private x2 = 0; private y1 = 0; private y2 = 0;
  constructor(private type: string, private sr: number) {}
  set(freq: number, q: number): void {
    const f = Math.min(freq, this.sr * 0.45);
    const w0 = (2 * Math.PI * f) / this.sr;
    const cos = Math.cos(w0);
    const alpha = Math.sin(w0) / (2 * q);
    let b0: number, b1: number, b2: number;
    if (this.type === 'lowpass') { b0 = (1 - cos) / 2; b1 = 1 - cos; b2 = b0; }
    else if (this.type === 'highpass') { b0 = (1 + cos) / 2; b1 = -(1 + cos); b2 = b0; }
    else { b0 = alpha; b1 = 0; b2 = -alpha; }
    const a0 = 1 + alpha;
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0;
    this.a1 = (-2 * cos) / a0; this.a2 = (1 - alpha) / a0;
  }
  run(x: number): number {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  }
}

/** Envelope of one SFX layer hit at time t (seconds since the hit). */
export function sfxEnv(l: SfxLayer, t: number): number {
  const a = l.attack ?? 0.002;
  const h = l.hold ?? 0;
  const v = l.volume ?? 1;
  const peak = v * (1 + (l.punch ?? 0));
  if (t < 0) return 0;
  if (t < a) return (peak * t) / a;
  if (t < a + h) return h > 0 ? peak + ((v - peak) * (t - a)) / h : v;
  const td = t - a - h;
  if (td > l.decay) return 0;
  return v * Math.pow(DECAY_FLOOR, td / l.decay);
}

export function layerFreqAt(l: SfxLayer, t: number, rateMul: number): number {
  let f = l.freq * rateMul;
  if (l.arp) {
    const i = Math.min(Math.floor(t / l.arp.step), l.arp.semis.length - 1);
    f *= Math.pow(2, l.arp.semis[Math.max(0, i)] / 12);
  } else if (l.freqEnd !== undefined) {
    const T = l.slideTime ?? layerLength(l);
    f *= Math.pow(l.freqEnd / l.freq, Math.min(t / T, 1));
  }
  if (l.vibrato) f *= Math.pow(2, (l.vibrato.depth * Math.sin(2 * Math.PI * l.vibrato.rate * t)) / 12);
  return f;
}

/** Adds one layer (all repeats) into `out` starting at `start` seconds. */
export function renderLayer(out: Float32Array, sr: number, l: SfxLayer, start: number, gain: number, rateMul = 1, seed = 1): void {
  const reps = l.repeat?.count ?? 1;
  const len = layerLength(l);
  const noise = makeNoise(seed);
  for (let r = 0; r < reps; r++) {
    const t0 = start + (l.delay ?? 0) + r * (l.repeat?.interval ?? 0);
    const g = gain * Math.pow(l.repeat?.gain ?? 1, r);
    const i0 = Math.max(0, Math.round(t0 * sr));
    const n = Math.ceil(len * sr);
    const filt = l.filter ? new Biquad(l.filter.type, sr) : null;
    let phase = 0;
    let held = 0;
    for (let i = 0; i < n && i0 + i < out.length; i++) {
      const t = i / sr;
      if (filt && i % 32 === 0) {
        const fl = l.filter!;
        const ff = fl.freqEnd !== undefined ? fl.freq * Math.pow(fl.freqEnd / fl.freq, Math.min(t / len, 1)) : fl.freq;
        filt.set(ff, fl.q ?? defaultQ(fl.type));
      }
      const f = layerFreqAt(l, t, rateMul);
      let x: number;
      if (l.wave === 'noise') {
        phase += f / sr;
        if (phase >= 1 || i === 0) { held = noise(); phase -= Math.floor(phase); }
        x = held;
      } else {
        phase += f / sr;
        x = osc(l.wave, phase, l.duty ?? 0.5);
      }
      if (filt) x = filt.run(x);
      out[i0 + i] += x * sfxEnv(l, t) * g;
    }
  }
}

export function renderSfx(def: SfxDef, sr = 22050, rateMul = 1): Float32Array {
  const out = new Float32Array(Math.ceil((sfxDuration(def) + 0.05) * sr));
  def.layers.forEach((l, i) => renderLayer(out, sr, l, 0, def.volume ?? 1, rateMul, 17 + i));
  return out;
}

/** ADSR (piecewise linear) value at time t of a note held for `gate` seconds. */
export function toneEnv(env: { a: number; d: number; s: number; r: number }, peak: number, gate: number, t: number): number {
  const held = (x: number): number => {
    if (x < env.a) return (peak * x) / Math.max(env.a, 1e-6);
    if (x < env.a + env.d) return peak + ((peak * env.s - peak) * (x - env.a)) / Math.max(env.d, 1e-6);
    return peak * env.s;
  };
  if (t < 0) return 0;
  if (t < gate) return held(t);
  const v = held(gate);
  const tr = t - gate;
  return tr >= env.r ? 0 : v * (1 - tr / Math.max(env.r, 1e-6));
}

export function noteGate(inst: InstrumentDef, dur: number): number {
  return Math.max(0.01, dur * (inst.gate ?? DEFAULT_GATE));
}

function renderTone(out: Float32Array, sr: number, inst: InstrumentDef, ev: NoteEvent, start: number, dur: number, gain: number): void {
  const env = inst.env ?? DEFAULT_ENV;
  const gate = noteGate(inst, dur);
  const total = gate + env.r;
  const target = midiToFreq(ev.midi);
  const from = ev.slideFrom !== undefined ? midiToFreq(ev.slideFrom) : target;
  const slide = inst.slide ?? DEFAULT_SLIDE;
  const wave = inst.wave ?? 'pulse';
  const duty = wave === 'square' ? 0.5 : inst.duty ?? 0.5;
  const oscs = inst.detune ? [-inst.detune / 2, inst.detune / 2] : [0];
  const oscGain = inst.detune ? 0.7 : 1;
  const i0 = Math.round(start * sr);
  const n = Math.ceil(total * sr);
  const phases = oscs.map(() => 0);
  for (let i = 0; i < n && i0 + i < out.length; i++) {
    const t = i / sr;
    let f = ev.slideFrom !== undefined && t < slide ? from * Math.pow(target / from, t / slide) : target;
    if (inst.vibrato && t > inst.vibrato.delay) {
      const depth = inst.vibrato.depth * Math.min(1, (t - inst.vibrato.delay) / 0.15);
      f *= Math.pow(2, (depth * Math.sin(2 * Math.PI * inst.vibrato.rate * t)) / 12);
    }
    let x = 0;
    for (let k = 0; k < oscs.length; k++) {
      phases[k] += (f * Math.pow(2, oscs[k] / 1200)) / sr;
      x += osc(wave, phases[k], duty) * oscGain;
    }
    out[i0 + i] += x * toneEnv(env, gain, gate, t);
  }
}

export interface RenderStats {
  peak: number;
  rms: number;
  peakDb: number;
  rmsDb: number;
}

export function stats(buf: Float32Array): RenderStats {
  let peak = 0;
  let sum = 0;
  for (let i = 0; i < buf.length; i++) {
    const v = Math.abs(buf[i]);
    if (v > peak) peak = v;
    sum += buf[i] * buf[i];
  }
  const rms = Math.sqrt(sum / Math.max(1, buf.length));
  const db = (x: number) => (x > 0 ? 20 * Math.log10(x) : -Infinity);
  return { peak, rms, peakDb: db(peak), rmsDb: db(rms) };
}

/**
 * Renders `seconds` of a compiled track (loops included) at track level, before the
 * music/master buses. Returns mono samples.
 */
export function renderTrack(track: CompiledTrack, seconds: number, sr = 22050): Float32Array {
  const out = new Float32Array(Math.ceil(seconds * sr));
  const wet = new Float32Array(out.length);
  const def = track.def;
  const trackGain = def.volume ?? 1;
  const seq = new Sequencer(track, 0);
  let seed = 3;
  seq.advance(0, seconds, (st) => {
    for (const ev of track.events[st.songStep] ?? []) {
      const inst = def.instruments[ev.channel];
      const g = trackGain * inst.volume * ev.vel * (inst.pan ? PAN_GAIN : 1);
      const send = inst.echo ?? 0;
      if (ev.drum) {
        for (const l of DRUM_KIT[ev.drum] ?? []) {
          renderLayer(out, sr, l, st.time, g, 1, seed++);
          if (send && def.echo) renderLayer(wet, sr, l, st.time, g * send, 1, seed++);
        }
      } else {
        const dur = ev.lenSteps * st.secPerStep;
        renderTone(out, sr, inst, ev, st.time, dur, g);
        if (send && def.echo) renderTone(wet, sr, inst, ev, st.time, dur, g * send);
      }
    }
  });
  if (def.echo) {
    const delay = Math.round(((def.echo.beats * 60) / track.bpm) * sr);
    const line = new Float32Array(out.length);
    // y[n] = x[n - D] + fb * lp(y[n - D]); one-pole low-pass like the engine's echo filter
    let lp = 0;
    const k = 1 - Math.exp((-2 * Math.PI * 3000) / sr);
    for (let i = 0; i < out.length; i++) {
      const src = i - delay >= 0 ? wet[i - delay] + def.echo.feedback * line[i - delay] : 0;
      lp += k * (src - lp);
      line[i] = lp;
      out[i] += lp * def.echo.wet;
    }
  }
  return out;
}
