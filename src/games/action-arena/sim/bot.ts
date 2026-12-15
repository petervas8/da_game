/**
 * Action Arena CPU player. Reads the sim state and returns one input frame per tick.
 *
 * It plays through the same inputs a human has (no state writes, no frame-perfect tricks): it sees
 * threats with a reaction delay, decides only every few ticks, and presses buttons for a few ticks
 * at a time. Level 1 is slow and sloppy, level 3 reacts fast but still misses sometimes.
 */
import { emptyButtons, neutralInput, type BotFn, type ButtonId, type InputFrame } from '@/core/contracts';
import { Rng } from '@/core/rng';
import { getKit } from '../kits';
import { kitsOf } from './ctx';
import { SUPER_MAX } from './constants';
import type { ArenaState, AttackButton, BotUse, FighterState, KitDef, Motion, SpecialDef } from './types';

interface Step { t: number; mx: number; my: number; b: ButtonId[] }

interface Mem {
  rng: Rng;
  /** Tick at which a pending reaction (throw break, finisher) fires, -1 none. */
  breakT: number;
  finT: number;
  queue: Step[];
  prev: Set<ButtonId>;
  target: number;
  targetT: number;
  decideT: number;
  /** Ring buffer of enemy acts for delayed perception. */
  seen: { act: string; move: string; hb: boolean; x: number; y: number }[][];
  lastX: number;
  stuckT: number;
  getupT: number;
  respawnT: number;
  /** Up was held last tick while recovering (released between presses). */
  prevUp: boolean;
  tick: number;
}

interface Level {
  /** Chance per incoming attack to block, break a throw, use the finisher, fire the super when ready. */
  block: number;
  breakThrow: number;
  finisher: number;
  superUse: number;
  /** Chance to throw a rival that blocks up close. */
  throwUse: number;
  /** Uses motions (true) or Easy specials when they are on. */
  motions: boolean;
  react: number;
  jitter: number;
  decide: number;
  shield: number;
  dodge: number;
  mistake: number;
  aggro: number;
  special: number;
  di: boolean;
  edgeCare: boolean;
}

const LEVELS: Record<1 | 2 | 3, Level> = {
  1: { block: 0.1, breakThrow: 0.15, finisher: 0.6, superUse: 0.3, throwUse: 0.15, motions: false, react: 28, jitter: 14, decide: 16, shield: 0.12, dodge: 0.05, mistake: 0.35, aggro: 0.45, special: 0.12, di: false, edgeCare: false },
  2: { block: 0.3, breakThrow: 0.4, finisher: 0.85, superUse: 0.6, throwUse: 0.35, motions: true, react: 16, jitter: 8, decide: 9, shield: 0.4, dodge: 0.15, mistake: 0.14, aggro: 0.7, special: 0.22, di: true, edgeCare: true },
  3: { block: 0.45, breakThrow: 0.65, finisher: 1, superUse: 0.9, throwUse: 0.5, motions: true, react: 9, jitter: 6, decide: 5, shield: 0.6, dodge: 0.25, mistake: 0.05, aggro: 0.85, special: 0.28, di: true, edgeCare: true },
};

const MEMS = new WeakMap<ArenaState, Mem[]>();
const HIST = 40;

function mem(state: ArenaState, p: number): Mem {
  let all = MEMS.get(state);
  if (!all) { all = []; MEMS.set(state, all); }
  if (!all[p]) {
    all[p] = {
      rng: new Rng((state.seed ^ (0x9e37 * (p + 1))) >>> 0), breakT: -1, finT: -1, queue: [], prev: new Set(), target: -1, targetT: 0, decideT: 0,
      seen: state.fighters.map(() => []), lastX: 0, stuckT: 0, getupT: -1, respawnT: -1, prevUp: false, tick: -1,
    };
  }
  return all[p];
}

