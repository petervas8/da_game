/**
 * Fighter state machine: input -> act -> movement. Move phases (startup / active / recovery) are
 * driven by kit data; this file knows no hero by name.
 */
import { neutralInput, type InputFrame } from '@/core/contracts';
import {
  AIR_DODGE_LAND_LAG, AIR_DODGE_SPEED, AIR_DODGE_TICKS, BACK_WALK, BURN_INTERVAL, BURN_DAMAGE, BUTTON_BUFFER,
  CHARGE_LEVEL2, CHARGE_LEVEL3, COYOTE_TICKS, DI_MAX_DEG, DODGE_BUFFER, DOUBLE_TAP, DRINK_JUMP, DRINK_SPEED,
  DROP_TICKS, FACE_DEADZONE, GETUP_TICKS, GUARD_CRUSH_TICKS, JUMP_BUFFER, KB_DECAY, KNOCKDOWN_MAX, KNOCKDOWN_MIN,
  LAND_LAG, NEAR_MISS_PX, REGEN_CAP, REGEN_DELAY, RESPAWN_HOVER_MAX, RESPAWN_INVULN, ROLL_COOLDOWN, ROLL_DIST,
  ROLL_TICKS, SHIELD_MAX, SHORT_HOP_CUT, SLOW_MUL, STICK_DIR, SUPER_FREEZE, SUPER_MAX, THROW_BREAK_PUSH,
} from './constants';
import { applyHit, dealDamage } from './combat';
import { clamp, type Ctx, moveOf, phaseOf, sign } from './ctx';
import { spawnEntity } from './entities';
import { finisherInput } from './finisher';
import { itemAction } from './items';
import { buttonMatches, detectMotion, dirOf, easyDir, pushDir } from './motion';
import { clearSpotX, findSupport, moveBody, overlapsSolid } from './physics';
import {
  STATUS_KINDS, type ArenaSettings, type AttackButton, type FighterAct, type FighterState, type KitDef, type NormalSlot,
  type PhaseDef, type SpecialDef, type StatusKind, type Vec,
} from './types';

const NEUTRAL = neutralInput();

export function createFighter(index: number, kit: KitDef, spawn: Vec, s: ArenaSettings, facing: 1 | -1, players: number): FighterState {
  const status = {} as Record<StatusKind, number>;
  for (const k of STATUS_KINDS) status[k] = 0;
  return {
    index, kitId: kit.id, x: spawn.x, y: spawn.y, vx: 0, vy: 0, lvx: 0, lvy: 0, facing,
    grounded: false, groundId: -1, act: 'entrance', actT: 0, anim: 'idle', animFrame: 0,
    moveId: '', phaseIdx: 0, phaseT: 0, moveT: 0, chargeT: 0, chargeLevel: 1, hbPhase: -1, hbTick: 0,
    hitLog: new Array(players).fill(0), moveHit: false,
    jumpsLeft: kit.stats.airJumps + kit.mods.extraAirJumps, airDodgeUsed: false, recUsed: false, airOnceUsed: [], coyote: 0, fastFall: false,
    dropT: 0, downHeldT: 0, landLag: 0, prevMoveX: 0,
    jumpBuf: 0, atkBuf: 0, spcBuf: 0, dodgeBuf: 0, xHeldT: 0, xHoldUsed: true,
    damage: 0, hp: s.health, maxHp: s.health, lives: s.mode === 'knockout' ? s.lives : 1,
    shieldHp: SHIELD_MAX, shieldStun: 0, hitstun: 0, hitstop: 0, pend: null, tumbleKb: false,
    invulnT: 0, blink: false, armorT: 0, armorPower: 0, bubble: false, drinkT: 0, flashT: 0,
    status, burnAcc: 0, stunChain: 0, cooldowns: {}, comboCount: 0, comboBy: -1, sameMoveKey: '', sameMoveCount: 0,
    lastHitBy: -1, lastHitTick: -9999, grabbedBy: -1, grabbing: -1, heldItem: -1, respawnT: 0,
    eliminated: false, outOrder: 0,
    stats: { kos: 0, falls: 0, damageDealt: 0, damageTaken: 0, longestCombo: 0, selfDestructs: 0 },
    comboOut: 0, comboOutVictim: -1, nearMissGap: 1e9, nearMissWho: -1, shortHopOk: false, moveAir: false,
    tetherX: NaN, tetherY: NaN, rollCd: 0, outTick: -1, standing: 0,
    pose: '', crouching: false, dirHist: [], upPrev: false, downPrev: false, downTapT: 0, btnBuf: '', btnBufT: 0,
    throwBuf: 0, weaponBuf: 0, weaponEasy: '', superBuf: 0, strIdx: -1, strStep: -1, meter: 0, ammo: maxAmmo(kit), ammoT: 0,
    juggle: 0, juggleLock: false, wallSide: 0, wallT: 0, lastString: '', grabT: 0,
  };
}

export function setAct(f: FighterState, act: FighterAct): void {
  f.act = act;
  f.actT = 0;
}

export function leaveGround(f: FighterState): void {
  f.grounded = false;
  f.groundId = -1;
}

const FREE_ACTS = new Set<FighterAct>(['idle', 'run', 'land', 'air', 'attack', 'shield', 'tumble', 'crouch']);
const ACTIONABLE = new Set<FighterAct>(['idle', 'run', 'air', 'crouch']);

function approach(v: number, target: number, step: number): number {
  return v < target ? Math.min(target, v + step) : Math.max(target, v - step);
}

function speedMul(f: FighterState): number {
  let m = 1;
  if (f.drinkT > 0) m *= DRINK_SPEED;
  if (f.status.slow > 0) m *= SLOW_MUL;
  return m;
}

// ---------------------------------------------------------------------------
// Moves
// ---------------------------------------------------------------------------

export function startMove(ctx: Ctx, f: FighterState, id: string): void {
  const m = ctx.kits[f.index].moves[id];
  if (!m) return;
  if (f.grabbing >= 0) releaseGrab(ctx, f);
  setAct(f, 'attack');
  f.moveId = id;
  f.phaseIdx = 0;
  f.phaseT = 0;
  f.moveT = 0;
  f.chargeT = 0;
  f.chargeLevel = 1;
  f.hitLog.fill(0);
  f.moveHit = false;
  f.moveAir = !f.grounded;
  f.nearMissGap = 1e9;
  f.nearMissWho = -1;
  f.tetherX = NaN;
  f.tetherY = NaN;
  f.fastFall = false;
  if (m.cooldown) f.cooldowns[id] = m.cooldown;
  if (m.airOnce && !f.grounded) f.airOnceUsed.push(id);
  if (m.recovery) f.recUsed = true;
  f.crouching = false;
  f.grabT = 0;
  const kind = m.kind ?? 'special';
  if (kind === 'special' || kind === 'weapon' || kind === 'super' || kind === 'recovery' || kind === 'throw') {
    ctx.events.push({ type: 'move', player: f.index, move: id, name: m.name, slot: kind, x: f.x, y: f.y });
  }
  if (kind !== 'normal') f.strIdx = -1;
  enterPhase(ctx, f);
}

