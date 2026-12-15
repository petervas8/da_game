import { TILE } from '../data/tuning';
import { stepDrone } from './drone';
import { bfs, centre, DIRS, DX, DY, inBounds, OPPOSITE, tileOf } from './maze';
import type { ChaserId, ChaserState, Dir, HeroState, MazeGrid, Tile } from './types';
import { farPatrolTile, guardPass, roamTile, targetable, type World } from './world';

/*
 * The three chasers.
 *  - Bulldog (ground): hunts the nearest hero by path, re-plans at every tile centre.
 *  - Ambusher (ground): hunts the hero with the most tracks, aiming a few tiles ahead of it, and
 *    keeps off the Bulldog's tile so the two spread out instead of walking stacked.
 *  - Hawk-Eye (air, see drone.ts): hover, then a straight sweep over walls and crates.
 * Fairness rules: ground guards never U-turn mid-corridor (classic maze-chaser rule), hunt in
 * bursts with breaks in between, and get sent away from a pen mouth they hang around (leash).
 */

export const CHASER_IDS: readonly ChaserId[] = ['bulldog', 'ambusher', 'hawkeye'];
const BIG = 1 << 14;

/** The chasers of one level, in release order (the ladder may bring fewer than three). */
export function newChasers(w: World, grid: MazeGrid, roster: readonly ChaserId[] = CHASER_IDS): ChaserState[] {
  const sp = grid.chaserSpawn;
  return roster.map((id, index): ChaserState => ({
    index,
    id,
    kind: id === 'hawkeye' ? 'air' : 'ground',
    x: centre(sp.c),
    y: centre(sp.r),
    dir: null,
    mode: 'waiting',
    modeTicks: w.t.releaseTicks[index] ?? 60,
    targetPlayer: -1,
    targetTile: null,
    aimX: centre(sp.c),
    aimY: centre(sp.r),
    cartIndex: -1,
    causedBy: -1,
    penTicks: 0,
    mayReverse: true,
    patrolTile: null,
    lureWalkTicks: 0,
    huntTicks: 0,
  }));
}

export function stepChaser(w: World, ch: ChaserState): void {
  const t = w.t;
  if (ch.mode === 'waiting') {
    if (--ch.modeTicks > 0) return;
    ch.mode = ch.kind === 'air' ? 'hover' : 'chase';
    ch.modeTicks = ch.kind === 'air' ? Math.floor(t.droneHoverTicks[w.s.difficulty] / 2) : 0;
    ch.mayReverse = true;
    w.emit({ type: 'release', chaser: ch.index });
  }
  if (ch.targetPlayer >= 0 && !targetable(w.s.heroes[ch.targetPlayer])) ch.targetPlayer = -1;
  leash(w, ch);
  if (ch.kind === 'air') stepDrone(w, ch);
  else stepGuard(w, ch);
}

/** Anti-camping: a chaser that lingers by the mouth of an occupied pen is sent elsewhere. */
function leash(w: World, ch: ChaserState): void {
  const s = w.s;
  const t = w.t;
  if (!(ch.mode === 'chase' || ch.mode === 'hover' || ch.mode === 'sweep')) {
    ch.penTicks = 0;
    return;
  }
  const c = tileOf(ch.x);
  const r = tileOf(ch.y);
  let near = false;
  for (const h of s.heroes) {
    if (!(h.inPen || h.status === 'caught')) continue;
    const m = s.maze.penMouths[h.index];
    if (Math.abs(m.c - c) + Math.abs(m.r - r) <= t.penLeashTiles) near = true;
  }
  ch.penTicks = near ? ch.penTicks + 1 : 0;
  if (ch.penTicks < t.penLeashTicks) return;
  ch.penTicks = 0;
  const far = farPatrolTile(w);
  if (ch.kind === 'ground') {
    ch.mode = 'patrol';
    ch.modeTicks = t.patrolTicks;
    ch.patrolTile = far;
    ch.targetPlayer = -1;
    ch.targetTile = far;
    ch.mayReverse = true;
  } else {
    ch.mode = 'sweep';
    ch.modeTicks = t.droneSweepMaxTicks;
    ch.aimX = centre(far.c);
    ch.aimY = centre(far.r);
    ch.targetPlayer = -1;
    ch.targetTile = far;
  }
  w.emit({ type: 'patrol', chaser: ch.index });
}

// --- Ground guards -----------------------------------------------------------