function build(m: Mem, mx: number, my: number, held: ButtonId[]): InputFrame {
  const f = neutralInput();
  f.moveX = Math.max(-1, Math.min(1, mx));
  f.moveY = Math.max(-1, Math.min(1, my));
  f.held = emptyButtons();
  const now = new Set(held);
  for (const b of now) { f.held[b] = true; if (!m.prev.has(b)) f.pressed[b] = true; }
  for (const b of m.prev) if (!now.has(b)) f.released[b] = true;
  if (f.moveX > 0.5) f.held.right = true;
  if (f.moveX < -0.5) f.held.left = true;
  if (f.moveY > 0.5) f.held.down = true;
  if (f.moveY < -0.5) f.held.up = true;
  m.prev = now;
  return f;
}

const S = (t: number, mx = 0, my = 0, ...b: ButtonId[]): Step => ({ t, mx, my, b });

/** Stage extent: solid pieces define "on stage". */
function stageBounds(state: ArenaState): { left: number; right: number; top: number } {
  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  for (const p of state.stage.platforms) {
    if (p.kind !== 'solid' || !p.active) continue;
    left = Math.min(left, p.x);
    right = Math.max(right, p.x + p.w);
    top = Math.min(top, p.y);
  }
  if (!Number.isFinite(left)) { left = 200; right = 760; top = 420; }
  return { left, right, top };
}

/** The solid piece right above a point (its underside at or above y - 40), if any. */
function solidAbove(state: ArenaState, x: number, y: number): { x: number; w: number } | null {
  for (const p of state.stage.platforms) {
    if (p.kind !== 'solid' || !p.active || x < p.x - 14 || x > p.x + p.w + 14) continue;
    if (p.y + p.h <= y - 40) return p;
  }
  return null;
}

function floorBelow(state: ArenaState, x: number, y: number): number {
  let best = Infinity;
  for (const p of state.stage.platforms) {
    if (!p.active || x < p.x || x > p.x + p.w || p.y < y - 2) continue;
    best = Math.min(best, p.y);
  }
  return best;
}

const BUSY = new Set(['hitstun', 'stunned', 'grabbed', 'shieldbreak', 'entrance', 'ko', 'out', 'roll', 'airdodge', 'getup']);

function rangeOf(d: number): 'near' | 'mid' | 'far' {
  return d < 75 ? 'near' : d < 230 ? 'mid' : 'far';
}

/** Does the situation suit the way this special is meant to be used? (KitDef.botUse) */
function suits(use: BotUse, adx: number, dy: number, vulnerable: boolean): boolean {
  switch (use) {
    case 'approach': return adx >= 80 && adx <= 300 && Math.abs(dy) < 50;
    case 'zone': return adx >= 110 && Math.abs(dy) < 70;
    case 'punish': return adx < 100 && Math.abs(dy) < 50 && vulnerable;
    case 'close': return adx < 100 && Math.abs(dy) < 50;
    case 'antiair': return dy < -50 && adx < 130;
    case 'defend': return false;   // only used as a reaction, see reactSlot
  }
}

const BTN: Record<AttackButton, ButtonId> = { lp: 'x', hp: 'y', lk: 'a', hk: 'b' };

/** Pick a concrete button for a special's MotionButton. */
function buttonFor(sp: { button: string }, m: Mem): AttackButton {
  switch (sp.button) {
    case 'p': return m.rng.chance(0.5) ? 'lp' : 'hp';
    case 'k': return m.rng.chance(0.5) ? 'lk' : 'hk';
    case 'any': return 'lp';
    default: return sp.button as AttackButton;
  }
}

/** Stick steps for a two-direction motion and the press, relative to facing `fc`. */
function motionSteps(motion: Motion, fc: number, b: ButtonId): Step[] {
  switch (motion) {
    case 'bf': return [S(3, -fc, 0), S(1, 0, 0), S(2, fc, 0), S(2, fc, 0, b), S(3)];
    case 'db': return [S(3, 0, 1), S(2, -fc * 0.7, 0.7), S(2, -fc, 0), S(2, -fc, 0, b), S(3)];
    case 'df': return [S(3, 0, 1), S(2, fc * 0.7, 0.7), S(2, fc, 0), S(2, fc, 0, b), S(3)];
  }
}

