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
import type { ArenaState, BotUse, FighterState, KitDef, MoveSlot } from './types';

interface Step { t: number; mx: number; my: number; b: ButtonId[] }

interface Mem {
  rng: Rng;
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
  tick: number;
}

interface Level {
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
  1: { react: 28, jitter: 14, decide: 16, shield: 0.12, dodge: 0.05, mistake: 0.35, aggro: 0.45, special: 0.12, di: false, edgeCare: false },
  2: { react: 16, jitter: 8, decide: 9, shield: 0.4, dodge: 0.15, mistake: 0.14, aggro: 0.7, special: 0.22, di: true, edgeCare: true },
  3: { react: 9, jitter: 6, decide: 5, shield: 0.6, dodge: 0.25, mistake: 0.05, aggro: 0.85, special: 0.28, di: true, edgeCare: true },
};

const MEMS = new WeakMap<ArenaState, Mem[]>();
const HIST = 40;

function mem(state: ArenaState, p: number): Mem {
  let all = MEMS.get(state);
  if (!all) { all = []; MEMS.set(state, all); }
  if (!all[p]) {
    all[p] = {
      rng: new Rng((state.seed ^ (0x9e37 * (p + 1))) >>> 0), queue: [], prev: new Set(), target: -1, targetT: 0, decideT: 0,
      seen: state.fighters.map(() => []), lastX: 0, stuckT: 0, getupT: -1, respawnT: -1, tick: -1,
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

function specialFor(kit: KitDef, me: FighterState, adx: number, dy: number, vulnerable: boolean, m: Mem, lv: Level): MoveSlot | null {
  const r = rangeOf(adx);
  const opts: MoveSlot[] = [];
  for (const slot of ['nspec', 'sspec', 'dspec'] as MoveSlot[]) {
    if ((me.cooldowns[slot] ?? 0) > 0) continue;
    const hint = kit.botHints?.[slot];
    if (hint === 'never' || hint === 'react') continue;
    const use = kit.botUse?.[slot];
    if (use) {
      if (suits(use, adx, dy, vulnerable)) opts.push(slot);
    } else if (hint ? hint === r || (hint === 'mid' && r === 'far' && slot === 'sspec') : r !== 'far') {
      if (Math.abs(dy) <= 60) opts.push(slot);
    }
  }
  // a matching situation is a reason to act: the chance is higher than for a blind special
  if (!opts.length || m.rng.next() > Math.min(0.6, lv.special * 1.6)) return null;
  return m.rng.pick(opts);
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
  const kit = kitsOf(state)?.[p] ?? getKit(me.kitId);
  const sb = stageBounds(state);
  const centre = (sb.left + sb.right) / 2;
  const toCentre = me.x < centre ? 1 : -1;

  // ---- states where the only job is to survive
  if (me.act === 'hitstun' || me.act === 'stunned' || me.act === 'grabbed') {
    m.queue.length = 0;
    // survival DI: toward the stage and up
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

  // ---- recovery: off stage or below the floor
  const offStage = me.x < sb.left - 4 || me.x > sb.right + 4 || me.y > sb.top + 6;
  if (offStage && !me.grounded) {
    m.queue.length = 0;
    const below = me.y > sb.top - 20;
    const falling = me.vy > -1 && me.lvy > -4;
    if (me.act === 'attack') return build(m, toCentre, -1, []);   // steer recoveries / glides
    if (falling && below && me.jumpsLeft > 0 && m.rng.next() > lv.mistake * 0.5) return build(m, toCentre, 0, ['a']);
    if (falling && (me.y > sb.top + 20 || (me.jumpsLeft === 0 && below)) && !me.recUsed) return build(m, toCentre * 0.6, -1, ['y']);
    if (falling && me.y > sb.top + 60 && !me.airDodgeUsed) return build(m, toCentre * 0.7, -0.7, ['b']);
    return build(m, toCentre, 0, []);
  }

  // ---- running a queued sequence
  if (m.queue.length && !BUSY.has(me.act)) {
    const s = m.queue[0];
    s.t--;
    if (s.t <= 0) m.queue.shift();
    return build(m, s.mx, s.my, s.b);
  }
  if (BUSY.has(me.act) || me.act === 'attack') return build(m, 0, 0, []);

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

  // ---- reactive defence (sees the past)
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
      const react = reactSlot(kit, me);
      if (react && roll < lv.shield * 0.1) {
        const my = react === 'dspec' ? 1 : react === 'uspec' ? -1 : 0;
        m.queue = [S(2, 0, my, 'y'), S(6)];
        return build(m, 0, my, []);
      }
      if (roll < lv.dodge * 0.25) {
        m.queue = [S(1, 0, 0, 'b'), S(3, me.x < o.x ? -1 : 1, 0, 'b'), S(6)];
        return build(m, 0, 0, ['b']);
      }
      if (roll < lv.shield * 0.12) {
        m.queue = [S(m.rng.intRange(10, 22), 0, 0, 'b'), S(2)];
        return build(m, 0, 0, ['b']);
      }
    }
    // incoming projectiles
    for (const e of state.entities) {
      if (e.owner === p || (e.kind !== 'proj' && e.kind !== 'arc' && e.kind !== 'boom')) continue;
      const dx = me.x - e.x;
      if (Math.abs(dx) > 120 || Math.abs(e.y - (me.y - 30)) > 50 || Math.sign(e.vx) !== Math.sign(dx)) continue;
      if (m.rng.next() < lv.shield * 0.1) {
        const shotSlot = shotAnswer(kit, me);
        if (shotSlot && m.rng.chance(0.6)) {
          const my = shotSlot === 'dspec' ? 1 : 0;
          m.queue = [S(2, 0, my, 'y'), S(6)];
          return build(m, 0, my, []);
        }
        m.queue = m.rng.chance(0.6) ? [S(14, 0, 0, 'b'), S(2)] : [S(10, Math.sign(dx), 0, 'a'), S(4)];
        return build(m, 0, 0, []);
      }
    }
  }
  if (me.act === 'shield') return build(m, 0, 0, []);

  // ---- think only every few ticks
  if (state.tick < m.decideT) return keepMoving(m, me, t, sb, lv);
  m.decideT = state.tick + lv.decide + m.rng.int(lv.decide);

  // hazards: get away from the danger box
  const hz = state.hazard;
  if (hz && hz.phase !== 'idle' && Math.abs(hz.x - me.x) < hz.w / 2 + 70 && Math.abs(hz.y - (me.y - 30)) < hz.h / 2 + 60) {
    if (m.rng.next() > lv.mistake) {
      m.queue = me.grounded ? [S(10, me.x < hz.x ? -1 : 1, 0, 'a'), S(8, me.x < hz.x ? -1 : 1)] : [S(10, me.x < hz.x ? -1 : 1)];
      return build(m, 0, 0, []);
    }
  }
  // items
  if (me.heldItem >= 0 && t) {
    const dx = t.x - me.x;
    if (Math.abs(dx) < 280 && Math.abs(t.y - me.y) < 60 && Math.sign(dx) === me.facing) {
      m.queue = [S(2, 0, 0, 'x'), S(6)];
      return build(m, 0, 0, []);
    }
  } else if (state.items.length) {
    for (const it of state.items) {
      if (it.heldBy >= 0 || it.thrownBy >= 0 || !it.grounded) continue;
      const d = Math.abs(it.x - me.x);
      const td = t ? Math.abs(t.x - me.x) : 999;
      if (d < 160 && d < td && Math.abs(it.y - me.y) < 40) {
        if (d < 14 && it.kind === 'bomb') { m.queue = [S(2, 0, 0, 'x'), S(3)]; return build(m, 0, 0, []); }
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
  const vulnerable = t.act === 'stunned' || t.act === 'shieldbreak' || t.act === 'shield' || (t.act === 'attack' && t.moveId.endsWith('_hit') === false && kitMoveRecovering(state, t));
  const sloppy = m.rng.next() < lv.mistake;

  if (me.grounded) {
    // charged Heavy on shields, broken shields, stunned or recovering foes
    if (vulnerable && adx < 70 && Math.abs(dy) < 40 && !sloppy && m.rng.next() < lv.aggro) {
      const charge = m.rng.intRange(0, t.act === 'shieldbreak' ? 30 : 8);
      m.queue = [S(1, dir * 0.3), S(13 + charge, 0, 0, 'x'), S(3)];
      return build(m, dir * 0.3, 0, []);
    }
    const sp = specialFor(kit, me, adx, dy, vulnerable, m, lv);
    if (sp && !(lv.edgeCare && sp === 'sspec' && nearEdge(me.x + dir * 120, sb))) {
      const my = sp === 'dspec' ? 1 : sp === 'uspec' ? -1 : 0;
      const mx = sp === 'sspec' ? dir : 0;
      m.queue = [S(1, sp === 'nspec' ? dir * 0.3 : 0), S(2, mx, my, 'y'), S(4, mx, my)];
      return build(m, sp === 'nspec' ? dir * 0.3 : 0, 0, []);
    }
    if (adx < 46 && Math.abs(dy) < 36) {
      if (sloppy) return build(m, -dir, 0, []);
      if (m.rng.next() < 0.18) { m.queue = [S(2, 0, -1, 'x'), S(6)]; return build(m, 0, 0, []); }
      m.queue = [S(2, dir * 0.2, 0, 'x'), S(4), S(2, 0, 0, 'x'), S(4), S(2, 0, 0, 'x'), S(10)];
      if (level === 3 && m.rng.chance(0.3)) m.queue.push(S(10, -dir));
      return build(m, dir * 0.6, 0, []);
    }
    if (dy < -70 && adx < 90) {
      // foe on a platform above: jump and attack
      m.queue = [S(10, dir * 0.5, 0, 'a'), S(6, dir * 0.4), S(2, dir * 0.3, 0, 'x'), S(10, dir * 0.3)];
      return build(m, 0, 0, []);
    }
    if (dy > 60 && adx < 120) {
      // foe below: drop through
      m.queue = [S(10, dir * 0.2, 1)];
      return build(m, 0, 0, []);
    }
    if (adx < 110 && Math.abs(dy) < 50 && m.rng.next() < 0.18 * lv.aggro) {
      // jump-in air attack
      m.queue = [S(3, dir, 0, 'a'), S(7, dir), S(2, dir, 0, 'x'), S(14, dir * 0.3)];
      return build(m, dir, 0, []);
    }
  } else if (adx < 60 && Math.abs(dy) < 60) {
    if (dy > 20) { m.queue = [S(2, 0, 1, 'x'), S(6)]; return build(m, 0, 0, []); }
    m.queue = [S(2, dir * 0.5, 0, 'x'), S(8, dir * 0.5)];
    return build(m, 0, 0, []);
  }
  return keepMoving(m, me, t, sb, lv);
};

function reactSlot(kit: KitDef, me: FighterState): MoveSlot | null {
  for (const slot of ['nspec', 'sspec', 'dspec'] as MoveSlot[]) {
    if ((kit.botHints?.[slot] === 'react' || kit.botUse?.[slot] === 'defend') && (me.cooldowns[slot] ?? 0) <= 0) return slot;
  }
  return null;
}

/** A ready special that stops or returns shots (reflector, armour, shot-blocking wall). */
function shotAnswer(kit: KitDef, me: FighterState): MoveSlot | null {
  for (const slot of ['nspec', 'sspec', 'dspec'] as MoveSlot[]) {
    if ((me.cooldowns[slot] ?? 0) > 0) continue;
    const tags = kit.moves[slot].tags;
    const wall = tags.includes('trap') && Object.entries(kit.entities).some(([k, e]) => k.startsWith(`${slot}_`) && e.blocksProjectiles);
    if (tags.includes('reflect') || (tags.includes('armor') && !tags.includes('dash')) || wall) return slot;
  }
  return null;
}

function isTargetable(o: FighterState | undefined): boolean {
  return !!o && o.act !== 'out' && o.act !== 'ko' && o.act !== 'respawn' && !o.eliminated;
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
  if (m.stuckT > 8) { m.stuckT = 0; m.queue = [S(12, mx, 0, 'a'), S(6, mx)]; return build(m, mx, 0, []); }
  // foe high above on a platform: full jump
  if (me.grounded && t.y < me.y - 70 && Math.abs(dx) < 140 && m.rng.next() < 0.08) {
    m.queue = [S(12, mx * 0.5, 0, 'a'), S(10, mx * 0.5)];
  }
  return build(m, mx, 0, []);
}
