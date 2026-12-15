/**
 * Hit resolution: melee hitboxes vs hurtboxes, shields, armour, counters, grabs, clashes,
 * knockback (GAME_DESIGN 6.3 formula), hit-stun with combo decay, status effects.
 */
import {
  BLOCKSTUN_BASE, BLOCKSTUN_PER_DMG, CHARGE_DAMAGE_MUL, CHARGE_KB_MUL, CHIP_SPECIAL, CLASH_MARGIN, COMBO_DECAY,
  COMBO_DECAY_MIN, COMBO_SCALE_MIN, COMBO_SCALE_STEP, DM_FIXED_PERCENT, HITSTUN_CAP, HITSTUN_FACTOR, JUGGLE_MAX,
  KB_SPEED, METER_DEALT, METER_TAKEN, NORMAL_HITSTUN_MIN, SAME_MOVE_CHAIN, STATUS_CAPS, STRONG_DAMAGE, STRONG_KB_BASE, STUN_CHAIN_MAX,
  SUPER_MAX, TUMBLE_KB,
} from './constants';
import { clamp, type Ctx, hurtbox, inPlay, isInvuln, moveOf, phaseOf, sign, worldBox } from './ctx';
import { endMove, leaveGround, refreshOnHit, releaseGrab, setAct, startMove } from './fighter';
import { canFinish, startFinish } from './finisher';
import { dropItem } from './items';
import { koFighter } from './match';
import { dirOf } from './motion';
import { overlapsSolid, rectGap, rectsOverlap } from './physics';
import type { FighterState, HitboxDef, HitDef, HitLevel, HitStrength, PhaseDef, Rect, StatusDef } from './types';

export const NEVER = 1e9;

export function isStrong(h: HitDef): boolean {
  return h.damage >= STRONG_DAMAGE || h.kbBase >= STRONG_KB_BASE || !!h.breaksShield;
}

/** Knockback magnitude per the design formula. `percent` is the victim's damage after the hit. */
export function knockback(h: HitDef, percent: number, weight: number, kbMul = 1): number {
  const raw = h.fixedKb !== undefined ? h.fixedKb : h.kbBase * kbMul + (h.kbGrowth * percent) / 100;
  return (raw * 200) / (weight + 100);
}

export function hitstunFor(kb: number, combo: number, sameMove: number): number {
  let t = Math.min(HITSTUN_CAP, HITSTUN_FACTOR * kb);
  t *= Math.max(COMBO_DECAY_MIN, 1 - COMBO_DECAY * (combo - 1));
  if (sameMove > SAME_MOVE_CHAIN) t *= 0.25;
  return Math.max(1, Math.round(t));
}

/**
 * Health mode: heavier heroes take less damage, lighter ones more (weight 85 / 100 / 118 takes
 * x1.12 / x1 / x0.86). Without it weight means nothing in Health mode (knockback is fixed) and the
 * fast light heroes won most fights.
 */
export function healthToughness(mode: string, weight: number): number {
  return mode === 'deathmatch' ? 1 + (0.8 * (100 - weight)) / 100 : 1;
}

/** Combo damage scaling: hits 1-2 full, then less per hit (never below COMBO_SCALE_MIN). */
export function comboScale(combo: number): number {
  return Math.max(COMBO_SCALE_MIN, 1 - COMBO_SCALE_STEP * Math.max(0, combo - 2));
}

/** v2 block rule: lows need a crouch block, overheads a standing block, unblockable beats both. */
export function blocks(level: HitLevel | undefined, crouching: boolean): boolean {
  switch (level ?? 'mid') {
    case 'low': return crouching;
    case 'overhead': return !crouching;
    case 'unblockable': return false;
    default: return true;
  }
}

function gainMeter(ctx: Ctx, f: FighterState, amount: number): void {
  if (amount <= 0 || f.eliminated) return;
  const before = f.meter;
  f.meter = Math.min(SUPER_MAX, f.meter + amount * ctx.kits[f.index].mods.meterMul);
  if (before < SUPER_MAX && f.meter >= SUPER_MAX) ctx.events.push({ type: 'meterFull', player: f.index });
}