/** Steps that fire a special: its motion, or Easy specials (direction + R1) for level 1 when on. */
function specialSteps(state: ArenaState, sp: SpecialDef, me: FighterState, m: Mem, lv: Level): Step[] {
  const fc = me.facing;
  if (!lv.motions && state.settings.easySpecials) {
    const mx = sp.easy === 'f' ? fc : sp.easy === 'b' ? -fc : 0;
    const my = sp.easy === 'd' ? 1 : 0;
    return [S(2, mx, my), S(2, mx, my, 'r'), S(3)];
  }
  return motionSteps(sp.motion, fc, BTN[buttonFor(sp, m)]);
}

/** Steps for one of the hero's combo strings. */
function stringSteps(kit: KitDef, m: Mem, dir: number): Step[] {
  const st = m.rng.pick(kit.strings);
  const out: Step[] = [S(1, dir * 0.2)];
  for (const step of st.steps) out.push(S(2, 0, 0, BTN[step.button]), S(m.rng.intRange(5, 8)));
  out.push(S(6));
  return out;
}

function specialFor(kit: KitDef, me: FighterState, adx: number, dy: number, vulnerable: boolean, m: Mem, lv: Level): SpecialDef | null {
  const opts = kit.specials.filter((sp) => (me.cooldowns[sp.move] ?? 0) <= 0 && sp.botUse !== 'defend' && suits(sp.botUse, adx, dy, vulnerable));
  if (!opts.length || m.rng.next() > Math.min(0.6, lv.special * 1.6)) return null;
  return m.rng.pick(opts);
}

/** Is the rival's current move (as seen) a low that must be crouch-blocked? */
function lowAttack(state: ArenaState, o: FighterState, moveId: string): boolean {
  const k = kitsOf(state)?.[o.index] ?? getKit(o.kitId);
  const mv = k.moves[moveId];
  return !!mv?.phases.some((ph) => ph.hitboxes?.some((h) => h.hit.level === 'low'));
}

function overheadAttack(state: ArenaState, o: FighterState, moveId: string): boolean {
  const k = kitsOf(state)?.[o.index] ?? getKit(o.kitId);
  const mv = k.moves[moveId];
  return !!mv?.phases.some((ph) => ph.hitboxes?.some((h) => h.hit.level === 'overhead'));
}

