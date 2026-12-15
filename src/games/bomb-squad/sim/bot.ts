/**
 * Bomb Squad CPU player.
 *
 * Each tick: predict danger (bombs, fuses, chains, sudden death), then
 *  1. if the bot's tile will burn, run to the nearest tile that stays safe, along a path that is
 *     safe at the moment it is walked (time-aware search);
 *  2. otherwise maybe drop a bomb, but only if a safe escape exists afterwards;
 *  3. otherwise walk to the best goal: power-ups, bomb spots next to soft blocks, spots that hit
 *     rivals (level 3 looks for traps: spots where the rival has no escape).
 * Goals are kept for a while (hysteresis) and blacklisted when progress stalls, so bots never
 * oscillate. Level 1 reacts late to rival bombs, re-plans slowly and sometimes picks a random goal.
 *
 * The bot is a pure function of the state plus a small memory kept per sim state object, and all of
 * its randomness is hashed from (seed, tick, player), so bot matches are deterministic.
 */
import { Rng } from '@/core/rng';
import { SIM_DT, neutralInput, type BotFn, type InputFrame } from '@/core/contracts';
import { TUNING } from '../data/tuning';
import { SPIRAL, centerOf, idx, padPartner, tileOf } from './grid';
import { NEVER, computeDanger, type DangerMap, type DangerOptions } from './danger';
import { G_BELT, G_ICE, G_LAVA, G_MUD, G_PAD, T_FLOOR, T_SOFT, type BombPlayer, type BombState } from './types';

interface LevelCfg {
  /** Ticks before a rival's new bomb is noticed. */
  react: number;
  /** Ticks between goal re-plans. */
  replan: number;
  /** Extra safety margin (ticks) around predicted fire. */
  margin: number;
  /** Chance to pick a random goal on a re-plan. */
  blunder: number;
  /** Weight of hitting a rival. */
  hunt: number;
  /** Weight of a trap (rival cannot escape). */
  trap: number;
  /** Weight of power-ups. */
  greed: number;
  /** Chance per re-plan to ignore chain reactions (easy bot only). */
  careless: number;
}

const LEVELS: Record<1 | 2 | 3, LevelCfg> = {
  1: { react: 36, replan: 18, margin: 2, blunder: 0.2, hunt: 8, trap: 0, greed: 40, careless: 0.35 },
  2: { react: 8, replan: 8, margin: 6, blunder: 0.05, hunt: 40, trap: 40, greed: 80, careless: 0 },
  3: { react: 0, replan: 4, margin: 8, blunder: 0, hunt: 75, trap: 160, greed: 110, careless: 0 },
};

interface Mem {
  round: number;
  goal: number;
  goalPlace: boolean;
  nextPlan: number;
  lastX: number;
  lastY: number;
  stillTicks: number;
  banned: Map<number, number>;
  careless: boolean;
  /** Last tile where a drop was considered and rejected (throttles the costly check). */
  checkedTile: number;
  checkedTick: number;
  checkedBombs: number;
  waypoint: number;
  walkUntil: number;
  routeKey: number;
}

const memory = new WeakMap<BombState, Mem[]>();

/** Position of each tile in the sudden-death spiral (0 = first to be crushed). */
const SPIRAL_RANK: number[] = (() => {
  const r = new Array<number>(TUNING.cols * TUNING.rows).fill(0);
  SPIRAL.forEach((i, k) => (r[i] = k));
  return r;
})();

/**
 * A bot runs as soon as its tile is predicted to burn at all (fuses are short, 2.5 s), and normal
 * walking never enters such a tile, so walking and running never fight each other. (A shorter
 * horizon was tried: bots then wander into long corridors while their own fuse runs and die.)
 */
const PANIC = NEVER;

/** Reaction time (ticks) assumed for a rival when judging whether a bomb traps them. */
const RIVAL_DELAY = 18;

