/** Training settings and how they map onto the sim's `ArenaRules`. Pure. */
import type { ArenaRules } from '../sim/types';
import { DUMMY_MODES, type DummyMode } from './dummy';

export interface TrainingSettings {
  dummy: DummyMode;
  /** Health refills after every combo (everyone). */
  refill: boolean;
  /** Meter always full (humans). */
  meter: boolean;
  /** Ammo unlimited (humans). */
  ammo: boolean;
  /** Draw hurtboxes and hitboxes. */
  hitboxes: boolean;
}

export const DEFAULT_TRAINING: TrainingSettings = { dummy: 'stand', refill: true, meter: false, ammo: true, hitboxes: false };

export type TrainingToggle = 'refill' | 'meter' | 'ammo' | 'hitboxes';

/** Next / previous dummy mode (wraps). */
export function cycleDummy(mode: DummyMode, dir: -1 | 1): DummyMode {
  const i = DUMMY_MODES.indexOf(mode);
  return DUMMY_MODES[(i + dir + DUMMY_MODES.length) % DUMMY_MODES.length];
}

/** Write the toggles into the sim's live rules. `human[i]` is true for seats a person plays. */
export function applyTrainingRules(rules: ArenaRules, s: TrainingSettings, human: readonly boolean[]): void {
  for (let i = 0; i < human.length; i++) {
    rules.refillHealth[i] = s.refill;
    rules.meterFull[i] = s.meter && human[i];
    rules.infiniteAmmo[i] = s.ammo && human[i];
  }
  rules.noFinisher = true;
}