function enterPhase(ctx: Ctx, f: FighterState): void {
  const p = phaseOf(ctx, f);
  if (!p) return;
  if (p.resetHits) f.hitLog.fill(0);
  if (p.turn) f.facing = (-f.facing) as 1 | -1;
  if (p.vel && (p.vel.mode ?? 'set') === 'set') {
    if (p.vel.x !== undefined) f.vx = p.vel.x * f.facing;
    if (p.vel.y !== undefined) {
      f.vy = p.vel.y;
      if (p.vel.y < 0) leaveGround(f);
    }
  }
  if (p.teleport) teleport(ctx, f, p.teleport);
  if (p.buff) {
    f.armorT = p.buff.ticks;
    f.armorPower = p.buff.power;
  }
  if (p.release && f.grabbing >= 0) {
    const v = ctx.state.fighters[f.grabbing];
    f.grabbing = -1;
    v.grabbedBy = -1;
    setAct(v, 'air');
    leaveGround(v);
    applyHit(ctx, f.index, v, p.release, f.facing, f.x, f.y - 30, f.moveId, '', 1);
  }
  if (p.tether) findTether(ctx, f, p.tether.range);
  if (p.cue) {
    const c = p.cue;
    if (c.sfx || c.fx || c.cue) ctx.events.push({ type: 'cue', player: f.index, x: f.x, y: f.y, sfx: c.sfx ?? '', fx: c.fx ?? '', cue: c.cue ?? '' });
    if (c.voice) ctx.events.push({ type: 'voice', player: f.index, event: c.voice });
  }
}

export function endMove(ctx: Ctx, f: FighterState, nextAct?: FighterAct): void {
  if (f.grabbing >= 0) releaseGrab(ctx, f);
  if (f.nearMissWho >= 0 && !f.moveHit && f.nearMissGap <= NEAR_MISS_PX) {
    ctx.events.push({ type: 'nearMiss', attacker: f.index, victim: f.nearMissWho });
    ctx.events.push({ type: 'voice', player: f.nearMissWho, event: 'nearmiss' });
  }
  f.nearMissWho = -1;
  f.moveId = '';
  f.hbPhase = -1;
  setAct(f, nextAct ?? (f.grounded ? 'idle' : 'air'));
}

export function releaseGrab(ctx: Ctx, f: FighterState): void {
  const v = ctx.state.fighters[f.grabbing];
  f.grabbing = -1;
  if (v && v.grabbedBy === f.index) {
    v.grabbedBy = -1;
    if (v.act === 'grabbed') {
      setAct(v, 'air');
      leaveGround(v);
    }
  }
}

function teleport(ctx: Ctx, f: FighterState, t: NonNullable<PhaseDef['teleport']>): void {
  const st = ctx.kits[f.index].stats;
  let tx = f.x + t.x * f.facing;
  let ty = f.y + t.y;
  if (t.behindTarget) {
    let best = -1;
    let bd = t.behindTarget;
    for (const o of ctx.state.fighters) {
      if (o.index === f.index || o.act === 'out' || o.act === 'ko' || o.act === 'respawn') continue;
      const d = Math.hypot(o.x - f.x, o.y - f.y);
      if (d < bd) { bd = d; best = o.index; }
    }
    if (best >= 0) {
      const o = ctx.state.fighters[best];
      tx = o.x - o.facing * 34;
      ty = o.y;
      f.facing = o.facing;
    }
  }
  const b = ctx.state.stage.blast;
  tx = clamp(tx, b.x + 60, b.x + b.w - 60);
  ty = clamp(ty, b.y + 80, b.y + b.h - 60);
  // walk back toward the start until the spot is free
  const plats = ctx.state.stage.platforms;
  const sx = f.x;
  const sy = f.y;
  for (let i = 0; i <= 16 && overlapsSolid(plats, tx, ty, st.width, st.height); i++) {
    tx += (sx - tx) / (16 - i + 1);
    ty += (sy - ty) / (16 - i + 1);
  }
  if (overlapsSolid(plats, tx, ty, st.width, st.height)) return;
  f.x = tx;
  f.y = ty;
  f.vx = 0;
  f.vy = 0;
  const sup = findSupport(plats, tx, ty, st.width, false);
  if (sup >= 0) { f.grounded = true; f.groundId = sup; } else leaveGround(f);
}

function findTether(ctx: Ctx, f: FighterState, range: number): void {
  let best = range;
  const st = ctx.kits[f.index].stats;
  for (const p of ctx.state.stage.platforms) {
    if (!p.active) continue;
    for (const side of [-1, 1] as const) {
      const cx = side < 0 ? p.x : p.x + p.w;
      const cy = p.y;
      if (cy > f.y + 30 || cy < f.y - range) continue;
      // only ledges we are outside of (beside or below the edge)
      if (side < 0 && f.x > cx + st.width / 2) continue;
      if (side > 0 && f.x < cx - st.width / 2) continue;
      const d = Math.hypot(cx - f.x, cy - f.y);
      if (d < best) {
        best = d;
        f.tetherX = cx - side * (st.width / 2 + 2);
        f.tetherY = cy;
      }
    }
  }
}

// ---------------------------------------------------------------------------
// v2 controls: four attack buttons, motions, strings, block, throw, weapon, super
// ---------------------------------------------------------------------------

/** Attack button pressed this tick ('' when none). Heavy buttons win a same-tick press. */
function pressedButton(inp: InputFrame): AttackButton | '' {
  if (inp.pressed.y) return 'hp';
  if (inp.pressed.b) return 'hk';
  if (inp.pressed.x) return 'lp';
  if (inp.pressed.a) return 'lk';
  return '';
}

export const blockHeld = (inp: InputFrame): boolean => inp.held.r2;

/** Total air jumps for this fighter (kit stat plus ability). */
export function airJumpsOf(ctx: Ctx, f: FighterState): number {
  const k = ctx.kits[f.index];
  return k.stats.airJumps + k.mods.extraAirJumps;
}

export function maxAmmo(kit: KitDef): number {
  return Math.max(1, Math.round(kit.weapon.ammo * kit.mods.ammoMul));
}

function canUse(ctx: Ctx, f: FighterState, id: string): boolean {
  const m = ctx.kits[f.index].moves[id];
  if (!m) return false;
  if ((f.cooldowns[id] ?? 0) > 0) return false;
  if (m.recovery && f.recUsed) return false;
  if (m.airOnce && !f.grounded && f.airOnceUsed.includes(id)) return false;
  return true;
}

