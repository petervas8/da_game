/**
 * Pure rules for the rules card: when it shows, which seats are ready, how big an icon is drawn.
 * No Phaser here, so unit tests can reach all of it.
 */
import type { PlayerSlot } from '@/core/contracts';
import type { RulesCardSetting } from '@/core/settings';

export interface ShowRulesInput {
  mode: RulesCardSetting;
  hasHowTo: boolean;
  /** Games whose card was already shown once. */
  seen: Readonly<Record<string, boolean>>;
  gameId: string;
  /** `?fast=1` test runs skip the card. */
  fast: boolean;
}

export function shouldShowRules(i: ShowRulesInput): boolean {
  if (!i.hasHowTo || i.fast || i.mode === 'off') return false;
  return i.mode === 'always' || !i.seen[i.gameId];
}

/** CPUs (and seats with no device) are ready at once; humans need their own A. */
export function initialReady(seats: readonly PlayerSlot[]): Record<number, boolean> {
  const out: Record<number, boolean> = {};
  for (const s of seats) out[s.index] = s.isBot || s.deviceId === null;
  return out;
}

export function everyoneReady(seats: readonly PlayerSlot[], ready: Readonly<Record<number, boolean>>): boolean {
  return seats.every((s) => ready[s.index] === true);
}

/** Largest whole-number scale (at least 1) at which a w x h sprite fits the box. Never fractional. */
export function iconScale(w: number, h: number, boxW: number, boxH: number): number {
  if (w <= 0 || h <= 0) return 1;
  return Math.max(1, Math.floor(Math.min(boxW / w, boxH / h)));
}
