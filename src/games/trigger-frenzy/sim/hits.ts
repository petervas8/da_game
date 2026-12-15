import { TUNING } from '../data/tuning';
import type { Ctx } from './ctx';
import { critterPoints } from './world';
import type { Bandit, PlayerState, Thing, TriggerState } from './types';

/**
 * Hit resolution.
 *
 * A shot is an instant hit at the crosshair centre. Anything within (radius + aimSlop) is a candidate.
 * Candidates are ordered nearest lane first (near beats middle beats far), then by distance from the
 * crosshair centre to the target centre, then by id. The first one is hit; the rest are not.
 *
 * Same-tick rule ("co-hit"): all shots fired in one tick are resolved against the world as it was at
 * the start of the tick. If two players hit the same target in that tick, BOTH are credited in full
 * (points, ammo refill, penalty alike) and the target changes state once. For a bandit, every shot
 * counts as a hit but all of them are paid at the same stage value. Players are processed in a
 * rotating order (tick mod player count) so nobody has a standing advantage in event order.
 */

const P = TUNING.points;

export type Target = { kind: 'thing'; th: Thing } | { kind: 'bandit'; b: Bandit };

export function pickTarget(s: TriggerState, x: number, y: number): Target | null {
  let best: Target | null = null;
  let bLane = -1;
  let bDist = Infinity;
  let bId = Infinity;
  const consider = (t: Target, lane: number, tx: number, ty: number, r: number, id: number): void => {
    const d = Math.hypot(tx - x, ty - y);
    if (d > r + TUNING.aimSlop) return;
    if (lane > bLane || (lane === bLane && (d < bDist - 1e-9 || (Math.abs(d - bDist) <= 1e-9 && id < bId)))) {
      best = t; bLane = lane; bDist = d; bId = id;
    }
  };
  for (const b of s.bandits) if (b.hittable) consider({ kind: 'bandit', b }, b.lane, b.x, b.y, b.r, b.id);
  for (const th of s.things) if (th.hittable) consider({ kind: 'thing', th }, th.lane, th.x, th.y, th.r, th.id);
  return best;
}

/** Points a hit on this thing would score for the shooter (0 for refills). Used by bots too. */
export function thingValue(th: Thing): number {
  switch (th.kind) {
    case 'disc': return P.disc[th.lane];
    case 'gold': return P.gold;
    case 'drone': return P.drone;
    case 'critter': return critterPoints(th.sub);
    case 'friendly': return P.friendly;
    default: return 0;
  }
}

function award(p: PlayerState, points: number, cat: 'critter' | 'target'): void {
  if (cat === 'critter') p.critterPoints += points; else p.targetPoints += points;
  p.score += points;
}

function addAmmo(c: Ctx, p: PlayerState, amount: number, source: 'crate' | 'bucket'): void {
  p.ammo = Math.min(TUNING.ammo.max, p.ammo + amount);
  p.empty = 0;
  c.ev.push({ type: 'refill', player: p.index, source, amount, ammo: p.ammo });
}

function hitThing(c: Ctx, p: PlayerState, th: Thing): void {
  const s = c.s;
  const co = th.hitTick === s.tick;
  th.hitTick = s.tick;
  if (th.kind === 'friendly') {
    p.penalty += P.friendly;
    p.score += P.friendly;
    p.friendlyHits++;
    p.totalFriendlyHits++;
    if (!co) { th.phase = 'stun'; th.t = 0; th.hittable = false; }
    c.ev.push({ type: 'friendly_hit', player: p.index, id: th.id, sub: th.sub, x: th.x, y: th.y, penalty: P.friendly });
    return;
  }
  p.hits++;
  p.totalHits++;
  let points = 0;
  let cat: 'critter' | 'target' | 'none' = 'none';
  switch (th.kind) {
    case 'disc':
    case 'gold':
    case 'drone':
      points = thingValue(th);
      cat = 'target';
      award(p, points, 'target');
      break;
    case 'critter':
      points = thingValue(th);
      cat = 'critter';
      award(p, points, 'critter');
      break;
    case 'crate': addAmmo(c, p, TUNING.ammo.crate, 'crate'); break;
    case 'bucket': addAmmo(c, p, TUNING.ammo.bucket, 'bucket'); break;
    case 'hose':
      if (p.hose <= 0) c.ev.push({ type: 'hose_start', player: p.index });
      p.hose = TUNING.fire.hoseTicks;
      break;
    default: break;
  }
  if (cat !== 'none') s.goalDone++;
  c.ev.push({ type: 'hit', player: p.index, id: th.id, kind: th.kind, sub: th.sub, lane: th.lane, x: th.x, y: th.y, points, category: cat });
  if (th.kind === 'disc' || th.kind === 'gold') {
    const row = s.rows.find((r) => r.id === th.rowId);
    if (row) {
      row.hitters.push(p.index);
      row.lastX = th.x;
      row.lastY = th.y;
      if (!co) row.open = Math.max(0, row.open - 1);
    }
  }
  if (!co) {
    th.phase = 'hit';
    th.t = 0;
    th.hittable = false;
  }
}

