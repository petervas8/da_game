import type { SettingValue } from '@/core/contracts';

/** Persistent player preferences. Shape is a cross-agent contract (ARCHITECTURE 4.2). */
export interface SettingsData {
  masterVolume: number; musicVolume: number; sfxVolume: number; voiceVolume: number; // 0..1
  subtitles: boolean;
  screenShake: number; // 0..1
  flashes: boolean; // false = reduce flashing
  reducedMotion: boolean;
  highContrastTags: boolean;
  integerScaling: boolean;
  rumble: boolean;
  /** On-screen touch controls: 'auto' detects a phone or tablet. */
  touchControls: TouchControlsSetting;
  /** When the rules card shows before a match. */
  rulesCard: RulesCardSetting;
  /** 'hd' draws at a higher backing resolution with smooth hero art. Read once at boot (needs a reload). */
  graphics: GraphicsSetting;
  /** Games whose rules card was shown once (for rulesCard 'first'). Keys are GameIds. */
  rulesSeen: Record<string, boolean>;
  bindings: { kb1: Record<string, string[]>; kb2: Record<string, string[]> } | null;
  lastMatchSettings: Record<string, Record<string, SettingValue>>; // by GameId
  lastCharacterByDevice: Record<string, string>;
}

export type SettingsKey = keyof SettingsData;

export type TouchControlsSetting = 'auto' | 'on' | 'off';
export type RulesCardSetting = 'always' | 'first' | 'off';
export type GraphicsSetting = 'pixel' | 'hd';
export const GRAPHICS_VALUES: readonly GraphicsSetting[] = ['pixel', 'hd'];
export const TOUCH_CONTROLS_VALUES: readonly TouchControlsSetting[] = ['auto', 'on', 'off'];
export const RULES_CARD_VALUES: readonly RulesCardSetting[] = ['always', 'first', 'off'];

/** Settings that hold one of a fixed list of strings. */
const ENUM_KEYS: Partial<Record<SettingsKey, readonly string[]>> = {
  touchControls: TOUCH_CONTROLS_VALUES,
  rulesCard: RULES_CARD_VALUES,
  graphics: GRAPHICS_VALUES,
};

export const SETTINGS_STORAGE_KEY = 'action-arcade.settings.v1';
export const SETTINGS_VERSION = 1;

export function defaultSettings(): SettingsData {
  return {
    masterVolume: 0.8,
    musicVolume: 0.6,
    sfxVolume: 0.8,
    voiceVolume: 0.9,
    subtitles: true,
    screenShake: 1,
    flashes: true,
    reducedMotion: false,
    highContrastTags: false,
    integerScaling: false,
    rumble: true,
    touchControls: 'auto',
    rulesCard: 'always',
    graphics: 'pixel',
    rulesSeen: {},
    bindings: null,
    lastMatchSettings: {},
    lastCharacterByDevice: {},
  };
}

/** The subset of the Web Storage API we use, so tests can pass a fake. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const UNIT_KEYS: SettingsKey[] = ['masterVolume', 'musicVolume', 'sfxVolume', 'voiceVolume', 'screenShake'];

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function clone<T>(v: T): T {
  return typeof v === 'object' && v !== null ? (JSON.parse(JSON.stringify(v)) as T) : v;
}

function clamp01(n: number): number {
  return n < 0 ? 0 : n > 1 ? 1 : n;
}

function validBindingTable(v: unknown): v is Record<string, string[]> {
  return isPlainObject(v) && Object.values(v).every((a) => Array.isArray(a) && a.every((c) => typeof c === 'string'));
}

/** Copies only well-typed fields from untrusted stored data over the defaults. */
function sanitize(raw: unknown): SettingsData {
  const out = defaultSettings();
  if (!isPlainObject(raw)) return out;
  const o = out as unknown as Record<string, unknown>;
  for (const key of Object.keys(out) as SettingsKey[]) {
    const v = raw[key];
    if (v === undefined) continue;
    const def = o[key];
    if (key === 'bindings') {
      if (v === null) o[key] = null;
      else if (isPlainObject(v) && validBindingTable(v.kb1) && validBindingTable(v.kb2)) o[key] = clone(v);
    } else if (ENUM_KEYS[key]) {
      if (typeof v === 'string' && ENUM_KEYS[key]!.includes(v)) o[key] = v;
    } else if (typeof def === 'number') {
      if (typeof v === 'number' && Number.isFinite(v)) o[key] = UNIT_KEYS.includes(key) ? clamp01(v) : v;
    } else if (typeof def === 'boolean') {
      if (typeof v === 'boolean') o[key] = v;
    } else if (isPlainObject(def)) {
      if (isPlainObject(v)) o[key] = clone(v);
    }
  }
  return out;
}

export class Settings {
  private data: SettingsData;
  private listeners = new Set<(key: SettingsKey) => void>();

  /** `storage` null = memory only (node, private mode, blocked storage). */
  constructor(private readonly storage: StorageLike | null) {
    this.data = this.load();
  }

  get<K extends SettingsKey>(key: K): SettingsData[K] {
    // Objects are cloned so callers cannot mutate the stored copy behind our back.
    return clone(this.data[key]);
  }

  set<K extends SettingsKey>(key: K, value: SettingsData[K]): void {
    let v = value;
    if (UNIT_KEYS.includes(key) && typeof v === 'number') v = clamp01(v) as SettingsData[K];
    if (typeof v !== 'object' && this.data[key] === v) return;
    this.data[key] = clone(v);
    this.save();
    this.emit(key);
  }

  onChange(cb: (key: SettingsKey) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  reset(): void {
    this.data = defaultSettings();
    this.save();
    for (const key of Object.keys(this.data) as SettingsKey[]) this.emit(key);
  }

  /** Full copy, handy for debugging and tests. */
  snapshot(): SettingsData {
    return clone(this.data);
  }

  private emit(key: SettingsKey): void {
    for (const cb of [...this.listeners]) {
      try {
        cb(key);
      } catch (err) {
        console.error('[settings] listener failed', err);
      }
    }
  }

  private load(): SettingsData {
    if (!this.storage) return defaultSettings();
    try {
      const text = this.storage.getItem(SETTINGS_STORAGE_KEY);
      if (!text) return defaultSettings();
      const parsed: unknown = JSON.parse(text);
      // Envelope { version, data }. Unknown future versions fall back to defaults rather than guessing.
      if (!isPlainObject(parsed) || parsed.version !== SETTINGS_VERSION) return defaultSettings();
      return sanitize(parsed.data);
    } catch {
      return defaultSettings();
    }
  }

  private save(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ version: SETTINGS_VERSION, data: this.data }));
    } catch {
      // Quota or privacy mode: keep working from memory.
    }
  }
}

function browserStorage(): StorageLike | null {
  try {
    const ls = (globalThis as { localStorage?: StorageLike }).localStorage;
    if (!ls) return null;
    // Some browsers expose localStorage but throw on use (Safari private mode, blocked cookies).
    const probe = '__aa_probe__';
    ls.setItem(probe, '1');
    (ls as unknown as Storage).removeItem?.(probe);
    return ls;
  } catch {
    return null;
  }
}

export function createSettings(storage: StorageLike | null): Settings {
  return new Settings(storage);
}

export const settings: Settings = new Settings(browserStorage());
