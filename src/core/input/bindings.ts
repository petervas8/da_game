import { BUTTON_IDS, type ButtonId } from '@/core/contracts';
import type { KeyboardScheme } from './types';

export type BindingTable = Record<ButtonId, string[]>;

const KB1: BindingTable = {
  up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'],
  a: ['KeyF'], x: ['KeyG'], y: ['KeyH'], b: ['KeyR'],
  l: ['KeyQ'], r: ['KeyE'], l2: ['KeyZ'], r2: ['KeyX'], start: ['Escape'], select: ['Tab'],
};

const KB2: BindingTable = {
  up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
  a: ['KeyK', 'Numpad1'], x: ['KeyL', 'Numpad2'], y: ['Semicolon', 'Numpad3'], b: ['KeyO', 'Numpad0'],
  l: ['KeyI'], r: ['KeyP'], l2: ['Comma'], r2: ['Period'], start: ['Enter'], select: ['Backspace'],
};

export function defaultBindings(scheme: KeyboardScheme): BindingTable {
  return cloneTable(scheme === 'kb1' ? KB1 : KB2);
}

export function cloneTable(t: BindingTable): BindingTable {
  const out = {} as BindingTable;
  for (const b of BUTTON_IDS) out[b] = [...(t[b] ?? [])];
  return out;
}

/**
 * Merges stored (untrusted) data over defaults: unknown buttons dropped, missing ones defaulted.
 * `taken` lists keys the stored tables already use. A button that was added after the player saved
 * their keys (L2/R2) must not get a default key they have since given to something else.
 */
export function mergeStored(
  scheme: KeyboardScheme,
  stored: Record<string, string[]> | undefined,
  taken: ReadonlySet<string> = new Set(),
): BindingTable {
  const out = defaultBindings(scheme);
  if (!stored && taken.size === 0) return out;
  for (const b of BUTTON_IDS) {
    const v = stored?.[b];
    if (Array.isArray(v) && v.every((c) => typeof c === 'string')) out[b] = [...v];
    else out[b] = out[b].filter((c) => !taken.has(c));
  }
  return out;
}

/** Every key code a stored (untrusted) table really uses. */
export function storedCodes(stored: Record<string, string[]> | undefined): Set<string> {
  const used = new Set<string>();
  if (!stored) return used;
  for (const b of BUTTON_IDS) {
    const v = stored[b];
    if (Array.isArray(v) && v.every((c) => typeof c === 'string')) for (const c of v) used.add(c);
  }
  return used;
}