/** Super: L2 with a full meter. Freeze-frame for everyone, then the hero's big move. */
function trySuper(ctx: Ctx, f: FighterState): boolean {
  if (f.superBuf <= 0 || f.meter < SUPER_MAX || f.status.silence > 0) return false;
  const kit = ctx.kits[f.index];
  f.superBuf = 0;
  if (!ctx.state.rules.meterFull[f.index]) f.meter = 0;
  f.btnBuf = '';
  f.btnBufT = 0;
  startMove(ctx, f, kit.superMove.move);
  ctx.state.freezeT = SUPER_FREEZE;
  ctx.state.freezeBy = f.index;
  ctx.events.push({ type: 'super', player: f.index, name: kit.superMove.name, x: f.x, y: f.y, ticks: SUPER_FREEZE });
  ctx.events.push({ type: 'voice', player: f.index, event: 'battlecry' });
  return true;
}

/** A special by motion + button, or by Easy specials (direction + R1). */
function trySpecialV2(ctx: Ctx, f: FighterState, btn: AttackButton | '', easy: 'f' | 'b' | 'd' | ''): boolean {
  if (f.status.silence > 0) return false;
  const kit = ctx.kits[f.index];
  let pick: SpecialDef | undefined;
  if (easy) pick = kit.specials.find((sp) => sp.easy === easy);
  else if (btn) {
    const motion = detectMotion(f.dirHist, kit.specials.map((sp) => sp.motion));
    if (motion) pick = kit.specials.find((sp) => sp.motion === motion && buttonMatches(sp.button, btn));
  }
  if (!pick || !canUse(ctx, f, pick.move)) return false;
  f.btnBuf = '';
  f.btnBufT = 0;
  f.weaponBuf = 0;
  f.strIdx = -1;
  ctx.events.push({ type: 'voice', player: f.index, event: 'special' });
  startMove(ctx, f, pick.move);
  return true;
}

function fireWeapon(ctx: Ctx, f: FighterState): boolean {
  const kit = ctx.kits[f.index];
  f.weaponBuf = 0;
  if (!canUse(ctx, f, kit.weapon.move)) return false;
  if (f.ammo < 1 && !ctx.state.rules.infiniteAmmo[f.index]) {
    ctx.events.push({ type: 'weaponEmpty', player: f.index });
    return false;
  }
  if (!ctx.state.rules.infiniteAmmo[f.index]) f.ammo--;
  startMove(ctx, f, kit.weapon.move);
  return true;
}

/** The normal for a button in the current stance: air, crouching, forward / back or standing. */
function normalFor(f: FighterState, btn: AttackButton, dir: number): NormalSlot {
  if (!f.grounded) return `j_${btn}` as NormalSlot;
  if (dir <= 3) return `cr_${btn}` as NormalSlot;
  if (btn === 'hp' && (dir === 6 || dir === 9)) return 'f_hp';
  if (btn === 'hk' && (dir === 4 || dir === 7)) return 'b_hk';
  return btn;
}

function startNormal(ctx: Ctx, f: FighterState, btn: AttackButton, dir: number): void {
  const kit = ctx.kits[f.index];
  const slot = normalFor(f, btn, dir);
  f.btnBuf = '';
  f.btnBufT = 0;
  startMove(ctx, f, kit.normals[slot]);
  // a standing normal may open a combo string
  f.strIdx = slot === btn ? kit.strings.findIndex((st) => st.steps[0].button === btn) : -1;
  f.strStep = f.strIdx >= 0 ? 0 : -1;
  if (slot === 'f_hp') ctx.events.push({ type: 'move', player: f.index, move: kit.normals[slot], name: kit.moves[kit.normals[slot]].name, slot: 'signature', x: f.x, y: f.y });
}

/** Next step of the combo string in progress for `btn`, or false. */
function tryString(ctx: Ctx, f: FighterState, btn: AttackButton): boolean {
  if (f.strIdx < 0) return false;
  const kit = ctx.kits[f.index];
  const cur = kit.strings[f.strIdx];
  const next = f.strStep + 1;
  // any string that shares the buttons pressed so far and continues with `btn`
  const k = kit.strings.findIndex((st) => st.steps.length > next && st.steps[next].button === btn
    && st.steps.slice(0, next).every((s2, i) => s2.button === cur.steps[i].button));
  if (k < 0) return false;
  const st = kit.strings[k];
  f.btnBuf = '';
  f.btnBufT = 0;
  startMove(ctx, f, st.steps[next].move);
  f.strIdx = k;
  f.strStep = next;
  if (next === st.steps.length - 1) {
    f.lastString = st.name;
    ctx.events.push({ type: 'string', player: f.index, name: st.name, step: next });
  }
  return true;
}

/** Throw (L1): items first (pick up / throw a held item), then a grab. */
function tryThrow(ctx: Ctx, f: FighterState, inp: InputFrame): boolean {
  if (f.throwBuf <= 0) return false;
  f.throwBuf = 0;
  if (itemAction(ctx, f, inp)) return true;
  if (!f.grounded) return false;
  startMove(ctx, f, ctx.kits[f.index].throwMove);
  return true;
}

/** Everything a free fighter can start with a button. Order: super, throw, R1, attack buttons. */
function buttonActions(ctx: Ctx, f: FighterState, inp: InputFrame, dir: number): boolean {
  if (trySuper(ctx, f)) return true;
  if (tryThrow(ctx, f, inp)) return true;
  if (f.weaponBuf > 0) {
    const easy = ctx.state.settings.easySpecials ? f.weaponEasy : '';
    if (easy) {
      f.weaponBuf = 0;
      if (trySpecialV2(ctx, f, '', easy)) return true;
    } else if (fireWeapon(ctx, f)) return true;
  }
  if (f.btnBufT > 0 && f.btnBuf) {
    const btn = f.btnBuf;
    if (trySpecialV2(ctx, f, btn, '')) return true;
    startNormal(ctx, f, btn, dir);
    return true;
  }
  return false;
}

/** Cancels out of a normal: string steps any time in the window, specials and supers on contact. */
function tryCancel(ctx: Ctx, f: FighterState, dir: number): boolean {
  const m = moveOf(ctx, f);
  if (!m?.cancel || f.moveT < m.cancel.from || f.moveT >= m.cancel.to) return false;
  if (f.moveHit && trySuper(ctx, f)) return true;
  if (f.moveHit && f.weaponBuf > 0 && ctx.state.settings.easySpecials && f.weaponEasy) {
    if (trySpecialV2(ctx, f, '', f.weaponEasy)) return true;
  }
  if (f.btnBufT > 0 && f.btnBuf) {
    const btn = f.btnBuf;
    if (f.moveHit && trySpecialV2(ctx, f, btn, '')) return true;
    if (tryString(ctx, f, btn)) return true;
  }
  return false;
}

