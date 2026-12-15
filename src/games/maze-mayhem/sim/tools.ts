import { bfs, centre, dirBetween, tileOf } from './maze';
import type { CartState, ChaserState, HeroState } from './types';
import { guardPass, type World } from './world';

/** True while tile i lies in the cloud of a smoke machine that is fogging right now. */
export function inSmoke(w: World, i: number): boolean {
  const k = w.s.maze.smokeZone[i];
  return k >= 0 && w.s.smokeOn[k] === true;
}

/** Smoke machine k at level tick n: on for smokeOnTicks, then off for smokeOffTicks, staggered by k. */
export function smokeMachineOn(t: World['t'], k: number, n: number): boolean {
  const period = t.smokeOnTicks + t.smokeOffTicks;
  return (n + period - ((k * t.smokeStaggerTicks) % period)) % period < t.smokeOnTicks;
}

/** Respawn timers for pickups and carts, crate slide animation, smoke machines. Runs once per play tick. */
export function tickObjects(w: World): void {
  const s = w.s;
  for (let k = 0; k < s.smokeOn.length; k++) {
    const on = smokeMachineOn(w.t, k, s.levelTick);
    if (on === s.smokeOn[k]) continue;
    s.smokeOn[k] = on;
    w.emit({ type: 'smoke', machine: k, on });
  }
  if (s.smokeOn.length > 0) {
    const g = s.maze;
    for (const h of s.heroes) h.hidden = h.status === 'active' && inSmoke(w, tileOf(h.y) * g.cols + tileOf(h.x));
  }
  for (const cr of s.crates) if (cr.slideTicks > 0) cr.slideTicks--;
  for (const p of s.pickups) {
    if (!p.present && p.respawnTicks > 0 && --p.respawnTicks === 0) {
      p.present = true;
      w.emit({ type: 'pickupRespawn', pickup: p.id, kind: p.kind });
    }
  }
  for (const c of s.carts) {
    if (!c.full && c.refillTicks > 0 && --c.refillTicks === 0) {
      c.full = true;
      w.emit({ type: 'cartRefill', cart: c.id });
    }
  }
}

/** The hero's centre just entered or stays on tile (c, r): collect what lies there. */
export function collectAt(w: World, h: HeroState, c: number, r: number): void {
  const s = w.s;
  for (const p of s.pickups) {
    if (!p.present || p.c !== c || p.r !== r) continue;
    // One horn at a time; a second horn stays on the floor for someone else.
    if (p.kind === 'horn' && h.hasHorn) continue;
    p.present = false;
    p.respawnTicks = w.t.pickupRespawnTicks;
    if (p.kind === 'horn') h.hasHorn = true;
    else {
      h.disguiseTicks = w.t.disguiseTicks;
      h.fooledMask = 0;
    }
    w.emit({ type: 'pickup', player: h.index, kind: p.kind, pickup: p.id, c, r });
  }
  for (const cart of s.carts) {
    if (cart.full && cart.c === c && cart.r === r) spillCart(w, h, cart);
  }
}

/** Donut cart: every ground guard that is hunting or patrolling walks to the cart and eats. */
export function spillCart(w: World, h: HeroState, cart: CartState): void {
  cart.full = false;
  cart.refillTicks = w.t.cartRefillTicks;
  w.emit({ type: 'lureSpill', player: h.index, cart: cart.id, c: cart.c, r: cart.r });
  for (const ch of w.s.chasers) {
    if (ch.kind !== 'ground') continue;
    if (ch.mode !== 'chase' && ch.mode !== 'patrol' && ch.mode !== 'lured') continue;
    ch.mode = 'lured';
    ch.cartIndex = cart.id;
    ch.causedBy = h.index;
    ch.lureWalkTicks = 0;
    ch.mayReverse = true;
    ch.targetPlayer = -1;
    ch.targetTile = { c: cart.c, r: cart.r };
    h.lured++;
    w.emit({ type: 'lured', player: h.index, chaser: ch.index, cart: cart.id });
  }
}

