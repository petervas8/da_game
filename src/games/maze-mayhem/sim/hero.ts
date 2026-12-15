import type { InputFrame } from '@/core/contracts';
import { tryPush } from './crates';
import { centre, clamp, dirBetween, DX, DY, inBounds, isHorizontal, isOppositeOrSame, OPPOSITE, tileOf } from './maze';
import { TILE } from '../data/tuning';
import { collectAt, inSmoke, isDangerous } from './tools';
import type { Dir, HeroState } from './types';
import { checkGate, type World } from './world';

/*
 * Hero movement. Goals: instant reversal, pre-turning (a turn pressed up to turnBufferTicks early
 * or a little past the junction still happens), never snagging on corners (the hero is nudged onto
 * the lane centre while it moves), and stopping when the stick is let go.
 */

export function newHero(index: number): HeroState {
  return {
    index,
    x: 0,
    y: 0,
    dir: 'right',
    moving: false,
    bufDir: null,
    bufTicks: 0,
    status: 'active',
    waitTicks: 0,
    graceTicks: 0,
    disguiseTicks: 0,
    fooledMask: 0,
    hasHorn: false,
    inPen: true,
    pushCooldown: 0,
    blockedCrate: -1,
    ventLock: -1,
    safe: false,
    hidden: false,
    tracks: 0,
    fooled: 0,
    lured: 0,
    scared: 0,
    captures: 0,
    exited: false,
    exitBonus: 0,
    total: 0,
    totalTracks: 0,
    totalCaptures: 0,
  };
}

/** Reads the move direction(s) from a frame. D-pad buttons win over the stick. */
export function readDirs(inp: InputFrame): { h: Dir | null; v: Dir | null } {
  let x = inp.moveX;
  let y = inp.moveY;
  if (inp.held.left !== inp.held.right) x = inp.held.left ? -1 : 1;
  if (inp.held.up !== inp.held.down) y = inp.held.up ? -1 : 1;
  const T = 0.35;
  return {
    h: x <= -T ? 'left' : x >= T ? 'right' : null,
    v: y <= -T ? 'up' : y >= T ? 'down' : null,
  };
}

/** Per-tick hero update: pen wait, timers, movement. */
export function stepHeroes(w: World, inputs: readonly InputFrame[]): void {
  const s = w.s;
  for (const h of s.heroes) {
    if (h.status === 'out') continue;
    if (h.status === 'caught') {
      if (--h.waitTicks <= 0) {
        h.status = 'active';
        h.graceTicks = w.t.graceTicks;
        w.emit({ type: 'penRelease', player: h.index });
      }
      continue;
    }
    if (h.pushCooldown > 0) h.pushCooldown--;
    if (h.disguiseTicks > 0 && --h.disguiseTicks === 0) w.emit({ type: 'disguiseEnd', player: h.index });
    moveHero(w, h, inputs[h.index]);
    if (s.phase !== 'play') return;
    // Grace only runs down outside the pen, so waiting in the pen never wastes it.
    if (h.graceTicks > 0 && !h.inPen) h.graceTicks--;
  }
}

export function heroCanEnter(w: World, h: HeroState, c: number, r: number): boolean {
  const g = w.s.maze;
  if (!inBounds(g, c, r)) return false;
  const i = r * g.cols + c;
  const k = g.tiles[i];
  if (k === 'path') return w.crateAt[i] < 0;
  if (k === 'secret') return true;
  if (k === 'pen') return g.penOwner[i] === h.index;
  if (k === 'exit') return w.s.gateOpen;
  return false;
}

/** May the hero start moving along d from where it stands (lane check + tile ahead)? */
function canGo(w: World, h: HeroState, d: Dir): boolean {
  const c = tileOf(h.x);
  const r = tileOf(h.y);
  const cx = centre(c);
  const cy = centre(r);
  const perp = isHorizontal(d) ? Math.abs(h.y - cy) : Math.abs(h.x - cx);
  if (perp > w.t.cornerAssistPx) return false;
  const ahead = (h.x - cx) * DX[d] + (h.y - cy) * DY[d];
  // Still short of the centre along d: there is room to move whatever lies beyond.
  if (ahead < 0 && perp <= 0.001) return true;
  if (ahead < 0 && (d === h.dir || d === OPPOSITE[h.dir])) return true;
  return heroCanEnter(w, h, c + DX[d], r + DY[d]);
}

function moveHero(w: World, h: HeroState, inp: InputFrame | undefined): void {
  const t = w.t;
  const { h: wh, v: wv } = inp ? readDirs(inp) : { h: null, v: null };
  let primary: Dir | null;
  let secondary: Dir | null = null;
  if (wh && wv) {
    // Diagonal: try the turn first, keep going straight otherwise.
    if (isHorizontal(h.dir)) {
      primary = wv;
      secondary = wh;
    } else {
      primary = wh;
      secondary = wv;
    }
  } else primary = wh ?? wv;
  const holding = primary !== null;
  if (primary) {
    h.bufDir = primary;
    h.bufTicks = t.turnBufferTicks;
  } else if (h.bufDir && isOppositeOrSame(h.bufDir, h.dir)) {
    // Releasing the stick stops at once; only turns are remembered.
    h.bufTicks = 0;
    h.bufDir = null;
  } else if (h.bufTicks > 0) {
    h.bufTicks--;
    if (h.bufTicks === 0) h.bufDir = null;
  }

  // Crate push: holding into a crate while standing at the tile centre.
  if (primary) tryPush(w, h, primary);
  else h.blockedCrate = -1;

  let moveDir: Dir | null = null;
  const buffered = h.bufTicks > 0 ? h.bufDir : null;
  if (buffered && canGo(w, h, buffered)) moveDir = buffered;
  else if (secondary && canGo(w, h, secondary)) moveDir = secondary;
  else if (h.moving && (holding || buffered) && canGo(w, h, h.dir)) moveDir = h.dir;

  if (!moveDir) {
    h.moving = false;
    if (primary) h.dir = primary;
    return;
  }
  if (moveDir !== h.dir && !isOppositeOrSame(moveDir, h.dir) && buffered === moveDir && !holding) {
    // A tapped turn was used up.
    h.bufTicks = 0;
    h.bufDir = null;
  }
  h.dir = moveDir;
  h.moving = true;
  const g = w.s.maze;
  const slow = g.slow[tileOf(h.y) * g.cols + tileOf(h.x)];
  advanceHero(w, h, slow ? t.heroSpeed * t.slimeSpeedMul : t.heroSpeed);
  afterHeroMove(w, h);
}

