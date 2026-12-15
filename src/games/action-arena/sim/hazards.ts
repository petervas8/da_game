/** One telegraphed hazard per arena (GAME_DESIGN 6.4): warn first, then a moving danger box. */
import { GAME_W } from '@/core/contracts';
import { applyHit, NEVER } from './combat';
import { type Ctx, hurtbox, inPlay, isInvuln, sign } from './ctx';
import { HAZARD_KIT, spawnAt } from './entities';
import { moveBody, rectsOverlap } from './physics';
import type { EntityDef, HazardDef, HazardState } from './types';

export function createHazard(def: HazardDef | undefined, enabled: boolean, firstDelay: number, players: number): HazardState | null {
  if (!def || !enabled) return null;
  return {
    id: def.id, kind: def.kind, phase: 'idle', t: 0, nextT: firstDelay, x: -999, y: -999, w: def.w, h: def.h,
    vx: 0, vy: 0, rot: 0, variant: 0, hitLog: new Array(players).fill(0), sprite: def.sprite,
  };
}

/** Projectile def for volley hazards. */
export function volleyEntity(def: HazardDef): EntityDef | undefined {
  if (def.kind !== 'volley') return undefined;
  return {
    kind: 'proj', sprite: def.sprite, w: def.w, h: def.h, offset: { x: 0, y: 0 }, gravity: def.gravity, maxFall: 10,
    life: 180, hit: { dir: 'facing', ...def.hit }, reflectable: true, ground: 'die',
  };
}

function placeAtStart(h: HazardState, def: HazardDef): void {
  switch (def.kind) {
    case 'mover': {
      const fx = h.variant ? GAME_W - def.from.x : def.from.x;
      h.x = fx; h.y = def.from.y; break;
    }
    case 'roller': {
      const sp = def.spawns[h.variant % def.spawns.length];
      h.x = sp.x; h.y = sp.y - def.h / 2; h.vx = sp.vx; h.vy = 0; break;
    }
    case 'swing':
      h.x = def.pivot.x; h.y = def.pivot.y + def.length; h.rot = 0; break;
    case 'volley': {
      const o = def.origins[h.variant % def.origins.length];
      h.x = o.x; h.y = o.y; break;
    }
    case 'jet': {
      // the box is the whole column: its centre sits half a column above the vent
      const v = def.vents[h.variant % def.vents.length];
      h.x = v.x; h.y = v.y - def.h / 2; break;
    }
  }
}

/** Wait between hazards in ticks, shortened or stretched by the level's tempo. */
function waitTicks(ctx: Ctx, def: HazardDef): number {
  return Math.max(60, Math.round(ctx.rng.intRange(def.interval[0], def.interval[1]) * ctx.state.settings.hazardTempo));
}

export function stepHazard(ctx: Ctx): void {
  const s = ctx.state;
  const h = s.hazard;
  const def = ctx.arena.hazard;
  if (!h || !def) return;
  h.t++;
  if (h.phase === 'idle') {
    if (--h.nextT > 0) return;
    h.phase = 'warn';
    h.t = 0;
    const variants = def.kind === 'roller' ? def.spawns.length : def.kind === 'volley' ? def.origins.length
      : def.kind === 'jet' ? def.vents.length : def.kind === 'mover' && def.mirror ? 2 : 1;
    h.variant = ctx.rng.int(variants);
    placeAtStart(h, def);
    ctx.events.push({ type: 'hazardWarning', id: h.id, x: h.x, y: h.y, ticks: def.warn, variant: h.variant });
    return;
  }
  if (h.phase === 'warn') {
    if (h.t < def.warn) return;
    h.phase = 'active';
    h.t = 0;
    h.hitLog.fill(0);
    ctx.events.push({ type: 'hazardActive', id: h.id });
  }
  // active
  let done = false;
  switch (def.kind) {
    case 'mover': {
      const u = Math.min(1, h.t / def.duration);
      const fx = h.variant ? GAME_W - def.from.x : def.from.x;
      const tx = h.variant ? GAME_W - def.to.x : def.to.x;
      const nx = fx + (tx - fx) * u;
      const ny = def.from.y + (def.to.y - def.from.y) * u;
      h.vx = nx - h.x; h.vy = ny - h.y; h.x = nx; h.y = ny;
      done = h.t >= def.duration;
      break;
    }
    case 'roller': {
      h.vy = Math.min(h.vy + 0.6, 12);
      const res = moveBody(s.stage.platforms, h.x, h.y + h.h / 2, h.w, h.h, h.vx, h.vy, { ignoreThin: true, ledgePop: 0 });
      h.x = res.x; h.y = res.y - h.h / 2;
      if (res.floor >= 0) h.vy = 0;
      if (res.wall !== 0) h.vx = -h.vx;
      h.rot += h.vx / (h.w / 2);
      const b = s.stage.blast;
      done = h.t >= def.maxTicks || h.y > b.y + b.h || h.x < b.x || h.x > b.x + b.w;
      break;
    }
    case 'swing': {
      const a = def.amplitude * Math.sin((2 * Math.PI * h.t) / def.period);
      const nx = def.pivot.x + Math.sin(a) * def.length;
      const ny = def.pivot.y + Math.cos(a) * def.length;
      h.vx = nx - h.x; h.vy = ny - h.y; h.x = nx; h.y = ny; h.rot = a;
      done = h.t >= def.duration;
      break;
    }
    case 'volley': {
      const every = Math.max(1, Math.floor(def.duration / Math.max(1, def.count)));
      if (h.t % every === 0 && h.t / every < def.count) {
        const o = def.origins[h.variant % def.origins.length];
        const ang = ((def.angles[0] + (def.angles[1] - def.angles[0]) * ctx.rng.next()) * Math.PI) / 180;
        const facing = o.x < GAME_W / 2 ? 1 : -1;
        const e = spawnAt(ctx, HAZARD_KIT, 'volley', -1, o.x, o.y, facing);
        if (e) { e.vx = Math.cos(ang) * def.speed * facing; e.vy = -Math.sin(ang) * def.speed; }
      }
      done = h.t >= def.duration;
      break;
    }
    case 'jet':
      // fixed column: it only has to last
      done = h.t >= def.duration;
      break;
  }
  if (def.kind !== 'volley') {
    const r = { x: h.x - h.w / 2, y: h.y - h.h / 2, w: h.w, h: h.h };
    for (const v of s.fighters) {
      if (!inPlay(v) || isInvuln(ctx, v) || h.hitLog[v.index] > s.tick) continue;
      const hb = hurtbox(ctx, v);
      if (!rectsOverlap(r.x, r.y, r.w, r.h, hb.x, hb.y, hb.w, hb.h)) continue;
      h.hitLog[v.index] = def.hit.rehit ? s.tick + def.hit.rehit : NEVER;
      const dir = def.hit.dir === 'position' ? sign(v.x - h.x) : h.vx !== 0 ? sign(h.vx) : 1;
      applyHit(ctx, -1, v, def.hit, dir, (v.x + h.x) / 2, (v.y - 30 + h.y) / 2, h.id, '', 1, { hazard: true });
    }
  }
  if (done) {
    h.phase = 'idle';
    h.t = 0;
    h.x = -999; h.y = -999;
    h.nextT = waitTicks(ctx, def);
    ctx.events.push({ type: 'hazardEnd', id: h.id });
  }
}
