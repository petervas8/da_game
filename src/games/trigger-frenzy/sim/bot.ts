import { neutralInput, SIM_HZ, type BotFn, type InputFrame } from '@/core/contracts';
import { Rng } from '@/core/rng';
import { TUNING } from '../data/tuning';
import { magForSpeed } from './crosshair';
import { pickTarget, thingValue } from './hits';
import type { Bandit, PlayerState, Thing, TriggerState } from './types';

/**
 * CPU shooter, three levels. It only reads state and returns an InputFrame.
 * Skill shows in: reaction delay, how fast it re-targets, how well it aims (offset from the centre),
 * how smoothly it approaches (gain), whether it leads moving targets, whether it checks for friendlies
 * before pulling the trigger, and whether it saves ammo for refills and bandits.
 * Randomness comes from a per-match Rng seeded from the state, so a seeded match replays exactly.
 */

interface Skill {
  think: number;        // ticks between target re-evaluations
  react: number;        // ticks before a new target is noticed
  noise: number;        // aim offset as a fraction of the target radius
  gain: number;         // approach gain (1/s)
  vmax: number;         // fastest sweep it will command (px/s)
  lead: number;         // 0 = no lead, 1 = full lead on moving targets
  friendlyCheck: number; // chance it checks what is under the crosshair before it fires
  fireR: number;        // fire when closer than this fraction of the radius
  slip: number;         // chance a goal is shot at too early, from just outside the target
  bandit: number;       // weight of the raccoon at the counter
  ammoCare: boolean;
  precision: boolean;
}

const SKILLS: Record<1 | 2 | 3, Skill> = {
  1: { think: 40, react: 38, noise: 1.0, gain: 5.2, vmax: 520, lead: 0, friendlyCheck: 0.25, fireR: 1.5, slip: 0, bandit: 0.8, ammoCare: false, precision: false },
  2: { think: 18, react: 20, noise: 0.5, gain: 8, vmax: 720, lead: 0.55, friendlyCheck: 0.9, fireR: 1.0, slip: 0.25, bandit: 1.4, ammoCare: true, precision: true },
  3: { think: 8, react: 9, noise: 0.18, gain: 11, vmax: 860, lead: 1, friendlyCheck: 1, fireR: 0.8, slip: 0.08, bandit: 2.4, ammoCare: true, precision: true },
};

interface Mem {
  rng: Rng;
  goal: number;        // id of the target, -1 none
  nextThink: number;
  retargetAt: number;
  offX: number;
  offY: number;
  shotRoll: boolean;   // true = looks under the crosshair for friendlies before firing
  early: boolean;      // this goal gets an early trigger pull
}

const memory = new WeakMap<TriggerState, Mem[]>();

function memFor(s: TriggerState, i: number): Mem {
  let list = memory.get(s);
  if (!list) { list = []; memory.set(s, list); }
  while (list.length <= i) {
    list.push({ rng: new Rng((s.seed ^ (0x9e3779b1 * (list.length + 1))) >>> 0), goal: -1, nextThink: 0, retargetAt: 0, offX: 0, offY: 0, shotRoll: true, early: false });
  }
  return list[i];
}

function velocityOf(s: TriggerState, th: Thing): { vx: number; vy: number } {
  switch (th.kind) {
    case 'drone': {
      const u = th.age / th.dur;
      return { vx: ((th.x1 - th.x0) / th.dur) * SIM_HZ, vy: (-th.arc * 4 * (1 - 2 * u) / th.dur) * SIM_HZ };
    }
    case 'disc':
    case 'gold': {
      const row = s.rows.find((r) => r.id === th.rowId);
      return { vx: row ? row.vx : 0, vy: 0 };
    }
    default:
      return { vx: th.vx, vy: 0 };
  }
}

const hash01 = (a: number, b: number): number => {
  let h = Math.imul(a + 0x7f4a7c15, 0x9e3779b1) ^ Math.imul(b + 0x1b873593, 0x85ebca6b);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12;
  return ((h >>> 0) % 10000) / 10000;
};

