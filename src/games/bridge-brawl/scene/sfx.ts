/**
 * Bridge Brawl sound recipes (runtime synth, no samples). Shared ids (whoosh, explosion, coin,
 * cheer...) come from core; these are the game's own. Registered once per page.
 */
import { audio, type SfxDef } from '@/core/audio';

const soft = (freq: number) => ({ type: 'lowpass' as const, freq, q: 0.7 });

export const BB_SFX: Record<string, SfxDef> = {
  // Shield return: a firm "tonk". The scene raises `rate` with ball speed, so a rally climbs in pitch.
  bb_paddle: {
    maxInstances: 4, throttleMs: 20,
    layers: [
      { wave: 'pulse', duty: 0.25, freq: 523, freqEnd: 392, attack: 0.001, decay: 0.08, punch: 0.5, volume: 0.42, filter: soft(4200) },
      { wave: 'triangle', freq: 262, attack: 0.001, decay: 0.09, volume: 0.45 },
      { wave: 'noise', freq: 9000, attack: 0.001, decay: 0.02, volume: 0.14, filter: { type: 'highpass', freq: 2500 } },
    ],
  },
  // Wall tick: tiny and dry so it never masks bricks.
  bb_wall: {
    maxInstances: 3, throttleMs: 40, pitchRand: 1,
    layers: [{ wave: 'triangle', freq: 1320, attack: 0.0005, decay: 0.03, volume: 0.26 }],
  },
  // Colour brick: glassy toy pop.
  bb_brick: {
    maxInstances: 5, throttleMs: 18, pitchRand: 2,
    layers: [
      { wave: 'square', freq: 880, freqEnd: 1320, slideTime: 0.03, attack: 0.001, decay: 0.07, volume: 0.24, filter: soft(5000) },
      { wave: 'noise', freq: 14000, attack: 0.001, decay: 0.05, volume: 0.18, filter: { type: 'bandpass', freq: 3200, q: 1 } },
    ],
  },
  // Big brick first hit: heavy clunk.
  bb_brick_heavy: {
    maxInstances: 3, throttleMs: 30,
    layers: [
      { wave: 'square', freq: 196, freqEnd: 130, attack: 0.001, decay: 0.1, punch: 0.4, volume: 0.34, filter: soft(1800) },
      { wave: 'noise', freq: 3000, attack: 0.001, decay: 0.06, volume: 0.22, filter: soft(1500) },
    ],
  },
  // Plank: hollow wooden knock + a bright "ka-ching" tail: the brick players hunt.
  bb_plank: {
    maxInstances: 4, throttleMs: 25,
    layers: [
      { wave: 'triangle', freq: 330, freqEnd: 220, attack: 0.001, decay: 0.09, punch: 0.5, volume: 0.5 },
      { wave: 'noise', freq: 2400, attack: 0.001, decay: 0.05, volume: 0.25, filter: { type: 'bandpass', freq: 900, q: 1.4 } },
      { wave: 'pulse', duty: 0.125, freq: 988, arp: { semis: [0, 7], step: 0.05 }, delay: 0.04, attack: 0.001, decay: 0.12, volume: 0.22, filter: soft(6000) },
    ],
  },
  // Stone: metallic clink, clearly "no damage".
  bb_stone: {
    maxInstances: 3, throttleMs: 40, pitchRand: 1.5,
    layers: [
      { wave: 'square', freq: 1760, attack: 0.0005, decay: 0.05, volume: 0.14, filter: { type: 'bandpass', freq: 2600, q: 3 } },
      { wave: 'triangle', freq: 2637, attack: 0.0005, decay: 0.09, volume: 0.16 },
    ],
  },
  // A plank lands on the bridge strip.
  bb_plank_land: {
    maxInstances: 2,
    layers: [
      { wave: 'sine', freq: 180, freqEnd: 90, attack: 0.001, decay: 0.1, volume: 0.5 },
      { wave: 'noise', freq: 2000, attack: 0.001, decay: 0.07, volume: 0.25, filter: soft(1200) },
    ],
  },
  // Goal: rising sting.
  bb_goal: {
    maxInstances: 2,
    layers: [
      { wave: 'pulse', duty: 0.25, freq: 523, arp: { semis: [0, 4, 7, 12], step: 0.06 }, attack: 0.002, hold: 0.24, decay: 0.2, volume: 0.36, filter: soft(6000) },
      { wave: 'triangle', freq: 262, arp: { semis: [0, 4, 7, 12], step: 0.06 }, attack: 0.002, hold: 0.24, decay: 0.2, volume: 0.32 },
      { wave: 'noise', freq: 12000, freqEnd: 3000, attack: 0.01, decay: 0.3, volume: 0.12, filter: { type: 'bandpass', freq: 3000, q: 0.8 } },
    ],
  },
  // Own goal / lost ball: sad descending blip.
  bb_lost: {
    maxInstances: 2,
    layers: [
      { wave: 'pulse', duty: 0.5, freq: 440, freqEnd: 220, attack: 0.002, hold: 0.05, decay: 0.22, volume: 0.3, filter: soft(2500) },
      { wave: 'triangle', freq: 220, freqEnd: 110, attack: 0.002, decay: 0.26, volume: 0.3 },
    ],
  },
  // Multiplier pickup: bright arpeggio (x3 plays it a step higher via rate).
  bb_mult: {
    layers: [
      { wave: 'pulse', duty: 0.125, freq: 784, arp: { semis: [0, 4, 7, 12, 16], step: 0.04 }, attack: 0.001, hold: 0.18, decay: 0.15, volume: 0.32, filter: soft(7000) },
      { wave: 'sine', freq: 1568, arp: { semis: [0, 4, 7, 12, 16], step: 0.04 }, attack: 0.001, hold: 0.18, decay: 0.15, volume: 0.18 },
    ],
  },
  // Jinx: wobbly downer.
  bb_jinx: {
    layers: [
      { wave: 'square', freq: 392, freqEnd: 196, attack: 0.002, decay: 0.35, volume: 0.26, vibrato: { rate: 9, depth: 0.8 }, filter: soft(2200) },
      { wave: 'triangle', freq: 185, freqEnd: 92, attack: 0.002, decay: 0.38, volume: 0.3 },
    ],
  },
  // Score card row tally.
  bb_tally: {
    throttleMs: 30, maxInstances: 2,
    layers: [{ wave: 'pulse', duty: 0.25, freq: 1047, attack: 0.0005, decay: 0.03, volume: 0.22, filter: soft(5000) }],
  },
};

let registered = false;

export function registerBridgeSfx(): void {
  if (registered) return;
  registered = true;
  for (const [id, def] of Object.entries(BB_SFX)) audio.registerSfx(id, def);
}
