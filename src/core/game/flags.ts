/**
 * URL flags (ARCHITECTURE 8): `?seed=123` fixes seeds, `?mute=1` mutes audio, `?fast=1` shortens
 * intros, countdowns and transitions, `?dev=1` opens the DevLauncher first.
 * `?scene=` is deliberately not supported: tests drive the real flow.
 */
export interface UrlFlags {
  seed: number | null;
  mute: boolean;
  fast: boolean;
  dev: boolean;
}

export function parseFlags(search: string): UrlFlags {
  const p = new URLSearchParams(search);
  const on = (k: string) => {
    const v = p.get(k);
    return v !== null && v !== '0' && v !== 'false';
  };
  const seedText = p.get('seed');
  const seed = seedText !== null && seedText.trim() !== '' && Number.isFinite(Number(seedText))
    ? Math.floor(Number(seedText)) >>> 0
    : null;
  return { seed, mute: on('mute'), fast: on('fast'), dev: on('dev') };
}

const search = typeof location !== 'undefined' ? location.search : '';

export const flags: UrlFlags = parseFlags(search);

/** Duration helper: `?fast=1` cuts waits to a fifth (never below 1 ms). */
export function fastMs(ms: number): number {
  return flags.fast ? Math.max(1, Math.round(ms / 5)) : ms;
}