/** Ground fighters face the nearest rival (Mortal Kombat style): walking away is a back walk. */
function faceNearest(ctx: Ctx, f: FighterState): void {
  let best = -1;
  let bd = Infinity;
  for (const o of ctx.state.fighters) {
    if (o.index === f.index || o.eliminated || o.act === 'out' || o.act === 'ko' || o.act === 'respawn') continue;
    const d = Math.abs(o.x - f.x) + Math.abs(o.y - f.y) * 0.5;
    if (d < bd) { bd = d; best = o.index; }
  }
  if (best < 0) return;
  const dx = ctx.state.fighters[best].x - f.x;
  if (Math.abs(dx) >= FACE_DEADZONE) f.facing = sign(dx);
}

function jump(ctx: Ctx, f: FighterState, inp: InputFrame, air: boolean): void {
  const st = ctx.kits[f.index].stats;
  const mul = f.drinkT > 0 ? DRINK_JUMP : 1;
  if (air) {
    f.jumpsLeft--;
    f.vy = -st.doubleJumpVel * mul;
    if (Math.abs(inp.moveX) > 0.2) f.vx = inp.moveX * st.airSpeed * speedMul(f);
    f.shortHopOk = false;
    ctx.events.push({ type: 'motion', player: f.index, kind: 'doubleJump', x: f.x, y: f.y });
  } else {
    f.vy = -st.jumpVel * mul;
    if (Math.abs(inp.moveX) > 0.2) f.vx = inp.moveX * st.runSpeed * speedMul(f);
    f.shortHopOk = true;
    f.coyote = 0;
    ctx.events.push({ type: 'motion', player: f.index, kind: 'jump', x: f.x, y: f.y });
  }
  f.jumpBuf = 0;
  f.fastFall = false;
  f.crouching = false;
  leaveGround(f);
  setAct(f, 'air');
}

function wallJump(ctx: Ctx, f: FighterState): void {
  const st = ctx.kits[f.index].stats;
  f.vy = -st.doubleJumpVel;
  f.vx = -f.wallSide * st.airSpeed * 1.3;
  f.facing = (-f.wallSide) as 1 | -1;
  f.wallT = 0;
  f.jumpBuf = 0;
  f.fastFall = false;
  f.shortHopOk = false;
  setAct(f, 'air');
  ctx.events.push({ type: 'motion', player: f.index, kind: 'doubleJump', x: f.x, y: f.y });
}

function startAirDodge(ctx: Ctx, f: FighterState, inp: InputFrame): void {
  setAct(f, 'airdodge');
  f.airDodgeUsed = true;
  f.dodgeBuf = 0;
  f.fastFall = false;
  const mag = Math.hypot(inp.moveX, inp.moveY);
  if (mag > 0.3) {
    const sp = AIR_DODGE_SPEED * ctx.kits[f.index].mods.airDashMul;
    f.vx = (inp.moveX / mag) * sp;
    f.vy = (inp.moveY / mag) * sp;
  } else {
    f.vx *= 0.3;
    f.vy = 0;
  }
  ctx.events.push({ type: 'motion', player: f.index, kind: 'airDodge', x: f.x, y: f.y });
}

function startRoll(ctx: Ctx, f: FighterState, dir: 1 | -1): void {
  setAct(f, 'roll');
  f.dodgeBuf = 0;
  f.crouching = false;
  f.vx = (dir * ROLL_DIST) / (ROLL_TICKS - 6);
  ctx.events.push({ type: 'motion', player: f.index, kind: 'roll', x: f.x, y: f.y });
}

export function knockdown(ctx: Ctx, f: FighterState, startAt = 0): void {
  setAct(f, 'knockdown');
  f.actT = startAt;
  f.vx = 0;
  f.lvx *= 0.3;
  f.hitstun = 0;
  f.crouching = false;
  ctx.events.push({ type: 'motion', player: f.index, kind: 'knockdown', x: f.x, y: f.y });
}

/** Idle, run, crouch: jump, buttons, block, crouch, drop-through. */
function groundActions(ctx: Ctx, f: FighterState, inp: InputFrame, dir: number, dropTap: boolean): boolean {
  const plats = ctx.state.stage.platforms;
  const onThin = f.groundId >= 0 && plats[f.groundId]?.kind === 'thin';
  if (dropTap && onThin) { dropThrough(ctx, f); return true; }
  if (f.jumpBuf > 0) { jump(ctx, f, inp, false); return true; }
  if (blockHeld(inp)) {
    if (f.dodgeBuf > 0 && Math.abs(inp.moveX) > STICK_DIR && f.rollCd <= 0) { startRoll(ctx, f, sign(inp.moveX)); return true; }
    setAct(f, 'shield');
    f.crouching = dir <= 3;
    f.vx = 0;
    return true;
  }
  if (buttonActions(ctx, f, inp, dir)) return true;
  if (dir <= 3) {
    if (f.act !== 'crouch') setAct(f, 'crouch');
    f.crouching = true;
    return true;
  }
  return false;
}

function dropThrough(ctx: Ctx, f: FighterState): void {
  f.dropT = DROP_TICKS;
  f.downHeldT = 0;
  f.jumpBuf = 0;
  f.crouching = false;
  leaveGround(f);
  f.vy = 1;
  setAct(f, 'air');
  ctx.events.push({ type: 'motion', player: f.index, kind: 'drop', x: f.x, y: f.y });
}

function airActions(ctx: Ctx, f: FighterState, inp: InputFrame, dir: number): boolean {
  if (f.jumpBuf > 0) {
    const k = ctx.kits[f.index];
    if (f.coyote > 0) { jump(ctx, f, inp, false); return true; }
    if (k.mods.wallJump && f.wallT > 0) { wallJump(ctx, f); return true; }
    if (f.jumpsLeft > 0) { jump(ctx, f, inp, true); return true; }
    // Up with no jumps left: the recovery move
    if (f.status.silence <= 0 && canUse(ctx, f, k.recovery)) {
      f.jumpBuf = 0;
      ctx.events.push({ type: 'voice', player: f.index, event: 'special' });
      startMove(ctx, f, k.recovery);
      return true;
    }
  }
  if (buttonActions(ctx, f, inp, dir)) return true;
  if (f.dodgeBuf > 0 && !f.airDodgeUsed) { startAirDodge(ctx, f, inp); return true; }
  return false;
}

function runInput(ctx: Ctx, f: FighterState, inp: InputFrame): void {
  const st = ctx.kits[f.index].stats;
  const mul = f.status.root > 0 ? 0 : speedMul(f);
  if (Math.abs(inp.moveX) > 0.2 && mul > 0) {
    const back = sign(inp.moveX) !== f.facing ? BACK_WALK : 1;
    f.vx = approach(f.vx, inp.moveX * st.runSpeed * mul * back, st.groundAccel * Math.max(1, mul));
    if (f.act === 'idle') setAct(f, 'run');
  } else {
    f.vx = approach(f.vx, 0, st.friction);
    if (f.act === 'run') setAct(f, 'idle');
  }
}

