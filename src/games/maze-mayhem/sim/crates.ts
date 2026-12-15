import { bfs, centre, DX, DY, inBounds, tileOf } from './maze';
import type { CrateState, Dir, HeroState, MazeState } from './types';
import { buildCrateIndex, checkGate, recountTiles, type World } from './world';

export type PushBlock = 'wall' | 'crate' | 'occupied' | 'item' | 'wouldSplit' | 'gateOpen';

/**
 * A hero standing on a tile centre and holding towards a crate next to it pushes the crate one
 * tile (then waits pushCooldownTicks before the next push).
 *
 * The "always completable" rule: a push is refused if it would cut any hero-walkable tile
 * (paths, the exit, pens in use) off from the rest. So the maze stays one connected piece for
 * heroes no matter how crates are shoved around, and since tiles under crates do not need a stamp,
 * a crate can never hide a tile the level needs. We chose this over "pull back by pushing from the
 * other side" because that one can still box a crate into a dead end with nobody able to get
 * behind it.
 */
export function tryPush(w: World, h: HeroState, d: Dir): void {
  const s = w.s;
  const g = s.maze;
  const c = tileOf(h.x);
  const r = tileOf(h.y);
  if (Math.abs(h.x - centre(c)) > 2 || Math.abs(h.y - centre(r)) > 2) return;
  const cc = c + DX[d];
  const cr = r + DY[d];
  if (!inBounds(g, cc, cr)) return;
  const crateId = w.crateAt[cr * g.cols + cc];
  if (crateId < 0) {
    h.blockedCrate = -1;
    return;
  }
  if (h.pushCooldown > 0) return;
  const crate = s.crates[crateId];
  if (crate.slideTicks > 0) return;
  const tc = cc + DX[d];
  const tr = cr + DY[d];
  const reason = pushBlockReason(s, crate, tc, tr, w.crateAt, w.distA);
  if (reason) {
    // Fire once per bump, not every tick the stick is held.
    if (h.blockedCrate !== crateId) w.emit({ type: 'crateBlocked', player: h.index, crate: crateId, reason });
    h.blockedCrate = crateId;
    return;
  }
  w.crateAt[cr * g.cols + cc] = -1;
  w.crateAt[tr * g.cols + tc] = crateId;
  crate.fromC = crate.c;
  crate.fromR = crate.r;
  crate.c = tc;
  crate.r = tr;
  crate.slideTicks = w.t.crateSlideTicks;
  h.pushCooldown = w.t.pushCooldownTicks;
  h.blockedCrate = -1;
  recountTiles(w);
  w.emit({ type: 'cratePush', player: h.index, crate: crateId, fromC: cc, fromR: cr, toC: tc, toR: tr });
  checkGate(w);
}

/**
 * Why `crate` may not move to tile (tc, tr), or null if it may. Shared by the sim and the bot.
 * Refused: off the map / not a path tile ('wall'), another crate, a hero or a ground guard on or
 * stepping into the tile ('occupied'), a pickup or cart ('item'), or a push that would split the
 * hero-walkable maze ('wouldSplit').
 */
export function pushBlockReason(
  s: MazeState,
  crate: CrateState,
  tc: number,
  tr: number,
  crateAt?: readonly number[],
  scratch?: Int16Array,
): PushBlock | null {
  const g = s.maze;
  // The final sprint must never expose a fresh patch of unstamped floor.
  if (s.gateOpen && s.stamps[crate.r * g.cols + crate.c] < 0) return 'gateOpen';
  if (!inBounds(g, tc, tr)) return 'wall';
  const ti = tr * g.cols + tc;
  if (g.tiles[ti] !== 'path') return 'wall';
  // A crate in a vent would hide the vent and its stamp.
  if (g.ventPair[ti] >= 0) return 'item';
  const crateIdx = crateAt ?? buildCrateIndex(s);
  if (crateIdx[ti] >= 0) return 'crate';
  for (const h of s.heroes) {
    if (h.status === 'out') continue;
    if (tileOf(h.x) === tc && tileOf(h.y) === tr) return 'occupied';
  }
  for (const ch of s.chasers) {
    if (ch.kind !== 'ground') continue;
    const c = tileOf(ch.x);
    const r = tileOf(ch.y);
    if (c === tc && r === tr) return 'occupied';
    if (ch.dir && c + DX[ch.dir] === tc && r + DY[ch.dir] === tr) return 'occupied';
  }
  if (s.pickups.some((p) => p.c === tc && p.r === tr) || s.carts.some((c) => c.c === tc && c.r === tr)) return 'item';
  // Connectivity: every hero-walkable tile must stay reachable once the crate moves.
  const from = crate.r * g.cols + crate.c;
  const inMatch = new Set(s.heroes.map((h) => h.index));
  const walk = (i: number) => {
    if (i === ti) return false;
    if (i === from) return true;
    const k = g.tiles[i];
    if (k === 'path') return crateIdx[i] < 0;
    if (k === 'pen') return inMatch.has(g.penOwner[i]);
    return k === 'exit' || k === 'secret';
  };
  const d = bfs(g, [{ c: crate.c, r: crate.r }], walk, scratch);
  for (let i = 0; i < d.length; i++) if (walk(i) && d[i] < 0) return 'wouldSplit';
  return null;
}