/** Adds damage (Knockout %) or removes HP (Health). 0 HP is out, or opens the finisher window. */
export function dealDamage(ctx: Ctx, v: FighterState, dmg: number, by: number): void {
  const s = ctx.state;
  if (s.settings.mode === 'deathmatch') v.hp = Math.max(0, Math.round((v.hp - dmg) * 10) / 10);
  else v.damage = Math.min(999, Math.round((v.damage + dmg) * 10) / 10);
  v.stats.damageTaken += dmg;
  // super meter: from damage dealt and taken (never from a super's own hits)
  const a = by >= 0 && by !== v.index ? s.fighters[by] : null;
  const fromSuper = !!a && moveOf(ctx, a)?.kind === 'super';
  if (!fromSuper) {
    gainMeter(ctx, v, dmg * METER_TAKEN);
    if (a) gainMeter(ctx, a, dmg * METER_DEALT);
  }
  if (a) a.stats.damageDealt += dmg;
  if (s.settings.mode === 'deathmatch' && v.hp <= 0 && inPlay(v) && !v.eliminated && v.act !== 'dazed') {
    if (canFinish(ctx, v)) startFinish(ctx, v);
    else koFighter(ctx, v, null);
  }
}

/** A strong overhead (breaksShield) on a block: short stun, no damage. */
export function shieldBreak(ctx: Ctx, v: FighterState): void {
  setAct(v, 'shieldbreak');
  v.shieldStun = 0;
  v.crouching = false;
  if (v.grounded) { v.vy = -4; leaveGround(v); }
  ctx.events.push({ type: 'guardCrush', victim: v.index, x: v.x, y: v.y - 30 });
  ctx.events.push({ type: 'voice', player: v.index, event: 'surprise' });
}

export function applyStatus(ctx: Ctx, v: FighterState, sd: StatusDef): void {
  const t = Math.min(sd.ticks, STATUS_CAPS[sd.kind]);
  const disabling = sd.kind === 'freeze' || sd.kind === 'stun' || sd.kind === 'slip';
  if (disabling) {
    if (v.stunChain >= STUN_CHAIN_MAX) return;
    v.stunChain++;
  }
  v.status[sd.kind] = Math.max(v.status[sd.kind], t);
  ctx.events.push({ type: 'status', player: v.index, kind: sd.kind, ticks: t });
}

function triggerCounter(ctx: Ctx, v: FighterState, a: FighterState | null, c: NonNullable<PhaseDef['counter']>): void {
  if (a) {
    if (c.teleport === 'behind') {
      const st = ctx.kits[v.index].stats;
      const tx = a.x - a.facing * 34;
      if (!overlapsSolid(ctx.state.stage.platforms, tx, a.y, st.width, st.height)) {
        v.x = tx;
        v.y = a.y;
        v.grounded = a.grounded;
        v.groundId = a.groundId;
      }
      v.facing = a.facing;
    } else v.facing = sign(a.x - v.x);
  }
  startMove(ctx, v, c.move);
  ctx.events.push({ type: 'counter', player: v.index, attacker: a ? a.index : -1, move: c.move, x: v.x, y: v.y });
}

export type HitResult = 'hit' | 'armor' | 'shield' | 'counter' | 'bubble';

/**
 * Applies one hit. `attacker` is a fighter index, or -1 for hazards and ownerless blasts.
 * `entity` is the entity def key when a projectile/trap hit ('' for melee).
 */