function mem(s: BombState, p: number): Mem {
  let arr = memory.get(s);
  if (!arr) {
    arr = [];
    memory.set(s, arr);
  }
  let m = arr[p];
  if (!m || m.round !== s.round) {
    m = { round: s.round, goal: -1, goalPlace: false, nextPlan: 0, lastX: -1, lastY: -1, stillTicks: 0, banned: new Map(), careless: false, checkedTile: -1, checkedTick: 0, checkedBombs: 0, waypoint: -1, walkUntil: 0, routeKey: -1 };
    arr[p] = m;
  }
  return m;
}

/** Giving each decision its own seed keeps replays independent of bot call order. */
function rand(s: BombState, p: number, salt: number): number {
  return new Rng(s.seed ^ Math.imul(s.tick + 1, 0x9e3779b1) ^ Math.imul(p + 1, 0x85ebca77) ^ Math.imul(salt + 1, 0xc2b2ae3d)).next();
}

const NB = [
  { dx: 0, dy: -1 },
  { dx: 1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: -1, dy: 0 },
];

interface Search {
  time: Float64Array;
  parent: Int16Array;
  /** Tile actually stepped onto from the parent (differs from the node after a teleport). */
  via: Int16Array;
  order: number[];
}

const passCache = new WeakMap<BombState, { tick: number; arr: Int32Array }>();

/** Per tile: passers bitmask of the bomb there, or -1. Cached per tick. */
function bombPassers(s: BombState): Int32Array {
  let c = passCache.get(s);
  if (!c) {
    c = { tick: -1, arr: new Int32Array(s.cols * s.rows) };
    passCache.set(s, c);
  }
  if (c.tick !== s.tick) {
    c.arr.fill(-1);
    for (const b of s.bombs) c.arr[idx(b.tx, b.ty)] = b.passers;
    c.tick = s.tick;
  }
  return c.arr;
}

/** Cheap fingerprint of everything the strict search depends on. */
function worldKey(s: BombState, here: number): number {
  let h = here * 2654435761;
  for (const b of s.bombs) h = Math.imul(h ^ (b.id * 131 + idx(b.tx, b.ty) * 7 + (b.chained ? 1 : 0)), 16777619);
  let f = 0;
  for (let i = 0; i < s.flame.length; i++) if (s.flame[i] > 0) f = (f * 31 + i) | 0;
  h = Math.imul(h ^ f, 16777619);
  h = Math.imul(h ^ (s.sdNext + 7), 16777619);
  return h >>> 0;
}

/** Tiles a bot never stops or settles on: pads warp, belts carry, lava erupts. */
function noRest(s: BombState, i: number): boolean {
  const g = s.ground[i];
  return g === G_PAD || g === G_BELT || g === G_LAVA;
}

function ticksPerTile(p: BombPlayer): number {
  return TUNING.tile / ((TUNING.baseSpeed + TUNING.speedStep * p.speedSteps) * SIM_DT);
}

/**
 * Time-aware BFS from the hero's tile. A tile may be entered only if it is not predicted to burn
 * while the hero's centre is inside it.
 */