interface Cand { id: number; kind: 'thing' | 'bandit'; th?: Thing; b?: Bandit; x: number; y: number; r: number; value: number }

function candidates(s: TriggerState, p: PlayerState, sk: Skill, level: 1 | 2 | 3): Cand[] {
  const out: Cand[] = [];
  const lowAmmo = p.ammo <= 6 && p.hose <= 0;
  for (const b of s.bandits) {
    if (!b.hittable) continue;
    const grab = b.stage === 'grab';
    if (grab && b.t < sk.react * 0.6) continue;
    if (!grab && b.t < sk.react) continue;
    const urgency = grab ? 1 + (1 - b.grabLeft / b.grabTotal) * 2 : 0.3;
    const base = grab ? (b.hits >= 2 ? 160 : 100) : 30;
    out.push({ id: b.id, kind: 'bandit', b, x: b.x, y: b.y, r: b.r, value: base * sk.bandit * urgency * (grab ? 3 : 1) });
  }
  for (const th of s.things) {
    if (!th.hittable || th.kind === 'friendly' || th.age < sk.react) continue;
    let value = thingValue(th);
    switch (th.kind) {
      case 'crate': value = lowAmmo ? 140 : p.ammo < 14 ? 60 : 18; break;
      case 'bucket': value = lowAmmo ? 90 : p.ammo < 14 ? 30 : 8; break;
      case 'hose': value = p.hose > 0 ? 5 : lowAmmo ? 150 : 70; break;
      case 'drone': value *= 0.35 + 0.2 * level; break;
      default: break;
    }
    if (value <= 0) continue;
    out.push({ id: th.id, kind: 'thing', th, x: th.x, y: th.y, r: th.r, value });
  }
  return out;
}

function chooseGoal(s: TriggerState, p: PlayerState, sk: Skill, level: 1 | 2 | 3, m: Mem): Cand | null {
  let best: Cand | null = null;
  let bestScore = 0;
  for (const c of candidates(s, p, sk, level)) {
    const dist = Math.hypot(c.x - p.x, c.y - p.y);
    const travelTicks = (dist / sk.vmax) * SIM_HZ + 8;
    if (sk.ammoCare && p.ammo === 0 && p.hose <= 0 && !(c.th && (c.th.kind === 'crate' || c.th.kind === 'bucket' || c.th.kind === 'hose'))) continue;
    // Do not walk to something that leaves before we can get there.
    if (c.th && (c.th.kind === 'critter' || c.th.kind === 'bucket' || c.th.kind === 'hose') && c.th.life >= 0 && c.th.life < travelTicks + 6) continue;
    if (c.th && c.th.flipUp > 0 && level >= 2 && c.th.phase === 'up' && c.th.flipUp - c.th.t < travelTicks) continue;
    if (c.th && sk.ammoCare && p.ammo <= 3 && p.hose <= 0 && c.value < 50 && c.th.kind !== 'crate' && c.th.kind !== 'bucket') continue;
    // The more players, the more a distant row is somebody else's: favour what is close.
    const noise = 0.85 + 0.3 * hash01(c.id, p.index);
    const score = (c.value * noise) / (0.4 + dist / sk.vmax);
    if (score > bestScore) { bestScore = score; best = c; }
  }
  void m;
  return best;
}

function gauss(rng: Rng): number { return (rng.next() + rng.next() + rng.next() - 1.5) / 0.75; }

