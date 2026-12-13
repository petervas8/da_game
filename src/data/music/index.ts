/**
 * Track registry. To add a track: create <id>.ts in this folder (see README.md for the
 * notation), then list it here. Ids are what `audio.music(id)` / `audio.jingle(id)` take.
 */
import type { TrackDef } from '@/core/audio/types';
import { arena } from './arena';
import { arena_alt } from './arena_alt';
import { bomb, bomb_hurry } from './bomb';
import { bridge } from './bridge';
import { chaos } from './chaos';
import { jingle_lose, jingle_round, jingle_start, jingle_win } from './jingles';
import { lobby } from './lobby';
import { maze } from './maze';
import { menu } from './menu';
import { podium } from './podium';
import { results } from './results';
import { trigger } from './trigger';

export const TRACKS: Record<string, TrackDef> = {
  menu,
  lobby,
  maze,
  bridge,
  trigger,
  chaos,
  bomb,
  bomb_hurry,
  arena,
  arena_alt,
  results,
  podium,
};

export const JINGLES: Record<string, TrackDef> = {
  jingle_win,
  jingle_lose,
  jingle_round,
  jingle_start,
};

export const TRACK_IDS = Object.keys(TRACKS);
export const JINGLE_IDS = Object.keys(JINGLES);
