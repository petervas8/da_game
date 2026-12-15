import { neutralInput, type BotFn, type InputFrame } from '@/core/contracts';
import { TUNING } from '../data/tuning';
import { angleDiff, clamp, dist, sdObstacle, wrapAngle } from './geometry';
import { maxTurnFor, turnRateOf } from './leaders';
import { cardRows } from './scoring';
import type { ChaosState, Dancer, GuestTrait, GuestType, Leader, Obstacle, PowerUpKind } from './types';

/**
 * CPU leader. Each decision it "drives" a handful of candidate headings forward in its head, using
 * the real turn-rate rules, and scores them: guests caught (by exact card value), power-ups, and
 * costs for hitting walls, props, its own line or rival lines. Level 1 sees less, thinks slower and
 * makes slips; level 3 looks further, keeps wider margins and cuts across rivals so THEY crash into
 * its line.
 *
 * The bot keeps a little memory per state object (decision timer, loop breaker) in a WeakMap, so it
 * stays a plain function of the state it is given.
 */

interface BotLevel {
  /** Ticks between decisions. */
  every: number;
  steps: number;
  stepSec: number;
  /** Extra gap kept from walls and props, px. */
  margin: number;
  targets: number;
  /** Probability per decision of a slip. */
  slip: number;
  /** Rivals' lines are predicted moving (true) or frozen in place (false). */
  predictLines: boolean;
  /** Sees power-ups. 0..1 multiplier on their value. */
  powerSense: number;
  cutting: boolean;
  offsets: number[];
}

const LEVELS: Record<1 | 2 | 3, BotLevel> = {
  1: { every: 18, steps: 10, stepSec: 0.06, margin: 1, targets: 3, slip: 0.32, predictLines: false, powerSense: 0.3, cutting: false, offsets: [0, 0.5, -0.5, 1.3, -1.3] },
  2: { every: 7, steps: 17, stepSec: 0.06, margin: 5, targets: 7, slip: 0.02, predictLines: true, powerSense: 0.8, cutting: false, offsets: [0, 0.25, -0.25, 0.65, -0.65, 1.3, -1.3] },
  3: { every: 5, steps: 22, stepSec: 0.055, margin: 8, targets: 10, slip: 0, predictLines: true, powerSense: 1, cutting: true, offsets: [0, 0.15, -0.15, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 2.0, -2.0] },
};

interface Mem {
  next: number;
  /** Desired absolute heading, or null for "keep going". */
  want: number | null;
  lastHeading: number;
  /** Signed heading travelled since the last straightening (loop breaker). */
  accum: number;
  breakUntil: number;
  breakHeading: number;
}

const memory = new WeakMap<ChaosState, Mem[]>();

/** Scratch obstacle so look-ahead does not allocate. */
const probe: Obstacle = { id: 'probe', sprite: '', shape: 'circle', x: 0, y: 0, vx: 0, vy: 0, r: 0, hw: 0, hh: 0, moving: false };

function memOf(state: ChaosState, p: number): Mem {
  let arr = memory.get(state);
  if (!arr) {
    arr = [];
    memory.set(state, arr);
  }
  let m = arr[p];
  if (!m) {
    m = { next: 0, want: null, lastHeading: state.leaders[p]?.heading ?? 0, accum: 0, breakUntil: -1, breakHeading: 0 };
    arr[p] = m;
  }
  return m;
}

function rand(a: number, b: number, c: number): number {
  let x = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 2147483647);
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

function headingFrame(h: number | null): InputFrame {
  const f = neutralInput();
  if (h !== null) {
    f.moveX = Math.cos(h);
    f.moveY = Math.sin(h);
  }
  return f;
}

interface Target {
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  dazed: number;
  /** For power-ups: it is not a guest. */
  pickup: boolean;
  caught: boolean;
  minD: number;
  tCatch: number;
}

interface LinePts {
  owner: Leader;
  xs: number[];
  ys: number[];
  /** Indices (>= 1) of the followers close enough to matter during the look-ahead. */
  near: number[];
  /** Earliest time (s) each near follower could touch the leader. */
  from: number[];
}

export const chaosBot: BotFn<ChaosState> = (state, p, level) => {
  const l = state.leaders[p];
  if (!l) return neutralInput();
  if (state.phase === 'card' || state.phase === 'intermission') {
    const f = neutralInput();
    f.pressed.a = true;
    f.held.a = true;
    return f;
  }
  if (state.phase !== 'play') return neutralInput();
  const mem = memOf(state, p);
  if (state.tick >= mem.next) {
    decide(state, l, LEVELS[level], mem);
    mem.next = state.tick + LEVELS[level].every;
  }
  return headingFrame(mem.want);
};