export function applyHit(ctx: Ctx, attacker: number, v: FighterState, h: HitDef, dir: 1 | -1, srcX: number, srcY: number,
  move: string, entity: string, chargeLevel: number, opts: { hazard?: boolean; dmgMul?: number } = {}): HitResult {
  const s = ctx.state;
  const a = attacker >= 0 ? s.fighters[attacker] : null;
  const melee = entity === '' && !opts.hazard;
  const vp = phaseOf(ctx, v);
  if (vp?.counter && a && !opts.hazard) {
    triggerCounter(ctx, v, a, vp.counter);
    if (melee) a.hitstop = 14;
    return 'counter';
  }
  if (v.bubble) {
    v.bubble = false;
    v.invulnT = Math.max(v.invulnT, 20);
    ctx.events.push({ type: 'bubblePop', player: v.index, x: v.x, y: v.y - 30 });
    return 'bubble';
  }
  if (v.act === 'shield' && blocks(h.level, v.crouching)) {
    if (a) a.moveHit = true;
    if (h.breaksShield) {
      shieldBreak(ctx, v);
      if (a && melee) a.hitstop = 6;
      return 'shield';
    }
    const kind = a && melee ? ctx.kits[a.index].moves[move]?.kind ?? 'special' : 'special';
    const base = (opts.dmgMul ?? 1) * h.damage * healthToughness(s.settings.mode, ctx.kits[v.index].stats.weight);
    let chip = h.chip ?? (kind === 'normal' || kind === 'signature' || kind === 'throw' ? 0 : base * CHIP_SPECIAL);
    // chip never finishes a hero off
    if (s.settings.mode === 'deathmatch') chip = Math.min(chip, Math.max(0, v.hp - 1));
    chip = Math.round(chip * 10) / 10;
    v.shieldStun = Math.round(BLOCKSTUN_BASE + h.damage * BLOCKSTUN_PER_DMG);
    v.lvx = dir * Math.min(5, 1 + h.damage * 0.22);
    if (a && melee) { a.hitstop = 3; v.hitstop = 3; }
    ctx.events.push({ type: 'block', attacker, victim: v.index, x: srcX, y: srcY, chip, crouching: v.crouching });
    if (chip > 0) dealDamage(ctx, v, chip, attacker);
    return 'shield';
  }

  const inStun0 = v.act === 'hitstun' || v.act === 'tumble' || v.act === 'stunned' || v.act === 'grabbed' || v.act === 'shieldbreak';
  const st = ctx.kits[v.index].stats;
  const dmgMul = (opts.dmgMul ?? 1) * CHARGE_DAMAGE_MUL[chargeLevel] * comboScale(inStun0 ? v.comboCount + 1 : 1)
    * healthToughness(s.settings.mode, st.weight);
  const dmg = Math.round(h.damage * dmgMul * 10) / 10;
  if (a) a.moveHit = true;

  const armored = (vp?.armor !== undefined && dmg <= vp.armor) || (v.armorT > 0 && dmg <= v.armorPower);
  if (armored) {
    v.flashT = 4;
    if (a && melee) { a.hitstop = 4; v.hitstop = 4; }
    ctx.events.push({
      type: 'hit', attacker, victim: v.index, x: srcX, y: srcY, damage: dmg, strength: 'light', kb: 0, angle: 0,
      hitstop: 4, move, entity, combo: 1, armored: true,
    });
    dealDamage(ctx, v, dmg, attacker);
    return 'armor';
  }

  // combo bookkeeping (counts every hit landed while the victim cannot act)
  const inStun = inStun0;
  v.comboCount = inStun ? v.comboCount + 1 : 1;
  // juggle limit: airborne hits in one combo
  v.juggle = !v.grounded ? (inStun ? v.juggle + 1 : 1) : inStun ? v.juggle : 0;
  if (v.juggle >= JUGGLE_MAX) v.juggleLock = true;
  v.comboBy = attacker;
  const key = `${attacker}:${move}:${entity}`;
  v.sameMoveCount = inStun && v.sameMoveKey === key ? v.sameMoveCount + 1 : 1;
  v.sameMoveKey = key;
  if (a) {
    a.comboOut = v.comboCount;
    a.comboOutVictim = v.index;
    if (v.comboCount > a.stats.longestCombo) a.stats.longestCombo = v.comboCount;
  }

  const pctAfter = s.settings.mode === 'deathmatch' ? DM_FIXED_PERCENT : Math.min(999, v.damage + dmg);
  const kb = knockback(h, pctAfter, st.weight, CHARGE_KB_MUL[chargeLevel]);
  let hitstun = hitstunFor(kb, v.comboCount, v.sameMoveCount);
  if (a && melee && v.grounded && v.sameMoveCount <= SAME_MOVE_CHAIN) {
    const kind = ctx.kits[a.index].moves[move]?.kind;
    if (kind === 'normal' || kind === 'signature') hitstun = Math.max(hitstun, NORMAL_HITSTUN_MIN);
  }
  let phi = dir > 0 ? -h.angle : 180 + h.angle;
  let speed = kb * KB_SPEED;
  if (v.grounded && Math.sin((phi * Math.PI) / 180) > 0.05) {
    // downward hits on grounded foes pop them up instead of driving them into the floor
    phi = -phi;
    speed *= 0.8;
  }
  const hs = Math.max(1, h.hitstop ?? clamp(Math.round(3 + dmg / 3), 3, 8));

  if (v.act === 'attack') endMove(ctx, v);
  if (v.grabbing >= 0) releaseGrab(ctx, v);
  if (v.grabbedBy >= 0) {
    const g = s.fighters[v.grabbedBy];
    if (g.grabbing === v.index) g.grabbing = -1;
    v.grabbedBy = -1;
  }
  if (v.heldItem >= 0) dropItem(ctx, v);
  setAct(v, 'hitstun');
  v.hitstun = hitstun;
  v.tumbleKb = kb >= TUMBLE_KB;
  v.pend = { speed, angle: phi, hitstun, tumble: kb >= TUMBLE_KB, knockdown: !!h.knockdown };
  v.crouching = false;
  v.hitstop = hs;
  v.flashT = 3;
  v.fastFall = false;
  v.shieldStun = 0;
  v.lastHitBy = attacker;
  v.lastHitTick = s.tick;
  refreshOnHit(ctx, v);
  if (a && melee) a.hitstop = hs;
  if (h.status) applyStatus(ctx, v, h.status);

  const strength: HitStrength = kb >= 75 || dmg >= 14 ? 'heavy' : kb >= 38 || dmg >= 7 ? 'medium' : 'light';
  ctx.events.push({
    type: 'hit', attacker, victim: v.index, x: srcX, y: srcY, damage: dmg, strength, kb: Math.round(kb), angle: Math.round(phi),
    hitstop: hs, move, entity, combo: v.comboCount, armored: false,
  });
  if (strength === 'heavy') ctx.events.push({ type: 'voice', player: v.index, event: 'hurt' });
  dealDamage(ctx, v, dmg, attacker);
  return 'hit';
}