function search(s: BombState, p: BombPlayer, danger: DangerMap, margin: number, delay = 0, strict = false, blocked = -1): Search {
  const n = s.cols * s.rows;
  const time = new Float64Array(n).fill(NEVER);
  const parent = new Int16Array(n).fill(-1);
  const via = new Int16Array(n).fill(-1);
  const order: number[] = [];
  const startT = idx(tileOf(p.x), tileOf(p.y));
  const bombTiles = bombPassers(s);
  const tpt = ticksPerTile(p);
  time[startT] = delay;
  order.push(startT);
  for (let q = 0; q < order.length; q++) {
    const u = order[q];
    const ux = u % s.cols, uy = (u / s.cols) | 0;
    const cost = s.ground[u] === G_MUD ? tpt / TUNING.mudFactor : tpt;
    for (const d of NB) {
      const vx = ux + d.dx, vy = uy + d.dy;
      if (vx < 0 || vy < 0 || vx >= s.cols || vy >= s.rows) continue;
      let v = idx(vx, vy);
      if (s.tiles[v] !== T_FLOOR || v === blocked) continue;
      const ps = bombTiles[v];
      if (ps >= 0 && (ps & (1 << p.index)) === 0) continue;
      // From the start tile, measure the real distance: the hero is rarely on the exact centre.
      const half = s.ground[v] === G_MUD ? tpt / (2 * TUNING.mudFactor) : tpt / 2;
      const dist = q === 0 ? Math.abs(centerOf(vx) - p.x) + Math.abs(centerOf(vy) - p.y) : TUNING.tile;
      const enter = time[u] + (dist / TUNING.tile - 0.5) * cost;
      const t = enter + half;
      if (danger.start[u] <= enter + margin && danger.end[u] > time[u] && !p.shield) continue;
      if (danger.end[v] > 0 && danger.end[v] > enter - margin && (strict || danger.start[v] <= t + half + margin)) continue;
      const stepped = v;
      if (s.ground[v] === G_PAD && s.pads.length >= 2) {
        const dest = padPartner(s.pads, v);
        if (dest >= 0 && s.tiles[dest] === T_FLOOR && bombTiles[dest] < 0 && dest !== blocked) {
          if (danger.end[dest] > 0 && danger.end[dest] > t - margin && (strict || danger.start[dest] <= t + tpt / 2 + margin)) continue;
          v = dest;
        }
      }
      if (time[v] !== NEVER) continue;
      time[v] = t;
      parent[v] = u;
      via[v] = stepped;
      order.push(v);
    }
  }
  return { time, parent, via, order };
}

/** First tile to step onto on the way to `goal`. */
function firstStep(sr: Search, start: number, goal: number): number {
  let v = goal;
  let guard = 0;
  while (sr.parent[v] !== start && sr.parent[v] >= 0 && guard++ < 400) v = sr.parent[v];
  return sr.parent[v] === start ? sr.via[v] : -1;
}

/** A tile where the hero can stand from time t on without any predicted fire. */
function restSafe(danger: DangerMap, i: number, t: number, h: number): boolean {
  return danger.start[i] === NEVER || danger.end[i] < t - h;
}

/** Number of tiles (up to `limit`) where the hero could wait out the danger. */
function escapeCount(s: BombState, p: BombPlayer, danger: DangerMap, margin: number, delay = 0, limit = 1, blocked = -1): number {
  const sr = search(s, p, danger, margin, delay, false, blocked);
  const h = ticksPerTile(p) / 2 + margin;
  let k = 0;
  for (const i of sr.order) if (restSafe(danger, i, sr.time[i], h) && !noRest(s, i) && ++k >= limit) break;
  return k;
}

function escapeExists(s: BombState, p: BombPlayer, danger: DangerMap, margin: number, delay = 0): boolean {
  return escapeCount(s, p, danger, margin, delay, 1) > 0;
}

/**
 * Allocation-free blast scan for goal scoring: soft blocks hit and a bitmask of rivals hit.
 * `rivalAt[i]` holds the bitmask of rivals whose centre is on tile i.
 */
function scan(s: BombState, rivalAt: Uint8Array, tx: number, ty: number, range: number): { soft: number; hit: number } {
  let soft = 0;
  let hit = rivalAt[idx(tx, ty)];
  for (const d of NB) {
    for (let r = 1; r <= range; r++) {
      const x = tx + d.dx * r, y = ty + d.dy * r;
      if (x < 0 || y < 0 || x >= s.cols || y >= s.rows) break;
      const i = idx(x, y);
      const t = s.tiles[i];
      if (t === T_SOFT) { if (s.burning[i] === 0) soft++; break; }
      if (t !== T_FLOOR) break;
      hit |= rivalAt[i];
    }
  }
  return { soft, hit };
}

function exits(s: BombState, i: number): number {
  const x = i % s.cols, y = (i / s.cols) | 0;
  let k = 0;
  for (const d of NB) {
    const j = idx(x + d.dx, y + d.dy);
    if (s.tiles[j] === T_FLOOR && !s.bombs.some((b) => idx(b.tx, b.ty) === j)) k++;
  }
  return k;
}