function stepGuard(w: World, ch: ChaserState): void {
  const s = w.s;
  const t = w.t;
  switch (ch.mode) {
    case 'eating':
      if (--ch.modeTicks <= 0) {
        ch.mode = 'chase';
        ch.cartIndex = -1;
        ch.causedBy = -1;
        ch.mayReverse = true;
        w.emit({ type: 'eatEnd', chaser: ch.index });
      }
      return;
    case 'scared':
      if (--ch.modeTicks <= 0) {
        ch.mode = 'chase';
        ch.causedBy = -1;
        ch.mayReverse = true;
        w.emit({ type: 'scareEnd', chaser: ch.index });
      }
      break;
    case 'patrol':
      if (ch.modeTicks > 0) ch.modeTicks--;
      break;
    case 'chase':
      if (++ch.huntTicks >= t.guardChaseTicks[s.difficulty]) {
        ch.huntTicks = 0;
        ch.mode = 'patrol';
        ch.modeTicks = t.guardBreakTicks[s.difficulty];
        ch.patrolTile = farPatrolTile(w);
        ch.targetPlayer = -1;
        ch.targetTile = ch.patrolTile;
        ch.mayReverse = true;
        w.emit({ type: 'patrol', chaser: ch.index });
      }
      break;
    case 'lured':
      if (++ch.lureWalkTicks > t.lureWalkMaxTicks) {
        // Could not get to the cart (blocked by crates): give up.
        ch.mode = 'chase';
        ch.cartIndex = -1;
        ch.causedBy = -1;
        ch.mayReverse = true;
      }
      break;
    default:
      break;
  }
  let speed = s.guardSpeed;
  if (ch.mode === 'scared') speed *= t.scareSpeedMul;
  if (s.maze.slow[tileOf(ch.y) * s.maze.cols + tileOf(ch.x)]) speed *= t.slimeSpeedMul;
  moveGuard(w, ch, speed);
}

/** Moves centre to centre; decisions happen only on tile centres. */
function moveGuard(w: World, ch: ChaserState, speed: number): void {
  let left = speed;
  for (let guard = 0; guard < 4 && left > 1e-6; guard++) {
    const c = tileOf(ch.x);
    const r = tileOf(ch.y);
    const cx = centre(c);
    const cy = centre(r);
    const atCentre = Math.abs(ch.x - cx) < 1e-6 && Math.abs(ch.y - cy) < 1e-6;
    if (atCentre) {
      ch.x = cx;
      ch.y = cy;
      if (arrive(w, ch, c, r)) return;
      ch.dir = decideGuard(w, ch, c, r);
      if (!ch.dir) return;
    } else if (!ch.dir) {
      // Off-centre without a direction (should not happen): walk back to the centre.
      ch.dir = Math.abs(ch.x - cx) > Math.abs(ch.y - cy) ? (ch.x > cx ? 'left' : 'right') : ch.y > cy ? 'up' : 'down';
    }
    const dx = DX[ch.dir];
    const dy = DY[ch.dir];
    const along = (ch.x - cx) * dx + (ch.y - cy) * dy;
    const toNext = along < 0 ? -along : TILE - along;
    const stepLen = Math.min(left, toNext);
    ch.x += dx * stepLen;
    ch.y += dy * stepLen;
    left -= stepLen;
    if (stepLen === toNext) {
      ch.x = Math.round(ch.x);
      ch.y = Math.round(ch.y);
    }
  }
}

/** Reaching a tile centre: start eating at the cart, or pick the next patrol spot. True = stop. */
function arrive(w: World, ch: ChaserState, c: number, r: number): boolean {
  const s = w.s;
  if (ch.mode === 'lured' && ch.cartIndex >= 0) {
    const cart = s.carts[ch.cartIndex];
    if (cart.c === c && cart.r === r) {
      ch.mode = 'eating';
      ch.modeTicks = w.t.lureEatTicks;
      ch.dir = null;
      w.emit({ type: 'eatStart', chaser: ch.index, cart: cart.id });
      return true;
    }
  }
  if (ch.mode === 'patrol' && ch.patrolTile && ch.patrolTile.c === c && ch.patrolTile.r === r) {
    // On a break keep away from the heroes; when just roaming, pick any spot.
    ch.patrolTile = ch.modeTicks > 0 ? farPatrolTile(w) : roamTile(w);
  }
  return false;
}

