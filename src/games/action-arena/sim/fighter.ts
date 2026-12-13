/**
 * Fighter state machine: input -> act -> movement. Move phases (startup / active / recovery) are
 * driven by kit data; this file knows no hero by name.
 */
import { neutralInput, type InputFrame } from '@/core/contracts';
import {
  AIR_DODGE_LAND_LAG, AIR_DODGE_SPEED, AIR_DODGE_TICKS, ATTACK_BUFFER, BURN_INTERVAL, BURN_DAMAGE, CHARGE_LEVEL2,
  CHARGE_LEVEL3, COYOTE_TICKS, DI_MAX_DEG, DODGE_BUFFER, DRINK_JUMP, DRINK_SPEED, DROP_HOLD, DROP_TICKS, GETUP_TICKS,
  HEAVY_HOLD, JUMP_BUFFER, KB_DECAY, KNOCKDOWN_MAX, KNOCKDOWN_MIN, LAND_LAG, NEAR_MISS_PX, RESPAWN_HOVER_MAX,
  RESPAWN_INVULN, ROLL_COOLDOWN, ROLL_DIST, ROLL_TICKS, SHIELD_AFTER_BREAK, SHIELD_BREAK_TICKS, SHIELD_DRAIN,
  SHIELD_MAX, SHIELD_MIN_RAISE, SHIELD_REGEN, SHORT_HOP_CUT, SLOW_MUL, STICK_DIR,
} from './constants';
import { applyHit, dealDamage, shieldBreak } from './combat';
import { clamp, type Ctx, moveOf, phaseOf, sign } from './ctx';
import { spawnEntity } from './entities';
import { itemAction } from './items';
import { findSupport, moveBody, overlapsSolid } from './physics';
import {
  SPECIAL_SLOTS, STATUS_KINDS, type ArenaSettings, type FighterAct, type FighterState, type KitDef, type MoveSlot,
  type PhaseDef, type StatusKind, type Vec,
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
    jumpsLeft: kit.stats.airJumps, airDodgeUsed: false, recUsed: false, airOnceUsed: [], coyote: 0, fastFall: false,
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

const FREE_ACTS = new Set<FighterAct>(['idle', 'run', 'land', 'air', 'attack', 'shield', 'tumble']);
const ACTIONABLE = new Set<FighterAct>(['idle', 'run', 'air']);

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
  if (id === 'heavy' || (SPECIAL_SLOTS as readonly string[]).includes(id)) {
    ctx.events.push({ type: 'move', player: f.index, move: id, name: m.name, slot: id, x: f.x, y: f.y });
  }
  enterPhase(ctx, f);
}

function enterPhase(ctx: Ctx, f: FighterState): void {
  const p = phaseOf(ctx, f);
  if (!p) return;
  if (p.resetHits) f.hitLog.fill(0);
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

function trySpecial(ctx: Ctx, f: FighterState, inp: InputFrame): boolean {
  if (f.status.silence > 0) { f.spcBuf = 0; return false; }
  const ax = Math.abs(inp.moveX);
  const ay = Math.abs(inp.moveY);
  let slot: MoveSlot = 'nspec';
  if (inp.moveY < -STICK_DIR && ay >= ax * 0.8) slot = 'uspec';
  else if (inp.moveY > STICK_DIR && ay >= ax * 0.8) slot = 'dspec';
  else if (ax > STICK_DIR) slot = 'sspec';
  const m = ctx.kits[f.index].moves[slot];
  if ((f.cooldowns[slot] ?? 0) > 0) return false;
  if (m.recovery && f.recUsed) return false;
  if (m.airOnce && !f.grounded && f.airOnceUsed.includes(slot)) return false;
  if (slot === 'sspec') f.facing = sign(inp.moveX);
  f.spcBuf = 0;
  ctx.events.push({ type: 'voice', player: f.index, event: 'special' });
  startMove(ctx, f, slot);
  return true;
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
    f.shortHopOk = true;
    f.coyote = 0;
    ctx.events.push({ type: 'motion', player: f.index, kind: 'jump', x: f.x, y: f.y });
  }
  f.jumpBuf = 0;
  f.fastFall = false;
  leaveGround(f);
  setAct(f, 'air');
}