/** Air horn: the chaser flees to the far side of the maze for scareTicks. Uses up the horn. */
export function scare(w: World, h: HeroState, ch: ChaserState): void {
  const g = w.s.maze;
  h.hasHorn = false;
  h.scared++;
  ch.mode = 'scared';
  ch.modeTicks = w.t.scareTicks;
  ch.causedBy = h.index;
  ch.cartIndex = -1;
  ch.mayReverse = true;
  ch.targetPlayer = -1;
  if (ch.kind === 'ground') {
    // The guard-walkable tile farthest (by path) from the hero.
    const d = bfs(g, [{ c: tileOf(h.x), r: tileOf(h.y) }], (i) => guardPass(w, i), w.distA);
    let best = -1;
    let bi = -1;
    for (let i = 0; i < d.length; i++) {
      if (d[i] > best) {
        best = d[i];
        bi = i;
      }
    }
    ch.targetTile = bi >= 0 ? { c: bi % g.cols, r: Math.floor(bi / g.cols) } : null;
  } else {
    // The four corners contain pens. Aim for the farthest path instead.
    let far = -1;
    for (let i = 0; i < g.tiles.length; i++) {
      if (g.tiles[i] !== 'path') continue;
      const c = i % g.cols, r = Math.floor(i / g.cols);
      const distance = (centre(c) - h.x) ** 2 + (centre(r) - h.y) ** 2;
      if (distance <= far) continue;
      far = distance;
      ch.aimX = centre(c);
      ch.aimY = centre(r);
      ch.targetTile = { c, r };
    }
  }
  w.emit({ type: 'scared', player: h.index, chaser: ch.index });
}

/** Chaser modes in which touching a hero counts (eating, lured and scared chasers are harmless). */
export function isDangerous(ch: ChaserState): boolean {
  return ch.mode === 'chase' || ch.mode === 'patrol' || ch.mode === 'hover' || ch.mode === 'sweep';
}

/** Hero-chaser touches: fooled (disguise), scare (horn), or capture. */
export function contacts(w: World): void {
  const s = w.s;
  const t = w.t;
  for (const h of s.heroes) {
    // Pens and coin floor are safe ground.
    if (h.status !== 'active' || h.inPen || h.safe) continue;
    for (const ch of s.chasers) {
      if (!isDangerous(ch)) continue;
      const d2 = (h.x - ch.x) ** 2 + (h.y - ch.y) ** 2;
      if (h.disguiseTicks > 0) {
        const bit = 1 << ch.index;
        if (d2 <= t.fooledRadius ** 2 && !(h.fooledMask & bit)) {
          h.fooledMask |= bit;
          h.fooled++;
          w.emit({ type: 'fooled', player: h.index, chaser: ch.index });
        }
        continue;
      }
      const rad = ch.kind === 'air' ? t.droneCaptureRadius : t.captureRadius;
      if (d2 >= rad * rad) continue;
      if (h.hasHorn) {
        scare(w, h, ch);
        continue;
      }
      if (h.graceTicks > 0) continue;
      capture(w, h, ch);
      if (s.phase !== 'play') return;
      break;
    }
  }
}

/** "Take five!": back to the pen, wait, lose a life (solo) or some Can't-Catch-Me bonus (versus). */
export function capture(w: World, h: HeroState, ch: ChaserState): void {
  const s = w.s;
  const g = s.maze;
  const x = h.x;
  const y = h.y;
  const pen = g.pens[h.index];
  h.status = 'caught';
  h.waitTicks = w.t.caughtWaitTicks;
  h.x = centre(pen.c);
  h.y = centre(pen.r);
  h.dir = dirBetween(pen, g.penMouths[h.index]) ?? h.dir;
  h.moving = false;
  h.bufTicks = 0;
  h.bufDir = null;
  h.disguiseTicks = 0;
  h.inPen = true;
  h.safe = false;
  h.hidden = false;
  h.ventLock = -1;
  h.captures++;
  h.totalCaptures++;
  if (s.lives !== null) s.lives = Math.max(0, s.lives - 1);
  w.emit({ type: 'capture', player: h.index, chaser: ch.index, x, y, livesLeft: s.lives });
  if (s.lives === 0) w.endLevel('outOfLives');
}
