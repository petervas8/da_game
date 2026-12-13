/**
 * Look-ahead step sequencer ("two clocks" pattern). Pure maths on audio-clock seconds,
 * so it is unit-tested in node. The engine calls `advance()` from a short timer and turns
 * the returned steps into Web Audio nodes scheduled ahead of time.
 */
import type { CompiledTrack } from './types';

export interface ScheduledStep {
  /** Steps since playback started (keeps counting across loops). */
  absStep: number;
  /** Position inside the song, 0..totalSteps-1. */
  songStep: number;
  /** Audio-clock time of the step, swing included. Never earlier than `now`. */
  time: number;
  /** Seconds per step at the moment it was scheduled. */
  secPerStep: number;
}

/** Steps later than this (seconds) are dropped instead of played in a burst (e.g. after a stall). */
export const MAX_LATE = 0.1;

export class Sequencer {
  readonly track: CompiledTrack;
  private bpm: number;
  private sps: number;
  private nextAbs = 0;
  private nextTime: number;

  constructor(track: CompiledTrack, startTime: number) {
    this.track = track;
    this.bpm = track.bpm;
    this.sps = secPerStep(track.bpm, track.stepsPerBeat);
    this.nextTime = startTime;
  }

  get tempo(): number {
    return this.bpm;
  }

  get secPerStep(): number {
    return this.sps;
  }

  /** Changes tempo from the next unscheduled step on; already scheduled steps keep their times. */
  setTempo(bpm: number): void {
    this.bpm = Math.max(20, Math.min(400, bpm));
    this.sps = secPerStep(this.bpm, this.track.stepsPerBeat);
  }

  /** Maps an absolute step to the song position, honouring the loop point. -1 = past the end. */
  songStep(abs: number): number {
    const { totalSteps, loopStartStep, loop } = this.track;
    if (abs < totalSteps) return abs;
    if (!loop) return -1;
    const loopLen = totalSteps - loopStartStep;
    if (loopLen <= 0) return -1;
    return loopStartStep + ((abs - loopStartStep) % loopLen);
  }

  get finished(): boolean {
    return this.songStep(this.nextAbs) < 0;
  }

  /** Time of the next step that has not been scheduled yet. */
  get cursorTime(): number {
    return this.nextTime;
  }

  /**
   * Emits every step that starts before `now + lookahead`. A step that is slightly late is
   * clamped to `now`; steps more than MAX_LATE late are skipped so the music stays in time.
   */
  advance(now: number, lookahead: number, emit: (s: ScheduledStep) => void): number {
    let count = 0;
    if (now - this.nextTime > MAX_LATE) {
      while (this.nextTime < now && !this.finished) {
        this.nextTime += this.sps;
        this.nextAbs++;
      }
    }
    const horizon = now + lookahead;
    while (this.nextTime < horizon && !this.finished) {
      const songStep = this.songStep(this.nextAbs);
      const swing = songStep % 2 === 1 ? this.track.swing * this.sps : 0;
      emit({
        absStep: this.nextAbs,
        songStep,
        time: Math.max(now, this.nextTime + swing),
        secPerStep: this.sps,
      });
      count++;
      this.nextTime += this.sps;
      this.nextAbs++;
    }
    return count;
  }
}

export function secPerStep(bpm: number, stepsPerBeat: number): number {
  return 60 / bpm / stepsPerBeat;
}

/** Length of one pass through the whole song in seconds (intro included). */
export function trackSeconds(track: CompiledTrack): number {
  return track.totalSteps * secPerStep(track.bpm, track.stepsPerBeat);
}

/** Length of the looping part in seconds. */
export function loopSeconds(track: CompiledTrack): number {
  return (track.totalSteps - track.loopStartStep) * secPerStep(track.bpm, track.stepsPerBeat);
}