/** Trapped with Kick: shove a neighbouring bomb away to open a way out. */
function kickOut(s: BombState, p: BombPlayer, f: InputFrame): boolean {
  const x = tileOf(p.x), y = tileOf(p.y);
  const pass = bombPassers(s);
  for (const d of NB) {
    const j = idx(x + d.dx, y + d.dy);
    if (pass[j] < 0 || (pass[j] & (1 << p.index))) continue;
    const k = idx(x + 2 * d.dx, y + 2 * d.dy);
    if (s.tiles[k] !== T_FLOOR || pass[k] >= 0) continue;
    f.moveX = d.dx;
    f.moveY = d.dy;
    return true;
  }
  return false;
}

/** Stay on the current tile. On ice the hero cannot stand still, so lean on a wall instead. */
function hold(s: BombState, p: BombPlayer, f: InputFrame): void {
  const here = idx(tileOf(p.x), tileOf(p.y));
  if (s.ground[here] === G_ICE) {
    const x = tileOf(p.x), y = tileOf(p.y);
    for (const d of NB) {
      const j = idx(x + d.dx, y + d.dy);
      if (s.tiles[j] !== T_FLOOR || s.bombs.some((b) => idx(b.tx, b.ty) === j)) {
        f.moveX = d.dx;
        f.moveY = d.dy;
        return;
      }
    }
  }
  steer(s, p, here, f);
}

function steer(s: BombState, p: BombPlayer, target: number, f: InputFrame): void {
  const tx = target % s.cols, ty = (target / s.cols) | 0;
  const dx = centerOf(tx) - p.x;
  const dy = centerOf(ty) - p.y;
  const ctx = tileOf(p.x), cty = tileOf(p.y);
  if (tx !== ctx || ty !== cty) {
    // Finish the approach before asking for a turn outside the assist window.
    if (tx !== ctx && Math.abs(dy) > TUNING.cornerAssist) f.moveY = Math.sign(dy);
    else if (ty !== cty && Math.abs(dx) > TUNING.cornerAssist) f.moveX = Math.sign(dx);
    else if (tx !== ctx) f.moveX = Math.sign(dx);
    else f.moveY = Math.sign(dy);
    return;
  }
  if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
    if (Math.abs(dx) >= Math.abs(dy)) f.moveX = Math.sign(dx);
    else f.moveY = Math.sign(dy);
  }
}

/**
 * Heroes cannot stop on ice: a neutral stick keeps them gliding. When the bot wants to stand still
 * on ice it brakes toward its tile centre, or leans on a wall once it is there.
 */
function iceBrake(s: BombState, p: BombPlayer, f: InputFrame): void {
  const here = idx(tileOf(p.x), tileOf(p.y));
  if (s.ground[here] !== G_ICE || !p.moving) return;
  const dx = centerOf(tileOf(p.x)) - p.x;
  const dy = centerOf(tileOf(p.y)) - p.y;
  if (Math.abs(dx) > 1e-6) { f.moveX = Math.sign(dx); return; }
  if (Math.abs(dy) > 1e-6) { f.moveY = Math.sign(dy); return; }
  const x = tileOf(p.x), y = tileOf(p.y);
  for (const d of NB) {
    const j = idx(x + d.dx, y + d.dy);
    if (s.tiles[j] !== T_FLOOR || s.bombs.some((b) => idx(b.tx, b.ty) === j)) {
      f.moveX = d.dx;
      f.moveY = d.dy;
      return;
    }
  }
  // Open ice crossing: step back against the glide; the next tick steers back to the centre.
  const back = p.dir === 'up' ? NB[2] : p.dir === 'down' ? NB[0] : p.dir === 'left' ? NB[1] : NB[3];
  f.moveX = back.dx;
  f.moveY = back.dy;
}

export const bombBot: BotFn<BombState> = (s, simPlayer, level) => {
  const f = think(s, simPlayer, level);
  const p = s.players[simPlayer];
  if (p && p.alive && s.phase === 'play' && f.moveX === 0 && f.moveY === 0) iceBrake(s, p, f);
  return f;
};

