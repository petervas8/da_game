import { type Difficulty, type Lane, TUNING } from './tuning';
import { THEMES, THEME_IDS, type ThemeId } from './themes';

/**
 * Wave tables: a level is a script of raccoon bandits plus "streams" that the director
 * turns into targets with seeded variation. One base table of 7 levels is compiled per theme
 * (themes tilt the mix, they never change a rule), then scaled at match start for difficulty
 * and player count.
 */

export type StreamKind = 'row' | 'gold' | 'critter' | 'drone' | 'friendly' | 'crate' | 'bucket' | 'hose';
export const STREAM_KINDS: readonly StreamKind[] = ['row', 'gold', 'critter', 'drone', 'friendly', 'crate', 'bucket', 'hose'];

export const CRITTER_SUBS = ['duck', 'robot', 'pinata'] as const;
export const FRIENDLY_SUBS = ['director', 'stunt', 'cat'] as const;
export const DISC_SUBS = ['red', 'blue', 'green'] as const;

export interface StreamDef {
  kind: StreamKind;
  /** First spawn, seconds after "GO". */
  startS: number;
  /** Gap to the next spawn, seconds (uniform in [a, b]). */
  everyS: [number, number];
  /** Most of this stream alive at once. */
  max: number;
  /** Allowed lanes. Repeat a lane to weight it. */
  lanes: Lane[];
  rowSize?: [number, number];
  slideChance?: number;
  flipChance?: number;
  /** How long a row / shelf item / gold disc stays, seconds. */
  lifeS?: [number, number];
  /** Variants to pick from (critters, friendlies). Repeat to weight. */
  subs?: string[];
  /** How long a pop-up critter stays up, seconds. */
  showS?: [number, number];
  /** Drones per spawn event. */
  burst?: [number, number];
}

export interface BanditSpec {
  /** Seconds after "GO" when it starts to sneak. */
  atS: number;
  from: 'left' | 'right' | 'any';
  /** Counter slot index, or -1 for random. */
  slot: number;
  sneakSpeed: number;
  /** Seconds it needs at the counter to grab the ammo. */
  grabS: number;
}

export interface WaveDef {
  /** 1-based level number inside the match table. */
  level: number;
  theme: ThemeId;
  bandits: BanditSpec[];
  streams: StreamDef[];
  limitS: number;
  /** Multiplies every target speed (difficulty). */
  speedMul: number;
  /** Multiplies how long pop-ups stay (difficulty, < 1 = shorter). */
  showMul: number;
}

interface BaseLevel {
  bandits: number[];
  sneak: number;
  grabS: number;
  rows: { every: [number, number]; max: number; slide: number; flip: number; size: [number, number]; lanes: Lane[] };
  critters: { every: [number, number]; max: number; subs: string[]; lanes: Lane[]; show: [number, number] };
  gold?: { start: number; every: [number, number] };
  drones?: { start: number; every: [number, number]; burst: [number, number] };
  friendly: { start: number; every: [number, number]; max: number };
  crate: { start: number; every: [number, number] };
  bucket: { start: number; every: [number, number] };
  hose: { start: number; every: [number, number] };
}

