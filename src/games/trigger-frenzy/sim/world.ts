import { GAME_W, SIM_DT } from '@/core/contracts';
import { TUNING, type Lane } from '../data/tuning';
import { themeOf, type Ctx } from './ctx';
import type { Bandit, Thing, ThingKind, TriggerState } from './types';

/** Factories and per-tick motion for targets, rows and bandits. No scoring here. */

const T = TUNING;

export function blankThing(s: TriggerState, kind: ThingKind, lane: Lane, init: Partial<Thing> = {}): Thing {
  return {
    id: s.nextId++, kind, sub: '', lane, x: 0, y: 0, vx: 0, vy: 0, r: 16, phase: 'rise', t: 0, age: 0,
    life: -1, hittable: false, anim: 0, rowId: -1, off: 0, slot: '', points: 0, flipUp: 0, flipBack: 0,
    dur: 0, arc: 0, x0: 0, x1: 0, y0: 0, sway: 0, hitTick: -1, dir: 1, flipped: false,
    ...init,
  };
}

export function blankBandit(s: TriggerState, index: number, init: Partial<Bandit> = {}): Bandit {
  return {
    id: s.nextId++, index, stage: 'queued', lane: 0, x: -40, y: 0, r: T.radius.banditSneak, hittable: false,
    t: 0, age: 0, wait: 0, dir: 1, speed: T.bandit.sneakSpeed, slot: 0, hits: 0, sneakHits: 0,
    grabLeft: 0, grabTotal: T.bandit.grabTicks, reach: 0, returns: 0, hitTick: -1, hitBase: 0, flinch: 0,
    ...init,
  };
}

/** Points a pop-up critter is worth. */
export const critterPoints = (sub: string): number => T.points.critter[sub] ?? 10;

// ---------------------------------------------------------------------------

function release(c: Ctx, th: Thing): void {
  if (th.slot && th.kind !== 'disc' && th.kind !== 'gold') delete c.s.busy[th.slot];
  if (th.rowId >= 0) {
    const row = c.s.rows.find((r) => r.id === th.rowId);
    if (row) {
      row.discIds = row.discIds.filter((id) => id !== th.id);
      if (row.discIds.length === 0) { row.done = true; delete c.s.busy[row.rail]; }
    }
  }
}

/** A disc that leaves unhit still closes its place in the row. */
function closeDisc(c: Ctx, th: Thing): void {
  const row = c.s.rows.find((r) => r.id === th.rowId);
  if (row) row.open = Math.max(0, row.open - 1);
}

/** A row sinks as a whole when its timer ends. */
function sinkDisc(c: Ctx, th: Thing): void {
  closeDisc(c, th);
  th.phase = 'sink';
  th.t = 0;
  th.hittable = false;
}

function updateDisc(c: Ctx, th: Thing): boolean {
  th.t++;
  th.age++;
  if (th.life > 0 && th.phase !== 'hit' && th.phase !== 'sink') {
    th.life--;
    if (th.life === 0) sinkDisc(c, th);
  }
  switch (th.phase) {
    case 'rise':
      th.anim = Math.min(1, th.t / T.disc.riseTicks);
      th.hittable = false;
      if (th.t >= T.disc.riseTicks) { th.phase = 'up'; th.t = 0; th.anim = 1; }
      break;
    case 'up':
      th.hittable = true;
      if (th.flipUp > 0 && th.t >= th.flipUp) { th.phase = 'turn'; th.t = 0; th.hittable = false; }
      break;
    case 'turn':
      th.hittable = false;
      if (th.t >= T.disc.flipTurnTicks) {
        th.flipped = !th.flipped;
        th.phase = th.flipped ? 'back' : 'up';
        th.t = 0;
        th.hittable = !th.flipped;
      }
      break;
    case 'back':
      th.hittable = false;
      if (th.t >= th.flipBack) { th.phase = 'turn'; th.t = 0; }
      break;
    case 'sink':
      th.anim = Math.max(0, 1 - th.t / T.disc.sinkTicks);
      th.hittable = false;
      if (th.t >= T.disc.sinkTicks) return false;
      break;
    case 'hit':
      th.hittable = false;
      if (th.t >= T.disc.hitTicks) return false;
      break;
    default:
      break;
  }
  return true;
}

