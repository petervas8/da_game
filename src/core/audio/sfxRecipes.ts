/**
 * Built-in SFX recipes. Every id in COMMON_SFX_IDS (ARCHITECTURE 4.4) must have one.
 * Aim: short, punchy, rounded tops (low-passed squares, soft pulse widths), no harsh fizz.
 */
import type { SfxDef } from './types';

export const COMMON_SFX_IDS = [
  'ui_move', 'ui_confirm', 'ui_back', 'ui_error', 'ui_tick', 'join', 'leave', 'ready', 'countdown', 'go',
  'pause', 'step', 'jump', 'land', 'dash', 'whoosh', 'hit_light', 'hit_heavy', 'block', 'shoot',
  'explosion', 'pickup', 'powerup', 'coin', 'bounce', 'break', 'freeze', 'alarm', 'splash', 'ko', 'win',
  'lose', 'cheer', 'drumroll',
] as const;

export type CommonSfxId = (typeof COMMON_SFX_IDS)[number];

const soft = (freq: number) => ({ type: 'lowpass' as const, freq, q: 0.7 });

export const SFX_RECIPES: Record<CommonSfxId, SfxDef> = {
  // ---- UI ---------------------------------------------------------------
  ui_move: {
    throttleMs: 40,
    layers: [{ wave: 'pulse', duty: 0.25, freq: 1175, attack: 0.001, decay: 0.05, volume: 0.42, filter: soft(5000) }],
  },
  ui_confirm: {
    layers: [
      { wave: 'pulse', duty: 0.25, freq: 784, arp: { semis: [0, 7, 12], step: 0.045 }, attack: 0.002, hold: 0.09, decay: 0.12, volume: 0.42, filter: soft(6000) },
      { wave: 'triangle', freq: 392, arp: { semis: [0, 7, 12], step: 0.045 }, attack: 0.002, hold: 0.09, decay: 0.12, volume: 0.35 },
    ],
  },
  ui_back: {
    layers: [
      { wave: 'pulse', duty: 0.25, freq: 698, arp: { semis: [0, -5], step: 0.05 }, attack: 0.002, hold: 0.05, decay: 0.1, volume: 0.38, filter: soft(4500) },
    ],
  },
  ui_error: {
    layers: [
      { wave: 'square', freq: 175, attack: 0.002, hold: 0.07, decay: 0.06, volume: 0.32, repeat: { count: 2, interval: 0.12 }, filter: soft(1600) },
      { wave: 'square', freq: 165, attack: 0.002, hold: 0.07, decay: 0.06, volume: 0.25, repeat: { count: 2, interval: 0.12 }, filter: soft(1600) },
    ],
  },
  ui_tick: {
    throttleMs: 25,
    layers: [{ wave: 'triangle', freq: 1568, attack: 0.0005, decay: 0.028, volume: 0.35 }],
  },
  join: {
    layers: [
      { wave: 'pulse', duty: 0.125, freq: 523, arp: { semis: [0, 4, 7, 12], step: 0.05 }, attack: 0.002, hold: 0.2, decay: 0.18, volume: 0.4, filter: soft(7000) },
      { wave: 'triangle', freq: 262, arp: { semis: [0, 4, 7, 12], step: 0.05 }, attack: 0.002, hold: 0.2, decay: 0.18, volume: 0.35 },
    ],
  },
  leave: {
    layers: [
      { wave: 'pulse', duty: 0.125, freq: 523, arp: { semis: [12, 7, 4, 0], step: 0.05 }, attack: 0.002, hold: 0.18, decay: 0.15, volume: 0.32, filter: soft(5000) },
      { wave: 'triangle', freq: 262, arp: { semis: [12, 7, 4, 0], step: 0.05 }, attack: 0.002, hold: 0.18, decay: 0.15, volume: 0.28 },
    ],
  },
  ready: {
    layers: [
      { wave: 'pulse', duty: 0.5, freq: 880, arp: { semis: [0, 5], step: 0.075 }, attack: 0.002, hold: 0.12, decay: 0.25, volume: 0.32, filter: soft(5000) },
      { wave: 'sine', freq: 1760, arp: { semis: [0, 5], step: 0.075 }, attack: 0.002, hold: 0.1, decay: 0.3, volume: 0.22 },
    ],
  },
  countdown: {
    throttleMs: 200,
    layers: [
      { wave: 'square', freq: 660, attack: 0.002, hold: 0.09, decay: 0.14, volume: 0.36, filter: soft(4000) },
      { wave: 'sine', freq: 1320, attack: 0.002, hold: 0.05, decay: 0.12, volume: 0.18 },
    ],
  },
  go: {
    throttleMs: 200,
    layers: [
      { wave: 'square', freq: 1320, attack: 0.002, hold: 0.24, decay: 0.3, volume: 0.32, filter: soft(5000) },
      { wave: 'pulse', duty: 0.25, freq: 990, attack: 0.002, hold: 0.24, decay: 0.3, volume: 0.25, filter: soft(5000) },
      { wave: 'triangle', freq: 330, attack: 0.002, hold: 0.24, decay: 0.3, volume: 0.4 },
    ],
  },
  pause: {
    layers: [
      { wave: 'triangle', freq: 784, arp: { semis: [0, -12], step: 0.06 }, attack: 0.002, hold: 0.06, decay: 0.15, volume: 0.45 },
      { wave: 'pulse', duty: 0.125, freq: 1568, arp: { semis: [0, -12], step: 0.06 }, attack: 0.002, hold: 0.04, decay: 0.1, volume: 0.15, filter: soft(5000) },
    ],
  },

  // ---- movement ---------------------------------------------------------
  step: {
    pitchRand: 3,
    throttleMs: 50,
    maxInstances: 3,
    layers: [{ wave: 'noise', freq: 3200, attack: 0.001, decay: 0.035, volume: 0.28, filter: soft(1400) }],
  },
  jump: {
    pitchRand: 1,
    layers: [
      { wave: 'pulse', duty: 0.25, freq: 290, freqEnd: 640, attack: 0.004, decay: 0.16, volume: 0.32, filter: soft(4000) },
    ],
  },
  land: {
    pitchRand: 2,
    layers: [
      { wave: 'noise', freq: 2400, attack: 0.001, decay: 0.07, volume: 0.42, filter: soft(700) },
      { wave: 'sine', freq: 130, freqEnd: 60, attack: 0.001, decay: 0.09, volume: 0.55 },
    ],
  },
  dash: {
    pitchRand: 1.5,
    layers: [
      { wave: 'noise', freq: 30000, attack: 0.01, decay: 0.17, volume: 0.62, filter: { type: 'bandpass', freq: 3000, freqEnd: 700, q: 1 } },
      { wave: 'saw', freq: 360, freqEnd: 170, attack: 0.005, decay: 0.12, volume: 0.18, filter: soft(1200) },
    ],
  },
  whoosh: {
    pitchRand: 2,
    layers: [
      { wave: 'noise', freq: 30000, attack: 0.05, decay: 0.2, volume: 0.8, filter: { type: 'bandpass', freq: 600, freqEnd: 3200, q: 1.4 } },
    ],
  },

  // ---- combat -----------------------------------------------------------
  hit_light: {
    pitchRand: 2,
    layers: [
      { wave: 'square', freq: 540, freqEnd: 170, attack: 0.001, decay: 0.07, punch: 0.4, volume: 0.36, filter: soft(3500) },
      { wave: 'noise', freq: 14000, attack: 0.001, decay: 0.045, volume: 0.35, filter: { type: 'bandpass', freq: 2500, q: 0.8 } },
    ],
  },
  hit_heavy: {
    pitchRand: 1.5,
    layers: [
      { wave: 'square', freq: 230, freqEnd: 55, attack: 0.001, decay: 0.18, punch: 0.6, volume: 0.38, filter: soft(2200) },
      { wave: 'noise', freq: 5000, freqEnd: 1200, attack: 0.001, decay: 0.2, volume: 0.45, filter: soft(2500) },
      { wave: 'sine', freq: 95, freqEnd: 40, attack: 0.001, decay: 0.25, volume: 0.7 },
    ],
  },
  block: {
    pitchRand: 1,
    layers: [
      { wave: 'square', freq: 1240, attack: 0.001, decay: 0.08, volume: 0.3, filter: { type: 'bandpass', freq: 2000, q: 2 } },
      { wave: 'square', freq: 1755, attack: 0.001, decay: 0.1, volume: 0.26, filter: { type: 'bandpass', freq: 2400, q: 2 } },
      { wave: 'noise', freq: 30000, attack: 0.0005, decay: 0.03, volume: 0.35, filter: { type: 'highpass', freq: 4000 } },
    ],
  },
  shoot: {
    pitchRand: 1.5,
    maxInstances: 6,
    layers: [
      { wave: 'pulse', duty: 0.5, freq: 1150, freqEnd: 210, attack: 0.001, decay: 0.12, volume: 0.3, filter: soft(4500) },
      { wave: 'noise', freq: 20000, attack: 0.0005, decay: 0.04, punch: 0.3, volume: 0.3, filter: soft(6000) },
    ],
  },
  explosion: {
    pitchRand: 1,
    layers: [
      { wave: 'noise', freq: 4500, freqEnd: 600, attack: 0.004, hold: 0.04, decay: 0.85, punch: 0.5, volume: 0.6, filter: { type: 'lowpass', freq: 3200, freqEnd: 260, q: 0.8 } },
      { wave: 'sine', freq: 85, freqEnd: 32, attack: 0.002, decay: 0.55, volume: 0.75 },
      { wave: 'noise', freq: 1800, attack: 0.002, decay: 0.3, volume: 0.3, delay: 0.03, filter: soft(500) },
    ],
  },
  ko: {
    layers: [
      { wave: 'square', freq: 880, freqEnd: 110, attack: 0.002, hold: 0.04, decay: 0.5, volume: 0.3, filter: soft(3000) },
      { wave: 'noise', freq: 9000, attack: 0.001, decay: 0.12, punch: 0.4, volume: 0.35, filter: soft(4000) },
      { wave: 'sine', freq: 110, freqEnd: 40, attack: 0.001, decay: 0.3, volume: 0.6 },
    ],
  },

  // ---- items ------------------------------------------------------------
  pickup: {
    pitchRand: 0.5,
    layers: [
      { wave: 'pulse', duty: 0.25, freq: 988, arp: { semis: [0, 12], step: 0.06 }, attack: 0.002, hold: 0.06, decay: 0.13, volume: 0.36, filter: soft(7000) },
    ],
  },
  powerup: {
    layers: [
      { wave: 'pulse', duty: 0.5, freq: 330, arp: { semis: [0, 4, 7, 12, 16, 19, 24], step: 0.045 }, attack: 0.002, hold: 0.3, decay: 0.18, volume: 0.3, vibrato: { rate: 12, depth: 0.15 }, filter: soft(5000) },
      { wave: 'triangle', freq: 165, arp: { semis: [0, 4, 7, 12, 16, 19, 24], step: 0.045 }, attack: 0.002, hold: 0.3, decay: 0.18, volume: 0.35 },
    ],
  },
  coin: {
    pitchRand: 0.3,
    maxInstances: 5,
    layers: [
      { wave: 'square', freq: 1047, arp: { semis: [0, 7], step: 0.065 }, attack: 0.001, hold: 0.08, decay: 0.28, volume: 0.26, filter: soft(6000) },
      { wave: 'sine', freq: 2094, arp: { semis: [0, 7], step: 0.065 }, attack: 0.001, hold: 0.05, decay: 0.2, volume: 0.15 },
    ],
  },
  bounce: {
    pitchRand: 2,
    layers: [
      { wave: 'sine', freq: 240, freqEnd: 560, slideTime: 0.12, attack: 0.002, decay: 0.24, volume: 0.5, vibrato: { rate: 16, depth: 0.6 } },
      { wave: 'triangle', freq: 120, freqEnd: 280, slideTime: 0.12, attack: 0.002, decay: 0.15, volume: 0.3 },
    ],
  },
  break: {
    pitchRand: 2,
    layers: [
      { wave: 'noise', freq: 9000, attack: 0.001, decay: 0.22, punch: 0.5, volume: 0.45, filter: { type: 'bandpass', freq: 1800, q: 0.8 } },
      { wave: 'square', freq: 300, freqEnd: 80, attack: 0.001, decay: 0.1, volume: 0.25, filter: soft(1500) },
      { wave: 'noise', freq: 16000, delay: 0.04, attack: 0.001, decay: 0.04, volume: 0.25, repeat: { count: 3, interval: 0.045, gain: 0.6 }, filter: { type: 'highpass', freq: 2500 } },
    ],
  },
  freeze: {
    layers: [
      { wave: 'sine', freq: 1760, arp: { semis: [0, 7, 12, 19], step: 0.04 }, attack: 0.002, hold: 0.15, decay: 0.35, volume: 0.28 },
      { wave: 'triangle', freq: 2637, attack: 0.01, decay: 0.45, volume: 0.15, vibrato: { rate: 22, depth: 0.25 } },
      { wave: 'noise', freq: 30000, attack: 0.02, decay: 0.4, volume: 0.15, filter: { type: 'highpass', freq: 8000 } },
    ],
  },
  alarm: {
    throttleMs: 300,
    maxInstances: 1,
    layers: [
      { wave: 'square', freq: 880, arp: { semis: [0, -5, 0, -5], step: 0.12 }, attack: 0.004, hold: 0.44, decay: 0.06, volume: 0.28, filter: soft(3000) },
      { wave: 'pulse', duty: 0.25, freq: 440, arp: { semis: [0, -5, 0, -5], step: 0.12 }, attack: 0.004, hold: 0.44, decay: 0.06, volume: 0.18, filter: soft(2500) },
    ],
  },
  splash: {
    pitchRand: 2,
    layers: [
      { wave: 'noise', freq: 9000, freqEnd: 2500, attack: 0.008, decay: 0.38, volume: 0.45, filter: { type: 'lowpass', freq: 4500, freqEnd: 800 } },
      { wave: 'sine', freq: 420, freqEnd: 150, attack: 0.002, decay: 0.1, volume: 0.35 },
    ],
  },

  // ---- outcome ----------------------------------------------------------
  win: {
    layers: [
      { wave: 'pulse', duty: 0.25, freq: 523, arp: { semis: [0, 4, 7, 12], step: 0.08 }, attack: 0.002, hold: 0.45, decay: 0.35, volume: 0.32, vibrato: { rate: 6, depth: 0.12 }, filter: soft(6000) },
      { wave: 'triangle', freq: 262, arp: { semis: [0, 4, 7, 12], step: 0.08 }, attack: 0.002, hold: 0.45, decay: 0.35, volume: 0.4 },
    ],
  },
  lose: {
    layers: [
      { wave: 'triangle', freq: 392, arp: { semis: [0, -1, -2, -4], step: 0.17 }, attack: 0.004, hold: 0.55, decay: 0.3, volume: 0.45, vibrato: { rate: 5, depth: 0.2 } },
      { wave: 'pulse', duty: 0.5, freq: 196, arp: { semis: [0, -1, -2, -4], step: 0.17 }, attack: 0.004, hold: 0.55, decay: 0.3, volume: 0.15, filter: soft(1500) },
    ],
  },
  cheer: {
    throttleMs: 250,
    maxInstances: 2,
    layers: [
      { wave: 'saw', freq: 310, freqEnd: 520, slideTime: 0.35, attack: 0.08, hold: 0.25, decay: 0.5, volume: 0.13, vibrato: { rate: 6.5, depth: 0.5 }, filter: soft(1500) },
      { wave: 'saw', freq: 370, freqEnd: 620, slideTime: 0.35, delay: 0.04, attack: 0.08, hold: 0.22, decay: 0.5, volume: 0.11, vibrato: { rate: 5.5, depth: 0.6 }, filter: soft(1700) },
      { wave: 'saw', freq: 260, freqEnd: 440, slideTime: 0.3, delay: 0.07, attack: 0.08, hold: 0.2, decay: 0.5, volume: 0.1, vibrato: { rate: 7.2, depth: 0.5 }, filter: soft(1300) },
      { wave: 'noise', freq: 20000, attack: 0.12, hold: 0.3, decay: 0.6, volume: 0.22, filter: { type: 'bandpass', freq: 1700, q: 0.6 } },
    ],
  },
  drumroll: {
    throttleMs: 300,
    maxInstances: 1,
    layers: [
      { wave: 'noise', freq: 24000, attack: 0.001, decay: 0.05, volume: 0.22, repeat: { count: 22, interval: 0.045, gain: 1.04 }, filter: { type: 'bandpass', freq: 2200, q: 0.8 } },
      { wave: 'triangle', freq: 200, attack: 0.001, decay: 0.04, volume: 0.15, repeat: { count: 22, interval: 0.045, gain: 1.03 } },
      { wave: 'noise', freq: 30000, delay: 0.99, attack: 0.002, decay: 0.8, volume: 0.35, filter: { type: 'highpass', freq: 4500 } },
      { wave: 'sine', freq: 150, freqEnd: 45, delay: 0.99, attack: 0.001, decay: 0.3, volume: 0.7 },
    ],
  },
};