function airDrift(ctx: Ctx, f: FighterState, inp: InputFrame, scale = 1): void {
  const st = ctx.kits[f.index].stats;
  if (Math.abs(inp.moveX) > 0.2) {
    const target = inp.moveX * st.airSpeed * speedMul(f);
    if (Math.sign(target) === Math.sign(f.vx) && Math.abs(f.vx) > Math.abs(target)) f.vx = approach(f.vx, target, st.airFriction);
    else f.vx = approach(f.vx, target, st.airAccel * scale);
  } else f.vx = approach(f.vx, 0, st.airFriction);
}

function fastFallInput(ctx: Ctx, f: FighterState, inp: InputFrame): void {
  if (!f.fastFall && inp.moveY > 0.6 && f.vy > -1) {
    f.fastFall = true;
    f.vy = Math.max(f.vy, ctx.kits[f.index].stats.fastFall * 0.8);
  }
}

/** One tick of the current move's phase. Returns false if the move ended. */
function stepMove(ctx: Ctx, f: FighterState, inp: InputFrame, dir: number): void {
  let m = moveOf(ctx, f);
  if (!m) { endMove(ctx, f); return; }
  if (tryCancel(ctx, f, dir)) m = moveOf(ctx, f)!;
  if (f.grabbing >= 0) f.grabT++;
  const p = m.phases[f.phaseIdx];
  const st = ctx.kits[f.index].stats;
  if (p.vel && p.vel.mode === 'add') {
    if (p.vel.x !== undefined) f.vx += p.vel.x * f.facing;
    if (p.vel.y !== undefined) f.vy += p.vel.y;
  }
  if (p.steer) {
    const s = p.steer;
    let tx = inp.moveX;
    let ty = s.vertical ? inp.moveY : 0;
    if (s.vertical) {
      if (Math.hypot(tx, ty) < 0.3 && s.defaultUp) { tx = 0; ty = -1; }
      const mag = Math.hypot(tx, ty) || 1;
      f.vx = approach(f.vx, (tx / mag) * s.speed, s.accel);
      f.vy = approach(f.vy, (ty / mag) * s.speed, s.accel);
      if (f.vy < 0) leaveGround(f);
    } else {
      f.vx = approach(f.vx, tx * s.speed, s.accel);
      if (Math.abs(tx) > 0.3) f.facing = sign(tx);
    }
  } else if (!f.grounded && !p.vel && !p.tether) {
    airDrift(ctx, f, inp, 0.6);
  } else if (f.grounded && p.vel?.x === undefined) {
    f.vx = approach(f.vx, 0, st.friction);
  }
  if (p.spawn) {
    for (const sp of p.spawn) if ((sp.at ?? 0) === f.phaseT) spawnEntity(ctx, f, sp.entity);
  }
  if (p.pull) {
    for (const o of ctx.state.fighters) {
      if (o.index === f.index || o.act === 'out' || o.act === 'ko' || o.act === 'respawn' || o.act === 'knockdown') continue;
      if (o.invulnT > 0) continue;
      const dx = f.x - o.x;
      const dy = f.y - o.y;
      const d = Math.hypot(dx, dy);
      if (d > p.pull.radius || d < 8) continue;
      const k = p.pull.strength * (1 - d / p.pull.radius * 0.5);
      // swept, so a pulled fighter stops at walls instead of sinking into them
      const os = ctx.kits[o.index].stats;
      const moved = moveBody(ctx.state.stage.platforms, o.x, o.y, os.width, os.height, (dx / d) * k, o.grounded ? 0 : (dy / d) * k, { ignoreThin: true });
      o.x = moved.x;
      o.y = moved.y;
    }
  }
  if (p.tether && !Number.isNaN(f.tetherX)) {
    const dx = f.tetherX - f.x;
    const dy = f.tetherY - f.y;
    const d = Math.hypot(dx, dy);
    if (d <= p.tether.speed + 1) {
      f.vx = dx;
      f.vy = dy;
    } else {
      f.vx = (dx / d) * p.tether.speed;
      f.vy = (dy / d) * p.tether.speed;
    }
    leaveGround(f);
  }
  if (p.hold && f.grabbing >= 0) {
    const v = ctx.state.fighters[f.grabbing];
    // sweep from the grabber so the held fighter is never put inside a wall or floor
    const vs = ctx.kits[v.index].stats;
    const held = moveBody(ctx.state.stage.platforms, f.x, f.y, vs.width, vs.height, p.hold.x * f.facing, p.hold.y, { ignoreThin: true });
    // a wider victim next to a narrow grabber at a wall can start the sweep already inside the wall
    // (and a negative hold.y then lifts it further in): step it out sideways, away from the wall
    const clear = overlapsSolid(ctx.state.stage.platforms, held.x, held.y, vs.width, vs.height)
      ? clearSpotX(ctx.state.stage.platforms, held.x, held.y, vs.width, vs.height, p.hold.x * f.facing > 0 ? -1 : 1)
      : held.x;
    v.x = clear ?? f.x;
    v.y = clear === null ? f.y : held.y;
    v.vx = 0; v.vy = 0; v.lvx = 0; v.lvy = 0;
    v.facing = (-f.facing) as 1 | -1;
  }
  if (p.hitboxes) { f.hbPhase = f.phaseIdx; f.hbTick = f.phaseT; }
  // advance time
  f.moveT++;
  if (p.charge && f.phaseT >= p.ticks - 1 && inp.held.x && f.chargeT < p.charge.max) {
    f.chargeT++;
  } else {
    f.phaseT++;
    if (p.charge) f.chargeT++;
  }
  if (p.charge) f.chargeLevel = f.chargeT >= CHARGE_LEVEL3 ? 3 : f.chargeT >= CHARGE_LEVEL2 ? 2 : 1;
  if (f.phaseT >= p.ticks) {
    f.phaseIdx++;
    f.phaseT = 0;
    if (f.phaseIdx >= m.phases.length) endMove(ctx, f);
    else enterPhase(ctx, f);
  }
}

// ---------------------------------------------------------------------------
// Knockback launch (after hit-stop), with directional influence
// ---------------------------------------------------------------------------

function launch(ctx: Ctx, f: FighterState, inp: InputFrame): void {
  const pd = f.pend;
  f.pend = null;
  if (!pd) return;
  let phi = pd.angle;
  const mag = Math.hypot(inp.moveX, inp.moveY);
  if (mag > 0.2) {
    const rad = (phi * Math.PI) / 180;
    const cross = Math.cos(rad) * inp.moveY - Math.sin(rad) * inp.moveX;
    phi += DI_MAX_DEG * clamp(cross, -1, 1);
  }
  const rad = (phi * Math.PI) / 180;
  f.lvx = Math.cos(rad) * pd.speed;
  f.lvy = Math.sin(rad) * pd.speed;
  f.vx = 0;
  f.vy = 0;
  // weak pops keep a grounded victim on the floor (so jab strings stay grounded)
  if (f.lvy < -1.5) leaveGround(f);
  else if (f.grounded) f.lvy = 0;
  if (f.act === 'hitstun') {
    f.hitstun = pd.hitstun;
    f.tumbleKb = pd.tumble;
  }
  // sweeps and throws: a grounded victim goes straight down
  if (pd.knockdown && f.act === 'hitstun') {
    f.lvy = 0;
    f.lvx *= 0.5;
    if (f.grounded) knockdown(ctx, f);
    else f.tumbleKb = true;
  }
}