function updatePopUp(c: Ctx, th: Thing): boolean {
  th.t++;
  th.age++;
  const rise = th.kind === 'critter' ? T.critter.riseTicks : T.disc.riseTicks;
  const sink = th.kind === 'critter' ? T.critter.sinkTicks : T.disc.sinkTicks;
  const hit = th.kind === 'critter' ? T.critter.hitTicks : T.disc.hitTicks;
  switch (th.phase) {
    case 'rise':
      th.anim = Math.min(1, th.t / rise);
      th.hittable = false;
      if (th.t >= rise) { th.phase = 'up'; th.t = 0; th.anim = 1; }
      break;
    case 'up':
      th.hittable = true;
      if (th.kind === 'critter' && th.vx !== 0) {
        th.x += th.vx * SIM_DT;
        if (th.x <= th.x0) { th.x = th.x0; th.vx = Math.abs(th.vx); }
        else if (th.x >= th.x1) { th.x = th.x1; th.vx = -Math.abs(th.vx); }
      }
      if (th.life > 0) th.life--;
      if (th.life === 0) { th.phase = 'sink'; th.t = 0; th.hittable = false; }
      break;
    case 'sink':
      th.anim = Math.max(0, 1 - th.t / sink);
      th.hittable = false;
      if (th.t >= sink) return false;
      break;
    case 'hit':
      th.hittable = false;
      if (th.t >= hit) return false;
      break;
    default:
      break;
  }
  void c;
  return true;
}

function updateDrone(th: Thing): boolean {
  th.t++;
  th.age++;
  if (th.phase === 'hit') {
    th.hittable = false;
    th.vy += 0;
    th.y += 4;
    return th.t < 20;
  }
  const u = th.age / th.dur;
  th.x = th.x0 + (th.x1 - th.x0) * u;
  th.y = th.y0 - th.arc * 4 * u * (1 - u);
  th.hittable = true;
  return u < 1;
}

function updateFriendly(th: Thing): boolean {
  th.t++;
  th.age++;
  th.x += th.vx * SIM_DT;
  if (th.sway > 0) th.y = th.y0 + Math.sin(th.age * 0.06) * th.sway;
  if (th.phase === 'stun') {
    th.hittable = false;
    if (th.t >= T.friendly.stunTicks) { th.phase = 'walk'; th.t = 0; }
  } else {
    th.hittable = true;
  }
  return th.x > -50 && th.x < GAME_W + 50;
}

function updateCrate(th: Thing): boolean {
  th.t++;
  th.age++;
  if (th.phase === 'hit') {
    th.hittable = false;
    th.y += 5;
    return th.t < 25;
  }
  th.x += th.vx * SIM_DT;
  th.y = th.y0 + Math.sin(th.age * 0.07) * th.sway;
  th.hittable = true;
  return th.x > -50 && th.x < GAME_W + 50;
}

export function updateThings(c: Ctx): void {
  const s = c.s;
  for (const row of s.rows) {
    if (row.done || row.vx === 0) continue;
    row.cx += row.vx * SIM_DT;
    if (row.cx <= row.minCx) { row.cx = row.minCx; row.vx = Math.abs(row.vx); }
    else if (row.cx >= row.maxCx) { row.cx = row.maxCx; row.vx = -Math.abs(row.vx); }
  }
  const keep: Thing[] = [];
  for (const th of s.things) {
    let alive = true;
    switch (th.kind) {
      case 'disc':
      case 'gold': {
        const row = s.rows.find((r) => r.id === th.rowId);
        if (row && row.vx !== 0) th.x = row.cx + th.off;
        alive = updateDisc(c, th);
        break;
      }
      case 'critter':
      case 'bucket':
      case 'hose':
        alive = updatePopUp(c, th);
        break;
      case 'drone': alive = updateDrone(th); break;
      case 'friendly': alive = updateFriendly(th); break;
      case 'crate': alive = updateCrate(th); break;
    }
    if (alive) keep.push(th);
    else {
      release(c, th);
      c.ev.push({ type: 'despawn', id: th.id, kind: th.kind });
    }
  }
  s.things = keep;
  s.rows = s.rows.filter((r) => !r.done || !r.checked);
}

// ---------------------------------------------------------------------------
// Bandits

function occupiedSlots(s: TriggerState, except: Bandit): number[] {
  return s.bandits
    .filter((b) => b !== except && (b.stage === 'sneak' || b.stage === 'duck' || b.stage === 'hidden' || b.stage === 'pop' || b.stage === 'grab'))
    .map((b) => b.slot);
}

