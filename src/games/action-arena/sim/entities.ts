/**
 * Spawned entities: projectiles, lobbed bombs, floor waves, boomerangs, traps and blasts.
 * Behaviour comes from EntityDef data (see kits/templates.ts).
 */
import { applyHit, NEVER } from './combat';
import { type Ctx, hurtbox, inPlay, isInvuln, phaseOf, sign, worldBox } from './ctx';
import { findSupport, moveBody, rectsOverlap } from './physics';
import type { EntityDef, EntityState, FighterState, PlatformState } from './types';

export const ITEM_KIT = '__item';
export const HAZARD_KIT = '__hazard';

const REFLECTABLE = new Set(['proj', 'arc', 'boom']);
const MISSILE = new Set(['proj', 'arc', 'boom', 'wave']);

export function spawnEntity(ctx: Ctx, f: FighterState, key: string): EntityState | null {
  const def = ctx.entityDef(f.kitId, key);
  if (!def) return null;
  return spawnAt(ctx, f.kitId, key, f.index, f.x + f.facing * def.offset.x, f.y + def.offset.y, f.facing);
}

/** Spawns an entity whose centre is at (x, y). The def's velocity is mirrored by `facing`. */
export function spawnAt(ctx: Ctx, kitId: string, key: string, owner: number, x: number, y: number, facing: 1 | -1): EntityState | null {
  const s = ctx.state;
  const def = ctx.entityDef(kitId, key);
  if (!def) return null;
  if (def.maxPerOwner) {
    const mine = s.entities.filter((e) => !e.dead && e.owner === owner && e.kitId === kitId && e.def === key);
    while (mine.length >= def.maxPerOwner) killEntity(ctx, mine.shift()!, 'life', false);
  }
  const e: EntityState = {
    id: s.nextId++, kitId, def: key, kind: def.kind, sprite: def.sprite, owner, x, y, w: def.w, h: def.h,
    vx: (def.vel?.x ?? 0) * facing, vy: def.vel?.y ?? 0, facing, age: 0, life: def.life, grounded: false,
    returning: false, pierceLeft: def.pierce ?? 0, hitLog: new Array(s.fighters.length).fill(0), scale: 1, dead: false,
  };
  s.entities.push(e);
  ctx.events.push({ type: 'entitySpawn', id: e.id, owner, kind: e.kind, def: key, sprite: e.sprite, x, y });
  if (def.kind === 'trap' && def.trap) ctx.events.push({ type: 'trapPlaced', id: e.id, owner, effect: def.trap.effect, x, y });
  return e;
}

export function killEntity(ctx: Ctx, e: EntityState, reason: 'life' | 'hit' | 'shield' | 'wall' | 'ground' | 'caught' | 'clash' | 'blast', explode: boolean): void {
  if (e.dead) return;
  e.dead = true;
  ctx.events.push({ type: 'entityEnd', id: e.id, kind: e.kind, sprite: e.sprite, reason, x: e.x, y: e.y });
  const def = ctx.entityDef(e.kitId, e.def);
  if (explode && def?.explode) {
    const child = ctx.entityDef(e.kitId, def.explode);
    if (child) spawnAt(ctx, e.kitId, def.explode, e.owner, e.x + e.facing * child.offset.x, e.y + child.offset.y, e.facing);
  }
}

function feet(e: EntityState): number {
  return e.y + e.h / 2;
}

function moveWithTerrain(ctx: Ctx, e: EntityState, def: EntityDef, ignoreThin: boolean): ReturnType<typeof moveBody> {
  const plats = ctx.state.stage.platforms;
  const dy = e.grounded ? 1 : e.vy;
  const res = moveBody(plats, e.x, feet(e), e.w, e.h, e.vx, dy, { ignoreThin, ledgePop: 0 });
  e.x = res.x;
  e.y = res.y - e.h / 2;
  if (res.floor >= 0) {
    e.grounded = true;
    e.vy = 0;
  } else if (e.grounded) {
    e.grounded = findSupport(plats, e.x, feet(e), e.w, ignoreThin) >= 0;
  }
  return res;
}

