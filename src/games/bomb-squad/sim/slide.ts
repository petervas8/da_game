import { TUNING } from '../data/tuning';
import { centerOf, idx, inGrid, padPartner, tileOf } from './grid';
import { DIR_VEC, G_ICE, G_PAD, G_VENT, T_FLOOR, type Bomb, type BombEvent, type BombState } from './types';

const { cols: COLS, tile: TILE, hitboxHalf: HALF } = TUNING;
type SlideWorld = Pick<BombState, 'tiles' | 'ground' | 'pads' | 'players' | 'bombs' | 'flow'>;

export function overlapMask(s: SlideWorld, tx: number, ty: number): number {
  const x = centerOf(tx), y = centerOf(ty);
  let mask = 0;
  for (const p of s.players) {
    if (p.alive && Math.abs(p.x - x) < HALF + TILE / 2 && Math.abs(p.y - y) < HALF + TILE / 2) {
      mask |= 1 << p.index;
    }
  }
  return mask;
}

export function bombBlocked(s: SlideWorld, tx: number, ty: number): boolean {
  return !inGrid(tx, ty) || s.tiles[idx(tx, ty)] !== T_FLOOR ||
    s.bombs.some(b => b.tx === tx && b.ty === ty) || overlapMask(s, tx, ty) !== 0;
}

/** The forecast advances copies along the same path, without emitting events. */
export function slideBomb(s: SlideWorld, b: Bomb, ev?: BombEvent[]): void {
  if (!b.slide) return;
  const v = DIR_VEC[b.slide];
  const h = v.x !== 0;
  let budget = TUNING.kickSpeed * (s.ground[idx(b.tx, b.ty)] === G_ICE ? TUNING.iceKickFactor : 1);
  for (let iter = 0; iter < 4 && budget > 1e-9 && b.slide; iter++) {
    const a = h ? b.x : b.y;
    const c = centerOf(h ? b.tx : b.ty);
    const sgn = h ? v.x : v.y;
    let target: number;
    if ((c - a) * sgn > 1e-9) target = c;
    else {
      if (bombBlocked(s, b.tx + v.x, b.ty + v.y)) {
        b.slide = null;
        if (h) b.x = c; else b.y = c;
        ev?.push({ type: 'bomb_stopped', bomb: b.id, x: b.tx, y: b.ty });
        return;
      }
      target = c + TILE * sgn;
    }
    const step = Math.min(budget, Math.abs(target - a));
    if (h) b.x += sgn * step; else b.y += sgn * step;
    budget -= step;
    const ntx = tileOf(b.x), nty = tileOf(b.y);
    if (ntx !== b.tx || nty !== b.ty) {
      b.tx = ntx;
      b.ty = nty;
      b.passers = 0;
      if (b.padLock >= 0 && idx(ntx, nty) !== b.padLock) b.padLock = -1;
    }
    const atCenter = Math.abs((h ? b.x : b.y) - centerOf(h ? b.tx : b.ty)) < 1e-9;
    if (!atCenter) continue;
    const i = idx(b.tx, b.ty);
    if (s.ground[i] === G_PAD && b.padLock !== i) {
      b.padLock = i;
      const dest = padPartner(s.pads, i);
      if (dest >= 0 && !bombBlocked(s, dest % COLS, Math.floor(dest / COLS))) {
        const dx = dest % COLS, dy = Math.floor(dest / COLS);
        ev?.push({ type: 'teleport', who: 'bomb', id: b.id, fromX: b.x, fromY: b.y, toX: centerOf(dx), toY: centerOf(dy) });
        b.x = centerOf(dx);
        b.y = centerOf(dy);
        b.tx = dx;
        b.ty = dy;
        b.padLock = dest;
        return;
      }
    }
  }
}

/**
 * Airlock vent: a bomb resting on a vent is shoved along the vent's direction (like a kick) as long
 * as the next tile is free. Shared by the sim and the danger forecast.
 */
export function ventPush(s: SlideWorld, b: Bomb, ev?: BombEvent[]): void {
  if (b.slide) return;
  const i = idx(b.tx, b.ty);
  if (s.ground[i] !== G_VENT) return;
  if (Math.abs(b.x - centerOf(b.tx)) > 1e-9 || Math.abs(b.y - centerOf(b.ty)) > 1e-9) return;
  const d = s.flow[i];
  if (!d) return;
  const v = DIR_VEC[d];
  if (bombBlocked(s, b.tx + v.x, b.ty + v.y)) return;
  b.slide = d;
  ev?.push({ type: 'vent_push', bomb: b.id, dir: d, x: b.tx, y: b.ty });
}
