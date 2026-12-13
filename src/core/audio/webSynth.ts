/**
 * Web Audio renderers for SFX layers, drum hits and tone notes. Shapes and timings match
 * pcmSynth.ts so the offline checks describe what players hear.
 */
import { DEFAULT_ENV, DEFAULT_SLIDE, DECAY_FLOOR, defaultQ, layerLength, noteGate, toneEnv } from './pcmSynth';
import { midiToFreq } from './notation';
import type { InstrumentDef, SfxLayer, ToneWave, Wave } from './types';

export interface Voice {
  sources: AudioScheduledSourceNode[];
  end: number;
}

export class WebSynth {
  private waves = new Map<number, PeriodicWave>();
  private noise: AudioBuffer | null = null;

  constructor(readonly ctx: BaseAudioContext) {}

  /** Band-limited pulse wave of the given duty (cached). */
  pulseWave(duty: number): PeriodicWave {
    const key = Math.round(Math.min(0.95, Math.max(0.05, duty)) * 1000) / 1000;
    let w = this.waves.get(key);
    if (!w) {
      const n = 96;
      const real = new Float32Array(n);
      const imag = new Float32Array(n);
      for (let k = 1; k < n; k++) real[k] = (4 / (k * Math.PI)) * Math.sin(k * Math.PI * key);
      // No normalisation: keep the true pulse level so a narrow pulse is thinner, not 8 dB quieter.
      w = this.ctx.createPeriodicWave(real, imag, { disableNormalization: true });
      this.waves.set(key, w);
    }
    return w;
  }

