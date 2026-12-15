import type { InputFrame } from '@/core/contracts';
import { TUNING } from '../data/tuning';
import type { Ctx } from './ctx';
import { freeFollowers } from './dancers';
import { angleDiff, clamp, dist, isClear, sdNormal, sdObstacle, wrapAngle } from './geometry';
import { createPath, layoutFollowers, makeFollower, pathPush } from './path';
import { tailRun } from './scoring';
import type { CrashKind, Leader, SpawnDef } from './types';

const DT = 1 / 60;

export function createLeader(index: number, sp: SpawnDef): Leader {
  return {
    index,
    x: sp.x,
    y: sp.y,
    heading: sp.heading,
    speed: TUNING.baseSpeed,
    effect: 'none',
    effectTicks: 0,
    invulnTicks: 0,
    recoilTicks: 0,
    bounceTick: -999,
    bounceChain: 0,
    bounceX: sp.x,
    bounceY: sp.y,
    turnDir: 1,
    followers: [],
    path: createPath(sp.x, sp.y, sp.heading),
    quotaReached: false,
    stats: {
      catches: 0,
      crashes: 0,
      bestLine: 0,
      byKind: { self: 0, obstacle: 0, wall: 0, line: 0, leader: 0, bouncer: 0 },
      freed: 0,
    },
  };
}

export function speedMult(l: Leader): number {
  return l.effect === 'hot_sauce' ? TUNING.hotSauceMult : l.effect === 'syrup' ? TUNING.syrupMult : 1;
}

/** Turn rate (rad/s) at the leader's current speed. */
export function turnRateOf(l: Leader): number {
  return TUNING.turnRate * (1 + (speedMult(l) - 1) * TUNING.turnRateSpeedCoupling);
}

/** Counts down blink and recoil, ends power-up effects, sets the speed for this tick. */
export function tickLeaderTimers(c: Ctx, l: Leader): void {
  if (l.invulnTicks > 0 && --l.invulnTicks === 0) c.events.push({ type: 'invuln_end', player: l.index });
  if (l.effectTicks > 0 && --l.effectTicks === 0) {
    const kind = l.effect === 'hot_sauce' ? 'hot_sauce' : 'syrup';
    l.effect = 'none';
    c.events.push({ type: 'powerup_expire', kind, player: l.index, reason: 'effect_end' });
  }
  l.speed = TUNING.baseSpeed * speedMult(l);
}

/**
 * Largest turn (rad) allowed this step for a heading error of `absDiff`. Small corrections use the
 * base rate; a big stick change turns up to `snapTurnRate` (UPDATE_2: "not floaty"). The bot uses
 * the same function, so its look-ahead matches the real leader.
 */
export function maxTurnFor(baseRate: number, absDiff: number, dt: number): number {
  const span = Math.PI / 2 - TUNING.snapFrom;
  const k = clamp((absDiff - TUNING.snapFrom) / span, 0, 1);
  const boost = TUNING.snapTurnRate / TUNING.turnRate;
  return baseRate * (1 + (boost - 1) * k) * dt;
}

/**
 * Steering. The stick only sets a DESIRED heading; the leader turns toward it at a capped rate and
 * never stops. No input keeps the heading. A 180-degree request turns the way the leader last turned.
 */
export function steerLeader(l: Leader, input: InputFrame | undefined): void {
  if (l.recoilTicks > 0) {
    l.recoilTicks--;
    return;
  }
  if (!input) return;
  const mx = input.moveX;
  const my = input.moveY;
  if (!Number.isFinite(mx) || !Number.isFinite(my)) return;
  if (Math.hypot(mx, my) < TUNING.steerDeadZone) return;
  const desired = Math.atan2(my, mx);
  let diff = angleDiff(desired, l.heading);
  const maxTurn = maxTurnFor(turnRateOf(l), Math.abs(diff), DT);
  if (Math.abs(diff) > Math.PI - 0.1) {
    diff = l.turnDir * Math.PI;
  } else if (Math.abs(diff) > 0.02) {
    l.turnDir = diff >= 0 ? 1 : -1;
  }
  l.heading = wrapAngle(l.heading + clamp(diff, -maxTurn, maxTurn));
}

export function advanceLeader(l: Leader): void {
  l.x += Math.cos(l.heading) * l.speed * DT;
  l.y += Math.sin(l.heading) * l.speed * DT;
}