function advanceHero(w: World, h: HeroState, sp: number): void {
  const d = h.dir;
  const c = tileOf(h.x);
  const r = tileOf(h.y);
  const cx = centre(c);
  const cy = centre(r);
  const dx = DX[d];
  const dy = DY[d];
  // Corner assist: slide onto the lane centre while moving.
  if (dx !== 0) h.y += clamp(cy - h.y, -sp, sp);
  else h.x += clamp(cx - h.x, -sp, sp);
  const open = heroCanEnter(w, h, c + dx, r + dy);
  // A closed tile ahead stops the hero exactly on the centre of the current one.
  if (dx !== 0) {
    let nx = h.x + dx * sp;
    if (!open && (nx - cx) * dx > 0) nx = (h.x - cx) * dx >= 0 ? h.x : cx;
    h.x = nx;
  } else {
    let ny = h.y + dy * sp;
    if (!open && (ny - cy) * dy > 0) ny = (h.y - cy) * dy >= 0 ? h.y : cy;
    h.y = ny;
  }
  if (!open && Math.abs(h.x - cx) < 0.001 && Math.abs(h.y - cy) < 0.001) {
    h.x = cx;
    h.y = cy;
  }
}

function afterHeroMove(w: World, h: HeroState): void {
  const s = w.s;
  const g = s.maze;
  const c = tileOf(h.x);
  const r = tileOf(h.y);
  const i = r * g.cols + c;
  const kind = g.tiles[i];
  h.inPen = kind === 'pen';
  h.safe = g.safe[i];
  h.hidden = inSmoke(w, i);
  if (h.ventLock !== i) h.ventLock = -1;
  if (kind === 'exit') {
    heroExit(w, h);
    return;
  }
  if (kind !== 'path') return;
  stampAndCollect(w, h, c, r);
  const partner = g.ventPair[i];
  if (partner >= 0 && h.ventLock !== i && Math.abs(h.x - centre(c)) < 0.01 && Math.abs(h.y - centre(r)) < 0.01) {
    crawlThroughVent(w, h, c, r, partner);
  }
}

function stampAndCollect(w: World, h: HeroState, c: number, r: number): void {
  const s = w.s;
  const i = r * s.maze.cols + c;
  if (s.stamps[i] < 0 && w.crateAt[i] < 0) {
    s.stamps[i] = h.index;
    h.tracks++;
    s.tilesLeft--;
    w.emit({ type: 'stamp', player: h.index, c, r, tilesLeft: s.tilesLeft });
    checkGate(w);
  }
  collectAt(w, h, c, r);
}

/**
 * Vents are dead ends that come in pairs. Reaching the middle of one puts the hero in its partner,
 * facing out. A chaser in reach of the far end keeps the vent shut (no free capture on arrival).
 */
function crawlThroughVent(w: World, h: HeroState, c: number, r: number, partner: number): void {
  const s = w.s;
  const g = s.maze;
  const pc = partner % g.cols;
  const pr = Math.floor(partner / g.cols);
  const px = centre(pc);
  const py = centre(pr);
  for (const ch of s.chasers) {
    if (isDangerous(ch) && (ch.x - px) ** 2 + (ch.y - py) ** 2 < (w.t.captureRadius + TILE / 2) ** 2) return;
  }
  h.x = px;
  h.y = py;
  h.ventLock = partner;
  h.moving = false;
  h.bufDir = null;
  h.bufTicks = 0;
  const out = [{ c: pc + 1, r: pr }, { c: pc - 1, r: pr }, { c: pc, r: pr + 1 }, { c: pc, r: pr - 1 }]
    .find((t) => inBounds(g, t.c, t.r) && g.tiles[t.r * g.cols + t.c] === 'path');
  if (out) h.dir = dirBetween({ c: pc, r: pr }, out) ?? h.dir;
  h.safe = g.safe[partner];
  h.hidden = inSmoke(w, partner);
  w.emit({ type: 'vent', player: h.index, fromC: c, fromR: r, toC: pc, toR: pr });
  stampAndCollect(w, h, pc, pr);
}

/** Walking out ends the level in solo and in versus, so the hero who exits is always the first. */
function heroExit(w: World, h: HeroState): void {
  h.status = 'out';
  h.exited = true;
  h.moving = false;
  h.exitBonus = w.t.exitBonus;
  w.emit({ type: 'exit', player: h.index, bonus: h.exitBonus });
  w.endLevel('exit');
}
