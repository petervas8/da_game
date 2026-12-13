/**
 * Danger prediction shared by the bot (and handy in tests): for every tile, the earliest tick from
 * now at which it will be on fire and the latest tick at which that fire ends. Chain reactions are
 * resolved in explosion-time order with the same blast geometry and chain delay as the sim.
 */
import { TUNING } from '../data/tuning';
import { SPIRAL, blastGeometry, idx } from './grid';
import { slideBomb } from './slide';
import { T_FLOOR, T_HARD, T_STEEL, type Bomb, type BombState } from './types';

export const NEVER = 1e9;

export interface DangerMap {
  /** Ticks from now until the tile burns (NEVER if it will not). */
  start: Float64Array;
  /** Ticks from now until the last predicted fire on the tile is out (0 if none). */
  end: Float64Array;
}

export interface VirtualBomb {
  tx: number;
  ty: number;
  range: number;
  fuse: number;
}

export interface DangerOptions {
  /** Extra hypothetical bombs (e.g. "what if I drop one here"). */
  extra?: readonly VirtualBomb[];
  /** Filter for bombs the bot has noticed (reaction delay). */
  visible?: (b: Bomb) => boolean;
  /** Skip chain propagation (a "careless" easy bot). */
  noChains?: boolean;
  /** How far ahead the bot recognises falling steel. */
  steelLookahead?: number;
}

export function computeDanger(s: BombState, opts: DangerOptions = {}): DangerMap {
  const n = s.cols * s.rows;
  const start = new Float64Array(n).fill(NEVER);
  const end = new Float64Array(n);
  const clearing: { i: number; at: number }[] = [];
  for (let i = 0; i < n; i++) {
    if (s.burning[i]) clearing.push({ i, at: s.burning[i] });
    if (s.flame[i] > 0) {
      start[i] = 0;
      end[i] = s.flame[i];
    }
  }
  // Predict on copies. Between explosions we only need to step individual
  // ticks while something is sliding. Future player movement is unknown.
  const bombs: Bomb[] = [];
  for (const b of s.bombs) {
    if (!opts.visible || opts.visible(b)) bombs.push({ ...b });
  }
  for (const v of opts.extra ?? []) {
    bombs.push({ ...v, id: -1, owner: -1, slide: null, x: 0, y: 0, passers: 0, padLock: -1, chained: false });
  }
  const world = { bombs, tiles: s.tiles.slice(), ground: s.ground, pads: s.pads, players: s.players, powerups: s.powerups };
  let now = 0;
  while (bombs.length) {
    let next = NEVER;
    let moving = false;
    for (const b of bombs) {
      next = Math.min(next, b.fuse);
      if (b.slide) moving = true;
    }
    now = moving ? Math.min(now + 1, next) : next;
    if (moving) for (const b of bombs) if (b.slide) slideBomb(world, b);
    for (let k = clearing.length - 1; k >= 0; k--) {
      if (clearing[k].at > now) continue;
      world.tiles[clearing[k].i] = T_FLOOR;
      clearing.splice(k, 1);
    }
    for (let k = bombs.length - 1; k >= 0; k--) {
      const b = bombs[k];
      if (b.fuse > now) continue;
      bombs.splice(k, 1);
      const g = blastGeometry(world, () => false, b.tx, b.ty, b.range);
      for (const f of g.flames) {
        start[f.i] = Math.min(start[f.i], now);
        end[f.i] = now + TUNING.flameTicks;
      }
      for (const i of g.soft) clearing.push({ i, at: now + TUNING.flameTicks });
    }
    if (!opts.noChains) for (const b of bombs) {
      if (end[idx(b.tx, b.ty)] > now) b.fuse = Math.min(b.fuse, now + TUNING.chainDelay);
    }
  }
  // Sudden death: the next steel blocks are certain death from their landing time on.
  const horizon = opts.steelLookahead ?? TUNING.fuseTicks;
  let t = -1;
  if (s.suddenDeath && s.sdNext >= 0) t = s.sdTimer;
  else if (s.phase === 'play' && s.sdEnabled && s.timeLeft > 0 && s.timeLeft < horizon) t = s.timeLeft + TUNING.suddenDeathInterval;
  if (t >= 0) {
    let started = !s.suddenDeath;
    for (const i of SPIRAL) {
      if (s.tiles[i] === T_HARD || s.tiles[i] === T_STEEL) continue;
      if (!started) {
        if (i !== s.sdNext) continue;
        started = true;
      }
      if (t > horizon) break;
      if (t < start[i]) start[i] = t;
      end[i] = NEVER;
      t += TUNING.suddenDeathInterval;
    }
  }
  return { start, end };
}
