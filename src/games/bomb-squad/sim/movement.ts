/**
 * Hero movement on the grid: free movement along lanes, corner assist and early turns.
 *
 * Invariant: a hero is always centred on a lane in at least one axis. Direct moves only change the
 * axis of travel and always stop exactly on every tile centre they reach, so turns and teleports are
 * evaluated at exact centres and no turn is ever "missed" by overshooting.
 */
import { TUNING } from '../data/tuning';
import { centerOf, inGrid, tileOf } from './grid';
import { DIR_VEC, type BombPlayer, type Dir } from './types';

const EPS = 1e-6;
const TILE = TUNING.tile;
/** Free play between the hitbox edge and the tile edge when centred (24 - 15 = 9). */
const PLAY = TILE / 2 - TUNING.hitboxHalf;

export interface MoveWorld {
  /** True if hero `p` may not enter tile (tx, ty). */
  blocked(p: BombPlayer, tx: number, ty: number): boolean;
  /** Called when hero `p` pushes against a blocked tile (kick hook). */
  push?(p: BombPlayer, tx: number, ty: number, d: Dir): void;
  /** Called when the hero lands exactly on a tile centre; return true to end movement this tick. */
  arrive?(p: BombPlayer, tx: number, ty: number): boolean;
}

const isH = (d: Dir) => d === 'left' || d === 'right';
const opposite: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };

interface Plan {
  kind: 'direct' | 'assist' | 'look';
  /** Direction the hero actually moves in. */
  move: Dir;
  /** Intent this plan serves (facing). */
  intent: Dir;
  amount: number;
  /** For direct: the tile pushed against when blocked at the touch point. */
  pushed?: { tx: number; ty: number };
}

function blockedAt(w: MoveWorld, p: BombPlayer, tx: number, ty: number): boolean {
  return !inGrid(tx, ty) || w.blocked(p, tx, ty);
}

/** Straight move along d. Requires being centred on the perpendicular axis. */
function directPlan(w: MoveWorld, p: BombPlayer, d: Dir): Plan | null {
  const v = DIR_VEC[d];
  const h = isH(d);
  const perp = h ? p.y : p.x;
  if (Math.abs(perp - centerOf(tileOf(perp))) > EPS) return null;
  const a = h ? p.x : p.y;
  const t = tileOf(a);
  const c = centerOf(t);
  const s = h ? v.x : v.y;
  const tx = tileOf(p.x), ty = tileOf(p.y);
  let limit: number;
  let pushed: Plan['pushed'];
  if ((c - a) * s > EPS) {
    limit = c; // reach this tile's centre first
  } else if (!blockedAt(w, p, tx + v.x, ty + v.y)) {
    limit = c + TILE * s;
  } else {
    limit = c + PLAY * s;
    pushed = { tx: tx + v.x, ty: ty + v.y };
  }
  const amount = Math.max(0, (limit - a) * s);
  return { kind: 'direct', move: d, intent: d, amount, pushed };
}

/** Corner assist: slide sideways onto the lane of the current tile when the tile ahead is open. */
function assistPlan(w: MoveWorld, p: BombPlayer, d: Dir): Plan | null {
  const h = isH(d);
  const perp = h ? p.y : p.x;
  const off = perp - centerOf(tileOf(perp));
  if (Math.abs(off) <= EPS || Math.abs(off) > TUNING.cornerAssist) return null;
  const v = DIR_VEC[d];
  const tx = tileOf(p.x), ty = tileOf(p.y);
  if (blockedAt(w, p, tx + v.x, ty + v.y)) return null;
  const move: Dir = h ? (off > 0 ? 'up' : 'down') : off > 0 ? 'left' : 'right';
  return { kind: 'assist', move, intent: d, amount: Math.abs(off) };
}

/** Early turn: keep walking along the current heading to an opening just ahead that leads toward d. */
function lookPlan(w: MoveWorld, p: BombPlayer, d: Dir): Plan | null {
  const m = p.moveDir;
  if (!p.moving || !m || isH(m) === isH(d)) return null;
  const dp = directPlan(w, p, m);
  if (!dp || dp.pushed || dp.amount <= EPS || dp.amount > TUNING.turnLookahead) return null;
  const mv = DIR_VEC[m];
  const nx = p.x + mv.x * dp.amount;
  const ny = p.y + mv.y * dp.amount;
  const v = DIR_VEC[d];
  if (blockedAt(w, p, tileOf(nx) + v.x, tileOf(ny) + v.y)) return null;
  return { kind: 'look', move: m, intent: d, amount: dp.amount };
}