export const arenaBot: BotFn<ArenaState> = (state, p, level) => {
  const m = mem(state, p);
  const lv = LEVELS[level] ?? LEVELS[2];
  const me = state.fighters[p];
  // remember what enemies were doing (reaction delay reads the past)
  if (m.tick !== state.tick) {
    m.tick = state.tick;
    for (const o of state.fighters) {
      const h = m.seen[o.index];
      h.push({ act: o.act, move: o.moveId, hb: o.hbPhase >= 0 || o.act === 'attack', x: o.x, y: o.y });
      if (h.length > HIST) h.shift();
    }
  }
  if (!me || me.act === 'out' || me.act === 'ko' || state.phase === 'over') { m.queue.length = 0; return build(m, 0, 0, []); }
  if (state.freezeT > 0) return build(m, 0, 0, [...m.prev]);
  const kit = kitsOf(state)?.[p] ?? getKit(me.kitId);
  const sb = stageBounds(state);
  const centre = (sb.left + sb.right) / 2;
  const toCentre = me.x < centre ? 1 : -1;

  // ---- finisher window: the winner walks up and does the finisher (or L2); others wait
  if (state.phase === 'finish') {
    const fin = state.finish;
    if (fin.phase !== 'window' || fin.winner !== p) { m.queue.length = 0; return build(m, 0, 0, []); }
    if (m.finT < 0) m.finT = state.tick + m.rng.intRange(20, 70);
    if (m.queue.length) {
      const s = m.queue[0];
      if (--s.t <= 0) m.queue.shift();
      return build(m, s.mx, s.my, s.b);
    }
    if (state.tick >= m.finT) {
      m.finT = state.tick + 999;
      if (m.rng.next() < lv.finisher) {
        const fd = kit.finisher;
        m.queue = level >= 2 ? motionSteps(fd.motion, me.facing, BTN[buttonFor(fd, m)]) : [S(2, 0, 0, 'l2'), S(3)];
      }
    }
    return build(m, 0, 0, []);
  }
  m.finT = -1;

  // ---- grabbed: try to break the throw (L1) after a human-ish delay
  if (me.act === 'grabbed') {
    m.queue.length = 0;
    if (m.breakT < 0) m.breakT = m.rng.next() < lv.breakThrow ? state.tick + m.rng.intRange(2, 10) : state.tick + 999;
    if (state.tick >= m.breakT && state.tick < m.breakT + 3) return build(m, 0, 0, ['l']);
    return build(m, 0, 0, []);
  }
  m.breakT = -1;

  // ---- states where the only job is to survive
  if (me.act === 'hitstun' || me.act === 'stunned' || me.act === 'dazed') {
    m.queue.length = 0;
    return lv.di ? build(m, toCentre * 0.9, -0.5, []) : build(m, 0, 0, []);
  }
  if (me.act === 'knockdown') {
    if (m.getupT < 0) m.getupT = state.tick + m.rng.intRange(4, 22 - level * 4);
    if (state.tick >= m.getupT) { m.getupT = -1; return build(m, m.rng.chance(0.5) ? toCentre : 0, -1, []); }
    return build(m, 0, 0, []);
  }
  if (me.act === 'respawn') {
    if (m.respawnT < 0) m.respawnT = state.tick + m.rng.intRange(20, 70);
    if (state.tick >= m.respawnT) { m.respawnT = -1; return build(m, toCentre, 0, []); }
    return build(m, 0, 0, []);
  }
  if (me.act === 'tumble') m.queue.length = 0;

  // ---- under a solid block (e.g. standing on a pillar below the stage): get out sideways first,
  // or every jump and recovery bonks on the underside
  const roof = solidAbove(state, me.x, me.y);
  if (roof && me.y > sb.top + 6) {
    const out = me.x - roof.x < roof.x + roof.w - me.x ? -1 : 1;
    if (me.grounded || BUSY.has(me.act)) { m.queue.length = 0; return build(m, out, 0, []); }
  }
  const steerTo = roof && me.y > sb.top + 6 ? (me.x - roof.x < roof.x + roof.w - me.x ? -1 : 1) : toCentre;

  // ---- recovery: off stage or below the floor. Up = jump / double jump / recovery; R2 = air dodge.
  const offStage = me.x < sb.left - 4 || me.x > sb.right + 4 || me.y > sb.top + 6;
  if (offStage && !me.grounded) {
    m.queue.length = 0;
    const toCentre = steerTo;
    const below = me.y > sb.top - 20;
    const falling = me.vy > -1 && me.lvy > -4;
    if (me.act === 'attack') return build(m, toCentre, -1, []);   // steer recoveries / glides
    const upHeld = m.prevUp;
    // release up for one tick between presses so each press counts
    if (upHeld) { m.prevUp = false; return build(m, toCentre, 0, []); }
    if (falling && below && me.jumpsLeft > 0 && m.rng.next() > lv.mistake * 0.5) { m.prevUp = true; return build(m, toCentre, -1, []); }
    if (falling && (me.y > sb.top + 20 || (me.jumpsLeft === 0 && below)) && !me.recUsed) { m.prevUp = true; return build(m, toCentre * 0.6, -1, []); }
    if (falling && me.y > sb.top + 60 && !me.airDodgeUsed) return build(m, toCentre * 0.7, -0.7, ['r2']);
    return build(m, toCentre, 0, []);
  }
  m.prevUp = false;

  // ---- running a queued sequence
  if (m.queue.length && !BUSY.has(me.act)) {
    const s = m.queue[0];
    s.t--;
    if (s.t <= 0) m.queue.shift();
    return build(m, s.mx, s.my, s.b);
  }
  if (BUSY.has(me.act)) return build(m, 0, 0, []);
  if (me.act === 'attack') {
    // keep a string going: tap the next button inside the cancel window
    return build(m, 0, 0, []);
  }

  // ---- choose a target
  if (m.target < 0 || state.tick >= m.targetT || !isTargetable(state.fighters[m.target])) {
    let best = -1;
    let bd = Infinity;
    for (const o of state.fighters) {
      if (o.index === p || !isTargetable(o)) continue;
      const d = Math.abs(o.x - me.x) + Math.abs(o.y - me.y) * 0.7 + m.rng.next() * 40;
      if (d < bd) { bd = d; best = o.index; }
    }
    m.target = best;
    m.targetT = state.tick + 90;
  }
  const t = m.target >= 0 ? state.fighters[m.target] : null;

  // ---- reactive defence (sees the past): block (crouch block vs lows), roll, defensive specials
  const delay = Math.min(HIST - 1, lv.react + m.rng.int(lv.jitter + 1));
  if (me.grounded && me.act !== 'shield') {
    for (const o of state.fighters) {
      if (o.index === p || !isTargetable(o)) continue;
      const h = m.seen[o.index];
      const past = h[Math.max(0, h.length - 1 - delay)];
      if (!past || past.act !== 'attack') continue;
      const d = Math.abs(o.x - me.x);
      if (d > 110 || Math.abs(o.y - me.y) > 70) continue;
      const roll = m.rng.next();
      const react = kit.specials.find((sp) => sp.botUse === 'defend' && (me.cooldowns[sp.move] ?? 0) <= 0);
      if (react && roll < lv.shield * 0.1) {
        m.queue = specialSteps(state, react, me, m, lv);
        return build(m, 0, 0, []);
      }
      if (roll < lv.dodge * 0.2) {
        m.queue = [S(1, 0, 0, 'r2'), S(3, me.x < o.x ? -1 : 1, 0, 'r2'), S(6)];
        return build(m, 0, 0, ['r2']);
      }
      if (roll < lv.block * 0.3) {
        // crouch-block lows, stand against overheads, otherwise either
        const low = lowAttack(state, o, past.move);
        const high = overheadAttack(state, o, past.move);
        const crouch = low || (!high && m.rng.chance(0.3));
        m.queue = [S(m.rng.intRange(12, 24), 0, crouch ? 1 : 0, 'r2'), S(2)];
        return build(m, 0, crouch ? 1 : 0, ['r2']);
      }
    }
    // incoming projectiles: block, jump, or a ready shot answer
    for (const e of state.entities) {
      if (e.owner === p || (e.kind !== 'proj' && e.kind !== 'arc' && e.kind !== 'boom')) continue;
      const dx = me.x - e.x;
      if (Math.abs(dx) > 170 || Math.abs(e.y - (me.y - 30)) > 50 || Math.sign(e.vx) !== Math.sign(dx)) continue;
      if (m.rng.next() < lv.shield * 0.15) {
        const ans = shotAnswer(kit, me);
        if (ans && m.rng.chance(0.6)) {
          m.queue = specialSteps(state, ans, me, m, lv);
          return build(m, 0, 0, []);
        }
        m.queue = m.rng.chance(0.7) ? [S(18, 0, 0, 'r2'), S(2)] : [S(8, Math.sign(dx), -1), S(4, Math.sign(dx))];
        return build(m, 0, 0, []);
      }
    }
  }
  if (me.act === 'shield') return build(m, 0, 0, []);

  // a rival turtling up close gets thrown (throws beat block), checked every tick
  if (t && me.grounded && t.grounded && t.act === 'shield' && Math.abs(t.x - me.x) < 60 && Math.abs(t.y - me.y) < 30
    && m.rng.next() < lv.throwUse * 0.25) {
    const d = t.x >= me.x ? 1 : -1;
    m.queue = [S(2, d * 0.3, 0, 'l'), S(6)];
    return build(m, d, 0, []);
  }

  // ---- think only every few ticks
  if (state.tick < m.decideT) return keepMoving(m, me, t, sb, lv);
  m.decideT = state.tick + lv.decide + m.rng.int(lv.decide);

  // hazards: get away from the danger box
  const hz = state.hazard;
  if (hz && hz.phase !== 'idle' && Math.abs(hz.x - me.x) < hz.w / 2 + 70 && Math.abs(hz.y - (me.y - 30)) < hz.h / 2 + 60) {
    if (m.rng.next() > lv.mistake) {
      const away = me.x < hz.x ? -1 : 1;
      m.queue = me.grounded ? [S(10, away, -1), S(8, away)] : [S(10, away)];
      return build(m, 0, 0, []);
    }
  }
  // items: Throw (L1) picks up and throws
  if (me.heldItem >= 0 && t) {
    const dx = t.x - me.x;
    if (Math.abs(dx) < 280 && Math.abs(t.y - me.y) < 60 && Math.sign(dx) === me.facing) {
      m.queue = [S(2, 0, 0, 'l'), S(6)];
      return build(m, 0, 0, []);
    }
  } else if (state.items.length) {
    for (const it of state.items) {
      if (it.heldBy >= 0 || it.thrownBy >= 0 || !it.grounded) continue;
      const d = Math.abs(it.x - me.x);
      const td = t ? Math.abs(t.x - me.x) : 999;
      if (d < 160 && d < td && Math.abs(it.y - me.y) < 40) {
        if (d < 14 && it.kind === 'bomb') { m.queue = [S(2, 0, 0, 'l'), S(3)]; return build(m, 0, 0, []); }
        m.queue = [S(Math.min(20, Math.ceil(d / 4)), Math.sign(it.x - me.x))];
        return build(m, 0, 0, []);
      }
    }
  }
  if (!t) return build(m, toCentre * 0.5, 0, []);

  const dx = t.x - me.x;
  const adx = Math.abs(dx);
  const dy = t.y - me.y;
  const dir = dx >= 0 ? 1 : -1;
  const vulnerable = t.act === 'stunned' || t.act === 'shieldbreak' || t.act === 'knockdown' || t.act === 'getup'
    || (t.act === 'attack' && kitMoveRecovering(state, t));
  const sloppy = m.rng.next() < lv.mistake;

  // super when full and the rival is in reach
  if (me.meter >= SUPER_MAX && adx < 170 && Math.abs(dy) < 50 && !sloppy && m.rng.next() < lv.superUse * 0.5) {
    m.queue = [S(2, 0, 0, 'l2'), S(4)];
    return build(m, 0, 0, []);
  }

  if (me.grounded) {
    // throw a blocking or idle rival up close
    if (adx < 80 && Math.abs(dy) < 30 && t.grounded && (t.act === 'shield' ? m.rng.next() < lv.throwUse : m.rng.next() < lv.throwUse * 0.2)) {
      // step in to throw range first (the grab reaches about 40 px)
      const walk = Math.max(0, Math.ceil((adx - 38) / Math.max(1, kit.stats.runSpeed)));
      m.queue = walk > 0 ? [S(walk, dir), S(2, dir * 0.3, 0, 'l'), S(6)] : [S(2, dir * 0.3, 0, 'l'), S(6)];
      return build(m, dir, 0, []);
    }
    // signature overhead on stunned / crushed guards and crouching blockers
    if ((vulnerable || (t.act === 'shield' && t.crouching)) && adx < 70 && Math.abs(dy) < 40 && !sloppy && m.rng.next() < lv.aggro * 0.6) {
      m.queue = [S(2, me.facing, 0, 'y'), S(10)];
      return build(m, me.facing, 0, []);
    }
    const sp = specialFor(kit, me, adx, dy, vulnerable, m, lv);
    if (sp && !(lv.edgeCare && sp.botUse === 'approach' && nearEdge(me.x + dir * 120, sb))) {
      m.queue = specialSteps(state, sp, me, m, lv);
      return build(m, 0, 0, []);
    }
    // weapon: zoning shots when there is ammo
    if (me.ammo >= 1 && adx > 120 && adx < 420 && Math.abs(dy) < 50 && (me.cooldowns[kit.weapon.move] ?? 0) <= 0 && m.rng.next() < 0.35 + 0.1 * level) {
      m.queue = [S(2, 0, 0, 'r'), S(6)];
      return build(m, 0, 0, []);
    }
    if (adx < 50 && Math.abs(dy) < 36) {
      if (sloppy) return build(m, -dir, 0, []);
      const r = m.rng.next();
      // low pokes and sweeps against standing blockers, uppercut against jump-ins
      if (r < 0.14) { m.queue = [S(2, 0, 1, 'b'), S(14)]; return build(m, 0, 1, []); }
      if (r < 0.26) { m.queue = [S(2, 0, 1, 'y'), S(14)]; return build(m, 0, 1, []); }
      if (r < 0.36) { m.queue = [S(2, 0, 1, 'a'), S(8)]; return build(m, 0, 1, []); }
      m.queue = stringSteps(kit, m, dir);
      if (level === 3 && m.rng.chance(0.3)) m.queue.push(S(10, -dir));
      return build(m, dir * 0.6, 0, []);
    }
    if (dy < -70 && adx < 90) {
      // rival on a platform above: jump and attack
      m.queue = [S(10, dir * 0.5, -1), S(6, dir * 0.4), S(2, dir * 0.3, 0, 'y'), S(10, dir * 0.3)];
      return build(m, 0, 0, []);
    }
    if (dy > 60 && adx < 120) {
      // rival below: drop through (down twice)
      m.queue = [S(3, 0, 1), S(3, 0, 0), S(8, dir * 0.2, 1)];
      return build(m, 0, 0, []);
    }
    if (adx < 120 && Math.abs(dy) < 50 && m.rng.next() < 0.18 * lv.aggro) {
      // jump-in air attack (overhead)
      m.queue = [S(3, dir, -1), S(7, dir), S(2, dir, 0, m.rng.chance(0.5) ? 'b' : 'y'), S(14, dir * 0.3)];
      return build(m, dir, -1, []);
    }
  } else if (adx < 60 && Math.abs(dy) < 60) {
    m.queue = [S(2, dir * 0.5, 0, dy > 20 ? 'y' : 'b'), S(8, dir * 0.5)];
    return build(m, 0, 0, []);
  }
  return keepMoving(m, me, t, sb, lv);
};