export function stepEntities(ctx: Ctx): void {
  const s = ctx.state;
  for (const e of s.entities) {
    if (e.dead) continue;
    const def = ctx.entityDef(e.kitId, e.def);
    if (!def) { e.dead = true; continue; }
    e.age++;
    const g = def.gravity ?? 0;
    if (!e.grounded && g) e.vy = Math.min(e.vy + g, def.maxFall ?? 12);
    if (def.followOwner && e.owner >= 0) {
      const o = s.fighters[e.owner];
      e.x = o.x + o.facing * def.offset.x;
      e.y = o.y + def.offset.y;
    } else {
      switch (e.kind) {
        case 'proj': {
          const plats = s.stage.platforms;
          const res = moveBody(plats, e.x, feet(e), e.w, e.h, e.vx, e.vy, { ignoreThin: true, ledgePop: 0 });
          e.x = res.x;
          e.y = res.y - e.h / 2;
          if (res.wall !== 0 || res.ceiling || res.floor >= 0) killEntity(ctx, e, 'wall', true);
          break;
        }
        case 'arc': {
          const res = moveWithTerrain(ctx, e, def, false);
          if (res.wall !== 0 || res.floor >= 0 || res.ceiling) killEntity(ctx, e, 'ground', true);
          break;
        }
        case 'wave': {
          const res = moveWithTerrain(ctx, e, def, false);
          if (res.wall !== 0) killEntity(ctx, e, 'wall', false);
          else if (!e.grounded && e.age > 20) killEntity(ctx, e, 'ground', false);
          break;
        }
        case 'boom': {
          const bm = def.boom!;
          if (!e.returning) {
            const v0 = def.vel?.x ?? 6;
            e.vx = e.facing * v0 * Math.max(0, 1 - e.age / bm.outTicks);
            e.x += e.vx;
            e.y += e.vy;
            if (e.age >= bm.outTicks) { e.returning = true; e.hitLog.fill(0); }
          } else {
            const o = s.fighters[e.owner];
            if (!o || !inPlay(o)) { killEntity(ctx, e, 'life', false); break; }
            const tx = o.x;
            const ty = o.y - 32;
            const dx = tx - e.x;
            const dy = ty - e.y;
            const d = Math.hypot(dx, dy);
            if (d < bm.returnSpeed + 14) { killEntity(ctx, e, 'caught', false); break; }
            e.vx = (dx / d) * bm.returnSpeed;
            e.vy = (dy / d) * bm.returnSpeed;
            e.x += e.vx;
            e.y += e.vy;
          }
          break;
        }
        case 'trap': {
          if (def.ground === 'pass' && !g) { e.x += e.vx; e.y += e.vy; break; }
          const res = moveWithTerrain(ctx, e, def, false);
          if (e.grounded && def.ground !== 'slide') e.vx = 0;
          if (res.wall !== 0) {
            if (def.ground === 'slide') killEntity(ctx, e, 'wall', true);
            else e.vx = 0;
          }
          break;
        }
        case 'blast':
          break;
      }
    }
    if (e.dead) continue;
    if (def.trap?.growth) {
      e.scale = 1 + (def.trap.growth * e.age) / e.life;
      e.w = def.w * e.scale;
      e.h = def.h * e.scale;
    }
    if (e.age >= e.life) { killEntity(ctx, e, 'life', !!def.explodeOnExpire); continue; }
    const b = s.stage.blast;
    if (e.x < b.x || e.x > b.x + b.w || e.y < b.y || e.y > b.y + b.h) killEntity(ctx, e, 'blast', false);
  }
  if (s.entities.some((e) => e.dead)) s.entities = s.entities.filter((e) => !e.dead);
  syncEntityPlatforms(ctx);
}

/** Entities with `platform: true` become thin platforms while they live. */
function syncEntityPlatforms(ctx: Ctx): void {
  const s = ctx.state;
  const base = ctx.arena.platforms.length;
  const plats = s.stage.platforms;
  const live = new Map<number, EntityState>();
  for (const e of s.entities) {
    if (!e.dead && ctx.entityDef(e.kitId, e.def)?.platform) live.set(e.id, e);
  }
  if (plats.length === base && live.size === 0) return;
  const kept: PlatformState[] = plats.slice(0, base);
  for (let i = base; i < plats.length; i++) {
    const p = plats[i];
    const e = live.get(p.entity);
    if (!e) continue;
    const nx = e.x - e.w / 2;
    const ny = e.y - e.h / 2;
    p.dx = nx - p.x; p.dy = ny - p.y; p.x = nx; p.y = ny;
    kept.push(p);
    live.delete(p.entity);
  }
  for (const e of live.values()) {
    kept.push({
      id: `entity_${e.id}`, kind: 'thin', x: e.x - e.w / 2, y: e.y - e.h / 2, w: e.w, h: e.h, dx: 0, dy: 0,
      active: true, crumble: '', crumbleT: 0, entity: e.id, sprite: e.sprite,
    });
  }
  s.stage.platforms = kept;
}

const rectOf = (e: EntityState) => ({ x: e.x - e.w / 2, y: e.y - e.h / 2, w: e.w, h: e.h });

