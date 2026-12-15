import { GUEST_TYPES, GUESTS } from '../data/guests';
import { TUNING } from '../data/tuning';
import type { Ctx } from './ctx';
import { angleDiff, clamp, dist, isClear, sdNormal, sdObstacle, wrapAngle } from './geometry';
import type { Dancer, DancerMode, FreedGuest, GuestTrait, GuestType, Leader } from './types';

const DT = 1 / 60;

// ---------------------------------------------------------------------------------------------
// Creation
// ---------------------------------------------------------------------------------------------

export function pickGuestType(c: Ctx): GuestType {
  const { rng, state } = c;
  if (state.plan.bonus && rng.chance(TUNING.floodShare)) return state.plan.vip;
  let total = 0;
  for (const t of GUEST_TYPES) total += GUESTS[t].weight * (t === state.plan.vip ? TUNING.vipBoost : 1);
  let r = rng.next() * total;
  for (const t of GUEST_TYPES) {
    r -= GUESTS[t].weight * (t === state.plan.vip ? TUNING.vipBoost : 1);
    if (r <= 0) return t;
  }
  return GUEST_TYPES[GUEST_TYPES.length - 1];
}

export function pickTrait(c: Ctx): GuestTrait {
  if (!c.state.plan.specials) return 'normal';
  const bonus = c.state.plan.bonus;
  const speedy = bonus ? TUNING.bonusSpecialChance : TUNING.speedyChance;
  const dancing = bonus ? TUNING.bonusSpecialChance : TUNING.dancingChance;
  const r = c.rng.next();
  if (r < speedy) return 'speedy';
  if (r < speedy + dancing) return 'dancing';
  return 'normal';
}

function baseSpeed(c: Ctx, trait: GuestTrait): number {
  if (trait === 'speedy') return c.rng.range(TUNING.speedySpeed[0], TUNING.speedySpeed[1]);
  return c.rng.range(TUNING.wanderSpeed[0], TUNING.wanderSpeed[1]);
}

function lifeTicks(c: Ctx): number {
  return Math.round(c.rng.range(TUNING.dancerLifeSec[0], TUNING.dancerLifeSec[1]) * 60);
}

export function makeDancer(
  c: Ctx,
  type: GuestType,
  trait: GuestTrait,
  mode: DancerMode,
  x: number,
  y: number,
  heading: number,
): Dancer {
  return {
    id: c.nextId++,
    type,
    trait,
    x,
    y,
    heading,
    speed: baseSpeed(c, trait),
    mode,
    life: lifeTicks(c),
    dazed: 0,
    vx: 0,
    vy: 0,
    tx: x,
    ty: y,
    steerTimer: Math.round(c.rng.range(10, 120)),
    wantHeading: heading,
    anim: c.rng.int(60),
    stuckTicks: 0,
    stuckCount: 0,
    anchorX: x,
    anchorY: y,
    frozen: false,
    groove: 0,
  };
}

/** Random interior point clear of obstacles, away from the spawns and from every leader. */
function freeInteriorPoint(c: Ctx, awayFromSpawns: number, awayFromLeaders: number): { x: number; y: number } | null {
  const f = c.state.field;
  for (let tries = 0; tries < 40; tries++) {
    const x = c.rng.range(f.x + 40, f.x + f.w - 40);
    const y = c.rng.range(f.y + 40, f.y + f.h - 40);
    if (!isClear(f, c.state.obstacles, x, y, TUNING.dancerR + 12)) continue;
    let ok = true;
    for (const s of c.state.spawns) if (dist(x, y, s.x, s.y) < awayFromSpawns) ok = false;
    for (const l of c.state.leaders) if (dist(x, y, l.x, l.y) < awayFromLeaders) ok = false;
    if (ok) return { x, y };
  }
  return null;
}