export function startSneak(c: Ctx, b: Bandit): void {
  const s = c.s;
  const th = themeOf(s);
  const spec = s.wave.bandits[b.index];
  const taken = occupiedSlots(s, b);
  const free = th.counterSlots.map((_, i) => i).filter((i) => !taken.includes(i));
  const pool = free.length > 0 ? free : th.counterSlots.map((_, i) => i);
  b.slot = spec.slot >= 0 && b.returns === 0 && !taken.includes(spec.slot) ? spec.slot : pool[c.rng.int(pool.length)];
  const slotX = th.counterSlots[b.slot].x;
  let side: 1 | -1 = c.rng.chance(0.5) ? 1 : -1;
  if (b.returns === 0 && spec.from !== 'any') side = spec.from === 'left' ? 1 : -1;
  else {
    // Come from the nearer edge when the other one means a very long walk.
    const dist = side > 0 ? slotX + 20 : GAME_W + 20 - slotX;
    if (dist > 600) side = (side * -1) as 1 | -1;
  }
  b.dir = side;
  b.x = side > 0 ? -20 : GAME_W + 20;
  b.y = th.sneakY;
  b.lane = 0;
  b.r = T.radius.banditSneak;
  b.speed = spec.sneakSpeed * c.rng.range(0.92, 1.08);
  b.grabTotal = Math.round(spec.grabS * 60);
  b.stage = 'sneak';
  b.t = 0;
  b.sneakHits = 0;
  b.hits = 0;
  b.reach = 0;
  b.hittable = false;
  c.ev.push({ type: 'bandit_enter', id: b.id, from: side > 0 ? 'left' : 'right', returns: b.returns });
  if (b.returns > 0) c.ev.push({ type: 'bandit_return', id: b.id });
  c.ev.push({ type: 'spawn', id: b.id, kind: 'bandit', sub: 'raccoon', lane: 0, x: b.x, y: b.y });
}

function startPop(c: Ctx, b: Bandit): void {
  const th = themeOf(c.s);
  const slot = th.counterSlots[b.slot];
  b.stage = 'pop';
  b.t = 0;
  b.x = slot.x;
  b.y = slot.y;
  b.lane = 2;
  b.r = T.radius.banditCounter;
  b.hittable = false;
  c.ev.push({ type: 'bandit_pop', id: b.id, slot: b.slot, x: b.x, y: b.y });
}

function steal(c: Ctx, b: Bandit): void {
  const amounts = c.s.players.map((p) => {
    const take = Math.min(p.ammo, T.ammo.steal);
    p.ammo -= take;
    return take;
  });
  c.ev.push({ type: 'ammo_stolen', id: b.id, amounts });
  b.stage = 'escape';
  b.t = 0;
  b.hittable = false;
  c.ev.push({ type: 'bandit_escape', id: b.id });
}

export function updateBandits(c: Ctx): void {
  const s = c.s;
  const th = themeOf(s);
  for (const b of s.bandits) {
    if (b.stage === 'queued') {
      if (--b.wait <= 0) startSneak(c, b);
      continue;
    }
    if (b.stage === 'done') continue;
    b.t++;
    b.age++;
    if (b.flinch > 0) b.flinch--;
    switch (b.stage) {
      case 'sneak':
      case 'duck':
      case 'hidden': {
        b.x += b.dir * b.speed * SIM_DT;
        const slotX = th.counterSlots[b.slot].x;
        b.hittable = b.stage === 'sneak' && b.x > -b.r && b.x < GAME_W + b.r;
        if (b.dir * (slotX - b.x) <= 0) startPop(c, b);
        else if (b.stage === 'duck' && b.t >= T.bandit.duckTicks) { b.stage = 'sneak'; b.t = 0; }
        break;
      }
      case 'pop':
        b.hittable = false;
        if (b.t >= T.bandit.popTicks) {
          b.stage = 'grab';
          b.t = 0;
          b.grabLeft = b.grabTotal;
          b.hittable = true;
        }
        break;
      case 'grab':
        b.hittable = true;
        b.grabLeft--;
        b.reach = 1 - b.grabLeft / b.grabTotal;
        if (b.grabLeft <= 0) steal(c, b);
        break;
      case 'flee':
        b.hittable = false;
        if (b.t >= T.bandit.fleeTicks) {
          b.stage = 'done';
          c.ev.push({ type: 'despawn', id: b.id, kind: 'bandit' });
        }
        break;
      case 'escape':
        b.hittable = false;
        if (b.t >= T.bandit.escapeTicks) {
          b.stage = 'queued';
          b.returns++;
          b.wait = c.rng.intRange(T.bandit.returnDelay[0], T.bandit.returnDelay[1]);
          c.ev.push({ type: 'despawn', id: b.id, kind: 'bandit' });
        }
        break;
      default:
        break;
    }
  }
}