function startAirDodge(ctx: Ctx, f: FighterState, inp: InputFrame): void {
  setAct(f, 'airdodge');
  f.airDodgeUsed = true;
  f.dodgeBuf = 0;
  f.fastFall = false;
  const mag = Math.hypot(inp.moveX, inp.moveY);
  if (mag > 0.3) {
    f.vx = (inp.moveX / mag) * AIR_DODGE_SPEED;
    f.vy = (inp.moveY / mag) * AIR_DODGE_SPEED;
  } else {
    f.vx *= 0.3;
    f.vy = 0;
  }
  ctx.events.push({ type: 'motion', player: f.index, kind: 'airDodge', x: f.x, y: f.y });
}

function startRoll(ctx: Ctx, f: FighterState, dir: 1 | -1): void {
  setAct(f, 'roll');
  f.dodgeBuf = 0;
  f.vx = (dir * ROLL_DIST) / (ROLL_TICKS - 6);
  ctx.events.push({ type: 'motion', player: f.index, kind: 'roll', x: f.x, y: f.y });
}

function knockdown(ctx: Ctx, f: FighterState, startAt = 0): void {
  setAct(f, 'knockdown');
  f.actT = startAt;
  f.vx = 0;
  f.lvx *= 0.3;
  f.hitstun = 0;
  ctx.events.push({ type: 'motion', player: f.index, kind: 'knockdown', x: f.x, y: f.y });
}

const shieldHeld = (inp: InputFrame): boolean => inp.held.b || inp.held.l || inp.held.r;

function groundActions(ctx: Ctx, f: FighterState, inp: InputFrame): boolean {
  const plats = ctx.state.stage.platforms;
  const onThin = f.groundId >= 0 && plats[f.groundId]?.kind === 'thin';
  // down + A drops through thin platforms instead of jumping
  if (onThin && f.jumpBuf > 0 && inp.moveY > 0.7) { dropThrough(ctx, f); return true; }
  if (f.jumpBuf > 0) { jump(ctx, f, inp, false); return true; }
  if (f.spcBuf > 0 && trySpecial(ctx, f, inp)) return true;
  if (inp.held.x && f.xHeldT >= HEAVY_HOLD && !f.xHoldUsed && f.heldItem < 0) {
    f.xHoldUsed = true;
    startMove(ctx, f, 'heavy');
    return true;
  }
  if (f.atkBuf > 0) {
    f.atkBuf = 0;
    if (itemAction(ctx, f, inp)) { f.xHoldUsed = true; return true; }
    if (inp.moveY < -STICK_DIR && Math.abs(inp.moveY) >= Math.abs(inp.moveX) * 0.8) {
      f.xHoldUsed = true;
      startMove(ctx, f, 'launcher');
    } else {
      if (Math.abs(inp.moveX) > STICK_DIR) f.facing = sign(inp.moveX);
      startMove(ctx, f, 'jab1');
    }
    return true;
  }
  if (shieldHeld(inp) && f.shieldHp >= SHIELD_MIN_RAISE) {
    if (f.dodgeBuf > 0 && Math.abs(inp.moveX) > STICK_DIR && f.rollCd <= 0) { startRoll(ctx, f, sign(inp.moveX)); return true; }
    setAct(f, 'shield');
    return true;
  }
  if (onThin && inp.moveY > 0.7) {
    f.downHeldT++;
    if (f.downHeldT >= DROP_HOLD) { dropThrough(ctx, f); return true; }
  } else f.downHeldT = 0;
  return false;
}

function dropThrough(ctx: Ctx, f: FighterState): void {
  f.dropT = DROP_TICKS;
  f.downHeldT = 0;
  f.jumpBuf = 0;
  leaveGround(f);
  f.vy = 1;
  setAct(f, 'air');
  ctx.events.push({ type: 'motion', player: f.index, kind: 'drop', x: f.x, y: f.y });
}

function airActions(ctx: Ctx, f: FighterState, inp: InputFrame): boolean {
  if (f.jumpBuf > 0) {
    if (f.coyote > 0) { jump(ctx, f, inp, false); return true; }
    if (f.jumpsLeft > 0) { jump(ctx, f, inp, true); return true; }
  }
  if (f.spcBuf > 0 && trySpecial(ctx, f, inp)) return true;
  if (f.atkBuf > 0) {
    f.atkBuf = 0;
    f.xHoldUsed = true;
    if (itemAction(ctx, f, inp)) return true;
    const dive = inp.moveY > STICK_DIR && Math.abs(inp.moveY) >= Math.abs(inp.moveX) * 0.8;
    startMove(ctx, f, dive ? 'dive' : 'nair');
    return true;
  }
  if (f.dodgeBuf > 0 && !f.airDodgeUsed) { startAirDodge(ctx, f, inp); return true; }
  return false;
}

