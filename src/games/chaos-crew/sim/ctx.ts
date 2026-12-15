import type { Rng } from '@/core/rng';
import type { Difficulty } from '../data/levels';
import type { ArenaDef, ChaosEvent, ChaosState } from './types';

/** Private working context shared by the sim modules (not exposed to scenes). */
export interface Ctx {
  state: ChaosState;
  rng: Rng;
  /** Events produced during the current tick. */
  events: ChaosEvent[];
  arena: ArenaDef;
  difficulty: Difficulty;
  arenaSetting: string;
  nextId: number;
  /** Ticks until the director may spawn again. */
  directorCooldown: number;
  /** Ticks until the next power-up spawn (counts only while playing). */
  pickupTimer: number;
  /** Ticks until the next elevator group (Nakatomato Plaza). */
  elevatorTimer: number;
}