function hitBandit(c: Ctx, p: PlayerState, b: Bandit): void {
  const s = c.s;
  const sneaking = b.stage === 'sneak' || b.stage === 'duck' || b.stage === 'hidden';
  if (b.hitTick !== s.tick) {
    b.hitTick = s.tick;
    b.hitBase = sneaking ? b.sneakHits : b.hits;
  }
  p.hits++;
  p.totalHits++;
  b.flinch = 12;
  if (sneaking) {
    const points = P.sneakHits[Math.min(b.hitBase, P.sneakHits.length - 1)];
    award(p, points, 'critter');
    if (b.stage === 'sneak') {
      b.sneakHits++;
      b.stage = b.sneakHits >= TUNING.bandit.sneakHitsMax ? 'hidden' : 'duck';
      b.t = 0;
      b.hittable = false;
    }
    c.ev.push({ type: 'bandit_duck', id: b.id, player: p.index, points, x: b.x, y: b.y });
    c.ev.push({ type: 'hit', player: p.index, id: b.id, kind: 'bandit', sub: 'raccoon', lane: 0, x: b.x, y: b.y, points, category: 'critter' });
    return;
  }
  const idx = Math.min(P.counterHits.length - 1, b.hitBase);
  const points = P.counterHits[idx];
  award(p, points, 'critter');
  c.ev.push({ type: 'bandit_hit', id: b.id, player: p.index, stage: (idx + 1) as 1 | 2 | 3, points, x: b.x, y: b.y });
  c.ev.push({ type: 'hit', player: p.index, id: b.id, kind: 'bandit', sub: 'raccoon', lane: 2, x: b.x, y: b.y, points, category: 'critter' });
  if (b.stage === 'flee') {
    // Co-hit on the blow that chased it off: add the shooter to the same event.
    for (const e of c.ev) if (e.type === 'bandit_chased' && e.id === b.id) e.players.push(p.index);
    return;
  }
  b.hits = Math.min(TUNING.bandit.hp, b.hits + 1);
  if (b.hits >= TUNING.bandit.hp) {
    b.stage = 'flee';
    b.t = 0;
    b.hittable = false;
    s.banditsChased++;
    c.ev.push({ type: 'bandit_chased', id: b.id, player: p.index, players: [p.index], x: b.x, y: b.y });
  }
}

export interface Shot { player: number; x: number; y: number }

/** Resolve this tick's shots (already paid for) in rotating player order. */
export function resolveShots(c: Ctx, shots: Shot[]): void {
  const s = c.s;
  const n = s.players.length;
  const rank = (player: number): number => (player - (s.tick % n) + n) % n;
  const ordered = [...shots].sort((a, b) => rank(a.player) - rank(b.player));
  // Snapshot first: who would each shot hit, judged on the world before anything changed this tick.
  const picks = ordered.map((sh) => pickTarget(s, sh.x, sh.y));
  ordered.forEach((sh, i) => {
    const p = s.players[sh.player];
    const target = picks[i];
    if (!target) {
      c.ev.push({ type: 'miss', player: p.index, x: sh.x, y: sh.y });
      return;
    }
    if (target.kind === 'bandit') hitBandit(c, p, target.b); else hitThing(c, p, target.th);
  });
}

/**
 * FULL ROW: one player hit every disc of a row of 2-3. Checked once a row is fully resolved, after all
 * shots of the tick, so a co-hit on the last disc cancels it for everybody.
 */
export function finalizeRows(c: Ctx): void {
  const s = c.s;
  for (const row of s.rows) {
    if (row.checked || row.open > 0) continue;
    row.checked = true;
    if (row.size < 2 || row.hitters.length !== row.size) continue;
    const who = row.hitters[0];
    if (!row.hitters.every((h) => h === who)) continue;
    const p = s.players[who];
    award(p, P.fullRow, 'target');
    p.fullRows++;
    c.ev.push({ type: 'row_complete', player: who, rowId: row.id, bonus: P.fullRow, x: row.lastX, y: row.lastY });
  }
}