function decide(state: ChaosState, l: Leader, lv: BotLevel, mem: Mem): void {
  // Loop breaker: a leader that keeps circling a guest it cannot reach goes straight for a moment.
  const dh = angleDiff(l.heading, mem.lastHeading);
  mem.lastHeading = l.heading;
  mem.accum = mem.accum * 0.985 + dh;
  if (state.tick < mem.breakUntil) {
    mem.want = mem.breakHeading;
    return;
  }
  if (Math.abs(mem.accum) > 4.6) {
    mem.accum = 0;
    mem.breakUntil = state.tick + 34;
    mem.breakHeading = l.heading;
    mem.want = l.heading;
    return;
  }

  // Slips (level 1): drift off on a random heading for one decision.
  if (lv.slip > 0 && rand(state.tick, l.index, 7) < lv.slip) {
    mem.want = wrapAngle(l.heading + (rand(state.tick, l.index, 11) - 0.5) * 1.8);
    return;
  }

  const f = state.field;
  const R = TUNING.headR;
  const n = l.followers.length;

  // ---- targets ----------------------------------------------------------------------------
  const cache = new Map<string, number>();
  const baseTotal = cardRows(l.followers, state.plan.vip).total;
  const urgency = state.plan.quota > 0 && n < state.plan.quota ? 1.5 : 1;
  const valueOf = (type: GuestType, trait: GuestTrait): number => {
    const key = type + trait;
    let v = cache.get(key);
    if (v === undefined) {
      const fake = [...l.followers, { type, trait }] as typeof l.followers;
      v = (cardRows(fake, state.plan.vip).total - baseTotal) * urgency;
      cache.set(key, v);
    }
    return v;
  };

  const rivals = state.leaders.filter((o) => o !== l);
  const cands: { d: Dancer; score: number }[] = [];
  for (const d of state.dancers) {
    const dd = dist(l.x, l.y, d.x, d.y);
    if (dd > 285) continue;
    if (d.x < f.x + 10 || d.x > f.x + f.w - 10 || d.y < f.y + 10 || d.y > f.y + f.h - 10) continue;
    cands.push({ d, score: valueOf(d.type, d.trait) - dd * 0.25 });
  }
  cands.sort((a, b) => b.score - a.score);
  const targets: Target[] = [];
  for (const { d } of cands.slice(0, lv.targets)) {
    const moving = (d.mode === 'wander' && d.groove <= 0) || d.mode === 'enter' || d.mode === 'leave';
    const frozen = state.freezeTicks > 0;
    const sp = moving && !frozen ? d.speed * (d.mode === 'wander' || d.trait === 'speedy' ? 1 : TUNING.enterSpeedBoost) : 0;
    let value = valueOf(d.type, d.trait);
    for (const r of rivals) if (dist(r.x, r.y, d.x, d.y) < dist(l.x, l.y, d.x, d.y) * 0.55) value *= 0.5;
    targets.push({ x: d.x, y: d.y, vx: Math.cos(d.heading) * sp, vy: Math.sin(d.heading) * sp, value, dazed: d.mode === 'dazed' ? d.dazed : 0, pickup: false, caught: false, minD: Infinity, tCatch: 0 });
  }
  for (const pk of state.pickups) {
    const value = pickupValue(state, l, pk.kind) * lv.powerSense;
    if (value <= 1) continue;
    targets.push({ x: pk.x, y: pk.y, vx: 0, vy: 0, value, dazed: 0, pickup: true, caught: false, minD: Infinity, tCatch: 0 });
  }

  // ---- hazards ---------------------------------------------------------------------------
  const nearOwn: number[] = [];
  const ownFrom: number[] = [];
  for (let k = TUNING.selfGrace; k < n; k++) {
    const d0 = dist(l.x, l.y, l.followers[k].x, l.followers[k].y);
    if (d0 < 225) {
      nearOwn.push(k);
      ownFrom.push(Math.max(0, d0 - 20) / (2 * l.speed));
    }
  }
  const lines: LinePts[] = [];
  for (const o of rivals) {
    if (o.followers.length === 0 && dist(l.x, l.y, o.x, o.y) > 300) continue;
    const xs = [o.x];
    const ys = [o.y];
    for (const fo of o.followers) {
      xs.push(fo.x);
      ys.push(fo.y);
    }
    const near: number[] = [];
    const from: number[] = [];
    for (let i = 1; i < xs.length; i++) {
      const d0 = Math.hypot(xs[i] - l.x, ys[i] - l.y);
      if (d0 < 315) {
        near.push(i);
        from.push(Math.max(0, d0 - 20) / (l.speed + o.speed));
      }
    }
    if (near.length > 0 || dist(l.x, l.y, o.x, o.y) < 315) lines.push({ owner: o, xs, ys, near, from });
  }
  const own = { xs: [l.x, ...l.followers.map((q) => q.x)], ys: [l.y, ...l.followers.map((q) => q.y)] };

  // ---- candidates ------------------------------------------------------------------------
  const headings: number[] = [];
  for (const off of lv.offsets) headings.push(wrapAngle(l.heading + off));
  const topTargets = targets.slice().sort((a, b) => b.value - a.value).slice(0, lv.cutting ? 3 : 1);
  const speed = l.speed;
  for (const t of topTargets) {
    const tt = dist(l.x, l.y, t.x, t.y) / speed;
    headings.push(Math.atan2(t.y + t.vy * tt - l.y, t.x + t.vx * tt - l.x));
  }
  headings.push(Math.atan2(f.y + f.h / 2 - l.y, f.x + f.w / 2 - l.x));

  const rate = turnRateOf(l);
  const margin = R + lv.margin;
  const dt = lv.stepSec;
  const stepsN = lv.steps;
  let bestScore = -Infinity;
  let bestH = l.heading;
  const trailX: number[] = new Array(stepsN + 1);
  const trailY: number[] = new Array(stepsN + 1);

  for (const hc of headings) {
    for (const t of targets) {
      t.caught = false;
      t.minD = Infinity;
    }
    let x = l.x;
    let y = l.y;
    let h = l.heading;
    let score = 0;
    let dead = false;
    trailX[0] = x;
    trailY[0] = y;
    for (let s = 1; s <= stepsN && !dead; s++) {
      const tt = s * dt;
      const diff = angleDiff(hc, h);
      const mt = maxTurnFor(rate, Math.abs(diff), dt);
      h += clamp(diff, -mt, mt);
      x += Math.cos(h) * speed * dt;
      y += Math.sin(h) * speed * dt;
      trailX[s] = x;
      trailY[s] = y;
      const w = 1 - 0.5 * (s / stepsN);
      const blink = l.invulnTicks > tt * 60;

      // walls and props
      let hit = x < f.x + margin || x > f.x + f.w - margin || y < f.y + margin || y > f.y + f.h - margin;
      if (!hit) {
        for (const o of state.obstacles) {
          const ox = o.x + o.vx * tt;
          const oy = o.y + o.vy * tt;
          probe.shape = o.shape;
          probe.r = o.r;
          probe.hw = o.hw;
          probe.hh = o.hh;
          probe.x = ox;
          probe.y = oy;
          if (sdObstacle(probe, x, y) < margin) {
            hit = true;
            break;
          }
        }
      }
      if (hit) {
        score -= (blink ? 15 : 80 + 25 * Math.min(2, n)) * w;
        dead = true;
        break;
      }

      if (!blink) {
        // own line: followers slide along the path, follower k is at polyline index (k+1) - travelled/spacing
        const shift = (speed * tt) / TUNING.spacing;
        const limit = (R + TUNING.bodyHitR + lv.margin * 0.4) ** 2;
        for (let q = 0; q < nearOwn.length; q++) {
          if (tt < ownFrom[q]) continue;
          const k = nearOwn[q];
          const u = k + 1 - shift;
          if (u < 1) continue;
          const i0 = Math.floor(u);
          const fr = u - i0;
          const i1 = Math.min(i0 + 1, own.xs.length - 1);
          const px = own.xs[i0] + (own.xs[i1] - own.xs[i0]) * fr;
          const py = own.ys[i0] + (own.ys[i1] - own.ys[i0]) * fr;
          const ddx = px - x;
          const ddy = py - y;
          if (ddx * ddx + ddy * ddy < limit) {
            score -= 25 * (n - k) * w + 20;
            dead = true;
            break;
          }
        }
        if (dead) break;
        // rival lines and heads
        for (const ln of lines) {
          const o = ln.owner;
          const oShift = lv.predictLines ? (o.speed * tt) / TUNING.spacing : 0;
          const lim = (R + TUNING.bodyHitR + lv.margin * 0.4) ** 2;
          for (let q = 0; q < ln.near.length; q++) {
            if (tt < ln.from[q]) continue;
            const i = ln.near[q];
            const u = i - oShift;
            let px: number;
            let py: number;
            if (u <= 0) {
              px = ln.xs[0] + Math.cos(o.heading) * -u * TUNING.spacing;
              py = ln.ys[0] + Math.sin(o.heading) * -u * TUNING.spacing;
            } else {
              const i0 = Math.floor(u);
              const fr = u - i0;
              const i1 = Math.min(i0 + 1, ln.xs.length - 1);
              px = ln.xs[i0] + (ln.xs[i1] - ln.xs[i0]) * fr;
              py = ln.ys[i0] + (ln.ys[i1] - ln.ys[i0]) * fr;
            }
            const ddx = px - x;
            const ddy = py - y;
            if (ddx * ddx + ddy * ddy < lim) {
              score -= (n > 0 ? 25 * (n - Math.floor(n / 3)) + 20 : 0) * w;
              dead = true;
              break;
            }
          }
          if (dead) break;
          const hx = o.x + Math.cos(o.heading) * o.speed * tt;
          const hy = o.y + Math.sin(o.heading) * o.speed * tt;
          if (dist(hx, hy, x, y) < R * 2 + 6 && o.invulnTicks <= tt * 60) {
            score -= 30 * w;
          }
        }
        if (dead) break;
      }

      // cutting: a rival head predicted to run into my trail (my line) loses its line
      if (lv.cutting && n > 0 && s >= 4) {
        for (const ln of lines) {
          const o = ln.owner;
          if (o.invulnTicks > tt * 60 || o.followers.length < 2) continue;
          const hx = o.x + Math.cos(o.heading) * o.speed * tt;
          const hy = o.y + Math.sin(o.heading) * o.speed * tt;
          const maxLag = Math.min(s - 2, Math.floor((n * TUNING.spacing) / (speed * dt)));
          for (let g = 2; g <= maxLag; g++) {
            const ddx = trailX[s - g] - hx;
            const ddy = trailY[s - g] - hy;
            if (ddx * ddx + ddy * ddy < (R + TUNING.bodyHitR) ** 2) {
              score += 0.5 * (25 * Math.ceil(o.followers.length * (2 / 3)) + 20) * w;
              g = 9999;
            }
          }
        }
      }

      // guests and power-ups
      for (const t of targets) {
        if (t.caught) continue;
        if (t.pickup) {
          const px = t.x;
          const py = t.y;
          const ddx = px - x;
          const ddy = py - y;
          const dd = Math.sqrt(ddx * ddx + ddy * ddy);
          if (dd < t.minD) t.minD = dd;
          if (dd < TUNING.pickupR + R - 2) {
            t.caught = true;
            score += t.value * (1 - 0.3 * (s / stepsN));
          }
          continue;
        }
        const tx = t.x + t.vx * tt;
        const ty = t.y + t.vy * tt;
        const ddx = tx - x;
        const ddy = ty - y;
        const dd = Math.sqrt(ddx * ddx + ddy * ddy);
        if (dd < t.minD) t.minD = dd;
        if (dd < TUNING.catchR - 2 && tt * 60 >= t.dazed) {
          t.caught = true;
          score += t.value * (1 - 0.3 * (s / stepsN));
        }
      }
    }
    // Shaping: lean toward guests that were nearly reached.
    for (const t of targets) {
      if (t.caught) continue;
      const slack = Math.max(0, 1 - (t.minD - TUNING.catchR) / 195);
      score += t.value * 0.3 * slack * slack;
    }
    // Prefer not to wiggle.
    score -= Math.abs(angleDiff(hc, l.heading)) * 2;
    if (score > bestScore) {
      bestScore = score;
      bestH = hc;
    }
  }
  mem.want = bestH;
}

function pickupValue(state: ChaosState, l: Leader, kind: PowerUpKind): number {
  const n = l.followers.length;
  if (kind === 'freeze_frame') {
    let near = 0;
    for (const d of state.dancers) if (dist(l.x, l.y, d.x, d.y) < 195) near++;
    return 25 + near * 5;
  }
  if (kind === 'hot_sauce') return n < 9 ? 55 - n * 4 : n < 16 ? 8 : 0;
  // syrup: slow and precise for a long, risky line
  return n >= 12 ? 10 + n * 3 : 0;
}