function think(s: BombState, simPlayer: number, level: 1 | 2 | 3): InputFrame {
  const f = neutralInput();
  const p = s.players[simPlayer];
  if (!p || !p.alive || s.phase !== 'play') return f;
  const L = LEVELS[level] ?? LEVELS[2];
  const m = mem(s, simPlayer);
  const here = idx(tileOf(p.x), tileOf(p.y));
  const tpt = ticksPerTile(p);
  const h = tpt / 2 + L.margin;

  // Progress tracking (stuck detection).
  if (Math.abs(p.x - m.lastX) + Math.abs(p.y - m.lastY) < 0.5) m.stillTicks++;
  else m.stillTicks = 0;
  m.lastX = p.x;
  m.lastY = p.y;

  // Commit to a short segment between decisions. A new blast, bomb, tile
  // crossing or steel warning immediately invalidates the segment.
  const key = worldKey(s, here);
  if (s.tick < m.walkUntil && key === m.routeKey && m.waypoint >= 0 && !(s.suddenDeath && level === 1 && s.sdTimer === 17)) {
    steer(s, p, m.waypoint, f);
    return f;
  }
  m.waypoint = -1;
  const walk = (step: number) => {
    m.routeKey = key;
    m.walkUntil = s.tick + 6;
    m.waypoint = step;
    steer(s, p, step, f);
  };
  // Reaching the tile edge is not enough to trigger a warp.
  if (s.ground[here] === G_PAD && p.padLock < 0 && p.moveDir && p.moving) {
    const d = p.moveDir;
    f.moveX = d === 'right' ? 1 : d === 'left' ? -1 : 0;
    f.moveY = d === 'down' ? 1 : d === 'up' ? -1 : 0;
    return f;
  }
  // Beginners react to the visible landing marker. Stronger bots can
  // anticipate the next few steps of the spiral.
  const dOpts: DangerOptions = { steelLookahead: level === 1 ? 17 : level === 2 ? 72 : TUNING.fuseTicks };
  if (L.react > 0) {
    dOpts.visible = (b) => b.owner === simPlayer || b.chained || TUNING.fuseTicks - b.fuse >= L.react;
  }
  if (m.careless) dOpts.noChains = true;
  const danger = computeDanger(s, dOpts);

  // 1. Escape.
  if (danger.start[here] < PANIC && danger.end[here] > 0) {
    const sr = search(s, p, danger, danger.start[here] < tpt ? 0 : L.margin);
    let best = -1;
    let bestScore = -Infinity;
    for (const i of sr.order) {
      if (noRest(s, i)) continue;
      const t = sr.time[i];
      let score: number;
      if (restSafe(danger, i, t, h)) {
        score = 10000 - t - (s.ground[i] === G_ICE ? 30 : 0);
        // Smarter bots avoid fleeing into dead ends where a rival can seal them in.
        if (level >= 2 && exits(s, i) >= 2) score += level === 3 ? 40 : 20;
      }
      else score = danger.start[i] - t; // best effort: the tile that burns last
      if (score > bestScore) { bestScore = score; best = i; }
    }
    m.goal = -1;
    const trapped = best < 0 || !restSafe(danger, best, sr.time[best], h);
    if (trapped && p.kick && kickOut(s, p, f)) return f;
    if (best >= 0 && best !== here) {
      const step = firstStep(sr, here, best);
      if (step >= 0) walk(step);
    } else if (best === here) {
      hold(s, p, f);
    }
    return f;
  }

  // A safe bot already at its goal can wait for the next decision without
  // scanning the whole field again. Still check danger above every tick.
  if (m.goal === here && s.tick < m.nextPlan && s.ground[here] !== G_ICE) {
    hold(s, p, f);
    return f;
  }

  // 2. Re-plan the goal.
  const replanNow = s.tick >= m.nextPlan || m.goal < 0 || m.stillTicks > 40;
  if (m.stillTicks > 40 && m.goal >= 0) {
    m.banned.set(m.goal, s.tick + 120);
    m.goal = -1;
    m.stillTicks = 0;
  }
  const sr = search(s, p, danger, L.margin, 0, true);
  const canBomb = p.activeBombs < p.maxBombs;
  const bombAt = bombPassers(s);
  const rivals = s.players.filter((q) => q.alive && q.index !== simPlayer);
  const rivalAt = new Uint8Array(s.cols * s.rows);
  for (const q of rivals) rivalAt[idx(tileOf(q.x), tileOf(q.y))] |= 1 << q.index;
  if (replanNow || sr.time[m.goal] === NEVER) {
    m.nextPlan = s.tick + L.replan;
    m.careless = L.careless > 0 && rand(s, simPlayer, 7) < L.careless;
    let best = -1, bestScore = -Infinity, bestPlace = false;
    const candidates: number[] = [];
    let trapChecks = 0;
    let curScore = -Infinity;
    let curPlace = false;
    let softLeft = 0;
    for (const t of s.tiles) if (t === T_SOFT) softLeft++;
    const late = s.hurry || s.suddenDeath || softLeft < 8;
    for (const i of sr.order) {
      const t = sr.time[i];
      if (noRest(s, i)) continue;
      if (!restSafe(danger, i, t, h) && danger.start[i] < t + 90) continue;
      const ban = m.banned.get(i);
      if (ban !== undefined && ban > s.tick) continue;
      candidates.push(i);
      let score = 0;
      let place = false;
      const pu = s.powerups[i];
      if (pu) score += L.greed * (pu === 'shield' || pu === 'kick' ? 0.8 : 1);
      if (bombAt[i] < 0) {
        const tx = i % s.cols, ty = (i / s.cols) | 0;
        const sc = scan(s, rivalAt, tx, ty, p.range);
        // While the bomb is out, still walk to the next spot so it can be dropped on return.
        let v = sc.soft * (canBomb ? 18 : 11);
        if (sc.hit) {
          for (const q of rivals) if (sc.hit & (1 << q.index)) v += L.hunt;
          // Trap check is expensive: only for close spots, a few per re-plan.
          if (L.trap > 0 && trapChecks < 3 && t < 90 && canBomb) {
            trapChecks++;
            const after = computeDanger(s, { ...dOpts, extra: [{ tx, ty, range: p.range, fuse: TUNING.fuseTicks + t }] });
            for (const q of rivals) {
              if (!(sc.hit & (1 << q.index))) continue;
              const k = escapeCount(s, q, after, 0, RIVAL_DELAY + t, 3, i);
              v += k === 0 ? L.trap : k <= 2 ? L.trap * 0.35 : 0;
            }
          }
        }
        if (v > 0) { score += v; place = canBomb; }
      }
      // Drift toward rivals when nothing else is around (keeps rounds moving).
      let near = 99;
      for (const q of rivals) near = Math.min(near, Math.abs(tileOf(q.x) - (i % s.cols)) + Math.abs(tileOf(q.y) - ((i / s.cols) | 0)));
      score += Math.max(0, (late ? 9 : 6) - near) * (level === 3 ? (late ? 6 : 3) : 1.5);
      if (s.ground[i] === G_ICE && !place && !pu) score -= 4;
      // Sudden death: smarter bots drift toward the tiles the spiral fills last.
      if (level >= 2 && (s.suddenDeath || s.timeLeft < 600)) score += (SPIRAL_RANK[i] / SPIRAL.length) * (level === 3 ? 60 : 30);
      score -= t * 0.14;
      if (i === m.goal) { curScore = score; curPlace = place; }
      if (score > bestScore || (score === bestScore && i < best)) { bestScore = score; best = i; bestPlace = place; }
    }
    if (L.blunder > 0 && candidates.length > 1 && rand(s, simPlayer, 3) < L.blunder) {
      best = candidates[Math.floor(rand(s, simPlayer, 4) * candidates.length)];
      bestPlace = false;
      bestScore = 0;
    }
    // Hysteresis against the goal's *current* value: switch only for a clearly better one.
    const keep = m.goal >= 0 && m.goal !== here && curScore > -Infinity;
    if (!keep || bestScore > curScore + Math.max(8, Math.abs(curScore) * 0.25)) {
      m.goal = best;
      m.goalPlace = bestPlace;
    } else {
      m.goalPlace = curPlace;
    }
  }

  // 3. Drop a bomb when standing on a useful spot and an escape exists.
  if (canBomb && bombAt[here] < 0) {
    const tx = tileOf(p.x), ty = tileOf(p.y);
    const sc = scan(s, rivalAt, tx, ty, p.range);
    const soft = sc.soft;
    const hitRivals = rivals.filter((q) => sc.hit & (1 << q.index));
    const atGoal = m.goal === here || m.goal < 0;
    const near = (q: BombPlayer) => Math.abs(tileOf(q.x) - tx) + Math.abs(tileOf(q.y) - ty);
    // Opportunistic soft-block bombing keeps rounds moving; the easy bot only bombs at its goal.
    const softOk = soft > 0 && (atGoal || level >= 2 || rand(s, simPlayer, 13 + (s.tick >> 5)) < 0.3);
    const recheck = m.checkedTile !== here || s.tick - m.checkedTick >= 6 || s.bombs.length !== m.checkedBombs;
    if ((softOk || hitRivals.length > 0) && recheck) {
      m.checkedTile = here;
      m.checkedTick = s.tick;
      m.checkedBombs = s.bombs.length;
      const virt = { tx, ty, range: p.range, fuse: TUNING.fuseTicks };
      const after = computeDanger(s, { ...dOpts, extra: [virt] });
      let safe = escapeExists(s, p, after, L.margin + (level === 1 ? 0 : 4));
      if (safe && level >= 2) {
        // Careful bots also ask: "if a nearby rival answers with a bomb of their own, can I still
        // get out?" That is how corridor fights are lost, and the easy bot never asks.
        const answers = rivals
          .filter((q) => Math.abs(tileOf(q.x) - tx) + Math.abs(tileOf(q.y) - ty) <= 4 && q.activeBombs < q.maxBombs)
          .map((q) => ({ tx: tileOf(q.x), ty: tileOf(q.y), range: q.range, fuse: TUNING.fuseTicks }));
        if (answers.length) safe = escapeExists(s, p, computeDanger(s, { ...dOpts, extra: [virt, ...answers] }), L.margin);
      }
      if (safe) {
        let ok = softOk || (atGoal && m.goalPlace && level >= 2);
        if (!ok && hitRivals.length > 0) {
          let softLeft = 0;
          for (const t of s.tiles) if (t === T_SOFT) softLeft++;
          const late = s.hurry || s.suddenDeath || softLeft < 8;
          if (level === 1) ok = rand(s, simPlayer, 11 + (s.tick >> 5)) < 0.15;
          else {
            // Pressure: drop when the rival has few places left to hide (or none at all).
            const room = Math.min(...hitRivals.map((q) => escapeCount(s, q, after, 0, RIVAL_DELAY, 3, here)));
            const close = hitRivals.some((q) => near(q) <= 2);
            ok = room === 0 || (level === 3 && (room <= 2 || close)) || (late && (room <= 2 || close));
          }
        }
        if (ok) {
          f.pressed.a = true;
          f.held.a = true;
          m.goal = -1;
          m.nextPlan = s.tick;
          return f;
        }
      } else if (atGoal) {
        m.banned.set(here, s.tick + 90);
        m.goal = -1;
      }
    }
  }

  // 4. Walk.
  if (m.goal >= 0 && m.goal !== here && sr.time[m.goal] !== NEVER) {
    const step = firstStep(sr, here, m.goal);
    if (step >= 0) walk(step);
    else m.goal = -1;
  } else if (m.goal === here || m.goal < 0) {
    if (s.ground[here] === G_ICE) {
      // Cannot stand still on ice: hop to a safe neighbour that is not ice.
      for (const i of sr.order) {
        if (i !== here && s.ground[i] !== G_ICE && restSafe(danger, i, sr.time[i], h)) {
          const step = firstStep(sr, here, i);
          if (step >= 0) walk(step);
          break;
        }
      }
    } else {
      hold(s, p, f);
    }
  }
  return f;
}