// ---------------------------------------------------------------------------------------------
// Walls and obstacles
// ---------------------------------------------------------------------------------------------

const hitN = { x: 0, y: 0, obstacle: false, wall: false, moving: false };

/** Collects penetration normals of walls and obstacles at the leader's position. */
function probeSolids(c: Ctx, l: Leader): boolean {
  const f = c.state.field;
  const R = TUNING.headR;
  hitN.x = 0;
  hitN.y = 0;
  hitN.obstacle = false;
  hitN.wall = false;
  hitN.moving = false;
  if (l.x < f.x + R) { hitN.x += 1; hitN.wall = true; }
  if (l.x > f.x + f.w - R) { hitN.x -= 1; hitN.wall = true; }
  if (l.y < f.y + R) { hitN.y += 1; hitN.wall = true; }
  if (l.y > f.y + f.h - R) { hitN.y -= 1; hitN.wall = true; }
  const obs = c.state.obstacles;
  for (let i = 0; i < obs.length; i++) {
    if (sdObstacle(obs[i], l.x, l.y) < R) {
      hitN.x += sdNormal.x;
      hitN.y += sdNormal.y;
      hitN.obstacle = true;
      if (obs[i].moving) hitN.moving = true;
    }
  }
  return hitN.wall || hitN.obstacle;
}

/** Moves the leader out of every wall and obstacle, with a small extra gap so the next tick is clean. */
export function pushClear(c: Ctx, l: Leader): void {
  const f = c.state.field;
  const R = TUNING.headR;
  const obs = c.state.obstacles;
  for (let iter = 0; iter < 6; iter++) {
    let moved = false;
    for (let i = 0; i < obs.length; i++) {
      const sd = sdObstacle(obs[i], l.x, l.y) - R;
      if (sd < 0.5) {
        const push = -sd + TUNING.pushOut;
        l.x += sdNormal.x * push;
        l.y += sdNormal.y * push;
        moved = true;
      }
    }
    l.x = clamp(l.x, f.x + R + 0.5, f.x + f.w - R - 0.5);
    l.y = clamp(l.y, f.y + R + 0.5, f.y + f.h - R - 0.5);
    if (!moved) return;
  }
  if (!isClear(f, obs, l.x, l.y, R)) {
    // Wedged between a wall and a prop: take the nearest free spot.
    for (let ring = 1; ring <= 24; ring++) {
      const rad = ring * 8;
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const x = l.x + Math.cos(a) * rad;
        const y = l.y + Math.sin(a) * rad;
        if (isClear(f, obs, x, y, R + 2)) {
          l.x = x;
          l.y = y;
          return;
        }
      }
    }
  }
}

/** Scratch: each prop's distance from the start point of a `clearRun` (no per-call allocation). */
const obsStartSd: number[] = [];

/** Distance (up to `look`) a leader could drive from (x,y) along `h` before meeting something. */
export function clearRun(c: Ctx, l: Leader, x: number, y: number, h: number, look: number): number {
  const f = c.state.field;
  const R = TUNING.headR + TUNING.escapeMargin;
  const obs = c.state.obstacles;
  const cx = Math.cos(h);
  const cy = Math.sin(h);
  const lineR = TUNING.headR + TUNING.bodyHitR + 4;
  // A blinking leader passes through every line (collideSelf / collideLines skip it), so the stretch
  // it covers before the blink ends is not blocked by lines. Without this a leader squeezed between
  // a prop, a wall and its own tail finds no way out and the safety net has to set it down.
  const blinkReach = l.invulnTicks * (l.speed / 60);
  // Near a wall or prop already (just bounced, or in a corner), the safety margin only counts
  // when the path moves CLOSER to that surface; moving away from it is a clear run.
  const startSd = obsStartSd;
  for (let i = 0; i < obs.length; i++) startSd[i] = sdObstacle(obs[i], x, y);
  for (let d = 10; d <= look; d += 8) {
    const px = x + cx * d;
    const py = y + cy * d;
    if ((px < f.x + R && px < x) || (px > f.x + f.w - R && px > x) || (py < f.y + R && py < y) || (py > f.y + f.h - R && py > y)) return d - 8;
    if (px < f.x + TUNING.headR || px > f.x + f.w - TUNING.headR || py < f.y + TUNING.headR || py > f.y + f.h - TUNING.headR) return d - 8;
    for (let i = 0; i < obs.length; i++) {
      const sd = sdObstacle(obs[i], px, py);
      if (sd < TUNING.headR || (sd < R && sd < startSd[i])) return d - 8;
    }
    // Lines: own tail (all of it, we are turning away from it) and everybody else's.
    if (d <= blinkReach) continue;
    for (const other of c.state.leaders) {
      const fol = other.followers;
      for (let k = 0; k < fol.length; k++) {
        if (d < 20 && other === l) continue;
        const dx = fol[k].x - px;
        const dy = fol[k].y - py;
        if (dx * dx + dy * dy < lineR * lineR) return d - 8;
      }
    }
  }
  return look;
}

