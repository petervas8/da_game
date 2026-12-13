import { BUTTON_IDS, type ButtonId } from '@/core/contracts';
import type { KeyboardScheme } from './types';

export type BindingTable = Record<ButtonId, string[]>;

const KB1: BindingTable = {
  up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'],
  a: ['KeyF'], x: ['KeyG'], y: ['KeyH'], b: ['KeyR'],
  l: ['KeyQ'], r: ['KeyE'], start: ['Escape'], select: ['Tab'],
};

const KB2: BindingTable = {
  up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
  a: ['KeyK', 'Numpad1'], x: ['KeyL', 'Numpad2'], y: ['Semicolon', 'Numpad3'], b: ['KeyO', 'Numpad0'],
  l: ['KeyI'], r: ['KeyP'], start: ['Enter'], select: ['Backspace'],
};

export function defaultBindings(scheme: KeyboardScheme): BindingTable {
  return cloneTable(scheme === 'kb1' ? KB1 : KB2);
}

export function cloneTable(t: BindingTable): BindingTable {
  const out = {} as BindingTable;
  for (const b of BUTTON_IDS) out[b] = [...(t[b] ?? [])];
  return out;
}

/** Merges stored (untrusted) data over defaults: unknown buttons dropped, missing ones defaulted. */
export function mergeStored(scheme: KeyboardScheme, stored: Record<string, string[]> | undefined): BindingTable {
  const out = defaultBindings(scheme);
  if (!stored) return out;
  for (const b of BUTTON_IDS) {
    const v = stored[b];
    if (Array.isArray(v) && v.every((c) => typeof c === 'string')) out[b] = [...v];
  }
  return out;
}