/** Picks the guard's goal tile for this decision and records target info in state. */
function guardGoal(w: World, ch: ChaserState, c: number, r: number): Tile | null {
  const s = w.s;
  const g = s.maze;
  const t = w.t;
  if (ch.mode === 'lured' || ch.mode === 'scared') return ch.targetTile;
  if (ch.mode === 'patrol' && ch.modeTicks > 0) {
    ch.targetPlayer = -1;
    ch.targetTile = ch.patrolTile ?? (ch.patrolTile = farPatrolTile(w));
    return ch.targetTile;
  }
  // Chase (or an untimed patrol that may pick a target up again).
  const fromMe = bfs(g, [{ c, r }], (i) => guardPass(w, i), w.distB);
  const heroDist = (h: HeroState) => {
    const d = fromMe[tileOf(h.y) * g.cols + tileOf(h.x)];
    return d < 0 ? BIG : d;
  };
  // Guards only hunt heroes they can "see": within guardSightTiles of walking distance.
  const sight = t.guardSightTiles[s.difficulty];
  const cands = s.heroes.filter((h) => targetable(h) && heroDist(h) <= sight);
  if (cands.length === 0) {
    // Nobody in sight: roam (an untimed patrol) until someone comes close.
    if (ch.mode !== 'patrol') {
      ch.mode = 'patrol';
      ch.modeTicks = 0;
      ch.patrolTile = roamTile(w);
    }
    ch.targetPlayer = -1;
    ch.targetTile = ch.patrolTile ?? (ch.patrolTile = roamTile(w));
    return ch.targetTile;
  }
  let target: HeroState;
  if (ch.id === 'bulldog') {
    target = cands.reduce((a, b) => (heroDist(b) < heroDist(a) ? b : a));
  } else {
    target = cands.reduce((a, b) => (b.tracks > a.tracks || (b.tracks === a.tracks && heroDist(b) < heroDist(a)) ? b : a));
  }
  if (ch.mode === 'patrol') {
    ch.mode = 'chase';
    w.emit({ type: 'spotted', chaser: ch.index, player: target.index });
  }
  ch.targetPlayer = target.index;
  let tc = tileOf(target.x);
  let tr = tileOf(target.y);
  if (ch.id === 'ambusher' && heroDist(target) > t.ambushCloseTiles && target.moving) {
    // Aim a few tiles ahead of where the hero is heading, stopping at walls.
    for (let k = 0; k < t.ambushLookAhead; k++) {
      const nc = tc + DX[target.dir];
      const nr = tr + DY[target.dir];
      if (!inBounds(g, nc, nr) || !guardPass(w, nr * g.cols + nc)) break;
      tc = nc;
      tr = nr;
    }
  }
  // Hero on the exit tile: aim at the exit mouth instead.
  if (!guardPass(w, tr * g.cols + tc) && g.tiles[tr * g.cols + tc] === 'exit') {
    tc = g.exitMouth.c;
    tr = g.exitMouth.r;
  }
  ch.targetTile = { c: tc, r: tr };
  return ch.targetTile;
}

function decideGuard(w: World, ch: ChaserState, c: number, r: number): Dir | null {
  const g = w.s.maze;
  const goal = guardGoal(w, ch, c, r);
  const options: Dir[] = [];
  for (const d of DIRS) {
    const nc = c + DX[d];
    const nr = r + DY[d];
    if (inBounds(g, nc, nr) && guardPass(w, nr * g.cols + nc)) options.push(d);
  }
  if (options.length === 0) return null;
  // Classic maze-chaser rule: no U-turns unless at a dead end or right after a mode change.
  let allowed = options;
  if (!ch.mayReverse && ch.dir && options.length > 1) {
    const rev = OPPOSITE[ch.dir];
    allowed = options.filter((d) => d !== rev);
  }
  ch.mayReverse = false;
  if (!goal) return allowed[0];
  const dist = bfs(g, [goal], (i) => guardPass(w, i), w.distA);
  // The Ambusher keeps out of the Bulldog's way so the two never walk stacked on one tile.
  let avoid = -1;
  let avoid2 = -1;
  if (ch.id === 'ambusher' && ch.mode === 'chase') {
    const b = w.s.chasers.find((o) => o.id === 'bulldog');
    if (b && b.mode === 'chase') {
      const bc = tileOf(b.x);
      const br = tileOf(b.y);
      avoid = br * g.cols + bc;
      if (b.dir && inBounds(g, bc + DX[b.dir], br + DY[b.dir])) avoid2 = (br + DY[b.dir]) * g.cols + bc + DX[b.dir];
    }
  }
  let best: Dir = allowed[0];
  let bestD = Infinity;
  for (const d of allowed) {
    const ni = (r + DY[d]) * g.cols + (c + DX[d]);
    const v = dist[ni];
    let dv = v < 0 ? BIG : v;
    if (ni === avoid || ni === avoid2) dv += w.t.ambushAvoidPenalty;
    if (dv < bestD) {
      bestD = dv;
      best = d;
    }
  }
  return best;
}