/** Fills the floor at the start of a level (guests already milling about). */
export function fillInitial(c: Ctx): void {
  const want = Math.round(c.state.plan.population * (c.state.plan.bonus ? 1 : 0.8));
  for (let i = 0; i < want; i++) {
    const p = freeInteriorPoint(c, 110, 0);
    if (!p) continue;
    const type = pickGuestType(c);
    const trait = pickTrait(c);
    const mode: DancerMode = trait === 'dancing' ? 'dance' : 'wander';
    c.state.dancers.push(makeDancer(c, type, trait, mode, p.x, p.y, c.rng.range(-Math.PI, Math.PI)));
  }
}

/**
 * New guest walks in from an edge. When `need` is given the edge point nearest to where that leader
 * is heading is preferred, so every player always has something to chase.
 */
export function spawnAtEdge(c: Ctx, need?: Leader): Dancer | null {
  const f = c.state.field;
  const out = TUNING.edgeSpawnOutside;
  let best: { x: number; y: number; nx: number; ny: number; score: number } | null = null;
  const aimX = need ? need.x + Math.cos(need.heading) * 165 : 0;
  const aimY = need ? need.y + Math.sin(need.heading) * 165 : 0;
  for (let tries = 0; tries < 8; tries++) {
    const side = c.rng.int(4);
    let x: number;
    let y: number;
    let nx = 0;
    let ny = 0;
    if (side === 0) {
      x = f.x - out;
      y = c.rng.range(f.y + 30, f.y + f.h - 30);
      nx = 1;
    } else if (side === 1) {
      x = f.x + f.w + out;
      y = c.rng.range(f.y + 30, f.y + f.h - 30);
      nx = -1;
    } else if (side === 2) {
      x = c.rng.range(f.x + 30, f.x + f.w - 30);
      y = f.y - out;
      ny = 1;
    } else {
      x = c.rng.range(f.x + 30, f.x + f.w - 30);
      y = f.y + f.h + out;
      ny = -1;
    }
    // The first stretch inside must be free, and no leader may stand at the door.
    if (!isClear(f, c.state.obstacles, x + nx * (out + 30), y + ny * (out + 30), TUNING.dancerR + 8)) continue;
    let ok = true;
    for (const l of c.state.leaders) {
      if (dist(x, y, l.x, l.y) < TUNING.spawnAwayFromLeader) ok = false;
    }
    if (!ok) continue;
    const score = need ? dist(x, y, aimX, aimY) : c.rng.next() * 1000;
    if (!best || score < best.score) best = { x, y, nx, ny, score };
  }
  if (!best) return null;
  const type = pickGuestType(c);
  const trait = pickTrait(c);
  const heading = Math.atan2(best.ny, best.nx) + c.rng.range(-0.35, 0.35);
  const d = makeDancer(c, type, trait, 'enter', best.x, best.y, heading);
  d.wantHeading = heading;
  if (trait === 'dancing') {
    const p = freeInteriorPoint(c, 90, 75);
    if (p) {
      d.tx = p.x;
      d.ty = p.y;
    } else {
      d.trait = 'normal';
      d.speed = baseSpeed(c, 'normal');
    }
  }
  c.state.dancers.push(d);
  return d;
}

/**
 * A group of `count` guests of one type walks in through a door, one behind the other (the
 * elevator on Nakatomato Plaza). Returns the type, or null when the door is blocked by a leader.
 */
export function spawnGroupAtDoor(c: Ctx, door: { x: number; y: number; nx: number; ny: number }, count: number): GuestType | null {
  for (const l of c.state.leaders) if (dist(door.x, door.y, l.x, l.y) < TUNING.spawnAwayFromLeader) return null;
  const type = c.rng.pick(GUEST_TYPES);
  const heading = Math.atan2(door.ny, door.nx);
  for (let i = 0; i < count; i++) {
    // Queue up behind the door so they file in, not pop in on top of each other.
    const back = i * (TUNING.dancerR * 2 + 4);
    const side = (i % 2 === 0 ? 1 : -1) * 4;
    const x = door.x - door.nx * back - door.ny * side;
    const y = door.y - door.ny * back + door.nx * side;
    const d = makeDancer(c, type, 'normal', 'enter', x, y, heading);
    d.wantHeading = heading;
    c.state.dancers.push(d);
  }
  return type;
}