const BASE_LEVELS: BaseLevel[] = [
  { // 1: learn the loop
    bandits: [3, 17, 32], sneak: 100, grabS: 4,
    rows: { every: [5, 8], max: 2, slide: 0.35, flip: 0, size: [2, 3], lanes: [2, 1, 1] },
    critters: { every: [3.5, 5.5], max: 2, subs: ['duck', 'duck', 'robot'], lanes: [1, 2, 1, 0], show: [2.4, 3.4] },
    friendly: { start: 10, every: [16, 22], max: 1 },
    crate: { start: 7, every: [16, 22] },
    bucket: { start: 4, every: [9, 13] },
    hose: { start: 18, every: [32, 42] },
  },
  { // 2: gold discs and the first drones
    bandits: [3, 14, 28], sneak: 108, grabS: 4,
    rows: { every: [4.5, 7], max: 2, slide: 0.45, flip: 0.1, size: [2, 3], lanes: [2, 1, 1, 0] },
    critters: { every: [3, 5], max: 3, subs: ['duck', 'robot', 'robot'], lanes: [1, 2, 1, 0], show: [2.2, 3.2] },
    gold: { start: 12, every: [22, 30] },
    drones: { start: 9, every: [14, 20], burst: [1, 1] },
    friendly: { start: 8, every: [14, 20], max: 1 },
    crate: { start: 7, every: [16, 22] },
    bucket: { start: 4, every: [9, 13] },
    hose: { start: 16, every: [30, 40] },
  },
  { // 3: four bandits, pinatas, two friendlies
    bandits: [2.5, 10, 19, 32], sneak: 115, grabS: 4,
    rows: { every: [4, 6.5], max: 3, slide: 0.5, flip: 0.2, size: [2, 3], lanes: [2, 1, 1, 0] },
    critters: { every: [2.8, 4.5], max: 3, subs: ['duck', 'robot', 'robot', 'pinata'], lanes: [1, 2, 1, 0], show: [2, 3] },
    gold: { start: 11, every: [20, 26] },
    drones: { start: 8, every: [11, 16], burst: [1, 2] },
    friendly: { start: 7, every: [12, 17], max: 2 },
    crate: { start: 7, every: [15, 21] },
    bucket: { start: 4, every: [9, 12] },
    hose: { start: 15, every: [28, 38] },
  },
  { // 4: two bandits overlap
    bandits: [2.5, 8, 16, 30], sneak: 122, grabS: 4,
    rows: { every: [3.8, 6], max: 3, slide: 0.55, flip: 0.3, size: [2, 3], lanes: [2, 1, 0, 1] },
    critters: { every: [2.6, 4.2], max: 4, subs: ['duck', 'robot', 'pinata', 'robot'], lanes: [1, 2, 0, 1], show: [1.9, 2.8] },
    gold: { start: 10, every: [18, 25] },
    drones: { start: 8, every: [10, 15], burst: [1, 2] },
    friendly: { start: 6, every: [11, 16], max: 2 },
    crate: { start: 6, every: [15, 20] },
    bucket: { start: 4, every: [8, 12] },
    hose: { start: 14, every: [28, 36] },
  },
  { // 5: five bandits
    bandits: [2.5, 7, 14, 23, 34], sneak: 128, grabS: 3.9,
    rows: { every: [3.5, 5.5], max: 3, slide: 0.6, flip: 0.35, size: [2, 3], lanes: [2, 1, 0, 1] },
    critters: { every: [2.4, 4], max: 4, subs: ['duck', 'robot', 'pinata', 'robot', 'pinata'], lanes: [1, 2, 0, 1], show: [1.8, 2.7] },
    gold: { start: 9, every: [17, 24] },
    drones: { start: 7, every: [9, 14], burst: [1, 3] },
    friendly: { start: 6, every: [10, 15], max: 2 },
    crate: { start: 6, every: [14, 19] },
    bucket: { start: 4, every: [8, 11] },
    hose: { start: 14, every: [26, 34] },
  },
  { // 6: friendlies everywhere
    bandits: [2.5, 6.5, 12, 19, 32], sneak: 135, grabS: 3.8,
    rows: { every: [3.3, 5.2], max: 4, slide: 0.65, flip: 0.4, size: [2, 3], lanes: [2, 1, 0, 1, 0] },
    critters: { every: [2.2, 3.8], max: 5, subs: ['duck', 'robot', 'pinata', 'robot', 'pinata'], lanes: [1, 2, 0, 1, 0], show: [1.7, 2.6] },
    gold: { start: 8, every: [16, 22] },
    drones: { start: 7, every: [8, 13], burst: [1, 3] },
    friendly: { start: 5, every: [9, 14], max: 3 },
    crate: { start: 6, every: [14, 18] },
    bucket: { start: 3, every: [8, 11] },
    hose: { start: 13, every: [26, 32] },
  },
  { // 7: six bandits, everything fast
    bandits: [2.5, 6, 10.5, 17, 25, 36], sneak: 142, grabS: 3.7,
    rows: { every: [3, 5], max: 4, slide: 0.7, flip: 0.45, size: [2, 3], lanes: [2, 1, 0, 1, 0] },
    critters: { every: [2, 3.5], max: 5, subs: ['duck', 'robot', 'pinata', 'pinata', 'robot'], lanes: [1, 2, 0, 1, 0], show: [1.6, 2.4] },
    gold: { start: 8, every: [15, 21] },
    drones: { start: 6, every: [8, 12], burst: [2, 3] },
    friendly: { start: 5, every: [8, 13], max: 3 },
    crate: { start: 5, every: [13, 17] },
    bucket: { start: 3, every: [7, 10] },
    hose: { start: 12, every: [24, 30] },
  },
];

export const LEVELS_IN_TABLE = BASE_LEVELS.length;

