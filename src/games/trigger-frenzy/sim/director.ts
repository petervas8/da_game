import { GAME_W } from '@/core/contracts';
import { TUNING, type Lane } from '../data/tuning';
import { DISC_SUBS, type StreamDef } from '../data/waves';
import { isBusy, themeOf, type Ctx } from './ctx';
import { blankThing } from './world';
import type { Row, Thing } from './types';

/**
 * The director turns the wave table into targets. Each stream has its own seeded timer. A stream that
 * cannot place anything right now (no free rail, cap reached) retries soon, so the level never stalls.
 * Placement order is fixed, so a seed always produces the same level.
 */

const T = TUNING;
const RETRY = 20;

export function initDirector(c: Ctx): void {
  const s = c.s;
  s.streamNext = s.wave.streams.map((st) => Math.round(st.startS * 60) + c.rng.int(60));
  s.busy = {};
  s.pending = [];
}

const alive = (c: Ctx, ...kinds: Thing['kind'][]): number => c.s.things.filter((t) => kinds.includes(t.kind)).length;
const rowsAlive = (c: Ctx): number => c.s.rows.filter((r) => !r.done).length;

function counterBusy(c: Ctx): boolean {
  return c.s.bandits.some((b) => b.stage === 'pop' || b.stage === 'grab');
}

function pickLane(c: Ctx, lanes: readonly Lane[], ok: (l: Lane) => boolean): Lane | null {
  const first = c.rng.pick(lanes);
  if (ok(first)) return first;
  const rest = lanes.filter((l) => l !== first && ok(l));
  return rest.length > 0 ? c.rng.pick(rest) : null;
}

function emitSpawn(c: Ctx, th: Thing): void {
  c.ev.push({ type: 'spawn', id: th.id, kind: th.kind, sub: th.sub, lane: th.lane, x: th.x, y: th.y });
}

function spawnRow(c: Ctx, st: StreamDef, gold: boolean): boolean {
  const s = c.s;
  const theme = themeOf(s);
  const lane = pickLane(c, st.lanes, (l) => theme.rails.some((r) => r.lane === l && !isBusy(s, r.id)));
  if (lane === null) return false;
  const rails = theme.rails.filter((r) => r.lane === lane && !isBusy(s, r.id));
  const rail = c.rng.pick(rails);
  const size = gold ? 1 : c.rng.intRange(st.rowSize?.[0] ?? 2, st.rowSize?.[1] ?? 3);
  const sp = T.radius.discSpacing[lane];
  const r = gold ? T.radius.disc[lane] + 2 : T.radius.disc[lane];
  const half = ((size - 1) * sp) / 2;
  const minCx = rail.x0 + half + r;
  const maxCx = rail.x1 - half - r;
  const slide = gold || c.rng.chance(st.slideChance ?? 0);
  const speedBase = gold ? c.rng.range(115, 165) : T.disc.slideSpeed[lane] * c.rng.range(0.8, 1.25);
  const dir: 1 | -1 = c.rng.chance(0.5) ? 1 : -1;
  const flip = !gold && c.rng.chance(st.flipChance ?? 0);
  const life = Math.round(c.rng.range(st.lifeS?.[0] ?? 8, st.lifeS?.[1] ?? 11) * 60);
  const sub = gold ? 'gold' : c.rng.pick(DISC_SUBS);
  const row: Row = {
    id: s.nextId++, rail: rail.id, lane, discIds: [], size, cx: c.rng.range(minCx, maxCx),
    vx: slide ? dir * speedBase * s.wave.speedMul * theme.slideMul : 0, minCx, maxCx, hitters: [], open: size,
    lastX: 0, lastY: 0, checked: false, done: false,
  };
  for (let k = 0; k < size; k++) {
    const off = (k - (size - 1) / 2) * sp;
    const th = blankThing(s, gold ? 'gold' : 'disc', lane, {
      sub, x: row.cx + off, y: rail.y, r, rowId: row.id, off, slot: rail.id, life, dir,
      points: gold ? T.points.gold : T.points.disc[lane],
      flipUp: flip ? Math.round(c.rng.intRange(75, 115) * s.wave.showMul) : 0,
      flipBack: flip ? c.rng.intRange(50, 80) : 0,
    });
    row.discIds.push(th.id);
    s.things.push(th);
    emitSpawn(c, th);
  }
  s.rows.push(row);
  s.busy[rail.id] = true;
  return true;
}

