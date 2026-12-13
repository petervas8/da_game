/**
 * Audio service: `import { audio } from '@/core/audio'` (ARCHITECTURE 4.4).
 * Music and SFX are synthesised at runtime; voices are static clips with subtitles.
 */
import { settings } from '@/core/settings';
import { JINGLES, TRACKS } from '@/data/music';
import { VOICES } from '@/data/voices';
import { browserContextFactory, createAudioEngine, renderSfxOffline, renderTrackOffline } from './engine';
import type { AudioApi, AudioEngine } from './engine';
import { compileTrack } from './notation';
import { renderSfx, renderTrack, stats } from './pcmSynth';
import { loopSeconds, trackSeconds } from './sequencer';

export type { AudioApi, AudioState, SfxOptions, VoiceOptions, SettingsLike } from './engine';
export type { SfxDef, SfxLayer, TrackDef, InstrumentDef, SubtitleLine, VoiceManifest } from './types';
export { COMMON_SFX_IDS } from './sfxRecipes';

function urlMuted(): boolean {
  try {
    return typeof location !== 'undefined' && new URLSearchParams(location.search).get('mute') === '1';
  } catch {
    return false;
  }
}

function voiceBase(): string {
  try {
    const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
    return `${base.endsWith('/') ? base : base + '/'}assets/audio/voice/`;
  } catch {
    return 'assets/audio/voice/';
  }
}

const engine: AudioEngine = createAudioEngine({
  settings,
  createContext: browserContextFactory(),
  fetchFn: typeof fetch === 'function' ? (url: string) => fetch(url) : null,
  voices: VOICES,
  tracks: { ...TRACKS, ...JINGLES },
  voiceBaseUrl: voiceBase(),
  muted: urlMuted(),
});

export const audio: AudioApi = engine;

/** For a debug/audition scene. */
export const audioDebug = {
  listSfx(): string[] {
    return engine.sfxIds().sort();
  },
  listTracks(): { id: string; title: string; key: string; bpm: number; seconds: number; loopSeconds: number }[] {
    return Object.values(TRACKS).map((def) => {
      const c = compileTrack(def);
      return { id: def.id, title: def.title, key: def.key, bpm: def.bpm, seconds: trackSeconds(c), loopSeconds: loopSeconds(c) };
    });
  },
  listJingles(): string[] {
    return Object.keys(JINGLES);
  },
  play(trackId: string | null): void {
    engine.music(trackId, { fadeMs: 300 });
  },
  state: () => engine.state(),
  /** Pure-maths loudness check of a track (no Web Audio). */
  pcmStats(trackId: string, seconds = 20) {
    const def = TRACKS[trackId] ?? JINGLES[trackId];
    return def ? stats(renderTrack(compileTrack(def), seconds)) : null;
  },
  pcmSfxStats(id: string) {
    const def = engine.sfxDef(id);
    return def ? stats(renderSfx(def)) : null;
  },
  /** Real Web Audio render via OfflineAudioContext (browser only). */
  offlineStats(trackId: string, seconds = 20) {
    const def = TRACKS[trackId] ?? JINGLES[trackId];
    return def ? renderTrackOffline(def, seconds) : Promise.resolve(null);
  },
  offlineSfxStats(id: string) {
    const def = engine.sfxDef(id);
    return def ? renderSfxOffline(def) : Promise.resolve(null);
  },
};