function compile(theme: ThemeId, i: number): WaveDef {
  const b = BASE_LEVELS[i];
  const mix = THEMES[theme].mix;
  const th = THEMES[theme];
  const ev = (kind: string, e: [number, number]): [number, number] => [e[0] / (mix[kind] ?? 1), e[1] / (mix[kind] ?? 1)];
  const streams: StreamDef[] = [];
  streams.push({
    kind: 'row', startS: 1, everyS: ev('row', b.rows.every), max: b.rows.max, lanes: [...b.rows.lanes],
    rowSize: [...b.rows.size], slideChance: b.rows.slide,
    flipChance: Math.min(0.9, b.rows.flip + (i >= 1 ? th.flipBonus : 0)), lifeS: [8, 11],
  });
  streams.push({
    kind: 'critter', startS: 2, everyS: ev('critter', b.critters.every), max: b.critters.max,
    lanes: [...b.critters.lanes], subs: [...b.critters.subs], showS: [...b.critters.show],
  });
  if (b.gold) {
    streams.push({ kind: 'gold', startS: b.gold.start, everyS: ev('gold', b.gold.every), max: 1, lanes: [1, 0], lifeS: [6, 8] });
  }
  if (b.drones) {
    streams.push({
      kind: 'drone', startS: b.drones.start, everyS: ev('drone', b.drones.every), max: 3, lanes: [1], burst: [...b.drones.burst],
    });
  }
  streams.push({
    kind: 'friendly', startS: b.friendly.start, everyS: ev('friendly', b.friendly.every),
    max: b.friendly.max + (i >= 1 ? th.friendlyBonus : 0), lanes: [0, 1, 2], subs: ['director', 'stunt', 'cat'],
  });
  streams.push({ kind: 'crate', startS: b.crate.start, everyS: ev('crate', b.crate.every), max: 1, lanes: [1] });
  streams.push({ kind: 'bucket', startS: b.bucket.start, everyS: ev('bucket', b.bucket.every), max: 1, lanes: [1], lifeS: [6, 8] });
  streams.push({ kind: 'hose', startS: b.hose.start, everyS: ev('hose', b.hose.every), max: 1, lanes: [1], lifeS: [6, 8] });
  return {
    level: i + 1,
    theme,
    bandits: b.bandits.map((t, k) => ({ atS: k === 0 ? t : t + 2.5, from: 'any' as const, slot: -1, sneakSpeed: b.sneak, grabS: b.grabS + (k === 0 ? 0.3 : 0) })),
    streams,
    limitS: TUNING.flow.levelLimitTicks / 60,
    speedMul: 1,
    showMul: 1,
  };
}

/** The compiled tables: WAVES[theme][levelIndex]. 3 themes x 7 levels. */
export const WAVES: Readonly<Record<ThemeId, readonly WaveDef[]>> = Object.fromEntries(
  THEME_IDS.map((t) => [t, BASE_LEVELS.map((_, i) => compile(t, i))]),
) as Record<ThemeId, WaveDef[]>;

/** Deep copy of a table entry scaled for difficulty and player count. Never mutates the tables. */
export function buildWave(theme: ThemeId, levelIndex: number, difficulty: Difficulty, players: number): WaveDef {
  const base = WAVES[theme][Math.min(levelIndex, BASE_LEVELS.length - 1)];
  const d = TUNING.difficulty[difficulty];
  const rate = TUNING.players.rate(players);
  const cap = TUNING.players.cap(players);
  const crowded = new Set<StreamKind>(['row', 'critter', 'drone', 'bucket', 'crate', 'hose', 'gold']);
  const streams = base.streams.map((s): StreamDef => {
    const out: StreamDef = { ...s, lanes: [...s.lanes], everyS: [...s.everyS] as [number, number] };
    if (s.rowSize) out.rowSize = [...s.rowSize];
    if (s.subs) out.subs = [...s.subs];
    if (s.showS) out.showS = [...s.showS];
    if (s.lifeS) out.lifeS = [...s.lifeS];
    if (s.burst) out.burst = [...s.burst];
    if (crowded.has(s.kind)) {
      const r = s.kind === 'hose' || s.kind === 'crate' ? 1 + (rate - 1) * 0.6 : rate;
      out.everyS = [s.everyS[0] / r, s.everyS[1] / r];
      if (s.kind === 'crate') out.max = players >= 3 ? 2 : 1;
      else if (s.kind !== 'gold' && s.kind !== 'hose') out.max = Math.max(1, Math.ceil(s.max * cap - 1e-6));
    }
    if (s.kind === 'friendly') out.max = Math.max(1, Math.round(s.max * d.friendly));
    if (s.flipChance !== undefined) out.flipChance = Math.min(0.9, s.flipChance * d.flip);
    return out;
  });
  const bandits = base.bandits.map((b): BanditSpec => ({
    ...b, sneakSpeed: b.sneakSpeed * d.speed, grabS: b.grabS * d.grab,
  }));
  let extra = TUNING.players.extraBandits(players);
  if (difficulty === 'hard' && levelIndex >= 2) extra += d.extraBandits;
  for (let k = 0; k < extra; k++) {
    const last = bandits[bandits.length - 1];
    bandits.push({ ...last, atS: last.atS + 7 });
  }
  return { ...base, bandits, streams, speedMul: d.speed, showMul: d.show };
}