function freeSpot(c: Ctx, use: 'critter' | 'shelf', lane: Lane | null): ReturnType<typeof themeOf>['spots'][number] | null {
  const s = c.s;
  const spots = themeOf(s).spots.filter((p) => p.use === use && (lane === null || p.lane === lane) && !isBusy(s, p.id));
  return spots.length > 0 ? c.rng.pick(spots) : null;
}

function spawnCritter(c: Ctx, st: StreamDef): boolean {
  const s = c.s;
  const theme = themeOf(s);
  const lane = pickLane(c, st.lanes, (l) => theme.spots.some((p) => p.use === 'critter' && p.lane === l && !isBusy(s, p.id)));
  if (lane === null) return false;
  const spot = freeSpot(c, 'critter', lane);
  if (!spot) return false;
  let sub = c.rng.pick(st.subs ?? ['duck']);
  if (sub === 'pinata' && lane === 2) sub = 'robot';
  const show = c.rng.range(st.showS?.[0] ?? 2.2, st.showS?.[1] ?? 3.2) * 60 * s.wave.showMul * (sub === 'pinata' ? 0.75 : 1);
  const th = blankThing(s, 'critter', lane, {
    sub, x: spot.x, y: spot.y, r: T.radius.critter[lane], slot: spot.id, life: Math.round(show),
    points: T.points.critter[sub] ?? 10,
  });
  // Convoy map: critters ride the trucks, drifting a little each side of their spot.
  if (theme.drift && !(lane === 2)) {
    th.x0 = spot.x - theme.drift.range;
    th.x1 = spot.x + theme.drift.range;
    th.vx = (c.rng.chance(0.5) ? 1 : -1) * theme.drift.speed * s.wave.speedMul;
  }
  s.things.push(th);
  s.busy[spot.id] = true;
  emitSpawn(c, th);
  return true;
}

function spawnDroneBurst(c: Ctx, st: StreamDef): boolean {
  const n = c.rng.intRange(st.burst?.[0] ?? 1, st.burst?.[1] ?? 1);
  const side: 1 | -1 = c.rng.chance(0.5) ? 1 : -1;
  for (let k = 0; k < n; k++) c.s.pending.push({ at: c.s.levelTick + k * 26, side });
  return true;
}

function launchDrone(c: Ctx, side: 1 | -1): void {
  const s = c.s;
  const y0 = c.rng.range(250, 330);
  const arc = Math.min(c.rng.range(130, 220), y0 - 80);
  const th = blankThing(s, 'drone', 1, {
    sub: 'clay', x: side > 0 ? -20 : GAME_W + 20, y: y0, r: T.radius.drone, phase: 'fly', hittable: true, anim: 1,
    x0: side > 0 ? -20 : GAME_W + 20, x1: side > 0 ? GAME_W + 20 : -20, y0, arc, dir: side,
    dur: Math.round(c.rng.range(105, 165) / s.wave.speedMul), points: T.points.drone,
  });
  s.things.push(th);
  emitSpawn(c, th);
}

