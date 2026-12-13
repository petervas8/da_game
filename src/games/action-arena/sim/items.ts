/**
 * Items dropped by the studio crane (GAME_DESIGN 6.4): Burger, Prop Bomb, Energy Drink, Bubble.
 * Burger / Drink / Bubble are used on touch. The bomb is picked up with X and thrown with X.
 */
import type { InputFrame } from '@/core/contracts';
import {
  BOMB_FUSE, BURGER_HEAL, CRANE_SPEED, DRINK_TICKS, ITEM_FIRST, ITEM_INTERVAL, ITEM_LIFE, ITEM_MAX, ITEM_SIZE,
} from './constants';
import { type Ctx, hurtbox, inPlay } from './ctx';
import { ITEM_KIT, spawnAt } from './entities';
import { moveBody, rectsOverlap } from './physics';
import { ITEM_KINDS, type CraneState, type EntityDef, type FighterState, type ItemState } from './types';

/** Entities owned by no kit (bomb blast). */
export const ITEM_ENTITIES: Record<string, EntityDef> = {
  bomb_blast: {
    kind: 'blast', sprite: 'arena_fx_explosion', w: 84, h: 76, offset: { x: 0, y: 0 }, life: 8, ground: 'pass',
    reflectable: false, hit: { damage: 16, kbBase: 48, kbGrowth: 70, angle: 55, dir: 'position', hitstop: 7 },
  },
};

export function createCrane(ctx: { state: { settings: { items: string } } }): CraneState {
  const items = ctx.state.settings.items;
  return {
    active: false, x: -60, targetX: 480, y: 0, kind: 'burger',
    nextT: items === 'low' || items === 'high' ? ITEM_FIRST[items] : -1,
  };
}

const canTouch = (f: FighterState): boolean =>
  inPlay(f) && f.act !== 'respawn' && f.act !== 'hitstun' && f.act !== 'grabbed' && f.act !== 'knockdown' && f.act !== 'stunned';

function itemRect(it: ItemState) {
  return { x: it.x - ITEM_SIZE / 2, y: it.y - ITEM_SIZE / 2, w: ITEM_SIZE, h: ITEM_SIZE };
}

function explodeBomb(ctx: Ctx, it: ItemState): void {
  if (it.dead) return;
  it.dead = true;
  if (it.heldBy >= 0) {
    const f = ctx.state.fighters[it.heldBy];
    if (f.heldItem === it.id) f.heldItem = -1;
  }
  ctx.events.push({ type: 'itemExplode', id: it.id, x: it.x, y: it.y });
  // a thrown bomb belongs to the thrower (KO credit); one that goes off in hand hurts everyone
  spawnAt(ctx, ITEM_KIT, 'bomb_blast', it.thrownBy >= 0 ? it.thrownBy : -1, it.x, it.y, 1);
}

/** Drop the held item (on being hit). */
export function dropItem(ctx: Ctx, f: FighterState): void {
  const it = ctx.state.items.find((i) => i.id === f.heldItem);
  f.heldItem = -1;
  if (!it) return;
  it.heldBy = -1;
  it.vx = -f.facing * 1.5;
  it.vy = -4;
  it.grounded = false;
}

/** X with an item: throw the held bomb, or pick one up. Returns true if X was used. */
export function itemAction(ctx: Ctx, f: FighterState, inp: InputFrame): boolean {
  const s = ctx.state;
  if (f.heldItem >= 0) {
    const it = s.items.find((i) => i.id === f.heldItem);
    f.heldItem = -1;
    if (!it) return false;
    it.heldBy = -1;
    it.thrownBy = f.index;
    it.grounded = false;
    const up = inp.moveY < -0.5;
    const down = inp.moveY > 0.5;
    it.vx = up ? f.facing * 2 : down ? f.facing * 1 : f.facing * 8;
    it.vy = up ? -11 : down ? 4 : -3.5;
    it.age = 0;
    ctx.events.push({ type: 'itemThrow', id: it.id, player: f.index });
    ctx.events.push({ type: 'voice', player: f.index, event: 'attack' });
    return true;
  }
  const hb = hurtbox(ctx, f);
  for (const it of s.items) {
    if (it.dead || it.kind !== 'bomb' || it.heldBy >= 0 || it.thrownBy >= 0) continue;
    const r = itemRect(it);
    if (!rectsOverlap(hb.x - 6, hb.y, hb.w + 12, hb.h, r.x, r.y, r.w, r.h)) continue;
    it.heldBy = f.index;
    if (it.fuse < 0) it.fuse = BOMB_FUSE;
    f.heldItem = it.id;
    ctx.events.push({ type: 'itemPickup', id: it.id, kind: it.kind, player: f.index });
    return true;
  }
  return false;
}

