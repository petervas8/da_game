/**
 * The audio engine behind `audio` (ARCHITECTURE 4.4). Built with injected dependencies so it
 * runs as a silent no-op in node/tests and without Web Audio, and can be tested with fakes.
 *
 * Graph: track players -> duck -> music bus \
 *                         jingles -> music bus  > compressor -> limiter -> master -> speakers
 *                                    sfx bus   /
 *                                    voice bus/
 */
import { ANNOUNCER, ANNOUNCER_REPEAT_MS, BARK_GAP_MS, VOICE_EVENT_RULES, announceKey } from '@/data/voices';
import type { VoiceLine } from '@/data/voices';
import type { VoiceEvent } from '@/core/contracts';
import { Lru } from './lru';
import { TrackPlayer } from './musicPlayer';
import { compileTrack } from './notation';
import { trackSeconds } from './sequencer';
import { SFX_RECIPES } from './sfxRecipes';
import type { CompiledTrack, SfxDef, SubtitleLine, TrackDef, VoiceManifest, VoiceManifestEntry } from './types';
import { VoiceDirector } from './voiceDirector';
import type { ActiveVoice } from './voiceDirector';
import { WebSynth } from './webSynth';

/** The slice of `@/core/settings` the engine needs (ARCHITECTURE 4.2). */
export interface SettingsLike {
  get(key: 'masterVolume' | 'musicVolume' | 'sfxVolume' | 'voiceVolume'): number;
  onChange(cb: (key: string) => void): () => void;
}

export interface AudioEngineDeps {
  settings?: SettingsLike | null;
  /** Returns a new AudioContext, or null when Web Audio is unavailable. */
  createContext?: (() => AudioContext | null) | null;
  fetchFn?: ((url: string) => Promise<Response>) | null;
  /** Wall clock in ms (cooldowns, throttles). */
  now?: () => number;
  random?: () => number;
  voices?: Record<string, VoiceLine[]>;
  tracks?: Record<string, TrackDef>;
  sfx?: Record<string, SfxDef>;
  /** Folder of voice clips + manifest.json, with trailing slash. */
  voiceBaseUrl?: string;
  muted?: boolean;
  /** Target for gesture and visibility listeners (default: global document). */
  doc?: Pick<Document, 'addEventListener' | 'removeEventListener' | 'hidden'> | null;
}

export interface SfxOptions {
  volume?: number;
  rate?: number;
  pan?: number;
}

export interface VoiceOptions {
  priority?: 0 | 1 | 2;
  playerIndex?: number;
  force?: boolean;
}

/** Public API. The first block is the ARCHITECTURE 4.4 contract; the rest are additions. */
export interface AudioApi {
  init(): void;
  unlock(): void;
  sfx(id: string, opts?: SfxOptions): void;
  registerSfx(id: string, def: SfxDef): void;
  music(trackId: string | null, opts?: { fadeMs?: number }): void;
  voice(characterId: string, event: VoiceEvent, opts?: VoiceOptions): boolean;
  announce(key: string, opts?: { priority?: 0 | 1 | 2 }): boolean;
  onSubtitle(cb: (line: SubtitleLine | null) => void): () => void;
  duckMusic(ms: number): void;
  // --- additions ---
  /** One-shot musical sting ('jingle_win', ...). Ducks the music while it plays. */
  jingle(id: string): void;
  registerTrack(def: TrackDef): void;
  /** Track that is playing or waiting for unlock. */
  currentTrack(): string | null;
  /** Fetch + decode a character's clips ahead of time (e.g. on character select). */
  preloadVoices(speakerIds: string[]): void;
  setMuted(muted: boolean): void;
  readonly unlocked: boolean;
  /** Debug snapshot. */
  state(): AudioState;
}

export interface AudioState {
  hasContext: boolean;
  contextState: string;
  unlocked: boolean;
  muted: boolean;
  track: string | null;
  players: number;
  sfxInstances: number;
  voices: number;
  cachedClips: number;
}

export const LOOKAHEAD = 0.15;
export const PUMP_MS = 25;
export const MAX_SFX = 20;
export const CLIP_CACHE = 48;
export const DEFAULT_FADE_MS = 700;
/** Bus trims at full volume: music sits under SFX and voices. */
export const BUS_TRIM = { music: 0.9, sfx: 0.8, voice: 1 };
export const VOICE_DUCK = 0.6;
export const JINGLE_DUCK = 0.15;