/**
 * Releases followers `fromIndex..end` of a leader as dazed free dancers. They keep type and trait,
 * scatter a little away from `(cx, cy)` and can be caught again after `dazedTicks`.
 */
export function freeFollowers(c: Ctx, leader: Leader, fromIndex: number, cx: number, cy: number): FreedGuest[] {
  const freed: FreedGuest[] = [];
  const removed = leader.followers.splice(fromIndex);
  for (const f of removed) {
    const d = makeDancer(c, f.type, f.trait, 'dazed', f.x, f.y, c.rng.range(-Math.PI, Math.PI));
    d.dazed = TUNING.dazedTicks;
    const away = Math.atan2(f.y - cy, f.x - cx) + c.rng.range(-0.9, 0.9);
    const sp = TUNING.scatterSpeed * c.rng.range(0.5, 1);
    d.vx = Math.cos(away) * sp;
    d.vy = Math.sin(away) * sp;
    c.state.dancers.push(d);
    freed.push({ type: f.type, trait: f.trait, x: f.x, y: f.y });
  }
  leader.stats.freed += removed.length;
  return freed;
}

// ---------------------------------------------------------------------------------------------
// Update
// ---------------------------------------------------------------------------------------------

function insideInset(c: Ctx, d: Dancer, inset: number): boolean {
  const f = c.state.field;
  return d.x >= f.x + inset && d.x <= f.x + f.w - inset && d.y >= f.y + inset && d.y <= f.y + f.h - inset;
}

function outsideField(c: Ctx, d: Dancer, by: number): boolean {
  const f = c.state.field;
  return d.x < f.x - by || d.x > f.x + f.w + by || d.y < f.y - by || d.y > f.y + f.h + by;
}

/** Unit direction a dancer wants to go, including obstacle and wall avoidance. */
function steerVector(c: Ctx, d: Dancer, wantWalls: boolean, out: { x: number; y: number }): void {
  let fx = Math.cos(d.wantHeading);
  let fy = Math.sin(d.wantHeading);
  const swirl = (d.id & 1) === 0 ? 1 : -1;
  const margin = TUNING.obstacleAvoidMargin;
  const obs = c.state.obstacles;
  for (let i = 0; i < obs.length; i++) {
    const sd = sdObstacle(obs[i], d.x, d.y) - TUNING.dancerR;
    if (sd < margin) {
      const w = clamp(1 - sd / margin, 0, 1.5);
      fx += sdNormal.x * w * 2.4 - sdNormal.y * swirl * w * 1.3;
      fy += sdNormal.y * w * 2.4 + sdNormal.x * swirl * w * 1.3;
    }
  }
  if (wantWalls) {
    const f = c.state.field;
    const m = TUNING.wallAvoidMargin;
    const l = d.x - f.x;
    const r = f.x + f.w - d.x;
    const t = d.y - f.y;
    const b = f.y + f.h - d.y;
    if (l < m) fx += (1 - l / m) * 2.5;
    if (r < m) fx -= (1 - r / m) * 2.5;
    if (t < m) fy += (1 - t / m) * 2.5;
    if (b < m) fy -= (1 - b / m) * 2.5;
  }
  const len = Math.hypot(fx, fy) || 1;
  out.x = fx / len;
  out.y = fy / len;
}

const sv = { x: 0, y: 0 };

function turnToward(d: Dancer, desired: number, rate: number): void {
  const diff = angleDiff(desired, d.heading);
  const maxTurn = rate * DT;
  d.heading = wrapAngle(d.heading + clamp(diff, -maxTurn, maxTurn));
}

function resolveObstacles(c: Ctx, d: Dancer): void {
  const obs = c.state.obstacles;
  const r = TUNING.dancerR;
  for (let i = 0; i < obs.length; i++) {
    const sd = sdObstacle(obs[i], d.x, d.y) - r;
    if (sd < 0) {
      d.x -= sdNormal.x * sd;
      d.y -= sdNormal.y * sd;
    }
  }
}