const ESCAPE_OFFSETS = [0, 0.2, -0.2, 0.4, -0.4, 0.65, -0.65, 0.9, -0.9, 1.25, -1.25, 1.6, -1.6];

/**
 * Picks the heading a bounced leader leaves with: near the mirror direction, pointing away from the
 * surface, with the longest clear run ahead. This is what makes crash loops impossible.
 */
export function chooseEscapeHeading(c: Ctx, l: Leader, preferred: number, nx: number, ny: number): number {
  let best = preferred;
  let bestScore = -Infinity;
  const nlen = Math.hypot(nx, ny);
  // A second bounce in quick succession means a lane between two surfaces: stop bouncing straight
  // across it and take the long way out along the lane.
  const quick = c.state.tick - l.bounceTick <= 24 && l.bounceChain >= 1;
  const offCost = quick ? 12 : 60;
  const awayGain = quick ? 0 : 40;
  for (const off of ESCAPE_OFFSETS) {
    const h = wrapAngle(preferred + off);
    const away = nlen > 0.01 ? (Math.cos(h) * nx + Math.sin(h) * ny) / nlen : 1;
    // Sliding along the surface is fine (props can sit a hand's width from a wall); into it is not.
    if (away < -0.02) continue;
    const run = clearRun(c, l, l.x, l.y, h, TUNING.escapeLook);
    const score = run - Math.abs(off) * offCost + away * awayGain;
    if (score > bestScore) {
      bestScore = score;
      best = h;
    }
  }
  if (bestScore < 30) {
    // Nothing near the mirror direction is open: take the longest clear run in any direction.
    let bestRun = -1;
    for (let k = 0; k < 24; k++) {
      const h = wrapAngle((k / 24) * Math.PI * 2);
      const away = nlen > 0.01 ? (Math.cos(h) * nx + Math.sin(h) * ny) / nlen : 1;
      if (away < -0.02) continue;
      const run = clearRun(c, l, l.x, l.y, h, TUNING.escapeLook);
      if (run > bestRun) {
        bestRun = run;
        best = h;
      }
    }
  }
  return best;
}

/**
 * Safety net: if a leader keeps bouncing in the same spot (it should not, the validator forbids
 * pockets) it is set down in the nearest roomy place so a match can never freeze on it.
 */
/** Bounces within this many px of the first one count as "the same spot". */
const STUCK_SPOT = 40;

function registerBounce(c: Ctx, l: Leader): void {
  const t = c.state.tick;
  // Quick bounces while sliding along a wall are fine: only bounces in one spot form a chain.
  const near = Math.hypot(l.x - l.bounceX, l.y - l.bounceY) <= STUCK_SPOT;
  l.bounceChain = t - l.bounceTick <= 24 && near ? l.bounceChain + 1 : 1;
  if (l.bounceChain === 1) {
    l.bounceX = l.x;
    l.bounceY = l.y;
  }
  l.bounceTick = t;
  if (l.bounceChain < 4) return;
  const f = c.state.field;
  for (let ring = 1; ring <= 40; ring++) {
    const rad = ring * 10;
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const x = l.x + Math.cos(a) * rad;
      const y = l.y + Math.sin(a) * rad;
      if (!isClear(f, c.state.obstacles, x, y, TUNING.headR + 18)) continue;
      if (clearRun(c, l, x, y, Math.atan2(f.y + f.h / 2 - y, f.x + f.w / 2 - x), 120) < 100) continue;
      l.x = x;
      l.y = y;
      l.heading = Math.atan2(f.y + f.h / 2 - y, f.x + f.w / 2 - x);
      l.bounceChain = 0;
      return;
    }
  }
}

