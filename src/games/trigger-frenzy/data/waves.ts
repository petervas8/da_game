import { type Difficulty, type Lane, TUNING } from './tuning';
import { THEMES, THEME_IDS, type ThemeId } from './themes';
import { LEVEL_SPECS } from './ladder';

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

const r1 = (v: number): number => Math.round(v * 10) / 10;

export interface WaveDef {
  /** 1-based level number inside the match table. */
  level: number;
  theme: ThemeId;
  bandits: BanditSpec[];
  streams: StreamDef[];
  limitS: number;
  /** Targets-only level: ends when this many targets are popped (0 = the raccoons decide). */
  goal: number;
  /** Multiplies every target speed (difficulty). */
  speedMul: number;
  /** Multiplies how long pop-ups stay (difficulty, < 1 = shorter). */
  showMul: number;
}

export const LEVELS_IN_TABLE = LEVEL_SPECS.length;

function compile(theme: ThemeId, i: number): WaveDef {
  const b = LEVEL_SPECS[i];
  const mix = THEMES[theme].mix;
  const th = THEMES[theme];
  const ev = (kind: string, e: [number, number]): [number, number] => [e[0] / (mix[kind] ?? 1), e[1] / (mix[kind] ?? 1)];
  const streams: StreamDef[] = [];
  streams.push({
    kind: 'row', startS: 1, everyS: ev('row', b.rows.every), max: b.rows.max, lanes: [...b.rows.lanes],
    rowSize: [...b.rows.size], slideChance: Math.min(0.95, b.rows.slide + (i >= 1 ? th.slideAdd : 0)),
    flipChance: b.rows.flip > 0 ? Math.min(0.9, b.rows.flip + th.flipBonus) : 0, lifeS: [8, 11],
  });
  streams.push({
    kind: 'critter', startS: 2, everyS: ev('critter', b.critters.every), max: b.critters.max,
    lanes: [...b.critters.lanes], subs: [...b.critters.subs], showS: [r1(b.critters.show[0] * th.showMul), r1(b.critters.show[1] * th.showMul)],
  });
  if (b.gold) {
    streams.push({ kind: 'gold', startS: b.gold.start, everyS: ev('gold', b.gold.every), max: 1, lanes: [1, 0], lifeS: [6, 8] });
  }
  if (b.drones) {
    streams.push({
      kind: 'drone', startS: b.drones.start, everyS: ev('drone', b.drones.every), max: 3, lanes: [1], burst: [...b.drones.burst],
    });
  }
  if (b.friendly) {
    streams.push({
      kind: 'friendly', startS: b.friendly.start, everyS: ev('friendly', b.friendly.every),
      max: b.friendly.max + (i >= 2 ? th.friendlyBonus : 0), lanes: [0, 1, 2], subs: [...b.friendly.subs],
    });
  }
  streams.push({ kind: 'crate', startS: b.crate.start, everyS: ev('crate', b.crate.every), max: 1, lanes: [1] });
  streams.push({ kind: 'bucket', startS: b.bucket.start, everyS: ev('bucket', b.bucket.every), max: 1, lanes: [1], lifeS: [6, 8] });
  streams.push({ kind: 'hose', startS: b.hose.start, everyS: ev('hose', b.hose.every), max: 1, lanes: [1], lifeS: [6, 8] });
  return {
    level: i + 1,
    theme,
    bandits: b.bandits.map((t, k) => ({ atS: k === 0 ? t : t + 2.5, from: 'any' as const, slot: -1, sneakSpeed: b.sneak, grabS: b.grabS + (k === 0 ? 0.3 : 0) })),
    streams,
    limitS: b.limitS,
    goal: b.goal ?? 0,
    speedMul: 1,
    showMul: 1,
  };
}

/** The compiled tables: WAVES[theme][ladderIndex]. Every theme can host every level (the setting "Set" can force one). */
export const WAVES: Readonly<Record<ThemeId, readonly WaveDef[]>> = Object.fromEntries(
  THEME_IDS.map((t) => [t, LEVEL_SPECS.map((_, i) => compile(t, i))]),
) as Record<ThemeId, WaveDef[]>;

/** Deep copy of a table entry scaled for difficulty and player count. Never mutates the tables. */
export function buildWave(theme: ThemeId, levelIndex: number, difficulty: Difficulty, players: number): WaveDef {
  const base = WAVES[theme][Math.min(Math.max(0, levelIndex), LEVEL_SPECS.length - 1)];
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
  for (let k = 0; bandits.length > 0 && k < extra; k++) {
    const last = bandits[bandits.length - 1];
    bandits.push({ ...last, atS: last.atS + 7 });
  }
  const goal = base.goal > 0 ? Math.ceil(base.goal * cap - 1e-6) : 0;
  return { ...base, bandits, streams, goal, speedMul: d.speed, showMul: d.show };
}