function clampToField(c: Ctx, d: Dancer): void {
  const f = c.state.field;
  const r = TUNING.dancerR;
  d.x = clamp(d.x, f.x + r, f.x + f.w - r);
  d.y = clamp(d.y, f.y + r, f.y + f.h - r);
}

function nearestExitHeading(c: Ctx, d: Dancer): number {
  const f = c.state.field;
  const l = d.x - f.x;
  const r = f.x + f.w - d.x;
  const t = d.y - f.y;
  const b = f.y + f.h - d.y;
  const m = Math.min(l, r, t, b);
  if (m === l) return Math.PI;
  if (m === r) return 0;
  if (m === t) return -Math.PI / 2;
  return Math.PI / 2;
}

/** Marks for removal by setting life to -999. */
const REMOVE = -999;

function updateOne(c: Ctx, d: Dancer, frozen: boolean): void {
  d.frozen = false;
  if (d.mode === 'dazed') {
    d.x += d.vx * DT;
    d.y += d.vy * DT;
    d.vx *= TUNING.scatterDamp;
    d.vy *= TUNING.scatterDamp;
    d.anim++;
    resolveObstacles(c, d);
    if (--d.dazed <= 0) {
      d.vx = 0;
      d.vy = 0;
      d.life = lifeTicks(c);
      if (!insideInset(c, d, 14)) d.mode = 'enter';
      else if (d.trait === 'dancing') d.mode = 'dance';
      else d.mode = 'wander';
      if (d.mode === 'enter') {
        const f = c.state.field;
        d.wantHeading = Math.atan2(f.y + f.h / 2 - d.y, f.x + f.w / 2 - d.x);
        d.heading = d.wantHeading;
      }
      d.anchorX = d.x;
      d.anchorY = d.y;
      d.stuckTicks = 0;
    }
    return;
  }
  if (frozen) {
    d.frozen = true;
    return;
  }
  d.anim++;

  switch (d.mode) {
    case 'dance': {
      if (--d.life <= 0) d.mode = 'leave';
      // Dancing in place, but a moving prop (float, laser, bouncer) still shoves the guest aside.
      resolveObstacles(c, d);
      clampToField(c, d);
      break;
    }
    case 'enter': {
      if (d.trait === 'dancing') {
        d.wantHeading = Math.atan2(d.ty - d.y, d.tx - d.x);
        if (dist(d.x, d.y, d.tx, d.ty) < 8) {
          d.mode = 'dance';
          break;
        }
      } else if (insideInset(c, d, 22)) {
        d.mode = 'wander';
        d.steerTimer = 0;
        break;
      }
      stepWalk(c, d, false, d.speed * (d.trait === 'speedy' ? 1 : TUNING.enterSpeedBoost));
      break;
    }
    case 'wander': {
      if (--d.life <= 0) {
        d.mode = 'leave';
        break;
      }
      if (d.groove > 0) {
        // Standing still, doing its own dance (UPDATE_2: free guests dance while they wander).
        d.groove--;
        resolveObstacles(c, d);
        clampToField(c, d);
        d.stuckTicks = 0;
        d.anchorX = d.x;
        d.anchorY = d.y;
        break;
      }
      if (--d.steerTimer <= 0) {
        const range = d.trait === 'speedy' ? [0.5, 1.4] : TUNING.steerTimerSec;
        d.steerTimer = Math.round(c.rng.range(range[0], range[1]) * 60);
        d.wantHeading = wrapAngle(d.heading + c.rng.range(-1.1, 1.1));
        if (d.trait !== 'speedy' && c.rng.chance(TUNING.grooveChance)) {
          d.groove = Math.round(c.rng.range(TUNING.grooveSec[0], TUNING.grooveSec[1]) * 60);
          break;
        }
      }
      stepWalk(c, d, true, d.speed);
      break;
    }
    case 'leave': {
      d.wantHeading = nearestExitHeading(c, d);
      stepWalk(c, d, false, d.speed * (d.trait === 'speedy' ? 1 : TUNING.enterSpeedBoost));
      if (outsideField(c, d, 28)) d.life = REMOVE;
      break;
    }
    default:
      break;
  }

  // Stuck guard: a walker that barely moved over a window picks a new heading; three strikes, removed.
  if (d.mode === 'enter' || d.mode === 'wander' || d.mode === 'leave') {
    if (++d.stuckTicks >= TUNING.stuckCheckTicks) {
      d.stuckTicks = 0;
      if (dist(d.x, d.y, d.anchorX, d.anchorY) < TUNING.stuckMinMove) {
        d.stuckCount++;
        const f = c.state.field;
        d.wantHeading = Math.atan2(f.y + f.h / 2 - d.y, f.x + f.w / 2 - d.x) + c.rng.range(-0.8, 0.8);
        d.heading = d.wantHeading;
        if (d.stuckCount >= 3) d.life = REMOVE;
      } else {
        d.stuckCount = 0;
      }
      d.anchorX = d.x;
      d.anchorY = d.y;
    }
  }
}