// ---------------------------------------------------------------------------
// Per-tick update
// ---------------------------------------------------------------------------

function tickTimers(ctx: Ctx, f: FighterState): void {
  const s = ctx.state;
  const kit = ctx.kits[f.index];
  if (f.invulnT > 0) { f.invulnT--; if (f.invulnT === 0) f.blink = false; }
  if (f.armorT > 0) f.armorT--;
  if (f.drinkT > 0) f.drinkT--;
  if (f.coyote > 0) f.coyote--;
  if (f.dropT > 0) f.dropT--;
  if (f.rollCd > 0) f.rollCd--;
  if (f.wallT > 0) f.wallT--;
  for (const k in f.cooldowns) if (f.cooldowns[k] > 0) f.cooldowns[k]--;
  for (const k of STATUS_KINDS) if (f.status[k] > 0) f.status[k]--;
  if (f.status.burn > 0) {
    f.burnAcc++;
    if (f.burnAcc % BURN_INTERVAL === 0) dealDamage(ctx, f, BURN_DAMAGE, f.lastHitBy);
  } else f.burnAcc = 0;
  // weapon ammo refills one shot at a time
  const max = maxAmmo(kit);
  if (s.rules.infiniteAmmo[f.index]) f.ammo = max;
  else if (f.ammo < max) {
    f.ammoT++;
    if (f.ammoT >= Math.max(1, Math.round(kit.weapon.refill * kit.mods.refillMul))) { f.ammo++; f.ammoT = 0; }
  } else f.ammoT = 0;
  if (s.rules.meterFull[f.index]) f.meter = SUPER_MAX;
  const calm = s.tick - f.lastHitTick;
  // slow regen ability (Health mode only)
  if (kit.mods.regen > 0 && s.settings.mode === 'deathmatch' && calm > REGEN_DELAY && f.hp > 0 && f.hp < f.maxHp * REGEN_CAP) {
    f.hp = Math.min(f.maxHp * REGEN_CAP, f.hp + kit.mods.regen / 60);
  }
  // training: health refills once a combo is over
  if (s.rules.refillHealth[f.index] && calm > 60 && ACTIONABLE.has(f.act)) { f.hp = f.maxHp; f.damage = 0; }
}

function statusActs(ctx: Ctx, f: FighterState): void {
  const disabled = f.status.freeze > 0 || f.status.stun > 0;
  if (disabled && FREE_ACTS.has(f.act)) {
    if (f.act === 'attack') endMove(ctx, f);
    setAct(f, 'stunned');
  } else if (f.act === 'stunned' && !disabled) {
    setAct(f, f.grounded ? 'idle' : 'air');
  }
  if (f.status.slip > 0 && f.grounded && FREE_ACTS.has(f.act)) {
    if (f.act === 'attack') endMove(ctx, f);
    knockdown(ctx, f);
    f.status.slip = 0;
  }
  if (!disabled && ACTIONABLE.has(f.act)) f.stunChain = 0;
}

/** Reads this tick's stick and buttons into the motion history and the buffers. */
function readInput(f: FighterState, inp: InputFrame): { dir: number; dropTap: boolean } {
  const dir = dirOf(inp.moveX, inp.moveY, f.facing);
  pushDir(f.dirHist, dir);
  const up = dir >= 7;
  if (up && !f.upPrev) f.jumpBuf = JUMP_BUFFER;
  f.upPrev = up;
  const down = dir <= 3;
  let dropTap = false;
  if (down && !f.downPrev) {
    dropTap = f.downTapT > 0;
    f.downTapT = dropTap ? 0 : DOUBLE_TAP;
  } else if (f.downTapT > 0) f.downTapT--;
  f.downPrev = down;
  const btn = pressedButton(inp);
  if (btn) { f.btnBuf = btn; f.btnBufT = BUTTON_BUFFER; }
  if (inp.pressed.l) f.throwBuf = BUTTON_BUFFER;
  if (inp.pressed.r) { f.weaponBuf = BUTTON_BUFFER; f.weaponEasy = easyDir(dir); }
  if (inp.pressed.l2) f.superBuf = BUTTON_BUFFER;
  if (inp.pressed.r2) f.dodgeBuf = DODGE_BUFFER;
  return { dir, dropTap };
}

function decayBuffers(f: FighterState): void {
  if (f.jumpBuf > 0) f.jumpBuf--;
  if (f.btnBufT > 0 && --f.btnBufT === 0) f.btnBuf = '';
  if (f.throwBuf > 0) f.throwBuf--;
  if (f.weaponBuf > 0) f.weaponBuf--;
  if (f.superBuf > 0) f.superBuf--;
  if (f.dodgeBuf > 0) f.dodgeBuf--;
}

/** A grabbed fighter who presses Throw inside the break window escapes, and both are pushed apart. */
function tryBreakThrow(ctx: Ctx, v: FighterState): boolean {
  if (v.throwBuf <= 0) return false;
  const g = ctx.state.fighters[v.grabbedBy];
  const gm = g ? moveOf(ctx, g) : undefined;
  if (!g || !gm?.breakable || g.grabT > gm.breakable) return false;
  v.throwBuf = 0;
  endMove(ctx, g);
  setAct(v, v.grounded ? 'idle' : 'air');
  const dir = sign(v.x - g.x);
  g.lvx = -dir * THROW_BREAK_PUSH;
  v.lvx = dir * THROW_BREAK_PUSH;
  g.hitstop = 6;
  v.hitstop = 6;
  ctx.events.push({ type: 'throwBreak', attacker: g.index, victim: v.index, x: (g.x + v.x) / 2, y: (g.y + v.y) / 2 - 34 });
  return true;
}