export function startInvuln(l: Leader): void {
  l.invulnTicks = TUNING.invulnTicks;
}

export function recordCrash(l: Leader, kind: CrashKind): void {
  l.stats.crashes++;
  l.stats.byKind[kind]++;
}

/**
 * Walls and obstacles. They are always solid (the leader bounces and is pushed clear); only the
 * penalty is skipped while the leader blinks.
 */
export function collideSolids(c: Ctx, l: Leader): void {
  if (!probeSolids(c, l)) return;
  const nx0 = hitN.x;
  const ny0 = hitN.y;
  const kind: CrashKind = hitN.obstacle ? 'obstacle' : 'wall';
  const nlen = Math.hypot(nx0, ny0) || 1;
  const nx = nx0 / nlen;
  const ny = ny0 / nlen;
  pushClear(c, l);

  const vx = Math.cos(l.heading);
  const vy = Math.sin(l.heading);
  const dot = vx * nx + vy * ny;
  let reflected = dot < 0 ? Math.atan2(vy - 2 * dot * ny, vx - 2 * dot * nx) : l.heading;
  // A sweeping laser or float catches up with a leader that runs alongside it, bounce after bounce
  // (UPDATE_3: thinner, slower lasers made this visible). A grazing hit on a moving prop turns away
  // from it, so the leader peels off instead of being nudged along its side.
  if (hitN.moving && dot > -0.3) reflected = Math.atan2(vy + ny * 0.8, vx + nx * 0.8);
  l.heading = chooseEscapeHeading(c, l, reflected, nx, ny);
  l.recoilTicks = TUNING.recoilTicks;
  registerBounce(c, l);

  if (l.invulnTicks > 0) {
    c.events.push({ type: 'bounce', player: l.index, x: l.x, y: l.y });
    return;
  }
  const lose = Math.min(TUNING.obstacleLoss, l.followers.length);
  const freed = lose > 0 ? freeFollowers(c, l, l.followers.length - lose, l.x, l.y) : [];
  startInvuln(l);
  recordCrash(l, kind);
  c.events.push({ type: 'crash', kind, player: l.index, x: l.x, y: l.y, lost: lose, freed, lineLength: l.followers.length, other: -1 });
}

/** Two leaders touching: both bounce apart and lose one follower. Skipped if either is blinking. */
export function collideLeaders(c: Ctx): void {
  const ls = c.state.leaders;
  const lim = TUNING.headR * 2;
  for (let i = 0; i < ls.length; i++) {
    for (let j = i + 1; j < ls.length; j++) {
      const a = ls[i];
      const b = ls[j];
      if (a.invulnTicks > 0 || b.invulnTicks > 0) continue;
      if (dist(a.x, a.y, b.x, b.y) >= lim) continue;
      bounceApart(c, a, b);
      bounceApart(c, b, a);
      crashLeader(c, a, b.index);
      crashLeader(c, b, a.index);
    }
  }
}

function bounceApart(c: Ctx, me: Leader, other: Leader): void {
  let nx = me.x - other.x;
  let ny = me.y - other.y;
  const len = Math.hypot(nx, ny);
  if (len < 1e-4) {
    nx = Math.cos(me.heading + Math.PI);
    ny = Math.sin(me.heading + Math.PI);
  } else {
    nx /= len;
    ny /= len;
  }
  // Separate to a clean gap (half each), then clear walls.
  const gap = TUNING.headR * 2 + 2 - len;
  if (gap > 0) {
    me.x += nx * (gap / 2 + 0.5);
    me.y += ny * (gap / 2 + 0.5);
  }
  pushClear(c, me);
  me.heading = chooseEscapeHeading(c, me, Math.atan2(ny, nx), nx, ny);
  me.recoilTicks = TUNING.recoilTicks;
}

function crashLeader(c: Ctx, l: Leader, other: number): void {
  const lose = Math.min(TUNING.leaderLoss, l.followers.length);
  const freed = lose > 0 ? freeFollowers(c, l, l.followers.length - lose, l.x, l.y) : [];
  startInvuln(l);
  recordCrash(l, 'leader');
  c.events.push({ type: 'crash', kind: 'leader', player: l.index, x: l.x, y: l.y, lost: lose, freed, lineLength: l.followers.length, other });
}