/** A ready special that stops or returns shots (reflector, armour, shot-blocking wall). */
function shotAnswer(kit: KitDef, me: FighterState): SpecialDef | null {
  for (const sp of kit.specials) {
    if ((me.cooldowns[sp.move] ?? 0) > 0) continue;
    const tags = kit.moves[sp.move].tags;
    const wall = tags.includes('trap') && Object.entries(kit.entities).some(([k, e]) => k.startsWith(`${sp.move}_`) && e.blocksProjectiles);
    if (tags.includes('reflect') || (tags.includes('armor') && !tags.includes('dash')) || wall) return sp;
  }
  return null;
}

function isTargetable(o: FighterState | undefined): boolean {
  return !!o && o.act !== 'out' && o.act !== 'ko' && o.act !== 'respawn' && o.act !== 'dazed' && !o.eliminated;
}

function kitMoveRecovering(state: ArenaState, t: FighterState): boolean {
  const k = kitsOf(state)?.[t.index] ?? getKit(t.kitId);
  const mv = k.moves[t.moveId];
  return !!mv && t.phaseIdx === mv.phases.length - 1 && t.phaseT > 4;
}

function nearEdge(x: number, sb: { left: number; right: number }): boolean {
  return x < sb.left + 30 || x > sb.right - 30;
}