export function stepFighter(ctx: Ctx, f: FighterState): void {
  if (f.act === 'out' || f.act === 'ko') return;
  const inp = ctx.inputs[f.index] ?? NEUTRAL;
  const st = ctx.kits[f.index].stats;
  const { dir, dropTap } = readInput(f, inp);
  if (f.flashT > 0) f.flashT--;
  f.hbPhase = -1;
  if (f.hitstop > 0) {
    f.hitstop--;
    if (f.hitstop === 0 && f.pend) launch(ctx, f, inp);
    return;
  }
  tickTimers(ctx, f);
  if ((f.act as string) === 'out' || (f.act as string) === 'ko') return;
  statusActs(ctx, f);
  if (f.juggleLock && (f.grounded || ACTIONABLE.has(f.act))) { f.juggleLock = false; f.juggle = 0; }
  f.actT++;

  let gmul = 1;
  let maxFall = f.fastFall ? st.fastFall : st.maxFall;
  let doPhysics = true;
  let stepped = false;
  const finishing = finisherInput(ctx, f, dir);
  if (finishing) doPhysics = f.act !== 'finisher';

  if (!finishing) switch (f.act) {
    case 'entrance':
      f.vx = 0;
      break;
    case 'respawn': {
      f.vx = 0; f.vy = 0; f.lvx = 0; f.lvy = 0;
      doPhysics = false;
      const any = Math.abs(inp.moveX) > 0.3 || Math.abs(inp.moveY) > 0.5 || inp.pressed.a || inp.pressed.x || inp.pressed.y || inp.pressed.b;
      if (any || f.actT >= RESPAWN_HOVER_MAX) {
        setAct(f, 'air');
        f.invulnT = RESPAWN_INVULN;
        f.blink = true;
        doPhysics = true;
      }
      break;
    }
    case 'idle':
    case 'run':
    case 'crouch':
      faceNearest(ctx, f);
      if (!groundActions(ctx, f, inp, dir, dropTap)) {
        if (f.act === 'crouch') {
          if (dir > 3) { f.crouching = false; setAct(f, 'idle'); runInput(ctx, f, inp); }
          else f.vx = approach(f.vx, 0, st.friction);
        } else runInput(ctx, f, inp);
      }
      break;
    case 'land':
      if (f.jumpBuf > 0 && f.landLag <= LAND_LAG) { jump(ctx, f, inp, false); break; }
      f.landLag--;
      f.vx = approach(f.vx, 0, st.friction);
      if (f.landLag <= 0) {
        setAct(f, 'idle');
        faceNearest(ctx, f);
        if (!groundActions(ctx, f, inp, dir, dropTap)) runInput(ctx, f, inp);
      }
      break;
    case 'air': {
      if (f.shortHopOk && f.vy < 0 && dir < 7) { f.vy *= SHORT_HOP_CUT; f.shortHopOk = false; }
      if (f.vy >= 0) f.shortHopOk = false;
      const mods = ctx.kits[f.index].mods;
      if (!airActions(ctx, f, inp, dir)) {
        airDrift(ctx, f, inp);
        fastFallInput(ctx, f, inp);
        // wall cling: slide slowly while pushing into a wall
        if (mods.wallJump && f.wallT > 0 && f.vy > 0 && sign(inp.moveX) === f.wallSide && Math.abs(inp.moveX) > STICK_DIR) maxFall = 1.6;
        // glide: hold up while falling with no jumps left
        if (mods.glideFall > 0 && f.jumpsLeft === 0 && dir >= 7 && f.vy > 0) maxFall = mods.glideFall;
      }
      break;
    }
    case 'tumble':
      if (!airActions(ctx, f, inp, dir)) {
        airDrift(ctx, f, inp, 0.5);
        fastFallInput(ctx, f, inp);
      }
      break;
    case 'attack':
      break;
    case 'shield': {
      // block: hold R2; down = crouch block (lows), standing blocks overheads; left / right rolls
      f.vx = approach(f.vx, 0, st.friction);
      if (f.shieldStun > 0) { f.shieldStun--; break; }
      if (!f.grounded) { f.crouching = false; setAct(f, 'air'); break; }
      faceNearest(ctx, f);
      f.crouching = dir <= 3;
      if (!blockHeld(inp)) { setAct(f, f.crouching ? 'crouch' : 'idle'); break; }
      const tilt = Math.abs(inp.moveX) > STICK_DIR && (f.dodgeBuf > 0 || Math.abs(f.prevMoveX) <= STICK_DIR);
      if (tilt && f.rollCd <= 0) { startRoll(ctx, f, sign(inp.moveX)); break; }
      if (tryThrow(ctx, f, inp)) break;
      if (trySuper(ctx, f)) break;
      break;
    }
    case 'shieldbreak':
      f.vx = approach(f.vx, 0, st.friction);
      if (f.actT >= GUARD_CRUSH_TICKS) {
        f.shieldHp = SHIELD_MAX;
        setAct(f, f.grounded ? 'idle' : 'air');
      }
      break;
    case 'roll':
      if (f.actT >= ROLL_TICKS - 6) f.vx = approach(f.vx, 0, 1.2);
      if (f.actT >= ROLL_TICKS) { f.rollCd = ROLL_COOLDOWN; setAct(f, 'idle'); }
      break;
    case 'airdodge':
      f.vx *= 0.9;
      f.vy *= 0.9;
      gmul = f.actT < 14 ? 0 : 1;
      if (f.actT >= AIR_DODGE_TICKS) setAct(f, 'air');
      break;
    case 'hitstun':
      f.hitstun--;
      if (f.hitstun <= 0) setAct(f, f.tumbleKb && !f.grounded ? 'tumble' : f.grounded ? 'idle' : 'air');
      break;
    case 'knockdown': {
      f.vx = 0;
      const any = Math.abs(inp.moveX) > 0.3 || inp.pressed.a || inp.pressed.x || inp.pressed.y || inp.pressed.b || inp.moveY < -0.5;
      if ((f.actT >= KNOCKDOWN_MIN && any) || f.actT >= KNOCKDOWN_MAX) {
        setAct(f, 'getup');
        f.invulnT = GETUP_TICKS;
        f.blink = false;
        f.jumpBuf = 0;
        if (Math.abs(inp.moveX) > STICK_DIR) f.vx = sign(inp.moveX) * 4;
        ctx.events.push({ type: 'motion', player: f.index, kind: 'getup', x: f.x, y: f.y });
      }
      break;
    }
    case 'getup':
      f.vx = approach(f.vx, 0, 0.3);
      if (f.actT >= 14) setAct(f, f.grounded ? 'idle' : 'air');
      break;
    case 'stunned':
    case 'dazed':
      f.vx = approach(f.vx, 0, f.grounded ? st.friction : st.airFriction);
      break;
    case 'grabbed': {
      doPhysics = false;
      const g = ctx.state.fighters[f.grabbedBy];
      if (tryBreakThrow(ctx, f)) { doPhysics = true; break; }
      if (!g || g.grabbing !== f.index || f.actT > 150) {
        f.grabbedBy = -1;
        setAct(f, 'air');
        leaveGround(f);
        doPhysics = true;
      }
      break;
    }
    default:
      break;
  }

  if (f.act === 'attack') {
    stepped = true;
    stepMove(ctx, f, inp, dir);
  }
  if (f.act === 'attack' && stepped) {
    const p = phaseOf(ctx, f);
    if (p) {
      if (p.gravity !== undefined) gmul = p.gravity;
      if (p.maxFall !== undefined) maxFall = p.maxFall;
      if (p.tether && !Number.isNaN(f.tetherX)) gmul = 0;
      if (!f.grounded && !p.vel && !p.steer) fastFallInput(ctx, f, inp);
    }
  }
  if (doPhysics && f.act !== 'grabbed' && f.act !== 'respawn' && f.act !== 'finisher') {
    const ignoreThin = f.dropT > 0 || (!f.grounded && inp.moveY > 0.7 && f.act !== 'hitstun' && f.act !== 'tumble');
    physics(ctx, f, inp, gmul, maxFall, ignoreThin);
  }
  if (f.act === 'attack' && !Number.isNaN(f.tetherX)) {
    // arrived at the ledge: stand on it
    if (Math.abs(f.x - f.tetherX) < 1.5 && Math.abs(f.y - f.tetherY) < 1.5) {
      const sup = findSupport(ctx.state.stage.platforms, f.x, f.y, st.width, false);
      if (sup >= 0) {
        f.grounded = true;
        f.groundId = sup;
        f.vx = 0; f.vy = 0;
        endMove(ctx, f, 'land');
        f.landLag = 6;
        resetAirOptions(ctx, f);
      }
    }
  }
  f.prevMoveX = inp.moveX;
  decayBuffers(f);
}

