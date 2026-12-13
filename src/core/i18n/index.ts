import { STRINGS } from '@/data/strings';

const table: Record<string, string> = { ...STRINGS };

const PLACEHOLDER = /\{(\w+)\}/g;

/**
 * Looks up a UI string. Missing key returns the key itself so gaps are visible, not fatal.
 * `{name}` placeholders are filled from `params`; unknown placeholders are left as written.
 */
export function t(key: string, params?: Record<string, string | number>): string {
  const text = table[key];
  if (text === undefined) return key;
  if (!params) return text;
  return text.replace(PLACEHOLDER, (whole, name: string) => {
    const v = params[name];
    return v === undefined ? whole : String(v);
  });
}

/**
 * Adds a namespace of strings. Keys are stored as `${namespace}.${key}`; a key that already starts
 * with `${namespace}.` is not prefixed twice. Later registrations override earlier ones.
 */
export function registerStrings(namespace: string, strings: Record<string, string>): void {
  const prefix = `${namespace}.`;
  for (const [k, v] of Object.entries(strings)) {
    table[k.startsWith(prefix) ? k : prefix + k] = v;
  }
}

export function hasString(key: string): boolean {
  return table[key] !== undefined;
}
