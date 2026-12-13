/**
 * Trigger Frenzy sound recipes (synth, no samples). Registered once per page.
 * Shared ids (alarm, coin, whoosh, ...) come from core; these are the game's own.
 */
import { audio, type SfxDef } from '@/core/audio';

const soft = (freq: number) => ({ type: 'lowpass' as const, freq, q: 0.7 });

export const TF_SFX: Record<string, SfxDef> = {
  // A soft "thoop" of compressed air plus a tiny pop: paintball, not gunfire.
  tf_shot: {
    pitchRand: 1.5, maxInstances: 6, throttleMs: 20,
    layers: [
      { wave: 'noise', freq: 9000, freqEnd: 2200, attack: 0.001, decay: 0.07, punch: 0.4, volume: 0.42, filter: { type: 'bandpass', freq: 1800, freqEnd: 700, q: 1.1 } },
      { wave: 'sine', freq: 260, freqEnd: 90, attack: 0.001, decay: 0.08, volume: 0.5 },
      { wave: 'pulse', duty: 0.25, freq: 620, freqEnd: 300, attack: 0.001, decay: 0.03, volume: 0.12, filter: soft(3000) },
    ],
  },
  tf_hose: {
    throttleMs: 50, maxInstances: 2,
    layers: [
      { wave: 'noise', freq: 16000, attack: 0.005, decay: 0.09, volume: 0.25, filter: { type: 'bandpass', freq: 2600, q: 0.8 } },
      { wave: 'sine', freq: 180, freqEnd: 120, attack: 0.002, decay: 0.05, volume: 0.25 },
    ],
  },
  // Wet slap where a ball lands.
  tf_splat: {
    pitchRand: 3, maxInstances: 6, throttleMs: 25,
    layers: [
      { wave: 'noise', freq: 5000, freqEnd: 1200, attack: 0.002, decay: 0.11, volume: 0.42, filter: { type: 'lowpass', freq: 2400, freqEnd: 500 } },
      { wave: 'sine', freq: 190, freqEnd: 70, attack: 0.001, decay: 0.06, volume: 0.3 },
    ],
  },
  // Target bells: low value = low "tok", high value = bright "ding".
  tf_ding_lo: {
    pitchRand: 0.4, maxInstances: 4,
    layers: [
      { wave: 'triangle', freq: 784, attack: 0.001, decay: 0.16, punch: 0.3, volume: 0.42 },
      { wave: 'square', freq: 1568, attack: 0.001, decay: 0.05, volume: 0.08, filter: soft(5000) },
    ],
  },
  tf_ding_mid: {
    pitchRand: 0.3, maxInstances: 4,
    layers: [
      { wave: 'triangle', freq: 1047, attack: 0.001, decay: 0.22, punch: 0.3, volume: 0.42 },
      { wave: 'sine', freq: 2093, attack: 0.001, decay: 0.14, volume: 0.18 },
    ],
  },
  tf_ding_hi: {
    pitchRand: 0.2, maxInstances: 4,
    layers: [
      { wave: 'square', freq: 1319, arp: { semis: [0, 5], step: 0.05 }, attack: 0.001, hold: 0.04, decay: 0.26, volume: 0.24, filter: soft(6000) },
      { wave: 'sine', freq: 2637, arp: { semis: [0, 5], step: 0.05 }, attack: 0.001, decay: 0.3, volume: 0.2 },
    ],
  },
  tf_gold: {
    maxInstances: 2,
    layers: [
      { wave: 'square', freq: 1047, arp: { semis: [0, 4, 7, 12, 16], step: 0.04 }, attack: 0.001, hold: 0.16, decay: 0.3, volume: 0.24, filter: soft(7000) },
      { wave: 'sine', freq: 2093, arp: { semis: [0, 4, 7, 12, 16], step: 0.04 }, attack: 0.001, hold: 0.16, decay: 0.3, volume: 0.16 },
    ],
  },
  // Empty marker: dry metal click.
  tf_dry: {
    throttleMs: 60, maxInstances: 2,
    layers: [
      { wave: 'noise', freq: 20000, attack: 0.0005, decay: 0.012, volume: 0.4, filter: { type: 'highpass', freq: 3000 } },
      { wave: 'square', freq: 2400, attack: 0.0005, decay: 0.01, volume: 0.12, filter: soft(6000), delay: 0.035 },
    ],
  },
  // Hopper refill: ratchet of balls, then a clack.
  tf_reload: {
    maxInstances: 2,
    layers: [
      { wave: 'noise', freq: 6000, attack: 0.001, decay: 0.02, volume: 0.3, repeat: { count: 5, interval: 0.035, gain: 0.9 }, filter: { type: 'bandpass', freq: 2200, q: 1.2 } },
      { wave: 'square', freq: 330, freqEnd: 220, attack: 0.001, decay: 0.05, volume: 0.25, delay: 0.19, filter: soft(2000) },
      { wave: 'pulse', duty: 0.25, freq: 880, arp: { semis: [0, 7], step: 0.05 }, attack: 0.001, decay: 0.08, volume: 0.18, delay: 0.21, filter: soft(5000) },
    ],
  },
  // Raccoon: quick high chitter.
  tf_chitter: {
    pitchRand: 1.5, throttleMs: 250, maxInstances: 2,
    layers: [
      { wave: 'pulse', duty: 0.25, freq: 1500, freqEnd: 1900, attack: 0.002, decay: 0.045, volume: 0.22, vibrato: { rate: 38, depth: 1.5 }, repeat: { count: 4, interval: 0.055, gain: 0.85 }, filter: soft(5000) },
    ],
  },
  // Raccoon gets bonked at the counter.
  tf_bonk: {
    pitchRand: 1, maxInstances: 3,
    layers: [
      { wave: 'square', freq: 420, freqEnd: 160, attack: 0.001, decay: 0.09, punch: 0.4, volume: 0.32, filter: soft(2600) },
      { wave: 'pulse', duty: 0.25, freq: 1700, freqEnd: 2300, attack: 0.002, decay: 0.05, volume: 0.14, vibrato: { rate: 40, depth: 1.5 }, delay: 0.04, filter: soft(5000) },
    ],
  },
  // Chased off: cartoon zip away.
  tf_zip: {
    layers: [
      { wave: 'pulse', duty: 0.25, freq: 500, freqEnd: 1800, slideTime: 0.22, attack: 0.002, decay: 0.26, volume: 0.24, filter: soft(5000) },
      { wave: 'noise', freq: 12000, attack: 0.01, decay: 0.2, volume: 0.12, filter: { type: 'bandpass', freq: 3000, q: 0.9 } },
    ],
  },
  // Sad trombone, four notes down.
  tf_trombone: {
    throttleMs: 400, maxInstances: 1,
    layers: [
      { wave: 'saw', freq: 294, arp: { semis: [0, -1, -2, -3], step: 0.2 }, attack: 0.01, hold: 0.82, decay: 0.25, volume: 0.24, vibrato: { rate: 6, depth: 0.35 }, filter: soft(1400) },
      { wave: 'triangle', freq: 147, arp: { semis: [0, -1, -2, -3], step: 0.2 }, attack: 0.01, hold: 0.82, decay: 0.25, volume: 0.3 },
    ],
  },
  // FULL ROW fanfare.
  tf_fanfare: {
    maxInstances: 1,
    layers: [
      { wave: 'square', freq: 523, arp: { semis: [0, 4, 7, 12, 7, 12], step: 0.07 }, attack: 0.002, hold: 0.42, decay: 0.25, volume: 0.24, filter: soft(5500) },
      { wave: 'pulse', duty: 0.25, freq: 262, arp: { semis: [0, 4, 7, 12, 7, 12], step: 0.07 }, attack: 0.002, hold: 0.42, decay: 0.25, volume: 0.18, filter: soft(4000) },
      { wave: 'triangle', freq: 131, attack: 0.002, hold: 0.42, decay: 0.25, volume: 0.35 },
    ],
  },
  // Bandit grabs the ammo bag.
  tf_steal: {
    maxInstances: 1,
    layers: [
      { wave: 'noise', freq: 8000, freqEnd: 2000, attack: 0.005, decay: 0.2, volume: 0.3, filter: { type: 'bandpass', freq: 1500, q: 0.8 } },
      { wave: 'square', freq: 660, arp: { semis: [0, -3, -6, -9], step: 0.06 }, attack: 0.002, hold: 0.22, decay: 0.12, volume: 0.22, filter: soft(3000) },
    ],
  },
  // Crate / disc break.
  tf_crack: {
    pitchRand: 2, maxInstances: 3,
    layers: [
      { wave: 'noise', freq: 4000, attack: 0.001, decay: 0.09, punch: 0.5, volume: 0.4, filter: soft(3000) },
      { wave: 'square', freq: 200, freqEnd: 90, attack: 0.001, decay: 0.07, volume: 0.25, filter: soft(1500) },
    ],
  },
  tf_tick: {
    throttleMs: 200,
    layers: [{ wave: 'square', freq: 1760, attack: 0.001, decay: 0.03, volume: 0.18, filter: soft(5000) }],
  },
};

let registered = false;

export function registerTriggerSfx(): void {
  if (registered) return;
  registered = true;
  for (const [id, def] of Object.entries(TF_SFX)) audio.registerSfx(id, def);
}