/** Default movement: walk toward the target, but not off the edge; hop over walls. */
function keepMoving(m: Mem, me: FighterState, t: FighterState | null, sb: { left: number; right: number; top: number }, lv: Level): InputFrame {
  if (!t) return build(m, 0, 0, []);
  const dx = t.x - me.x;
  const dir = dx >= 0 ? 1 : -1;
  let mx = Math.abs(dx) > 36 ? dir : 0;
  if (lv === LEVELS[1]) mx *= 0.7;
  if (me.grounded && lv.edgeCare && nearEdge(me.x + mx * 24, sb) && (mx < 0 ? me.x < sb.left + 60 : me.x > sb.right - 60)) mx = 0;
  // stuck against a wall or a step: jump
  if (me.grounded && Math.abs(me.x - m.lastX) < 0.2 && mx !== 0) m.stuckT++;
  else m.stuckT = 0;
  m.lastX = me.x;
  if (m.stuckT > 8) { m.stuckT = 0; m.queue = [S(12, mx, -1), S(6, mx)]; return build(m, mx, 0, []); }
  // rival high above on a platform: full jump
  if (me.grounded && t.y < me.y - 70 && Math.abs(dx) < 140 && m.rng.next() < 0.08) {
    m.queue = [S(12, mx * 0.5, -1), S(10, mx * 0.5)];
  }
  return build(m, mx, 0, []);
}
