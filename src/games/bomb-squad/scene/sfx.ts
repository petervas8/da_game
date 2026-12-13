/**
 * Bomb Squad sound recipes (synth, no samples; ART_NEEDS 5). Registered once per page.
 * Shared ids (explosion, powerup, pickup, alarm, whoosh...) come from core.
 */
import { audio, type SfxDef } from '@/core/audio';

const low = (freq: number, freqEnd?: number) => ({ type: 'lowpass' as const, freq, freqEnd, q: 0.7 });

export const BS_SFX: Record<string, SfxDef> = {
  // A heavy "thunk" on the floor plus the fuse catching.
  bs_drop: {
    pitchRand: 1, maxInstances: 4,
    layers: [
      { wave: 'sine', freq: 150, freqEnd: 55, attack: 0.001, decay: 0.12, punch: 0.5, volume: 0.7 },
      { wave: 'noise', freq: 4000, attack: 0.001, decay: 0.04, volume: 0.25, filter: low(1800) },
      { wave: 'noise', freq: 22000, attack: 0.01, decay: 0.12, volume: 0.12, delay: 0.05, filter: { type: 'highpass', freq: 5000 } },
    ],
  },
  // Bigger than the shared explosion: sub thump + crunchy body + hiss tail.
  bs_boom: {
    pitchRand: 1.5, maxInstances: 5, throttleMs: 40,
    layers: [
      { wave: 'sine', freq: 110, freqEnd: 32, attack: 0.001, decay: 0.42, punch: 0.6, volume: 0.9 },
      { wave: 'noise', freq: 2200, freqEnd: 600, attack: 0.001, hold: 0.04, decay: 0.45, punch: 0.4, volume: 0.75, filter: low(3200, 400) },
      { wave: 'noise', freq: 18000, attack: 0.002, decay: 0.25, volume: 0.22, filter: { type: 'highpass', freq: 3000 } },
    ],
  },
  bs_crate: {
    pitchRand: 2, maxInstances: 4, throttleMs: 35,
    layers: [
      { wave: 'noise', freq: 6000, freqEnd: 1500, attack: 0.001, decay: 0.09, volume: 0.45, filter: { type: 'bandpass', freq: 1400, q: 1.2 } },
      { wave: 'square', freq: 220, freqEnd: 110, attack: 0.001, decay: 0.05, volume: 0.12, filter: low(1200), repeat: { count: 3, interval: 0.035, gain: 0.6 } },
    ],
  },
  bs_capped: {
    layers: [{ wave: 'triangle', freq: 330, freqEnd: 260, attack: 0.001, decay: 0.12, volume: 0.4 }],
  },
  bs_pu_burn: {
    maxInstances: 3,
    layers: [
      { wave: 'noise', freq: 20000, attack: 0.01, decay: 0.35, volume: 0.3, filter: { type: 'highpass', freq: 2500 } },
      { wave: 'square', freq: 880, freqEnd: 220, attack: 0.001, decay: 0.2, volume: 0.08, filter: low(3000) },
    ],
  },
  bs_kick: {
    pitchRand: 1,
    layers: [
      { wave: 'sine', freq: 200, freqEnd: 70, attack: 0.001, decay: 0.08, punch: 0.5, volume: 0.6 },
      { wave: 'noise', freq: 9000, attack: 0.02, decay: 0.25, volume: 0.2, filter: { type: 'bandpass', freq: 900, freqEnd: 300, q: 1 } },
    ],
  },
  bs_stop: {
    pitchRand: 1,
    layers: [
      { wave: 'square', freq: 520, freqEnd: 300, attack: 0.001, decay: 0.04, volume: 0.2, filter: low(2500) },
      { wave: 'sine', freq: 160, freqEnd: 90, attack: 0.001, decay: 0.06, volume: 0.4 },
    ],
  },
  bs_teleport: {
    maxInstances: 2,
    layers: [
      { wave: 'square', freq: 300, freqEnd: 1600, attack: 0.002, decay: 0.28, volume: 0.22, vibrato: { rate: 30, depth: 1 }, filter: low(5000) },
      { wave: 'sine', freq: 600, freqEnd: 2400, attack: 0.002, decay: 0.3, volume: 0.25 },
    ],
  },
  bs_shield_up: {
    layers: [
      { wave: 'sine', freq: 1047, arp: { semis: [0, 7, 12, 19], step: 0.05 }, attack: 0.002, hold: 0.12, decay: 0.3, volume: 0.35 },
      { wave: 'triangle', freq: 2093, arp: { semis: [0, 7, 12], step: 0.05 }, attack: 0.002, decay: 0.25, volume: 0.15 },
    ],
  },
  bs_shield_pop: {
    layers: [
      { wave: 'noise', freq: 20000, attack: 0.001, decay: 0.2, volume: 0.35, filter: { type: 'highpass', freq: 4000 } },
      { wave: 'sine', freq: 1800, freqEnd: 600, attack: 0.001, decay: 0.18, volume: 0.3, repeat: { count: 3, interval: 0.04, gain: 0.6 } },
    ],
  },
  bs_steel_slam: {
    maxInstances: 3, throttleMs: 50,
    layers: [
      { wave: 'sine', freq: 90, freqEnd: 40, attack: 0.001, decay: 0.3, punch: 0.6, volume: 0.85 },
      { wave: 'square', freq: 440, freqEnd: 410, attack: 0.001, decay: 0.35, volume: 0.12, filter: { type: 'bandpass', freq: 1200, q: 4 } },
      { wave: 'noise', freq: 3000, attack: 0.001, decay: 0.12, volume: 0.4, filter: low(2000) },
    ],
  },
  bs_sudden_death: {
    maxInstances: 1,
    layers: [
      { wave: 'saw', freq: 440, freqEnd: 880, slideTime: 0.3, attack: 0.01, hold: 0.3, decay: 0.2, volume: 0.25, filter: low(3000), repeat: { count: 2, interval: 0.55, gain: 0.9 } },
      { wave: 'square', freq: 220, freqEnd: 440, slideTime: 0.3, attack: 0.01, hold: 0.3, decay: 0.2, volume: 0.12, filter: low(1500), repeat: { count: 2, interval: 0.55, gain: 0.9 } },
    ],
  },
  bs_siren: {
    maxInstances: 1,
    layers: [
      { wave: 'square', freq: 700, freqEnd: 950, slideTime: 0.22, attack: 0.01, hold: 0.2, decay: 0.08, volume: 0.18, filter: low(3500), repeat: { count: 3, interval: 0.3, gain: 0.9 } },
    ],
  },
  bs_skid: {
    throttleMs: 200,
    layers: [{ wave: 'noise', freq: 14000, attack: 0.005, decay: 0.12, volume: 0.15, filter: { type: 'bandpass', freq: 3500, freqEnd: 2500, q: 3 } }],
  },
};

let registered = false;

export function registerBombSfx(): void {
  if (registered) return;
  registered = true;
  for (const [id, def] of Object.entries(BS_SFX)) audio.registerSfx(id, def);
}
