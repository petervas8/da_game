/**
 * Action Arena sound recipes (synth, no samples). Shared ids (hit_light, hit_heavy, block, whoosh,
 * jump, land, explosion, ko, ...) come from core; these are the game's own.
 */
import { audio, type SfxDef } from '@/core/audio';

export const ARENA_SFX: Record<string, SfxDef> = {
  // Heavy charge hum that rises with the level.
  aa_charge: {
    maxInstances: 2, throttleMs: 80,
    layers: [
      { wave: 'square', freq: 180, freqEnd: 360, attack: 0.02, decay: 0.25, volume: 0.16, filter: { type: 'lowpass', freq: 1400, q: 0.8 } },
      { wave: 'sine', freq: 90, freqEnd: 180, attack: 0.02, decay: 0.25, volume: 0.3 },
    ],
  },
  // Two blades meeting: bright metallic ring.
  aa_clash: {
    maxInstances: 2,
    layers: [
      { wave: 'square', freq: 1760, freqEnd: 1500, attack: 0.001, decay: 0.18, volume: 0.16, filter: { type: 'bandpass', freq: 2400, q: 3 } },
      { wave: 'triangle', freq: 2640, attack: 0.001, decay: 0.25, volume: 0.2 },
      { wave: 'noise', freq: 9000, attack: 0.001, decay: 0.04, volume: 0.25, filter: { type: 'highpass', freq: 3000 } },
    ],
  },
  // Glass shield bursting.
  aa_shield_break: {
    layers: [
      { wave: 'noise', freq: 12000, freqEnd: 3000, attack: 0.001, decay: 0.35, punch: 0.4, volume: 0.45, filter: { type: 'highpass', freq: 2000 } },
      { wave: 'triangle', freq: 1320, freqEnd: 660, attack: 0.001, decay: 0.3, volume: 0.22 },
    ],
  },
  // The KO blast at the screen edge: deep boom plus a whoosh tail.
  aa_ko_blast: {
    layers: [
      { wave: 'sine', freq: 120, freqEnd: 40, attack: 0.002, decay: 0.5, punch: 0.6, volume: 0.6 },
      { wave: 'noise', freq: 6000, freqEnd: 800, attack: 0.002, decay: 0.45, volume: 0.35, filter: { type: 'lowpass', freq: 3000, freqEnd: 400 } },
    ],
  },
  // Crane motor whirr when a drop starts.
  aa_crane: {
    maxInstances: 1,
    layers: [
      { wave: 'pulse', duty: 0.3, freq: 110, freqEnd: 140, attack: 0.03, decay: 0.5, volume: 0.12, filter: { type: 'lowpass', freq: 900 } },
    ],
  },
  // Counter flash: a quick rising zing.
  aa_counter: {
    layers: [
      { wave: 'square', freq: 660, freqEnd: 1980, attack: 0.001, decay: 0.16, volume: 0.16, filter: { type: 'lowpass', freq: 5000 } },
      { wave: 'triangle', freq: 1320, attack: 0.001, decay: 0.2, volume: 0.15 },
    ],
  },
  // Shield taking a hit: dull thunk.
  aa_shield_hit: {
    maxInstances: 3, throttleMs: 30, pitchRand: 1,
    layers: [
      { wave: 'triangle', freq: 330, freqEnd: 220, attack: 0.001, decay: 0.09, volume: 0.35 },
      { wave: 'noise', freq: 4000, attack: 0.001, decay: 0.03, volume: 0.15, filter: { type: 'bandpass', freq: 1200, q: 1 } },
    ],
  },
};

/** Kit sfx names that are not shared ids map to the game's own recipes. */
export const SFX_ALIAS: Record<string, string> = { charge: 'aa_charge' };

let registered = false;

export function registerArenaSfx(): void {
  if (registered) return;
  registered = true;
  for (const [id, def] of Object.entries(ARENA_SFX)) audio.registerSfx(id, def);
}