/** Head into somebody else's line: YOUR line breaks and you keep a third. No bounce (you slip through). */
export function collideLines(c: Ctx): void {
  const ls = c.state.leaders;
  const lim = TUNING.headR + TUNING.bodyHitR;
  const lim2 = lim * lim;
  for (const me of ls) {
    if (me.invulnTicks > 0 || me.followers.length === 0) continue;
    let hitOwner = -1;
    for (const o of ls) {
      if (o === me) continue;
      for (let k = 0; k < o.followers.length; k++) {
        const f = o.followers[k];
        const dx = f.x - me.x;
        const dy = f.y - me.y;
        if (dx * dx + dy * dy < lim2) {
          hitOwner = o.index;
          break;
        }
      }
      if (hitOwner >= 0) break;
    }
    if (hitOwner < 0) continue;
    const n = me.followers.length;
    const keep = Math.floor(n * TUNING.lineKeep);
    const freed = freeFollowers(c, me, keep, me.x, me.y);
    startInvuln(me);
    recordCrash(me, 'line');
    c.events.push({ type: 'crash', kind: 'line', player: me.index, x: me.x, y: me.y, lost: n - keep, freed, lineLength: keep, other: hitOwner });
  }
}

/** Head into own line (beyond the grace followers): the line is cut there, the rest is set free. */
export function collideSelf(c: Ctx): void {
  const lim = TUNING.headR + TUNING.bodyHitR;
  const lim2 = lim * lim;
  for (const me of c.state.leaders) {
    if (me.invulnTicks > 0) continue;
    const fol = me.followers;
    let cut = -1;
    for (let k = TUNING.selfGrace; k < fol.length; k++) {
      const dx = fol[k].x - me.x;
      const dy = fol[k].y - me.y;
      if (dx * dx + dy * dy < lim2) {
        cut = k;
        break;
      }
    }
    if (cut < 0) continue;
    const n = fol.length;
    const freed = freeFollowers(c, me, cut, me.x, me.y);
    startInvuln(me);
    recordCrash(me, 'self');
    c.events.push({ type: 'crash', kind: 'self', player: me.index, x: me.x, y: me.y, lost: n - cut, freed, lineLength: cut, other: -1 });
  }
}

// ---------------------------------------------------------------------------------------------
// Catching
// ---------------------------------------------------------------------------------------------

/** Heads touch free guests: they join the END of the line. The nearest leader wins a tie. */
export function catchDancers(c: Ctx): void {
  const dancers = c.state.dancers;
  const leaders = c.state.leaders;
  const f = c.state.field;
  const lim = TUNING.catchR;
  let removedAny = false;
  for (let i = 0; i < dancers.length; i++) {
    const d = dancers[i];
    if (d.mode === 'dazed') continue;
    if (d.x < f.x - 2 || d.x > f.x + f.w + 2 || d.y < f.y - 2 || d.y > f.y + f.h + 2) continue;
    let best: Leader | null = null;
    let bestD: number = lim;
    for (const l of leaders) {
      const dd = dist(l.x, l.y, d.x, d.y);
      if (dd < bestD) {
        bestD = dd;
        best = l;
      }
    }
    if (!best) continue;
    const fol = makeFollower(d.type, d.trait, d.x, d.y);
    best.followers.push(fol);
    best.stats.catches++;
    if (best.followers.length > best.stats.bestLine) best.stats.bestLine = best.followers.length;
    layoutFollowers(best);
    const bonus = d.trait === 'speedy' ? TUNING.pointsSpeedy : d.trait === 'dancing' ? TUNING.pointsDancing : 0;
    c.events.push({
      type: 'catch',
      player: best.index,
      guest: d.type,
      trait: d.trait,
      x: d.x,
      y: d.y,
      lineLength: best.followers.length,
      bonus,
      isVip: d.type === c.state.plan.vip,
      run: tailRun(best.followers),
    });
    d.life = -999;
    removedAny = true;
  }
  if (removedAny) {
    let w = 0;
    for (let i = 0; i < dancers.length; i++) if (dancers[i].life !== -999) dancers[w++] = dancers[i];
    dancers.length = w;
  }
}

/** Records the head position in the path history and lays the followers out along it. */
export function recordPath(l: Leader): void {
  pathPush(l.path, l.x, l.y);
  layoutFollowers(l);
}