export const triggerBot: BotFn<TriggerState> = (s: TriggerState, simPlayer: number, level: 1 | 2 | 3): InputFrame => {
  const f = neutralInput();
  const p = s.players[simPlayer];
  if (!p || s.phase !== 'play') return f;
  const sk = SKILLS[level];
  const m = memFor(s, simPlayer);

  // Resolve the current goal.
  let goal: Cand | null = null;
  if (m.goal >= 0) {
    const b = s.bandits.find((x) => x.id === m.goal);
    if (b) goal = b.hittable ? { id: b.id, kind: 'bandit', b, x: b.x, y: b.y, r: b.r, value: 1 } : null;
    else {
      const th = s.things.find((x) => x.id === m.goal);
      goal = th && th.hittable ? { id: th.id, kind: 'thing', th, x: th.x, y: th.y, r: th.r, value: 1 } : null;
    }
    if (!goal) { m.goal = -1; m.retargetAt = s.tick + Math.round(sk.think * 0.5); }
  }
  // Raccoons at the counter interrupt anything else (a quick, wide-awake bot never lets one finish).
  const urgent = s.bandits.some((b) => b.stage === 'grab' && b.hittable);
  const goalIsBandit = goal !== null && goal.kind === 'bandit' && goal.b?.stage === 'grab';
  if (goal === null || s.tick >= m.nextThink || (urgent && !goalIsBandit && level >= 2)) {
    if (s.tick >= m.retargetAt || goal !== null) {
      const next = chooseGoal(s, p, sk, level, m);
      m.nextThink = s.tick + sk.think;
      if (next && (!goal || next.id !== goal.id)) {
        m.goal = next.id;
        goal = next;
        m.offX = gauss(m.rng) * sk.noise * next.r * 0.5;
        m.offY = gauss(m.rng) * sk.noise * next.r * 0.5;
        m.shotRoll = m.rng.chance(sk.friendlyCheck);
        m.early = m.rng.chance(sk.slip);
      } else if (!next && !goal) {
        m.goal = -1;
      }
    }
  }

  // Aim.
  if (goal) {
    const speedDist = Math.hypot(goal.x - p.x, goal.y - p.y);
    let ax = goal.x;
    let ay = goal.y;
    if (goal.th && sk.lead > 0) {
      const v = velocityOf(s, goal.th);
      const t = (speedDist / sk.vmax + 0.12) * sk.lead;
      ax += v.vx * t;
      ay += v.vy * t;
    }
    ax += m.offX;
    ay += m.offY;
    const ex = ax - p.x;
    const ey = ay - p.y;
    const dist = Math.hypot(ex, ey);
    const precise = sk.precision && dist < 40;
    let want = Math.min(sk.vmax, dist * sk.gain);
    if (precise) want = Math.min(want, 260);
    const need = precise ? want / TUNING.crosshair.precision : want;
    if (dist > 1.2 && want > 4) {
      const mag = Math.min(0.995, magForSpeed(need));
      f.moveX = (ex / dist) * mag;
      f.moveY = (ey / dist) * mag;
    }
    f.held.b = precise;

    // Fire.
    // A rookie keeps clicking on an empty launcher; better bots wait for a refill.
    const canFire = p.cooldown <= 1 && (p.ammo > 0 || p.hose > 0 || !sk.ammoCare);
    if (canFire) {
      const pick = pickTarget(s, p.x, p.y);
      const dGoal = Math.hypot(goal.x - p.x, goal.y - p.y);
      const reach = m.early ? goal.r + TUNING.aimSlop + 14 : goal.r * sk.fireR + 2;
      let ok = dGoal <= reach;
      if (ok && m.shotRoll && pick && pick.kind === 'thing' && pick.th.kind === 'friendly') ok = false;
      if (ok && sk.ammoCare && p.ammo <= 3 && p.hose <= 0 && goal.th && goal.th.kind !== 'crate' && goal.th.kind !== 'bucket' && thingValue(goal.th) < 50) ok = false;
      if (ok) {
        f.pressed.a = true;
        f.held.a = true;
      } else if (p.hose > 0) {
        f.held.a = false;
      }
    }
  } else {
    // Nothing to do: drift to the middle of the screen, ready.
    const ex = 480 - p.x;
    const ey = 300 - p.y;
    const dist = Math.hypot(ex, ey);
    if (dist > 30) {
      const mag = Math.min(0.5, magForSpeed(Math.min(260, dist * 2)));
      f.moveX = (ex / dist) * mag;
      f.moveY = (ey / dist) * mag;
    }
  }
  return f;
};
