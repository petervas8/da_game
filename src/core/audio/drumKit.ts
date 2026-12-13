/**
 * The synth drum kit used by every track. One letter per hit in drum lanes
 * (see src/data/music/README.md). Uppercase in a lane = accented hit.
 */
import type { SfxLayer } from './types';

export const DRUM_KIT: Record<string, SfxLayer[]> = {
  // kick: pitch-dropping sine thump + tiny click for attack
  k: [
    { wave: 'sine', freq: 160, freqEnd: 44, slideTime: 0.1, attack: 0.001, decay: 0.24, punch: 0.4, volume: 1 },
    { wave: 'square', freq: 1400, freqEnd: 300, attack: 0.0005, decay: 0.012, volume: 0.18, filter: { type: 'lowpass', freq: 3500 } },
  ],
  // snare: band-passed noise + short tonal body
  s: [
    { wave: 'noise', freq: 24000, attack: 0.001, decay: 0.15, volume: 0.62, filter: { type: 'bandpass', freq: 2600, q: 0.7 } },
    { wave: 'triangle', freq: 230, freqEnd: 165, attack: 0.001, decay: 0.08, volume: 0.6 },
  ],
  h: [{ wave: 'noise', freq: 30000, attack: 0.0005, decay: 0.04, volume: 0.6, filter: { type: 'highpass', freq: 6500 } }],
  o: [{ wave: 'noise', freq: 30000, attack: 0.001, decay: 0.2, volume: 0.45, filter: { type: 'highpass', freq: 6000 } }],
  c: [
    { wave: 'noise', freq: 30000, attack: 0.002, decay: 0.95, volume: 0.3, filter: { type: 'highpass', freq: 4800 } },
    { wave: 'noise', freq: 14000, attack: 0.002, decay: 0.45, volume: 0.14, filter: { type: 'bandpass', freq: 6200, q: 0.8 } },
  ],
  // ride / bell
  r: [
    { wave: 'square', freq: 2480, attack: 0.001, decay: 0.22, volume: 0.08, filter: { type: 'bandpass', freq: 5000, q: 2 } },
    { wave: 'noise', freq: 30000, attack: 0.001, decay: 0.28, volume: 0.12, filter: { type: 'highpass', freq: 8500 } },
  ],
  // clap: three quick bursts then a short tail
  p: [
    { wave: 'noise', freq: 24000, attack: 0.0005, decay: 0.012, volume: 0.5, repeat: { count: 3, interval: 0.011 }, filter: { type: 'bandpass', freq: 1500, q: 1.4 } },
    { wave: 'noise', freq: 24000, delay: 0.033, attack: 0.001, decay: 0.13, volume: 0.45, filter: { type: 'bandpass', freq: 1300, q: 1.1 } },
  ],
  t: [{ wave: 'sine', freq: 280, freqEnd: 170, attack: 0.001, decay: 0.18, punch: 0.3, volume: 0.62 }],
  m: [{ wave: 'sine', freq: 200, freqEnd: 125, attack: 0.001, decay: 0.2, punch: 0.3, volume: 0.66 }],
  f: [{ wave: 'sine', freq: 140, freqEnd: 82, attack: 0.001, decay: 0.26, punch: 0.3, volume: 0.72 }],
  // latin percussion
  b: [
    { wave: 'sine', freq: 560, freqEnd: 450, attack: 0.001, decay: 0.09, volume: 0.42 },
    { wave: 'noise', freq: 20000, attack: 0.0005, decay: 0.012, volume: 0.1, filter: { type: 'bandpass', freq: 2200 } },
  ],
  n: [
    { wave: 'sine', freq: 340, freqEnd: 290, attack: 0.001, decay: 0.17, volume: 0.48 },
    { wave: 'noise', freq: 20000, attack: 0.0005, decay: 0.012, volume: 0.1, filter: { type: 'bandpass', freq: 1600 } },
  ],
  w: [
    { wave: 'square', freq: 560, attack: 0.001, decay: 0.24, volume: 0.13, filter: { type: 'bandpass', freq: 900, q: 1.2 } },
    { wave: 'square', freq: 845, attack: 0.001, decay: 0.24, volume: 0.13, filter: { type: 'bandpass', freq: 900, q: 1.2 } },
  ],
  e: [
    { wave: 'sine', freq: 760, freqEnd: 640, attack: 0.001, decay: 0.13, volume: 0.32 },
    { wave: 'noise', freq: 24000, attack: 0.0005, decay: 0.05, volume: 0.16, filter: { type: 'bandpass', freq: 3200, q: 1 } },
  ],
  z: [{ wave: 'noise', freq: 30000, attack: 0.014, decay: 0.05, volume: 0.22, filter: { type: 'highpass', freq: 5200 } }],
  x: [
    { wave: 'triangle', freq: 1750, attack: 0.0005, decay: 0.022, volume: 0.32 },
    { wave: 'noise', freq: 24000, attack: 0.0005, decay: 0.02, volume: 0.22, filter: { type: 'bandpass', freq: 3200, q: 1 } },
  ],
};

export const DRUM_LETTERS = Object.keys(DRUM_KIT);