function resetAirOptions(ctx: Ctx, f: FighterState): void {
  f.jumpsLeft = airJumpsOf(ctx, f);
  f.airDodgeUsed = false;
  f.recUsed = false;
  f.airOnceUsed.length = 0;
  f.fastFall = false;
}

/** Called when a hit lands: recovery and air dodge refresh so a juggled hero can always come back. */
export function refreshOnHit(ctx: Ctx, f: FighterState): void {
  f.recUsed = false;
  f.airDodgeUsed = false;
  f.airOnceUsed.length = 0;
  if (f.jumpsLeft < 1) f.jumpsLeft = 1;
}

function physics(ctx: Ctx, f: FighterState, inp: InputFrame, gmul: number, maxFall: number, ignoreThin: boolean): void {
  const st = ctx.kits[f.index].stats;
  const plats = ctx.state.stage.platforms;
  if (!f.grounded) {
    f.vy += st.gravity * gmul;
    if (f.vy > maxFall) f.vy = Math.max(maxFall, f.vy - st.gravity * 2);
  }
  const lv = Math.hypot(f.lvx, f.lvy);
  if (lv > 0) {
    const nl = Math.max(0, lv - (f.grounded ? KB_DECAY * 2.5 : KB_DECAY));
    f.lvx *= nl / lv;
    f.lvy *= nl / lv;
  }
  const dx = f.vx + f.lvx;
  let dy = f.vy + f.lvy;
  if (f.grounded && dy > 0) dy = 0;
  const res = moveBody(plats, f.x, f.y, st.width, st.height, dx, dy, { ignoreThin });
  f.x = res.x;
  f.y = res.y;
  if (res.wall !== 0) {
    f.vx = 0;
    f.lvx = Math.abs(f.lvx) > 4 ? -f.lvx * 0.4 : 0;
    if (!f.grounded) { f.wallSide = res.wall; f.wallT = 8; }
  }
  if (res.ceiling) {
    if (f.vy < 0) f.vy = 0;
    if (f.lvy < 0) f.lvy = -f.lvy * 0.3;
  }
  if ((res.floor >= 0 || res.popped) && !f.grounded) {
    land(ctx, f, res.floor, inp);
  } else if (f.grounded) {
    const sup = findSupport(plats, f.x, f.y, st.width, f.dropT > 0);
    if (sup < 0) {
      leaveGround(f);
      if (f.act === 'idle' || f.act === 'run' || f.act === 'land' || f.act === 'shield' || f.act === 'roll' || f.act === 'getup' || f.act === 'crouch') {
        f.crouching = false;
        setAct(f, 'air');
        f.coyote = COYOTE_TICKS;
      }
    } else f.groundId = sup;
  }
}

function land(ctx: Ctx, f: FighterState, idx: number, inp: InputFrame): void {
  f.grounded = true;
  f.groundId = idx;
  f.vy = 0;
  f.wallT = 0;
  if (f.lvy > 0) f.lvy = 0;
  resetAirOptions(ctx, f);
  const lagMul = ctx.kits[f.index].mods.landLagMul;
  switch (f.act) {
    case 'air':
      setAct(f, 'land');
      f.landLag = Math.max(1, Math.round(LAND_LAG * lagMul));
      ctx.events.push({ type: 'motion', player: f.index, kind: 'land', x: f.x, y: f.y });
      break;
    case 'attack': {
      const m = moveOf(ctx, f);
      const p = phaseOf(ctx, f);
      if (!m) break;
      if (p?.endOnLand || (m.endOnLand ?? f.moveAir)) {
        endMove(ctx, f, 'land');
        f.landLag = Math.max(1, Math.round((m.landLag ?? LAND_LAG) * lagMul));
        ctx.events.push({ type: 'motion', player: f.index, kind: 'land', x: f.x, y: f.y });
      }
      break;
    }
    case 'airdodge':
      setAct(f, 'land');
      f.landLag = Math.max(1, Math.round(AIR_DODGE_LAND_LAG * lagMul));
      break;
    case 'hitstun':
      // strong launches end in a knockdown; light ones keep their stun on the ground
      if (f.tumbleKb) knockdown(ctx, f);
      break;
    case 'tumble':
      knockdown(ctx, f);
      break;
    default:
      break;
  }
  void inp;
}

// ---------------------------------------------------------------------------
// Animation for the scene
// ---------------------------------------------------------------------------

export function updateAnim(ctx: Ctx, f: FighterState, winner: boolean): void {
  f.animFrame = 0;
  f.pose = '';
  if (winner) { f.anim = 'victory'; return; }
  switch (f.act) {
    case 'entrance': f.anim = f.grounded ? 'victory' : 'fall'; break;
    case 'idle': case 'land': case 'respawn': f.anim = 'idle'; break;
    case 'run': f.anim = 'run'; break;
    case 'crouch': f.anim = 'guard'; f.pose = 'crouch_0'; break;
    case 'air': f.anim = f.vy < 0 ? 'jump' : 'fall'; break;
    case 'attack': {
      const p = phaseOf(ctx, f);
      f.anim = p?.anim ?? 'attack';
      f.animFrame = p?.frame ?? (p && f.phaseT * 2 >= p.ticks ? 1 : 0);
      f.pose = p?.pose ?? '';
      break;
    }
    case 'shield': f.anim = 'guard'; if (f.crouching) f.pose = 'crouch_0'; break;
    case 'roll': case 'airdodge': case 'getup': f.anim = 'guard'; break;
    case 'shieldbreak': case 'hitstun': case 'tumble': case 'stunned': case 'grabbed': case 'dazed': f.anim = 'hurt'; break;
    case 'knockdown': case 'ko': case 'out': f.anim = 'ko'; break;
    case 'finisher': f.anim = 'victory'; break;
    default: f.anim = 'idle';
  }
}
