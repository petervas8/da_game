/** Maze Mayhem sound recipes (synth, no samples). Registered once per page. */
import { audio, type SfxDef } from '@/core/audio';

const soft = (freq: number) => ({ type: 'lowpass' as const, freq, q: 0.7 });

export const MM_SFX: Record<string, SfxDef> = {
  // A soft tick for every stamped tile, pitch rises a hair with progress via pitchRand.
  mm_stamp: {
    pitchRand: 2.5, maxInstances: 5, throttleMs: 30, volume: 0.7,
    layers: [
      { wave: 'pulse', duty: 0.25, freq: 520, freqEnd: 330, attack: 0.001, decay: 0.05, volume: 0.35, filter: soft(2600) },
      { wave: 'noise', freq: 4000, attack: 0.001, decay: 0.025, volume: 0.2, filter: { type: 'bandpass', freq: 2200, q: 1 } },
    ],
  },
  // Smoke machine starts fogging: a soft hiss.
  mm_smoke: {
    maxInstances: 2, throttleMs: 200, volume: 0.6,
    layers: [{ wave: 'noise', freq: 1800, attack: 0.05, hold: 0.15, decay: 0.4, volume: 0.22, filter: { type: 'bandpass', freq: 1400, q: 0.8 } }],
  },
  mm_alert: {
    maxInstances: 3, throttleMs: 90,
    layers: [
      { wave: 'square', freq: 880, attack: 0.001, hold: 0.04, decay: 0.05, volume: 0.28, filter: soft(3800) },
      { wave: 'square', freq: 1175, delay: 0.07, attack: 0.001, hold: 0.05, decay: 0.07, volume: 0.28, filter: soft(3800) },
    ],
  },
  mm_bark: {
    maxInstances: 2, throttleMs: 150,
    layers: [
      { wave: 'saw', freq: 190, freqEnd: 95, attack: 0.002, decay: 0.16, volume: 0.4, filter: soft(1400) },
      { wave: 'noise', freq: 2000, attack: 0.002, decay: 0.08, volume: 0.25, filter: { type: 'bandpass', freq: 900, q: 1.2 } },
    ],
  },
  mm_buzz: {
    maxInstances: 1, throttleMs: 200,
    layers: [{ wave: 'saw', freq: 140, freqEnd: 190, attack: 0.01, hold: 0.12, decay: 0.2, volume: 0.28, vibrato: { rate: 30, depth: 1.4 }, filter: soft(1800) }],
  },
  mm_lock: {
    maxInstances: 2, throttleMs: 150,
    layers: [{ wave: 'pulse', duty: 0.125, freq: 1568, attack: 0.001, hold: 0.03, decay: 0.05, volume: 0.25, repeat: { count: 3, interval: 0.07, gain: 0.9 }, filter: soft(5000) }],
  },
  mm_take_five: {
    maxInstances: 2, throttleMs: 120,
    layers: [
      { wave: 'noise', freq: 3000, freqEnd: 500, attack: 0.002, decay: 0.28, volume: 0.45, filter: { type: 'lowpass', freq: 2400, freqEnd: 400 } },
      { wave: 'sine', freq: 420, freqEnd: 110, attack: 0.002, decay: 0.3, volume: 0.45 },
      { wave: 'triangle', freq: 330, arp: { semis: [0, -3, -7, -12], step: 0.08 }, attack: 0.002, hold: 0.05, decay: 0.1, volume: 0.25, delay: 0.1 },
    ],
  },
  mm_pen_open: {
    layers: [
      { wave: 'square', freq: 392, arp: { semis: [0, 4, 7], step: 0.05 }, attack: 0.002, hold: 0.05, decay: 0.1, volume: 0.28, filter: soft(4500) },
      { wave: 'noise', freq: 1500, attack: 0.002, decay: 0.12, volume: 0.15, filter: { type: 'bandpass', freq: 900, q: 0.8 } },
    ],
  },
  mm_box: {
    maxInstances: 2,
    layers: [
      { wave: 'noise', freq: 2400, freqEnd: 500, attack: 0.002, decay: 0.12, volume: 0.35, filter: { type: 'lowpass', freq: 1800 } },
      { wave: 'triangle', freq: 300, arp: { semis: [0, 5, 9], step: 0.05 }, attack: 0.002, hold: 0.04, decay: 0.12, volume: 0.35 },
    ],
  },
  mm_box_off: {
    layers: [{ wave: 'triangle', freq: 500, freqEnd: 180, attack: 0.002, decay: 0.14, volume: 0.3 }],
  },
  mm_horn_get: {
    layers: [
      { wave: 'pulse', duty: 0.25, freq: 659, arp: { semis: [0, 5, 12], step: 0.05 }, attack: 0.002, hold: 0.06, decay: 0.14, volume: 0.35, filter: soft(5500) },
    ],
  },
  // The air horn: a fat, slightly sour blast.
  mm_horn: {
    maxInstances: 2, throttleMs: 150,
    layers: [
      { wave: 'saw', freq: 392, attack: 0.005, hold: 0.28, decay: 0.12, volume: 0.35, vibrato: { rate: 7, depth: 0.2 }, filter: soft(2600) },
      { wave: 'square', freq: 466, attack: 0.005, hold: 0.28, decay: 0.12, volume: 0.25, filter: soft(2200) },
      { wave: 'noise', freq: 3000, attack: 0.005, hold: 0.2, decay: 0.12, volume: 0.1, filter: { type: 'bandpass', freq: 1500, q: 0.7 } },
    ],
  },
  mm_donut: {
    maxInstances: 3,
    layers: [
      { wave: 'noise', freq: 2500, freqEnd: 800, attack: 0.002, decay: 0.2, volume: 0.28, filter: { type: 'bandpass', freq: 1200, q: 0.6 } },
      { wave: 'triangle', freq: 880, arp: { semis: [0, 4, 7, 12], step: 0.04 }, attack: 0.002, hold: 0.03, decay: 0.1, volume: 0.3 },
    ],
  },
  mm_munch: {
    maxInstances: 3, throttleMs: 60,
    layers: [{ wave: 'noise', freq: 1800, attack: 0.002, decay: 0.05, volume: 0.25, filter: { type: 'bandpass', freq: 600, q: 1 }, repeat: { count: 2, interval: 0.09 } }],
  },
  mm_push: {
    maxInstances: 2, throttleMs: 60,
    layers: [{ wave: 'noise', freq: 1500, freqEnd: 600, attack: 0.01, hold: 0.06, decay: 0.1, volume: 0.35, filter: { type: 'lowpass', freq: 900 } }],
  },
  mm_thud: {
    maxInstances: 2, throttleMs: 80,
    layers: [
      { wave: 'sine', freq: 140, freqEnd: 70, attack: 0.001, decay: 0.09, volume: 0.45 },
      { wave: 'noise', freq: 800, attack: 0.001, decay: 0.04, volume: 0.15, filter: soft(700) },
    ],
  },
  mm_gate: {
    layers: [
      { wave: 'pulse', duty: 0.25, freq: 523, arp: { semis: [0, 4, 7, 12, 16, 19, 24], step: 0.075 }, attack: 0.002, hold: 0.07, decay: 0.2, volume: 0.4, filter: soft(6000) },
      { wave: 'noise', freq: 2000, freqEnd: 300, attack: 0.01, decay: 0.45, volume: 0.25, filter: { type: 'lowpass', freq: 1200 } },
    ],
  },
  mm_exit: {
    layers: [{ wave: 'triangle', freq: 392, arp: { semis: [0, 7, 12, 19], step: 0.06 }, attack: 0.002, hold: 0.06, decay: 0.2, volume: 0.4 }],
  },
  mm_tick: {
    throttleMs: 200,
    layers: [{ wave: 'pulse', duty: 0.25, freq: 988, attack: 0.001, decay: 0.07, volume: 0.35, filter: soft(5000) }],
  },
  mm_card: {
    throttleMs: 60,
    layers: [{ wave: 'pulse', duty: 0.25, freq: 698, attack: 0.001, decay: 0.06, volume: 0.3, filter: soft(4500) }],
  },
};

let registered = false;

export function registerMazeSfx(): void {
  if (registered) return;
  registered = true;
  for (const [id, def] of Object.entries(MM_SFX)) audio.registerSfx(id, def);
}