function spawnFriendly(c: Ctx, st: StreamDef): boolean {
  const s = c.s;
  const theme = themeOf(s);
  const sub = c.rng.pick(st.subs ?? ['director']);
  const blockNear = counterBusy(c);
  const paths = theme.friendlyPaths.filter((p) => p.subs.includes(sub) && !(blockNear && p.lane === 2));
  if (paths.length === 0) return false;
  const path = c.rng.pick(paths);
  let y = path.y;
  let lane = path.lane;
  // Often walk right across a target, so the player has to wait or aim around it.
  if (c.rng.chance(0.6)) {
    const near = s.things.filter((t) => (t.kind === 'disc' || t.kind === 'critter' || t.kind === 'gold') && !(blockNear && t.lane === 2));
    if (near.length > 0) {
      const t = c.rng.pick(near);
      y = t.y + c.rng.range(-10, 10);
      lane = t.lane;
    }
  }
  const dir: 1 | -1 = c.rng.chance(0.5) ? 1 : -1;
  const speed = (T.friendly.speed[sub] ?? 60) * s.wave.speedMul * c.rng.range(0.9, 1.1);
  const scale = [0.75, 0.9, 1][lane];
  const th = blankThing(s, 'friendly', lane, {
    sub, x: dir > 0 ? -30 : GAME_W + 30, y, y0: y, vx: dir * speed, dir, phase: 'walk', hittable: true, anim: 1,
    r: Math.round((T.radius.friendly[sub] ?? 22) * scale), sway: sub === 'stunt' ? 12 : 0, points: T.points.friendly,
  });
  s.things.push(th);
  emitSpawn(c, th);
  return true;
}

function spawnCrate(c: Ctx): boolean {
  const s = c.s;
  const crane = themeOf(s).crane;
  const dir: 1 | -1 = c.rng.chance(0.5) ? 1 : -1;
  const th = blankThing(s, 'crate', 1, {
    x: dir > 0 ? -30 : GAME_W + 30, y: crane.y, y0: crane.y, vx: dir * c.rng.range(55, 75) * s.wave.speedMul, dir,
    r: T.radius.crate, phase: 'swing', hittable: true, anim: 1, sway: crane.sway,
  });
  s.things.push(th);
  emitSpawn(c, th);
  return true;
}

function spawnShelf(c: Ctx, st: StreamDef, kind: 'bucket' | 'hose'): boolean {
  const s = c.s;
  const spot = freeSpot(c, 'shelf', null);
  if (!spot) return false;
  const life = Math.round(c.rng.range(st.lifeS?.[0] ?? 6, st.lifeS?.[1] ?? 8) * 60 * s.wave.showMul);
  const th = blankThing(s, kind, spot.lane, {
    x: spot.x, y: spot.y, r: kind === 'bucket' ? T.radius.bucket : T.radius.hose, slot: spot.id, life,
  });
  s.things.push(th);
  s.busy[spot.id] = true;
  emitSpawn(c, th);
  return true;
}

function runStream(c: Ctx, st: StreamDef): boolean {
  switch (st.kind) {
    case 'row': return rowsAlive(c) < st.max && spawnRow(c, st, false);
    case 'gold': return alive(c, 'gold') < st.max && spawnRow(c, st, true);
    case 'critter': return alive(c, 'critter') < st.max && spawnCritter(c, st);
    case 'drone': return alive(c, 'drone') + c.s.pending.length < st.max && spawnDroneBurst(c, st);
    case 'friendly': return alive(c, 'friendly') < st.max && spawnFriendly(c, st);
    case 'crate': return alive(c, 'crate') < st.max && spawnCrate(c);
    case 'bucket': return alive(c, 'bucket') < st.max && spawnShelf(c, st, 'bucket');
    case 'hose': return alive(c, 'hose') < st.max && spawnShelf(c, st, 'hose');
  }
}

export function runDirector(c: Ctx): void {
  const s = c.s;
  if (!s.directorOn) return;
  // Drones of a burst leave one after another.
  if (s.pending.length > 0) {
    const due = s.pending.filter((d) => d.at <= s.levelTick);
    if (due.length > 0) {
      s.pending = s.pending.filter((d) => d.at > s.levelTick);
      for (const d of due) launchDrone(c, d.side);
    }
  }
  s.wave.streams.forEach((st, i) => {
    if (s.levelTick < s.streamNext[i]) return;
    const placed = runStream(c, st);
    s.streamNext[i] = s.levelTick + (placed ? Math.round(c.rng.range(st.everyS[0], st.everyS[1]) * 60) : RETRY);
  });
}