  private noiseBuffer(): AudioBuffer {
    if (!this.noise) {
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr, sr);
      const d = buf.getChannelData(0);
      let s = 0x2545f491;
      for (let i = 0; i < d.length; i++) {
        s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
        d[i] = ((s >>> 0) / 4294967296) * 2 - 1;
      }
      this.noise = buf;
    }
    return this.noise;
  }

  private makeOsc(wave: Wave | ToneWave, duty: number | undefined): OscillatorNode {
    const o = this.ctx.createOscillator();
    if (wave === 'pulse') o.setPeriodicWave(this.pulseWave(duty ?? 0.5));
    else o.type = wave === 'saw' ? 'sawtooth' : (wave as OscillatorType);
    return o;
  }

  /** Plays one SFX/drum layer (all repeats) into `dest`. */
  playLayer(l: SfxLayer, when: number, dest: AudioNode, gain: number, rateMul = 1, out?: Voice): Voice {
    const voice = out ?? { sources: [], end: when };
    const reps = l.repeat?.count ?? 1;
    for (let r = 0; r < reps; r++) {
      const t0 = when + (l.delay ?? 0) + r * (l.repeat?.interval ?? 0);
      const g = gain * Math.pow(l.repeat?.gain ?? 1, r);
      voice.end = Math.max(voice.end, this.playHit(l, t0, dest, g, rateMul, voice.sources));
    }
    return voice;
  }

  private playHit(l: SfxLayer, t0: number, dest: AudioNode, gain: number, rateMul: number, sources: AudioScheduledSourceNode[]): number {
    const ctx = this.ctx;
    const len = layerLength(l);
    const end = t0 + len;
    const a = l.attack ?? 0.002;
    const h = l.hold ?? 0;
    const v = (l.volume ?? 1) * gain;
    const peak = v * (1 + (l.punch ?? 0));

    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(peak, t0 + a);
    if (h > 0) env.gain.linearRampToValueAtTime(v, t0 + a + h);
    env.gain.exponentialRampToValueAtTime(Math.max(1e-6, v * DECAY_FLOOR), end);
    env.gain.linearRampToValueAtTime(0, end + 0.005);

    let node: AudioNode = env;
    if (l.filter) {
      const f = ctx.createBiquadFilter();
      f.type = l.filter.type;
      const q = l.filter.q ?? defaultQ(l.filter.type);
      f.Q.value = l.filter.type === 'bandpass' ? q : 20 * Math.log10(q);
      f.frequency.setValueAtTime(l.filter.freq, t0);
      if (l.filter.freqEnd !== undefined) f.frequency.exponentialRampToValueAtTime(l.filter.freqEnd, end);
      env.connect(f);
      node = f;
    }
    if (l.pan) {
      const p = ctx.createStereoPanner();
      p.pan.value = l.pan;
      node.connect(p);
      node = p;
    }
    node.connect(dest);

    const f0 = l.freq * rateMul;
    let src: AudioScheduledSourceNode;
    let pitch: AudioParam;
    let detune: AudioParam;
    let scale = 1;
    if (l.wave === 'noise') {
      const b = ctx.createBufferSource();
      b.buffer = this.noiseBuffer();
      b.loop = true;
      scale = 1 / ctx.sampleRate;
      pitch = b.playbackRate;
      detune = b.detune;
      // Random start offset so repeated hits do not sound identical.
      b.start(t0, Math.random() * 0.9);
      src = b;
    } else {
      const o = this.makeOsc(l.wave, l.duty);
      pitch = o.frequency;
      detune = o.detune;
      o.start(t0);
      src = o;
    }
    const clampRate = (x: number) => (l.wave === 'noise' ? Math.min(16, Math.max(0.01, x * scale)) : x);
    pitch.setValueAtTime(clampRate(f0), t0);
    if (l.arp) {
      l.arp.semis.forEach((s, i) => pitch.setValueAtTime(clampRate(f0 * Math.pow(2, s / 12)), t0 + i * l.arp!.step));
    } else if (l.freqEnd !== undefined) {
      pitch.exponentialRampToValueAtTime(clampRate(l.freqEnd * rateMul), t0 + (l.slideTime ?? len));
    }
    if (l.vibrato) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = l.vibrato.rate;
      depth.gain.value = l.vibrato.depth * 100;
      lfo.connect(depth).connect(detune);
      lfo.start(t0);
      lfo.stop(end + 0.02);
      sources.push(lfo);
    }
    src.connect(env);
    src.stop(end + 0.02);
    sources.push(src);
    return end + 0.02;
  }

  /** Plays one melodic note through an instrument. Returns its end time. */
  playNote(inst: InstrumentDef, midi: number, when: number, dur: number, vel: number, dest: AudioNode, slideFrom?: number): number {
    const ctx = this.ctx;
    const env = inst.env ?? DEFAULT_ENV;
    const gate = noteGate(inst, dur);
    const end = when + gate + env.r;
    const peak = vel;

    const g = ctx.createGain();
    const p = g.gain;
    p.setValueAtTime(0, when);
    // Piecewise-linear ADSR identical to pcmSynth.toneEnv.
    if (gate > env.a) {
      p.linearRampToValueAtTime(peak, when + env.a);
      if (gate > env.a + env.d) p.linearRampToValueAtTime(peak * env.s, when + env.a + env.d);
      else p.linearRampToValueAtTime(toneEnv(env, peak, gate, gate), when + gate);
    } else {
      p.linearRampToValueAtTime(toneEnv(env, peak, gate, gate), when + gate);
    }
    p.setValueAtTime(toneEnv(env, peak, gate, gate), when + gate);
    p.linearRampToValueAtTime(0, end);
    g.connect(dest);

    const target = midiToFreq(midi);
    const wave = inst.wave ?? 'pulse';
    const detunes = inst.detune ? [-inst.detune / 2, inst.detune / 2] : [0];
    const out = inst.detune ? ctx.createGain() : g;
    if (inst.detune) {
      (out as GainNode).gain.value = 0.7;
      out.connect(g);
    }
    let lfoDepth: GainNode | null = null;
    if (inst.vibrato && gate > inst.vibrato.delay) {
      const lfo = ctx.createOscillator();
      lfoDepth = ctx.createGain();
      lfo.frequency.value = inst.vibrato.rate;
      lfoDepth.gain.setValueAtTime(0, when);
      lfoDepth.gain.setValueAtTime(0, when + inst.vibrato.delay);
      lfoDepth.gain.linearRampToValueAtTime(inst.vibrato.depth * 100, when + inst.vibrato.delay + 0.15);
      lfo.connect(lfoDepth);
      lfo.start(when);
      lfo.stop(end + 0.02);
    }
    for (const cents of detunes) {
      const o = this.makeOsc(wave, wave === 'square' ? 0.5 : inst.duty);
      o.detune.value = cents;
      if (slideFrom !== undefined) {
        o.frequency.setValueAtTime(midiToFreq(slideFrom), when);
        o.frequency.exponentialRampToValueAtTime(target, when + (inst.slide ?? DEFAULT_SLIDE));
      } else {
        o.frequency.setValueAtTime(target, when);
      }
      if (lfoDepth) lfoDepth.connect(o.detune);
      o.connect(out);
      o.start(when);
      o.stop(end + 0.02);
    }
    return end;
  }
}
