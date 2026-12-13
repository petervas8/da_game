/**
 * Plays one compiled track through Web Audio: per-channel gain/pan, an echo send, and a
 * fade gain so tracks can cross-fade. The engine pumps it from a short timer.
 */
import { DRUM_KIT } from './drumKit';
import { Sequencer } from './sequencer';
import type { WebSynth } from './webSynth';
import type { CompiledTrack } from './types';

export class TrackPlayer {
  readonly out: GainNode;
  readonly seq: Sequencer;
  private channels = new Map<string, GainNode>();
  private stopAt = Infinity;
  private lastEnd = 0;
  private disposed = false;
  private nodes: AudioNode[] = [];

  constructor(
    private ctx: BaseAudioContext,
    private synth: WebSynth,
    readonly track: CompiledTrack,
    dest: AudioNode,
    startTime: number,
    fadeInMs: number,
  ) {
    const def = track.def;
    const level = def.volume ?? 1;
    this.out = ctx.createGain();
    if (fadeInMs > 0) {
      this.out.gain.setValueAtTime(0, startTime);
      this.out.gain.linearRampToValueAtTime(level, startTime + fadeInMs / 1000);
    } else {
      this.out.gain.setValueAtTime(level, startTime);
    }
    this.out.connect(dest);

    let echoIn: GainNode | null = null;
    if (def.echo) {
      echoIn = ctx.createGain();
      const delay = ctx.createDelay(2);
      delay.delayTime.value = (def.echo.beats * 60) / track.bpm;
      const fb = ctx.createGain();
      fb.gain.value = def.echo.feedback;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3000;
      const wet = ctx.createGain();
      wet.gain.value = def.echo.wet;
      echoIn.connect(delay);
      delay.connect(lp);
      lp.connect(fb).connect(delay);
      lp.connect(wet).connect(this.out);
      this.nodes.push(echoIn, delay, fb, lp, wet);
    }

    for (const [name, inst] of Object.entries(def.instruments)) {
      const g = ctx.createGain();
      g.gain.value = inst.volume;
      let tail: AudioNode = g;
      if (inst.pan) {
        const p = ctx.createStereoPanner();
        p.pan.value = inst.pan;
        g.connect(p);
        tail = p;
        this.nodes.push(p);
      }
      tail.connect(this.out);
      if (echoIn && inst.echo) {
        const send = ctx.createGain();
        send.gain.value = inst.echo;
        tail.connect(send).connect(echoIn);
        this.nodes.push(send);
      }
      this.channels.set(name, g);
      this.nodes.push(g);
    }
    this.seq = new Sequencer(track, startTime);
  }

  get id(): string {
    return this.track.id;
  }

  get stopping(): boolean {
    return this.stopAt !== Infinity;
  }

  /** Schedules all notes up to now + lookahead. */
  pump(now: number, lookahead: number): void {
    if (this.disposed) return;
    const horizon = Math.min(lookahead, Math.max(0, this.stopAt - now));
    this.seq.advance(now, horizon, (st) => {
      const evs = this.track.events[st.songStep];
      if (!evs) return;
      for (const ev of evs) {
        const dest = this.channels.get(ev.channel);
        const inst = this.track.def.instruments[ev.channel];
        if (!dest || !inst) continue;
        if (ev.drum) {
          for (const l of DRUM_KIT[ev.drum] ?? []) {
            const v = this.synth.playLayer(l, st.time, dest, ev.vel);
            this.lastEnd = Math.max(this.lastEnd, v.end);
          }
        } else {
          const end = this.synth.playNote(inst, ev.midi, st.time, ev.lenSteps * st.secPerStep, ev.vel, dest, ev.slideFrom);
          this.lastEnd = Math.max(this.lastEnd, end);
        }
      }
    });
  }

  /** Fades out and stops scheduling. */
  stop(now: number, fadeMs: number): void {
    if (this.stopping) return;
    const t = Math.max(0.01, fadeMs / 1000);
    const g = this.out.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(0, now + t);
    this.stopAt = now + t;
  }

  /** True once it can be disconnected. */
  done(now: number): boolean {
    if (this.stopping) return now > this.stopAt + 0.1;
    return this.seq.finished && now > this.lastEnd + 0.1;
  }

  /** End time of a one-shot track (jingle), in audio-clock seconds. */
  get endTime(): number {
    return this.lastEnd;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    try {
      this.out.disconnect();
      for (const n of this.nodes) n.disconnect();
    } catch {
      /* already disconnected */
    }
  }
}