function runInput(ctx: Ctx, f: FighterState, inp: InputFrame): void {
  const st = ctx.kits[f.index].stats;
  const mul = f.status.root > 0 ? 0 : speedMul(f);
  if (Math.abs(inp.moveX) > 0.2 && mul > 0) {
    f.vx = approach(f.vx, inp.moveX * st.runSpeed * mul, st.groundAccel * Math.max(1, mul));
    f.facing = sign(inp.moveX);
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
function stepMove(ctx: Ctx, f: FighterState, inp: InputFrame): void {
  let m = moveOf(ctx, f);
  if (!m) { endMove(ctx, f); return; }
  // hold X during the first jab -> charged Heavy
  if (f.moveId === 'jab1' && f.grounded && inp.held.x && f.xHeldT >= HEAVY_HOLD && !f.xHoldUsed) {
    f.xHoldUsed = true;
    startMove(ctx, f, 'heavy');
    m = moveOf(ctx, f)!;
  } else if (m.chain && f.atkBuf > 0 && f.moveT >= m.chain.from && f.grounded) {
    f.atkBuf = 0;
    startMove(ctx, f, m.chain.move);
    m = moveOf(ctx, f)!;
  }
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
    v.x = held.x;
    v.y = held.y;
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
}

// ---------------------------------------------------------------------------
// Per-tick update
// ---------------------------------------------------------------------------

function tickTimers(ctx: Ctx, f: FighterState): void {
  if (f.invulnT > 0) { f.invulnT--; if (f.invulnT === 0) f.blink = false; }
  if (f.armorT > 0) f.armorT--;
  if (f.drinkT > 0) f.drinkT--;
  if (f.coyote > 0) f.coyote--;
  if (f.dropT > 0) f.dropT--;
  if (f.rollCd > 0) f.rollCd--;
  for (const k in f.cooldowns) if (f.cooldowns[k] > 0) f.cooldowns[k]--;
  if (f.act !== 'shield' && f.act !== 'shieldbreak') f.shieldHp = Math.min(SHIELD_MAX, f.shieldHp + SHIELD_REGEN);
  for (const k of STATUS_KINDS) if (f.status[k] > 0) f.status[k]--;
  if (f.status.burn > 0) {
    f.burnAcc++;
    if (f.burnAcc % BURN_INTERVAL === 0) dealDamage(ctx, f, BURN_DAMAGE, f.lastHitBy);
  } else f.burnAcc = 0;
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

export function stepFighter(ctx: Ctx, f: FighterState): void {
  if (f.act === 'out' || f.act === 'ko') return;
  const inp = ctx.inputs[f.index] ?? NEUTRAL;
  const st = ctx.kits[f.index].stats;
  if (inp.pressed.a) f.jumpBuf = JUMP_BUFFER;
  if (inp.pressed.x) { f.atkBuf = ATTACK_BUFFER; f.xHoldUsed = false; }
  if (inp.pressed.y) f.spcBuf = ATTACK_BUFFER;
  if (inp.pressed.b || inp.pressed.l || inp.pressed.r) f.dodgeBuf = DODGE_BUFFER;
  f.xHeldT = inp.held.x ? f.xHeldT + 1 : 0;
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
  f.actT++;

  let gmul = 1;
  let maxFall = f.fastFall ? st.fastFall : st.maxFall;
  let doPhysics = true;
  let stepped = false;

  switch (f.act) {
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
      if (!groundActions(ctx, f, inp)) runInput(ctx, f, inp);
      break;
    case 'land':
      if (f.jumpBuf > 0 && f.landLag <= LAND_LAG) { jump(ctx, f, inp, false); break; }
      f.landLag--;
      f.vx = approach(f.vx, 0, st.friction);
      if (f.landLag <= 0) {
        setAct(f, 'idle');
        if (!groundActions(ctx, f, inp)) runInput(ctx, f, inp);
      }
      break;
    case 'air':
      if (f.shortHopOk && f.vy < 0 && !inp.held.a) { f.vy *= SHORT_HOP_CUT; f.shortHopOk = false; }
      if (f.vy >= 0) f.shortHopOk = false;
      if (!airActions(ctx, f, inp)) {
        airDrift(ctx, f, inp);
        fastFallInput(ctx, f, inp);
      }
      break;
    case 'tumble':
      if (!airActions(ctx, f, inp)) {
        airDrift(ctx, f, inp, 0.5);
        fastFallInput(ctx, f, inp);
      }
      break;
    case 'attack':
      break;
    case 'shield': {
      f.shieldHp -= SHIELD_DRAIN;
      f.vx = approach(f.vx, 0, st.friction);
      if (f.shieldHp <= 0) { shieldBreak(ctx, f); break; }
      if (f.shieldStun > 0) { f.shieldStun--; break; }
      if (!f.grounded) { setAct(f, 'air'); break; }
      if (f.jumpBuf > 0) { jump(ctx, f, inp, false); break; }
      const tilt = Math.abs(inp.moveX) > STICK_DIR && (f.dodgeBuf > 0 || Math.abs(f.prevMoveX) <= STICK_DIR);
      if (tilt && f.rollCd <= 0) { startRoll(ctx, f, sign(inp.moveX)); break; }
      if (!shieldHeld(inp)) setAct(f, 'idle');
      break;
    }
    case 'shieldbreak':
      f.vx = approach(f.vx, 0, st.friction);
      if (f.actT >= SHIELD_BREAK_TICKS) {
        f.shieldHp = SHIELD_AFTER_BREAK;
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
      f.vx = approach(f.vx, 0, f.grounded ? st.friction : st.airFriction);
      break;
    case 'grabbed': {
      doPhysics = false;
      const g = ctx.state.fighters[f.grabbedBy];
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
    stepMove(ctx, f, inp);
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
  if (doPhysics && f.act !== 'grabbed' && f.act !== 'respawn') {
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
  if (f.jumpBuf > 0) f.jumpBuf--;
  if (f.atkBuf > 0) f.atkBuf--;
  if (f.spcBuf > 0) f.spcBuf--;
  if (f.dodgeBuf > 0) f.dodgeBuf--;
}

function resetAirOptions(ctx: Ctx, f: FighterState): void {
  f.jumpsLeft = ctx.kits[f.index].stats.airJumps;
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
      if (f.act === 'idle' || f.act === 'run' || f.act === 'land' || f.act === 'shield' || f.act === 'roll' || f.act === 'getup') {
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
  if (f.lvy > 0) f.lvy = 0;
  resetAirOptions(ctx, f);
  switch (f.act) {
    case 'air':
      setAct(f, 'land');
      f.landLag = LAND_LAG;
      ctx.events.push({ type: 'motion', player: f.index, kind: 'land', x: f.x, y: f.y });
      break;
    case 'attack': {
      const m = moveOf(ctx, f);
      const p = phaseOf(ctx, f);
      if (!m) break;
      if (p?.endOnLand || (m.endOnLand ?? f.moveAir)) {
        endMove(ctx, f, 'land');
        f.landLag = m.landLag ?? LAND_LAG;
        ctx.events.push({ type: 'motion', player: f.index, kind: 'land', x: f.x, y: f.y });
      }
      break;
    }
    case 'airdodge':
      setAct(f, 'land');
      f.landLag = AIR_DODGE_LAND_LAG;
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
}

// ---------------------------------------------------------------------------
// Animation for the scene
// ---------------------------------------------------------------------------

export function updateAnim(ctx: Ctx, f: FighterState, winner: boolean): void {
  f.animFrame = 0;
  if (winner) { f.anim = 'victory'; return; }
  switch (f.act) {
    case 'entrance': f.anim = f.grounded ? 'victory' : 'fall'; break;
    case 'idle': case 'land': case 'respawn': f.anim = 'idle'; break;
    case 'run': f.anim = 'run'; break;
    case 'air': f.anim = f.vy < 0 ? 'jump' : 'fall'; break;
    case 'attack': {
      const p = phaseOf(ctx, f);
      f.anim = p?.anim ?? 'attack';
      f.animFrame = p?.frame ?? (p && f.phaseT * 2 >= p.ticks ? 1 : 0);
      break;
    }
    case 'shield': case 'roll': case 'airdodge': case 'getup': f.anim = 'guard'; break;
    case 'shieldbreak': case 'hitstun': case 'tumble': case 'stunned': case 'grabbed': f.anim = 'hurt'; break;
    case 'knockdown': case 'ko': case 'out': f.anim = 'ko'; break;
    default: f.anim = 'idle';
  }
}