function stepWalk(c: Ctx, d: Dancer, wantWalls: boolean, speed: number): void {
  steerVector(c, d, wantWalls, sv);
  const desired = Math.atan2(sv.y, sv.x);
  turnToward(d, desired, d.trait === 'speedy' ? TUNING.speedyTurnRate : TUNING.dancerTurnRate);
  d.x += Math.cos(d.heading) * speed * DT;
  d.y += Math.sin(d.heading) * speed * DT;
  resolveObstacles(c, d);
  if (wantWalls) clampToField(c, d);
}

export function updateDancers(c: Ctx): void {
  const frozen = c.state.freezeTicks > 0;
  const list = c.state.dancers;
  let removed = false;
  for (let i = 0; i < list.length; i++) {
    const d = list[i];
    updateOne(c, d, frozen);
    if (d.life === REMOVE) removed = true;
  }
  if (removed) {
    let w = 0;
    for (let i = 0; i < list.length; i++) if (list[i].life !== REMOVE) list[w++] = list[i];
    list.length = w;
  }
}

// ---------------------------------------------------------------------------------------------
// Director
// ---------------------------------------------------------------------------------------------

/** Dancers that count towards the population target (guests on their way out do not). */
export function countPopulation(c: Ctx): number {
  let n = 0;
  for (const d of c.state.dancers) if (d.mode !== 'leave') n++;
  return n;
}

function cooldownFor(c: Ctx, base: number): number {
  const f = c.state.plan.bonus ? TUNING.bonusSpawnFactor : 1;
  return Math.max(6, Math.round(base / (c.state.playerCount * f)));
}

export function directorStep(c: Ctx): void {
  if (c.directorCooldown > 0) c.directorCooldown--;
  if (c.state.tick % TUNING.directorEvery !== 0) return;
  const target = c.state.plan.population;
  const pop = countPopulation(c);
  if (pop >= Math.round(target * 1.6)) return;

  // Anyone starving for guests gets one at the nearest door in their direction of travel.
  if (c.state.phase === 'play') {
    for (const l of c.state.leaders) {
      let near = 0;
      for (const d of c.state.dancers) {
        if (d.mode === 'leave') continue;
        if (dist(d.x, d.y, l.x, l.y) <= TUNING.needRange) near++;
      }
      if (near < TUNING.needCount && c.directorCooldown <= 0) {
        if (spawnAtEdge(c, l)) {
          c.directorCooldown = cooldownFor(c, TUNING.needCooldown);
          return;
        }
      }
    }
  }
  if (pop < target && c.directorCooldown <= 0) {
    if (spawnAtEdge(c)) c.directorCooldown = cooldownFor(c, TUNING.directorCooldown);
  }
}