export function resolveEntities(ctx: Ctx): void {
  const s = ctx.state;
  const ents = s.entities;
  // 1. reflectors
  for (const r of s.fighters) {
    if (!inPlay(r)) continue;
    const p = phaseOf(ctx, r);
    if (!p?.reflect) continue;
    const rr = worldBox(r, p.reflect);
    for (const e of ents) {
      if (e.dead || e.owner === r.index) continue;
      const def = ctx.entityDef(e.kitId, e.def);
      if (!(def?.reflectable ?? REFLECTABLE.has(e.kind))) continue;
      const er = rectOf(e);
      if (!rectsOverlap(rr.x, rr.y, rr.w, rr.h, er.x, er.y, er.w, er.h)) continue;
      e.owner = r.index;
      e.vx = e.vx !== 0 ? -e.vx * p.reflect.speedMul : r.facing * 4;
      e.facing = sign(e.vx);
      e.age = 0;
      e.returning = false;
      e.hitLog.fill(0);
      ctx.events.push({ type: 'reflect', player: r.index, entity: e.id, x: e.x, y: e.y });
    }
  }
  // 2. walls that block projectiles, and projectile vs projectile clashes
  for (let i = 0; i < ents.length; i++) {
    const a = ents[i];
    if (a.dead) continue;
    const ad = ctx.entityDef(a.kitId, a.def);
    for (let j = i + 1; j < ents.length; j++) {
      const b = ents[j];
      if (b.dead || b.owner === a.owner) continue;
      const bd = ctx.entityDef(b.kitId, b.def);
      const ar = rectOf(a);
      const br = rectOf(b);
      if (!rectsOverlap(ar.x, ar.y, ar.w, ar.h, br.x, br.y, br.w, br.h)) continue;
      if (ad?.blocksProjectiles && REFLECTABLE.has(b.kind)) { killEntity(ctx, b, 'wall', b.kind === 'arc'); continue; }
      if (bd?.blocksProjectiles && REFLECTABLE.has(a.kind)) { killEntity(ctx, a, 'wall', a.kind === 'arc'); break; }
      if (!REFLECTABLE.has(a.kind) || !REFLECTABLE.has(b.kind)) continue;
      const da = ad?.hit?.damage ?? 0;
      const db = bd?.hit?.damage ?? 0;
      if (Math.abs(da - db) <= 2) {
        killEntity(ctx, a, 'clash', a.kind === 'arc');
        killEntity(ctx, b, 'clash', b.kind === 'arc');
        break;
      } else if (da < db) { killEntity(ctx, a, 'clash', a.kind === 'arc'); break; }
      else killEntity(ctx, b, 'clash', b.kind === 'arc');
    }
  }
  // 3. hits on fighters
  for (const e of ents) {
    if (e.dead) continue;
    const def = ctx.entityDef(e.kitId, e.def);
    if (!def) continue;
    if (e.age < (def.delay ?? 0)) continue;
    if (!def.hit && e.kind !== 'arc') continue;
    const er = rectOf(e);
    for (const v of s.fighters) {
      if (e.dead) break;
      if (v.index === e.owner || !inPlay(v) || isInvuln(ctx, v)) continue;
      if (e.hitLog[v.index] > s.tick) continue;
      const hb = hurtbox(ctx, v);
      if (!rectsOverlap(er.x, er.y, er.w, er.h, hb.x, hb.y, hb.w, hb.h)) continue;
      if (!def.hit) { killEntity(ctx, e, 'hit', true); break; }   // lobbed bombs burst on contact
      e.hitLog[v.index] = def.hit.rehit ? s.tick + def.hit.rehit : NEVER;
      const dir = def.hit.dir === 'position' ? sign(v.x - e.x) : e.vx !== 0 ? sign(e.vx) : e.facing;
      const res = applyHit(ctx, e.owner, v, def.hit, dir, e.x, e.y, '', e.def, 1, {
        hazard: e.kitId === HAZARD_KIT, dmgMul: e.scale,
      });
      if (e.kind === 'trap' && def.trap) {
        ctx.events.push({ type: 'trapTriggered', id: e.id, owner: e.owner, effect: def.trap.effect, victim: v.index, x: e.x, y: e.y });
      }
      if (res === 'counter') { killEntity(ctx, e, 'hit', false); break; }
      if (res === 'shield' && MISSILE.has(e.kind)) { killEntity(ctx, e, 'shield', false); break; }
      switch (e.kind) {
        case 'proj':
          e.pierceLeft--;
          if (e.pierceLeft < 0) killEntity(ctx, e, 'hit', true);
          break;
        case 'arc':
          killEntity(ctx, e, 'hit', true);
          break;
        case 'trap': {
          const eff = def.trap?.effect;
          if (def.trap?.once || eff === 'mine' || eff === 'roller' || eff === 'beacon') killEntity(ctx, e, 'hit', true);
          break;
        }
        default:
          break;
      }
    }
  }
}
