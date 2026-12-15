import type { Rng } from '@/core/rng';
import type { Tuning } from '../data/tuning';
import { tileOf } from './maze';
import type { CrateState, HeroState, LevelEndReason, MazeEvent, MazeState, Tile } from './types';

/**
 * Everything the rule modules (hero, crates, tools, chasers) share during one tick.
 * MazeSim owns it; the modules are plain functions that take it as their first argument,
 * so each rule lives in a small file without a class hierarchy.
 */
export interface World {
  readonly s: MazeState;
  readonly t: Tuning;
  readonly rng: Rng;
  /** Crate id per tile (-1 none), kept in step with s.crates. */
  crateAt: number[];
  /** Scratch BFS buffers, sized to the current maze. */
  distA: Int16Array;
  distB: Int16Array;
  emit(e: MazeEvent): void;
  /** Ends the current level (score cards, intermission). Sets s.phase away from 'play'. */
  endLevel(reason: LevelEndReason): void;
}

/** Ground guards walk on path tiles without a crate. Pens and the exit are never theirs. */
export function guardPass(w: World, i: number): boolean {
  return w.s.maze.tiles[i] === 'path' && w.crateAt[i] < 0;
}

export function buildCrateIndex(s: MazeState, crates: readonly CrateState[] = s.crates): number[] {
  const g = s.maze;
  const idx = g.tiles.map(() => -1);
  for (const cr of crates) idx[cr.r * g.cols + cr.c] = cr.id;
  return idx;
}

export function rebuildCrateIndex(w: World): void {
  w.crateAt = buildCrateIndex(w.s);
}

/** Path tiles still unstamped. Tiles under crates never need a stamp. */
export function recountTiles(w: World): void {
  const s = w.s;
  const g = s.maze;
  let left = 0;
  for (let i = 0; i < g.tiles.length; i++) {
    if (g.tiles[i] === 'path' && s.stamps[i] < 0 && w.crateAt[i] < 0) left++;
  }
  s.tilesLeft = left;
  // A crate can cover an existing print. It still belongs to the first hero.
  s.tilesTotal = left + s.heroes.reduce((sum, h) => sum + h.tracks, 0);
}

export function checkGate(w: World): void {
  const s = w.s;
  if (s.gateOpen || s.tilesLeft > 0) return;
  s.gateOpen = true;
  s.gateTicks = s.mode === 'versus' ? w.t.gateCloseTicks : -1;
  w.emit({ type: 'gateOpen', c: s.maze.exit.c, r: s.maze.exit.r });
}

/**
 * Heroes a chaser may hunt: out of the pen, off coin floor, out of live smoke, not blinking after a
 * capture, not disguised.
 */
export function targetable(h: HeroState): boolean {
  return h.status === 'active' && !h.inPen && !h.safe && !h.hidden && h.graceTicks === 0 && h.disguiseTicks === 0;
}

/**
 * A random guard tile at least 5 tiles (Manhattan) from every pen mouth in use, and as far as it
 * can be from active heroes: breaks and leashes must actually give the heroes room.
 */
export function farPatrolTile(w: World): Tile {
  const s = w.s;
  const g = s.maze;
  const mouths = s.heroes.map((h) => g.penMouths[h.index]);
  const heroes = s.heroes.filter((h) => h.status === 'active').map((h) => ({ c: tileOf(h.x), r: tileOf(h.y) }));
  for (const minHero of [6, 4, 0]) {
    const options: Tile[] = [];
    for (let i = 0; i < g.tiles.length; i++) {
      if (!guardPass(w, i)) continue;
      const c = i % g.cols;
      const r = Math.floor(i / g.cols);
      if (!mouths.every((m) => Math.abs(m.c - c) + Math.abs(m.r - r) >= 5)) continue;
      if (!heroes.every((m) => Math.abs(m.c - c) + Math.abs(m.r - r) >= minHero)) continue;
      options.push({ c, r });
    }
    if (options.length > 0) return w.rng.pick(options);
  }
  return { ...g.chaserSpawn };
}

/** A random guard tile at least 5 tiles (Manhattan) from every pen mouth in use. */
export function roamTile(w: World): Tile {
  const g = w.s.maze;
  const mouths = w.s.heroes.map((h) => g.penMouths[h.index]);
  const options: Tile[] = [];
  for (let i = 0; i < g.tiles.length; i++) {
    if (!guardPass(w, i)) continue;
    const c = i % g.cols;
    const r = Math.floor(i / g.cols);
    if (mouths.every((m) => Math.abs(m.c - c) + Math.abs(m.r - r) >= 5)) options.push({ c, r });
  }
  return options.length > 0 ? w.rng.pick(options) : { ...g.chaserSpawn };
}
