import { POWER_UPS, POWER_UP_KINDS } from '../data/guests';
import { TUNING } from '../data/tuning';
import type { Ctx } from './ctx';
import { dist, isClear } from './geometry';
import type { Leader, PowerUpKind } from './types';

/** True when (x,y) is not on the lane a moving obstacle sweeps (so pickups never hide under floats). */
function offMovingLanes(c: Ctx, x: number, y: number, r: number): boolean {
  for (const def of c.arena.obstacles) {
    if (!def.move) continue;
    const m = def.move;
    const hw = def.shape === 'rect' ? def.w / 2 : def.r;
    const hh = def.shape === 'rect' ? def.h / 2 : def.r;
    const x0 = Math.min(m.ax, m.bx) - hw - r;
    const x1 = Math.max(m.ax, m.bx) + hw + r;
    const y0 = Math.min(m.ay, m.by) - hh - r;
    const y1 = Math.max(m.ay, m.by) + hh + r;
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1) return false;
  }
  return true;
}

function pickKind(c: Ctx): PowerUpKind | null {
  const free = POWER_UP_KINDS.filter((k) => !c.state.pickups.some((p) => p.kind === k));
  if (free.length === 0) return null;
  let total = 0;
  for (const k of free) total += POWER_UPS[k].weight;
  let r = c.rng.next() * total;
  for (const k of free) {
    r -= POWER_UPS[k].weight;
    if (r <= 0) return k;
  }
  return free[free.length - 1];
}

function spawnPickup(c: Ctx): boolean {
  const kind = pickKind(c);
  if (!kind) return false;
  const f = c.state.field;
  for (let tries = 0; tries < 40; tries++) {
    const x = Math.round(c.rng.range(f.x + 50, f.x + f.w - 50));
    const y = Math.round(c.rng.range(f.y + 50, f.y + f.h - 50));
    if (!isClear(f, c.state.obstacles, x, y, 22)) continue;
    if (!offMovingLanes(c, x, y, 14)) continue;
    let ok = true;
    for (const l of c.state.leaders) if (dist(x, y, l.x, l.y) < 75) ok = false;
    for (const p of c.state.pickups) if (dist(x, y, p.x, p.y) < 68) ok = false;
    if (!ok) continue;
    const id = c.nextId++;
    c.state.pickups.push({ id, kind, x, y, ttl: TUNING.pickupLifeSec * 60 });
    c.events.push({ type: 'powerup_spawn', id, kind, x, y });
    return true;
  }
  return false;
}

export function scheduleFirstPickup(c: Ctx): void {
  c.pickupTimer = Math.round(c.rng.range(TUNING.pickupFirstSec[0], TUNING.pickupFirstSec[1]) * 60);
}

function apply(c: Ctx, l: Leader, kind: PowerUpKind): void {
  if (kind === 'freeze_frame') {
    c.state.freezeTicks = TUNING.freezeTicks;
    c.state.freezeOwner = l.index;
  } else {
    l.effect = kind;
    l.effectTicks = TUNING.effectTicks;
  }
}

/** Spawning, expiry, collection and the Freeze Frame clock. Runs only while playing. */
export function updatePickups(c: Ctx): void {
  const s = c.state;
  if (s.freezeTicks > 0 && --s.freezeTicks === 0) {
    c.events.push({ type: 'powerup_expire', kind: 'freeze_frame', player: s.freezeOwner, reason: 'effect_end' });
    s.freezeOwner = -1;
  }
  for (let i = s.pickups.length - 1; i >= 0; i--) {
    const p = s.pickups[i];
    let taker: Leader | null = null;
    let best = TUNING.pickupR + TUNING.headR;
    for (const l of s.leaders) {
      const d = dist(l.x, l.y, p.x, p.y);
      if (d < best) {
        best = d;
        taker = l;
      }
    }
    if (taker) {
      apply(c, taker, p.kind);
      c.events.push({ type: 'powerup_pickup', player: taker.index, kind: p.kind, x: p.x, y: p.y });
      s.pickups.splice(i, 1);
      continue;
    }
    if (--p.ttl <= 0) {
      c.events.push({ type: 'powerup_expire', kind: p.kind, player: -1, reason: 'unclaimed' });
      s.pickups.splice(i, 1);
    }
  }
  if (!s.plan.powerups) return;
  if (--c.pickupTimer <= 0) {
    if (s.pickups.length < TUNING.pickupMax && spawnPickup(c)) {
      c.pickupTimer = Math.round(c.rng.range(TUNING.pickupGapSec[0], TUNING.pickupGapSec[1]) * 60);
    } else {
      c.pickupTimer = 60;
    }
  }
}