const THROWABLE = new Set(['idle', 'run', 'crouch', 'shield', 'land', 'attack', 'roll']);

function tryGrab(ctx: Ctx, a: FighterState, v: FighterState): boolean {
  if (v.grabbedBy >= 0 || v.grabbing >= 0 || v.act === 'grabbed') return false;
  const m = moveOf(ctx, a);
  if (!m?.onGrab) return false;
  // a plain throw (L1) only takes grounded rivals who are not already in a combo
  if (m.kind === 'throw' && (!v.grounded || !THROWABLE.has(v.act))) return false;
  const inp = ctx.inputs[a.index];
  const back = !!m.onGrabBack && !!inp && [1, 4, 7].includes(dirOf(inp.moveX, inp.moveY, a.facing));
  if (v.act === 'attack') endMove(ctx, v);
  if (v.heldItem >= 0) dropItem(ctx, v);
  setAct(v, 'grabbed');
  v.pend = null;
  v.crouching = false;
  startMove(ctx, a, back ? m.onGrabBack! : m.onGrab);
  // link after startMove, which drops any previous hold
  v.grabbedBy = a.index;
  a.grabbing = v.index;
  a.moveHit = true;
  ctx.events.push({ type: 'grab', attacker: a.index, victim: v.index, x: v.x, y: v.y - 30 });
  return true;
}