/** Slider (0..1) -> gain. Squared, so the slider feels even to the ear. */
export function volumeToGain(v: number): number {
  const x = Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1;
  return x * x;
}

/** Target gain of each bus for the given settings. */
export function busGains(s: SettingsLike | null | undefined, muted: boolean) {
  const get = (k: 'masterVolume' | 'musicVolume' | 'sfxVolume' | 'voiceVolume') => {
    try {
      const v = s?.get(k);
      return typeof v === 'number' ? v : 0.8;
    } catch {
      return 0.8;
    }
  };
  return {
    master: muted ? 0 : volumeToGain(get('masterVolume')),
    music: volumeToGain(get('musicVolume')) * BUS_TRIM.music,
    sfx: volumeToGain(get('sfxVolume')) * BUS_TRIM.sfx,
    voice: volumeToGain(get('voiceVolume')) * BUS_TRIM.voice,
  };
}

interface Graph {
  master: GainNode;
  music: GainNode;
  duck: GainNode;
  sfx: GainNode;
  voice: GainNode;
}

interface SfxInstance {
  id: string;
  start: number;
  end: number;
  out: GainNode;
  sources: AudioScheduledSourceNode[];
}

interface PlayingVoice {
  src: AudioBufferSourceNode;
  gain: GainNode;
}

const GESTURES = ['pointerdown', 'mousedown', 'keydown', 'touchend'] as const;

export class AudioEngine implements AudioApi {
  private ctx: AudioContext | null = null;
  private graph: Graph | null = null;
  private synth: WebSynth | null = null;
  private inited = false;
  private _unlocked = false;
  private muted: boolean;
  private sfxDefs = new Map<string, SfxDef>();
  private trackDefs = new Map<string, TrackDef>();
  private compiled = new Map<string, CompiledTrack>();
  private players: TrackPlayer[] = [];
  private current: TrackPlayer | null = null;
  private wantTrack: string | null = null;
  private wantFade = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private sfxInst: SfxInstance[] = [];
  private lastSfx = new Map<string, number>();
  private director: VoiceDirector;
  private playing = new Map<number, PlayingVoice>();
  private clips = new Lru<string, AudioBuffer>(CLIP_CACHE);
  private missing = new Set<string>();
  private loading = new Map<string, Promise<AudioBuffer | null>>();
  private subs = new Set<(line: SubtitleLine | null) => void>();
  private warned = new Set<string>();
  private duckUntil = 0;
  private duckLevel = 1;
  private manifestLoaded = false;
  private offSettings: (() => void) | null = null;
  private readonly now: () => number;
  private readonly random: () => number;
  private readonly baseUrl: string;

  constructor(private deps: AudioEngineDeps = {}) {
    this.now = deps.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
    this.random = deps.random ?? Math.random;
    this.muted = !!deps.muted;
    this.baseUrl = deps.voiceBaseUrl ?? 'assets/audio/voice/';
    for (const [id, def] of Object.entries(SFX_RECIPES)) this.sfxDefs.set(id, def);
    for (const [id, def] of Object.entries(deps.sfx ?? {})) this.sfxDefs.set(id, def);
    for (const def of Object.values(deps.tracks ?? {})) this.trackDefs.set(def.id, def);
    this.director = new VoiceDirector({
      lines: deps.voices ?? {},
      rules: VOICE_EVENT_RULES,
      announcerId: ANNOUNCER,
      barkGapMs: BARK_GAP_MS,
      announcerRepeatMs: ANNOUNCER_REPEAT_MS,
      now: this.now,
      random: this.random,
    });
  }

  get unlocked(): boolean {
    return this._unlocked;
  }

  // ------------------------------------------------------------------ setup

  init(): void {
    if (this.inited) return;
    this.inited = true;
    const doc = this.doc();
    if (doc) {
      const onGesture = () => {
        this.unlock();
        if (this._unlocked) for (const g of GESTURES) doc.removeEventListener(g, onGesture, true);
      };
      for (const g of GESTURES) doc.addEventListener(g, onGesture, true);
      doc.addEventListener('visibilitychange', () => this.onVisibility());
    }
    if (this.deps.settings && !this.offSettings) {
      try {
        this.offSettings = this.deps.settings.onChange((key) => {
          if (typeof key === 'string' && key.endsWith('Volume')) this.applyVolumes();
        });
      } catch {
        /* settings not ready: volumes are still read on context creation */
      }
    }
    this.loadManifest();
  }

  unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'running') {
      this.onRunning();
      return;
    }
    try {
      const p = ctx.resume();
      if (p && typeof p.then === 'function') p.then(() => this.onRunning(), () => undefined);
    } catch {
      /* resume refused (no gesture yet) */
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyVolumes();
  }

  private doc() {
    if (this.deps.doc !== undefined) return this.deps.doc;
    return typeof document !== 'undefined' ? document : null;
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const make = this.deps.createContext;
    if (!make) return null;
    let ctx: AudioContext | null = null;
    try {
      ctx = make();
    } catch {
      ctx = null;
    }
    if (!ctx) {
      this.deps.createContext = null; // do not retry every call
      return null;
    }
    this.ctx = ctx;
    this.synth = new WebSynth(ctx);
    this.graph = this.buildGraph(ctx);
    this.applyVolumes(true);
    try {
      ctx.onstatechange = () => {
        if (ctx!.state === 'running') this.onRunning();
      };
    } catch {
      /* fake contexts */
    }
    return ctx;
  }

  private buildGraph(ctx: AudioContext): Graph {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 10;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.25;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -2;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.1;
    const master = ctx.createGain();
    const music = ctx.createGain();
    const duck = ctx.createGain();
    const sfx = ctx.createGain();
    const voice = ctx.createGain();
    duck.connect(music);
    music.connect(comp);
    sfx.connect(comp);
    voice.connect(comp);
    comp.connect(limiter);
    limiter.connect(master);
    master.connect(ctx.destination);
    return { master, music, duck, sfx, voice };
  }

  private applyVolumes(immediate = false): void {
    const g = this.graph;
    const ctx = this.ctx;
    if (!g || !ctx) return;
    const v = busGains(this.deps.settings, this.muted);
    const set = (node: GainNode, value: number) => {
      if (immediate) node.gain.value = value;
      else node.gain.setTargetAtTime(value, ctx.currentTime, 0.03);
    };
    set(g.master, v.master);
    set(g.music, v.music);
    set(g.sfx, v.sfx);
    set(g.voice, v.voice);
  }

  private ready(): boolean {
    return !!this.ctx && this._unlocked && this.ctx.state === 'running';
  }

  private onRunning(): void {
    if (this._unlocked && this.current) return;
    this._unlocked = true;
    if (this.wantTrack && !this.current) this.startTrack(this.wantTrack, this.wantFade);
  }

  private onVisibility(): void {
    const doc = this.doc();
    const ctx = this.ctx;
    if (!doc || !ctx) return;
    try {
      if (doc.hidden) void ctx.suspend();
      else if (this._unlocked) void ctx.resume();
    } catch {
      /* ignore */
    }
  }

  private warnOnce(key: string, msg: string): void {
    if (this.warned.has(key)) return;
    this.warned.add(key);
    if (typeof console !== 'undefined') console.warn(`[audio] ${msg}`);
  }

  // ------------------------------------------------------------------ SFX

  registerSfx(id: string, def: SfxDef): void {
    this.sfxDefs.set(id, def);
  }

  hasSfx(id: string): boolean {
    return this.sfxDefs.has(id);
  }

  sfxDef(id: string): SfxDef | undefined {
    return this.sfxDefs.get(id);
  }

  sfxIds(): string[] {
    return [...this.sfxDefs.keys()];
  }

  sfx(id: string, opts: SfxOptions = {}): void {
    const def = this.sfxDefs.get(id);
    if (!def) {
      if (this.trackDefs.has(id)) return this.jingle(id);
      this.warnOnce(`sfx:${id}`, `unknown sfx "${id}"`);
      return;
    }
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const nowMs = this.now();
    const last = this.lastSfx.get(id);
    if (last !== undefined && nowMs - last < (def.throttleMs ?? 30)) return;
    this.lastSfx.set(id, nowMs);

    const t = ctx.currentTime + 0.005;
    this.sfxInst = this.sfxInst.filter((s) => {
      if (s.end > ctx.currentTime) return true;
      this.disconnect(s.out);
      return false;
    });
    const same = this.sfxInst.filter((s) => s.id === id);
    if (same.length >= (def.maxInstances ?? 4)) this.steal(same[0]);
    if (this.sfxInst.length >= MAX_SFX) this.steal(this.sfxInst[0]);

    const out = ctx.createGain();
    out.gain.value = (def.volume ?? 1) * (opts.volume ?? 1);
    let tail: AudioNode = out;
    if (opts.pan) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, opts.pan));
      out.connect(p);
      tail = p;
    }
    tail.connect(this.graph!.sfx);
    const spread = def.pitchRand ? ((this.random() * 2 - 1) * def.pitchRand) / 12 : 0;
    const rate = (opts.rate ?? 1) * Math.pow(2, spread);
    const voice = { sources: [] as AudioScheduledSourceNode[], end: t };
    for (const l of def.layers) this.synth!.playLayer(l, t, out, 1, rate, voice);
    this.sfxInst.push({ id, start: t, end: voice.end, out, sources: voice.sources });
  }

  private steal(s: SfxInstance): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    try {
      s.out.gain.cancelScheduledValues(now);
      s.out.gain.setValueAtTime(s.out.gain.value, now);
      s.out.gain.linearRampToValueAtTime(0, now + 0.015);
      for (const src of s.sources) src.stop(now + 0.02);
    } catch {
      /* already stopped */
    }
    s.end = now + 0.02;
    this.sfxInst = this.sfxInst.filter((x) => x !== s);
    setTimeout(() => this.disconnect(s.out), 60);
  }

  private disconnect(n: AudioNode): void {
    try {
      n.disconnect();
    } catch {
      /* ignore */
    }
  }

  // ------------------------------------------------------------------ music

  registerTrack(def: TrackDef): void {
    this.trackDefs.set(def.id, def);
    this.compiled.delete(def.id);
  }

  trackIds(): string[] {
    return [...this.trackDefs.keys()];
  }

  getCompiled(id: string): CompiledTrack | null {
    let c = this.compiled.get(id);
    if (c) return c;
    const def = this.trackDefs.get(id);
    if (!def) return null;
    try {
      c = compileTrack(def);
    } catch (e) {
      this.warnOnce(`track:${id}`, `track "${id}" failed to compile: ${(e as Error).message}`);
      return null;
    }
    this.compiled.set(id, c);
    return c;
  }

  currentTrack(): string | null {
    return this.wantTrack;
  }

  music(trackId: string | null, opts: { fadeMs?: number } = {}): void {
    if (trackId !== null && !this.trackDefs.has(trackId)) {
      this.warnOnce(`music:${trackId}`, `unknown track "${trackId}"`);
      return;
    }
    if (trackId === this.wantTrack && (this.current?.id === trackId || !this.ready())) return;
    const fade = opts.fadeMs ?? DEFAULT_FADE_MS;
    this.wantTrack = trackId;
    this.wantFade = opts.fadeMs ?? 0;
    if (!this.ready()) return;
    const now = this.ctx!.currentTime;
    const had = !!this.current;
    if (this.current) this.current.stop(now, fade);
    this.current = null;
    if (trackId) this.startTrack(trackId, had ? fade : opts.fadeMs ?? 0);
  }

  private startTrack(id: string, fadeMs: number): void {
    const track = this.getCompiled(id);
    if (!track || !this.ctx || !this.graph || !this.synth) return;
    const start = this.ctx.currentTime + 0.06;
    const p = new TrackPlayer(this.ctx, this.synth, track, this.graph.duck, start, fadeMs);
    this.current = p;
    this.players.push(p);
    this.ensurePump();
  }

  jingle(id: string): void {
    if (!this.trackDefs.has(id)) {
      this.warnOnce(`jingle:${id}`, `unknown jingle "${id}"`);
      return;
    }
    if (!this.ready()) return;
    const track = this.getCompiled(id);
    if (!track) return;
    const ctx = this.ctx!;
    const p = new TrackPlayer(ctx, this.synth!, track, this.graph!.music, ctx.currentTime + 0.03, 0);
    this.players.push(p);
    this.duck(trackSeconds(track) * 1000 + 250, JINGLE_DUCK);
    this.ensurePump();
  }

  private ensurePump(): void {
    if (this.timer) return;
    this.pump();
    this.timer = setInterval(() => this.pump(), PUMP_MS);
  }

  private pump(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const p of this.players) p.pump(now, LOOKAHEAD);
    this.players = this.players.filter((p) => {
      if (!p.done(now)) return true;
      p.dispose();
      if (p === this.current) this.current = null;
      return false;
    });
    if (!this.players.length && this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  duckMusic(ms: number): void {
    this.duck(ms, 0.35);
  }

  private duck(ms: number, level: number): void {
    const ctx = this.ctx;
    const g = this.graph;
    if (!ctx || !g) return;
    const now = ctx.currentTime;
    const until = now + Math.max(0, ms) / 1000;
    const active = now < this.duckUntil;
    this.duckLevel = active ? Math.min(this.duckLevel, level) : level;
    this.duckUntil = Math.max(this.duckUntil, until);
    const p = g.duck.gain;
    p.cancelScheduledValues(now);
    p.setValueAtTime(p.value, now);
    p.linearRampToValueAtTime(this.duckLevel, now + 0.06);
    p.setValueAtTime(this.duckLevel, Math.max(now + 0.06, this.duckUntil));
    p.linearRampToValueAtTime(1, Math.max(now + 0.06, this.duckUntil) + 0.4);
  }

  // ------------------------------------------------------------------ voices

  onSubtitle(cb: (line: SubtitleLine | null) => void): () => void {
    this.subs.add(cb);
    return () => this.subs.delete(cb);
  }

  private emit(line: SubtitleLine | null): void {
    for (const cb of [...this.subs]) {
      try {
        cb(line);
      } catch (e) {
        if (typeof console !== 'undefined') console.error(e);
      }
    }
  }

  voice(characterId: string, event: VoiceEvent, opts: VoiceOptions = {}): boolean {
    return this.speak(characterId, event, opts);
  }

  announce(key: string, opts: { priority?: 0 | 1 | 2 } = {}): boolean {
    return this.speak(ANNOUNCER, announceKey(key), opts);
  }

  private speak(speakerId: string, event: string, opts: VoiceOptions): boolean {
    const d = this.director.request({ speakerId, event, ...opts });
    if (!d) return false;
    for (const c of d.cut) this.stopVoice(c);
    this.emit(d.subtitle);
    setTimeout(() => {
      if (!this.director.speaking().length) this.emit(null);
    }, d.ms + 30);
    if (d.clip && this.ready()) this.playClip(speakerId, d.clip, d.handle);
    return true;
  }

  private clipUrl(speakerId: string, entry: VoiceManifestEntry): string {
    return `${this.baseUrl}${speakerId}/${entry.file}`;
  }

  private loadClip(url: string): Promise<AudioBuffer | null> {
    const cached = this.clips.get(url);
    if (cached) return Promise.resolve(cached);
    if (this.missing.has(url) || !this.ctx || !this.deps.fetchFn) return Promise.resolve(null);
    let p = this.loading.get(url);
    if (!p) {
      const ctx = this.ctx;
      p = this.deps
        .fetchFn(url)
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((ab) => (ab ? ctx.decodeAudioData(ab) : null))
        .catch(() => null)
        .then((buf) => {
          this.loading.delete(url);
          if (buf) this.clips.set(url, buf);
          else this.missing.add(url); // never ask again: no 404 spam
          return buf;
        });
      this.loading.set(url, p);
    }
    return p;
  }

  private playClip(speakerId: string, entry: VoiceManifestEntry, handle: ActiveVoice): void {
    const url = this.clipUrl(speakerId, entry);
    const asked = this.now();
    void this.loadClip(url).then((buf) => {
      if (!buf || !this.ready()) return;
      if (!this.director.speaking().some((a) => a.id === handle.id)) return;
      const late = (this.now() - asked) / 1000;
      if (late > 0.5) return; // subtitle has moved on; better silent than out of sync
      const ctx = this.ctx!;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      src.connect(gain).connect(this.graph!.voice);
      src.start(ctx.currentTime, late > 0.05 ? late : 0);
      src.onended = () => {
        this.playing.delete(handle.id);
        this.disconnect(gain);
      };
      this.playing.set(handle.id, { src, gain });
      this.duck(Math.max(300, buf.duration * 1000 - late * 1000), VOICE_DUCK);
    });
  }

  private stopVoice(h: ActiveVoice): void {
    this.director.release(h);
    const pv = this.playing.get(h.id);
    if (!pv || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      pv.gain.gain.setValueAtTime(pv.gain.gain.value, now);
      pv.gain.gain.linearRampToValueAtTime(0, now + 0.03);
      pv.src.stop(now + 0.04);
    } catch {
      /* ignore */
    }
    this.playing.delete(h.id);
  }

  private loadManifest(): void {
    if (this.manifestLoaded || !this.deps.fetchFn) return;
    this.manifestLoaded = true;
    try {
      this.deps
        .fetchFn(`${this.baseUrl}manifest.json`)
        .then((r) => (r.ok ? r.json() : null))
        .then((m: VoiceManifest | null) => this.director.setManifest(m))
        .catch(() => this.director.setManifest({}));
    } catch {
      this.director.setManifest({});
    }
  }

  /** For tests and tools: set the manifest directly. */
  setManifest(m: VoiceManifest | null): void {
    this.director.setManifest(m);
  }

  preloadVoices(speakerIds: string[]): void {
    if (!this.ctx) return;
    for (const id of speakerIds) {
      const lines = this.deps.voices?.[id] ?? [];
      for (const l of lines) {
        const e = this.director.clipFor(id, l.id);
        if (e) void this.loadClip(this.clipUrl(id, e));
      }
    }
  }

  // ------------------------------------------------------------------ debug

  state(): AudioState {
    const t = this.ctx?.currentTime ?? 0;
    this.sfxInst = this.sfxInst.filter((s) => s.end > t);
    return {
      hasContext: !!this.ctx,
      contextState: this.ctx?.state ?? 'none',
      unlocked: this._unlocked,
      muted: this.muted,
      track: this.wantTrack,
      players: this.players.length,
      sfxInstances: this.sfxInst.length,
      voices: this.director.speaking().length,
      cachedClips: this.clips.size,
    };
  }

  /** Exposed for tests: the current bus targets. */
  busTargets() {
    return busGains(this.deps.settings, this.muted);
  }
}

