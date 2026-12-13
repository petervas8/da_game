import type { Rng } from '@/core/rng';
import { THEMES, type ThemeDef } from '../data/themes';
import type { TriggerEvent, TriggerState } from './types';

/** Everything a sim helper needs for one tick. */
export interface Ctx {
  s: TriggerState;
  rng: Rng;
  ev: TriggerEvent[];
}

export const themeOf = (s: TriggerState): ThemeDef => THEMES[s.theme];
export const newId = (s: TriggerState): number => s.nextId++;
export const isBusy = (s: TriggerState, id: string): boolean => s.busy[id] === true;
