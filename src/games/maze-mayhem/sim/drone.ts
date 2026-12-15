import { TILE } from '../data/tuning';
import { centre, clamp, DX, DY, inBounds, tileOf } from './maze';
import type { ChaserState, HeroState } from './types';
import { farPatrolTile, targetable, type World } from './world';

/*
 * Hawk-Eye, the drone. Rhythm: hover in place (droneHoverTicks), pick the nearest huntable hero by
 * straight-line distance, commit to the tile that hero is on right now, then fly there in a straight
 * line over walls and crates (at most droneSweepMaxTicks). Because the aim point is fixed when the
 * sweep starts, a hero who keeps moving dodges it; one who stands still gets caught.
 */

export function stepDrone(w: World, ch: ChaserState): void {
  const s = w.s;
  const t = w.t;
  const g = s.maze;
  if (ch.mode === 'scared') {
    flyTowards(ch, s.droneSpeed * 1.3);
    if (--ch.modeTicks <= 0) {
      ch.mode = 'hover';
      ch.dir = null;
      ch.targetTile = null;
      ch.targetPlayer = -1;
      ch.modeTicks = t.droneHoverTicks[s.difficulty];
      ch.causedBy = -1;
      w.emit({ type: 'scareEnd', chaser: ch.index });
    }
    return;
  }
  if (ch.mode === 'hover' || ch.mode === 'chase' || ch.mode === 'patrol') {
    ch.mode = 'hover';
    ch.dir = null;
    if (--ch.modeTicks > 0) return;
    let best: HeroState | null = null;
    let bestD = Infinity;
    for (const h of s.heroes) {
      if (!targetable(h)) continue;
      const d = (h.x - ch.x) ** 2 + (h.y - ch.y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = h;
      }
    }
    if (best) {
      ch.targetPlayer = best.index;
      let c = tileOf(best.x);
      let r = tileOf(best.y);
      for (let k = best.moving ? t.droneLeadTiles[s.difficulty] : 0; k > 0; k--) {
        const nc = c + DX[best.dir];
        const nr = r + DY[best.dir];
        if (!inBounds(g, nc, nr) || g.tiles[nr * g.cols + nc] !== 'path') break;
        c = nc;
        r = nr;
      }
      ch.aimX = centre(c);
      ch.aimY = centre(r);
    } else {
      ch.targetPlayer = -1;
      const p = farPatrolTile(w);
      ch.aimX = centre(p.c);
      ch.aimY = centre(p.r);
    }
    ch.aimX = clamp(ch.aimX, TILE / 2, g.cols * TILE - TILE / 2);
    ch.aimY = clamp(ch.aimY, TILE / 2, g.rows * TILE - TILE / 2);
    ch.targetTile = { c: tileOf(ch.aimX), r: tileOf(ch.aimY) };
    ch.mode = 'sweep';
    ch.modeTicks = t.droneSweepMaxTicks;
    return;
  }
  if (ch.mode === 'sweep') {
    const arrived = flyTowards(ch, s.droneSpeed);
    if (--ch.modeTicks <= 0 || arrived) {
      ch.mode = 'hover';
      ch.dir = null;
      ch.targetTile = null;
      ch.targetPlayer = -1;
      ch.modeTicks = t.droneHoverTicks[s.difficulty];
    }
  }
}

/** Straight flight over walls and crates. Returns true on arrival. */
function flyTowards(ch: ChaserState, speed: number): boolean {
  const dx = ch.aimX - ch.x;
  const dy = ch.aimY - ch.y;
  const len = Math.hypot(dx, dy);
  // the tolerance absorbs float drift: 1.4 px steps add up to 303.99999, not 304
  if (len <= speed + 1e-6) {
    ch.x = ch.aimX;
    ch.y = ch.aimY;
    return true;
  }
  ch.x += (dx / len) * speed;
  ch.y += (dy / len) * speed;
  ch.dir = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
  return false;
}