export function createAudioEngine(deps: AudioEngineDeps = {}): AudioEngine {
  return new AudioEngine(deps);
}

/** Default context factory: Web Audio if present, else null. */
export function browserContextFactory(): (() => AudioContext | null) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  const Ctor = w.AudioContext ?? w.webkitAudioContext;
  if (!Ctor) return null;
  return () => new Ctor({ latencyHint: 'interactive' });
}

// ---------------------------------------------------------------------------
// Offline rendering with the real Web Audio graph (browser only; used by audioDebug)
// ---------------------------------------------------------------------------

export interface OfflineStats {
  peak: number;
  rms: number;
  peakDb: number;
  rmsDb: number;
  seconds: number;
}

function bufferStats(buf: AudioBuffer, seconds: number): OfflineStats {
  let peak = 0;
  let sum = 0;
  let n = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) {
      const v = Math.abs(d[i]);
      if (v > peak) peak = v;
      sum += d[i] * d[i];
      n++;
    }
  }
  const rms = Math.sqrt(sum / Math.max(1, n));
  const db = (x: number) => (x > 0 ? 20 * Math.log10(x) : -Infinity);
  return { peak, rms, peakDb: db(peak), rmsDb: db(rms), seconds };
}

/** Renders a track at track level (no buses, no compressor) with OfflineAudioContext. */
export async function renderTrackOffline(def: TrackDef, seconds: number, sampleRate = 44100): Promise<OfflineStats> {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
  const track = compileTrack(def);
  const p = new TrackPlayer(ctx, new WebSynth(ctx), track, ctx.destination, 0, 0);
  p.pump(0, seconds);
  return bufferStats(await ctx.startRendering(), seconds);
}

/** Renders one SFX at full level with OfflineAudioContext. */
export async function renderSfxOffline(def: SfxDef, sampleRate = 44100): Promise<OfflineStats> {
  let len = 0.1;
  for (const l of def.layers) {
    const reps = l.repeat ? (l.repeat.count - 1) * l.repeat.interval : 0;
    len = Math.max(len, (l.delay ?? 0) + reps + (l.attack ?? 0.002) + (l.hold ?? 0) + l.decay + 0.05);
  }
  const ctx = new OfflineAudioContext(2, Math.ceil(len * sampleRate), sampleRate);
  const synth = new WebSynth(ctx);
  const out = ctx.createGain();
  out.gain.value = def.volume ?? 1;
  out.connect(ctx.destination);
  for (const l of def.layers) synth.playLayer(l, 0, out, 1, 1);
  return bufferStats(await ctx.startRendering(), len);
}