interface Cand { a: FighterState; v: FighterState; box: HitboxDef; rect: Rect }

/** Melee hitboxes this tick. Entities and hazards resolve in their own modules. */
export function resolveMelee(ctx: Ctx): void {
  const s = ctx.state;
  const fs = s.fighters;
  const cands: Cand[] = [];
  const live: { f: FighterState; rects: { rect: Rect; box: HitboxDef }[] }[] = [];
  for (const a of fs) {
    if (!inPlay(a) || a.hbPhase < 0 || a.act !== 'attack') continue;
    const m = moveOf(ctx, a);
    const p = m?.phases[a.hbPhase];
    if (!p?.hitboxes) continue;
    const rects: { rect: Rect; box: HitboxDef }[] = [];
    for (const box of p.hitboxes) {
      if (a.hbTick < (box.from ?? 0) || a.hbTick >= (box.to ?? p.ticks)) continue;
      const rect = worldBox(a, box);
      rects.push({ rect, box });
      const strong = isStrong(box.hit);
      for (const v of fs) {
        if (v === a || !inPlay(v) || isInvuln(ctx, v)) continue;
        if (a.hitLog[v.index] > s.tick) continue;
        if (v.grabbedBy === a.index) continue;
        const hb = hurtbox(ctx, v);
        if (rectsOverlap(rect.x, rect.y, rect.w, rect.h, hb.x, hb.y, hb.w, hb.h)) {
          if (!cands.some((c) => c.a === a && c.v === v)) cands.push({ a, v, box, rect });
        } else if (strong) {
          const gap = rectGap(rect.x, rect.y, rect.w, rect.h, hb.x, hb.y, hb.w, hb.h);
          if (gap < a.nearMissGap) { a.nearMissGap = gap; a.nearMissWho = v.index; }
        }
      }
    }
    live.push({ f: a, rects });
  }
  // clashes: two fighters trading with overlapping, similar hitboxes cancel out
  for (let i = 0; i < cands.length; i++) {
    const c = cands[i];
    const back = cands.find((d) => d.a === c.v && d.v === c.a);
    if (!back || c.box.grab || back.box.grab) continue;
    if (Math.abs(c.box.hit.damage - back.box.hit.damage) > CLASH_MARGIN) continue;
    if (!rectsOverlap(c.rect.x, c.rect.y, c.rect.w, c.rect.h, back.rect.x, back.rect.y, back.rect.w, back.rect.h)) continue;
    c.a.hitLog[c.v.index] = NEVER;
    c.v.hitLog[c.a.index] = NEVER;
    c.a.hitstop = 6;
    c.v.hitstop = 6;
    c.a.lvx = -c.a.facing * 3;
    c.v.lvx = -c.v.facing * 3;
    ctx.events.push({ type: 'clash', a: c.a.index, b: c.v.index, x: (c.a.x + c.v.x) / 2, y: (c.a.y + c.v.y) / 2 - 30 });
  }
  for (const c of cands) {
    const { a, v, box, rect } = c;
    if (a.hitLog[v.index] > s.tick || !inPlay(v) || isInvuln(ctx, v)) continue;
    a.hitLog[v.index] = box.hit.rehit ? s.tick + box.hit.rehit : NEVER;
    if (box.grab) { tryGrab(ctx, a, v); continue; }
    const dir = box.hit.dir === 'position' ? sign(v.x - (rect.x + rect.w / 2)) : a.facing;
    const hx = Math.max(rect.x, Math.min(v.x, rect.x + rect.w));
    const hy = rect.y + rect.h / 2;
    applyHit(ctx, a.index, v, box.hit, dir, hx, hy, a.moveId, '', a.chargeLevel);
  }
}