function useItem(ctx: Ctx, f: FighterState, it: ItemState): void {
  it.dead = true;
  switch (it.kind) {
    case 'burger':
      if (ctx.state.settings.mode === 'deathmatch') f.hp = Math.min(f.maxHp, f.hp + BURGER_HEAL);
      else f.damage = Math.max(0, f.damage - BURGER_HEAL);
      break;
    case 'drink':
      f.drinkT = DRINK_TICKS;
      break;
    case 'bubble':
      f.bubble = true;
      break;
    default:
      break;
  }
  ctx.events.push({ type: 'itemPickup', id: it.id, kind: it.kind, player: f.index });
  ctx.events.push({ type: 'voice', player: f.index, event: 'pickup' });
}

export function stepItems(ctx: Ctx): void {
  const s = ctx.state;
  const zone = ctx.arena.itemZone;
  const items = s.settings.items;
  const c = s.crane;
  // crane
  if (items === 'low' || items === 'high') {
    if (!c.active) {
      if (c.nextT > 0) c.nextT--;
      if (c.nextT === 0 && s.items.filter((i) => !i.dead).length < ITEM_MAX[items]) {
        c.active = true;
        c.kind = ctx.rng.pick(ITEM_KINDS);
        c.x = ctx.rng.chance(0.5) ? -40 : 1000;
        c.targetX = Math.round(ctx.rng.range(zone.minX, zone.maxX));
        c.y = zone.y;
        ctx.events.push({ type: 'craneStart', kind: c.kind, x: c.x, targetX: c.targetX });
      } else if (c.nextT === 0) {
        c.nextT = 60;
      }
    } else {
      const d = c.targetX - c.x;
      c.x += Math.sign(d) * Math.min(Math.abs(d), CRANE_SPEED);
      if (Math.abs(c.targetX - c.x) < 0.5) {
        const it: ItemState = {
          id: s.nextId++, kind: c.kind, x: c.x, y: c.y + 30, vx: 0, vy: 0, grounded: false, age: 0,
          heldBy: -1, thrownBy: -1, fuse: -1, dead: false,
        };
        s.items.push(it);
        ctx.events.push({ type: 'itemSpawn', id: it.id, kind: it.kind, x: it.x, y: it.y });
        c.active = false;
        const [lo, hi] = ITEM_INTERVAL[items];
        c.nextT = ctx.rng.intRange(lo, hi);
      }
    }
  }
  // items
  const plats = s.stage.platforms;
  for (const it of s.items) {
    if (it.dead) continue;
    it.age++;
    if (it.fuse > 0) {
      it.fuse--;
      if (it.fuse === 0) { explodeBomb(ctx, it); continue; }
    }
    if (it.heldBy >= 0) {
      const f = s.fighters[it.heldBy];
      if (!inPlay(f) || f.heldItem !== it.id) { it.heldBy = -1; if (f.heldItem === it.id) f.heldItem = -1; }
      else { it.x = f.x + f.facing * 14; it.y = f.y - 44; continue; }
    }
    if (!it.grounded) it.vy = Math.min(it.vy + 0.5, 9);
    const res = moveBody(plats, it.x, it.y + ITEM_SIZE / 2, ITEM_SIZE, ITEM_SIZE, it.vx, it.grounded ? 1 : it.vy, { ignoreThin: false, ledgePop: 0 });
    it.x = res.x;
    it.y = res.y - ITEM_SIZE / 2;
    if (res.floor >= 0) {
      if (it.thrownBy >= 0 && it.kind === 'bomb') { explodeBomb(ctx, it); continue; }
      it.grounded = true; it.vy = 0; it.vx *= 0.5;
    } else it.grounded = false;
    if (res.wall !== 0) {
      if (it.thrownBy >= 0 && it.kind === 'bomb') { explodeBomb(ctx, it); continue; }
      it.vx = 0;
    }
    const r = itemRect(it);
    for (const f of s.fighters) {
      if (it.dead || !canTouch(f)) continue;
      const hb = hurtbox(ctx, f);
      if (!rectsOverlap(hb.x, hb.y, hb.w, hb.h, r.x, r.y, r.w, r.h)) continue;
      if (it.kind === 'bomb') {
        if (it.thrownBy >= 0 && f.index !== it.thrownBy) {
          f.lastHitBy = it.thrownBy;
          f.lastHitTick = s.tick;
          explodeBomb(ctx, it);
        }
      } else useItem(ctx, f, it);
    }
    if (it.dead) continue;
    const b = s.stage.blast;
    if (it.y > b.y + b.h || it.x < b.x || it.x > b.x + b.w) { it.dead = true; ctx.events.push({ type: 'itemExpire', id: it.id }); continue; }
    if (it.heldBy < 0 && it.thrownBy < 0 && it.age >= ITEM_LIFE) { it.dead = true; ctx.events.push({ type: 'itemExpire', id: it.id }); }
  }
  if (s.items.some((i) => i.dead)) s.items = s.items.filter((i) => !i.dead);
}