function planFor(w: MoveWorld, p: BombPlayer, d: Dir): Plan | null {
  const dp = directPlan(w, p, d);
  if (dp && dp.amount > EPS) return dp;
  return assistPlan(w, p, d) ?? lookPlan(w, p, d) ?? (dp && dp.pushed ? dp : null);
}

function rank(pl: Plan, other: Dir | undefined): number {
  // Walking into the touch zone of a wall on a diagonal is pointless, and nudging against the
  // other held direction is what makes diagonals zig-zag, so both are last resorts.
  if (other && pl.move === opposite[other]) return 4;
  if (pl.kind === 'direct') return pl.pushed ? 3 : 0;
  return pl.kind === 'assist' ? 1 : 2;
}

function choose(w: MoveWorld, p: BombPlayer, intents: Dir[]): Plan | null {
  if (intents.length === 1) return planFor(w, p, intents[0]);
  let best: Plan | null = null;
  let bestRank = 99;
  for (const d of intents) {
    const pl = planFor(w, p, d);
    if (!pl) continue;
    if (pl.kind === 'direct' && pl.amount <= EPS) continue; // pure push; only used when alone
    const r = rank(pl, intents.find((o) => o !== d));
    if (r < bestRank) { best = pl; bestRank = r; continue; }
    if (r === bestRank && best && p.moveDir && isH(pl.intent) !== isH(p.moveDir) && isH(best.intent) === isH(p.moveDir)) {
      best = pl; // prefer turning over going straight on a diagonal
    }
  }
  if (best) return best;
  for (const d of intents) {
    const pl = planFor(w, p, d);
    if (pl && pl.pushed) return pl;
  }
  return null;
}

/** Converts a move vector into 0-2 direction intents, strongest axis first. */
export function intentsFrom(mx: number, my: number): Dir[] {
  const th = TUNING.stickThreshold;
  const out: Dir[] = [];
  const hx = Math.abs(mx) >= th ? (mx > 0 ? 'right' : 'left') : null;
  const hy = Math.abs(my) >= th ? (my > 0 ? 'down' : 'up') : null;
  if (hx && hy) return Math.abs(mx) >= Math.abs(my) ? [hx, hy] : [hy, hx];
  if (hx) out.push(hx);
  if (hy) out.push(hy);
  return out;
}

/**
 * Moves hero p by up to `speed` px following `intents`. Updates x, y, dir, moving, moveDir.
 * Returns the distance actually travelled.
 */
export function moveHero(w: MoveWorld, p: BombPlayer, intents: Dir[], speed: number): number {
  let budget = speed;
  let travelled = 0;
  let lastMove: Dir | null = null;
  let facing: Dir | null = null;
  for (let iter = 0; iter < 5 && budget > EPS && intents.length > 0; iter++) {
    const pl = choose(w, p, intents);
    if (!pl) break;
    facing = pl.intent;
    if (pl.amount <= EPS) {
      if (pl.pushed && w.push) w.push(p, pl.pushed.tx, pl.pushed.ty, pl.move);
      break;
    }
    const step = Math.min(budget, pl.amount);
    const v = DIR_VEC[pl.move];
    p.x += v.x * step;
    p.y += v.y * step;
    // Snap to exact centres so the alignment invariant never drifts with float error.
    const cx = centerOf(tileOf(p.x)), cy = centerOf(tileOf(p.y));
    if (Math.abs(p.x - cx) < 1e-7) p.x = cx;
    if (Math.abs(p.y - cy) < 1e-7) p.y = cy;
    budget -= step;
    travelled += step;
    lastMove = pl.move;
    if (step >= pl.amount - EPS && pl.kind === 'direct' && pl.pushed && w.push) {
      w.push(p, pl.pushed.tx, pl.pushed.ty, pl.move);
      break;
    }
    if (p.x === cx && p.y === cy && w.arrive && w.arrive(p, tileOf(p.x), tileOf(p.y))) break;
  }
  if (facing) p.dir = facing;
  p.moving = travelled > EPS;
  if (lastMove) p.moveDir = lastMove;
  return travelled;
}
