/** Match rules: KOs, respawns, eliminations, time limit, sudden death, placements. */
import { GAME_H, GAME_W, type Placement } from '@/core/contracts';
import {
  DM_FALL_DAMAGE, KO_TICKS, SHIELD_MAX, SUDDEN_DEATH_INTRO, SUDDEN_DEATH_MAX, SUDDEN_DEATH_PERCENT,
} from './constants';
import { clamp, type Ctx, centreY, inPlay } from './ctx';
import { endMove, leaveGround, releaseGrab, setAct } from './fighter';
import { finishInterrupted } from './finisher';
import { dropItem } from './items';
import { STATUS_KINDS, type FighterState, type KoDir } from './types';

/** Credit window for KOs after the last hit (10 s). */
const KO_CREDIT_TICKS = 600;

export function alive(ctx: Ctx): FighterState[] {
  return ctx.state.fighters.filter((f) => !f.eliminated);
}

/**
 * Knock a fighter out. `dir` null means "work it out": blast-zone side, or the launch direction
 * for a Deathmatch defeat at 0 HP.
 */
export function koFighter(ctx: Ctx, v: FighterState, dir: KoDir | null): void {
  const s = ctx.state;
  if (!inPlay(v) || v.eliminated) return;
  if (s.phase === 'finish' && (v.index === s.finish.winner || v.index === s.finish.victim)) {
    finishInterrupted(ctx);
    return;
  }
  const b = s.stage.blast;
  const cy = centreY(ctx, v);
  const outside = cy < b.y || cy > b.y + b.h || v.x < b.x || v.x > b.x + b.w;
  let d: KoDir = dir ?? 'bottom';
  if (!dir) {
    if (cy < b.y) d = 'top';
    else if (cy > b.y + b.h) d = 'bottom';
    else if (v.x < b.x) d = 'left';
    else if (v.x > b.x + b.w) d = 'right';
    else {
      const lx = v.lvx + (v.pend ? Math.cos((v.pend.angle * Math.PI) / 180) * v.pend.speed : 0);
      const ly = v.lvy + (v.pend ? Math.sin((v.pend.angle * Math.PI) / 180) * v.pend.speed : 0);
      d = Math.abs(lx) > Math.abs(ly) ? (lx < 0 ? 'left' : 'right') : ly < 0 ? 'top' : 'bottom';
    }
  }
  const by = v.lastHitBy >= 0 && v.lastHitBy !== v.index && s.tick - v.lastHitTick < KO_CREDIT_TICKS ? v.lastHitBy : -1;
  if (by >= 0) s.fighters[by].stats.kos++;
  else v.stats.selfDestructs++;
  v.stats.falls++;

  let eliminated: boolean;
  const sudden = s.phase === 'suddenDeath';
  if (s.settings.mode === 'deathmatch') {
    if (outside && v.hp > 0) v.hp = Math.max(0, v.hp - DM_FALL_DAMAGE);
    eliminated = v.hp <= 0 || sudden;
  } else {
    v.lives = Math.max(0, v.lives - 1);
    eliminated = v.lives <= 0 || sudden;
  }

  if (v.act === 'attack') endMove(ctx, v);
  if (v.grabbing >= 0) releaseGrab(ctx, v);
  if (v.grabbedBy >= 0) {
    const g = s.fighters[v.grabbedBy];
    if (g.grabbing === v.index) g.grabbing = -1;
    v.grabbedBy = -1;
  }
  if (v.heldItem >= 0) dropItem(ctx, v);
  ctx.events.push({
    type: 'ko', victim: v.index, by, dir: d, x: clamp(v.x, 0, GAME_W), y: clamp(cy, 0, GAME_H),
    livesLeft: s.settings.mode === 'knockout' ? v.lives : v.hp, eliminated,
  });
  ctx.events.push({ type: 'voice', player: v.index, event: 'ko' });
  setAct(v, 'ko');
  v.respawnT = KO_TICKS;
  v.pend = null;
  v.hitstop = 0;
  v.vx = 0; v.vy = 0; v.lvx = 0; v.lvy = 0;
  if (eliminated) {
    v.eliminated = true;
    v.outTick = s.tick;
    v.outOrder = ++s.outCount;
    ctx.events.push({ type: 'eliminated', player: v.index, place: alive(ctx).length + 1 });
  }
}

function pickRespawn(ctx: Ctx, f: FighterState): { x: number; y: number } {
  const pts = ctx.arena.respawns;
  let best = pts[0];
  let bestD = -1;
  for (const p of pts) {
    let d = 1e9;
    for (const o of ctx.state.fighters) {
      if (o === f || !inPlay(o)) continue;
      d = Math.min(d, Math.hypot(o.x - p.x, o.y - p.y));
    }
    if (d > bestD + 0.001) { bestD = d; best = p; }
  }
  return best;
}

export function respawn(ctx: Ctx, f: FighterState): void {
  const p = pickRespawn(ctx, f);
  f.x = p.x;
  f.y = p.y;
  f.vx = 0; f.vy = 0; f.lvx = 0; f.lvy = 0;
  leaveGround(f);
  setAct(f, 'respawn');
  if (ctx.state.settings.mode === 'knockout') f.damage = ctx.state.phase === 'suddenDeath' ? SUDDEN_DEATH_PERCENT : 0;
  for (const k of STATUS_KINDS) f.status[k] = 0;
  f.shieldHp = SHIELD_MAX;
  f.armorT = 0;
  f.drinkT = 0;
  f.bubble = false;
  f.hitstun = 0;
  f.comboCount = 0;
  f.stunChain = 0;
  f.jumpsLeft = ctx.kits[f.index].stats.airJumps + ctx.kits[f.index].mods.extraAirJumps;
  f.recUsed = false;
  f.airDodgeUsed = false;
  f.airOnceUsed.length = 0;
  f.lastHitBy = -1;
  f.juggle = 0;
  f.juggleLock = false;
  f.crouching = false;
  f.blink = true;
  ctx.events.push({ type: 'respawn', player: f.index, x: f.x, y: f.y });
}

/** KO timers and blast-zone checks. */
export function stepKos(ctx: Ctx): void {
  const s = ctx.state;
  const b = s.stage.blast;
  for (const f of s.fighters) {
    if (f.act === 'ko') {
      if (--f.respawnT <= 0) {
        if (f.eliminated) setAct(f, 'out');
        else respawn(ctx, f);
      }
      continue;
    }
    if (!inPlay(f) || f.act === 'respawn') continue;
    const cy = centreY(ctx, f);
    if (cy < b.y || cy > b.y + b.h || f.x < b.x || f.x > b.x + b.w) koFighter(ctx, f, null);
  }
}

/** Higher is better: lives then damage (Knockout) or HP (Deathmatch). */
export function standingOf(ctx: Ctx, f: FighterState): number {
  return ctx.state.settings.mode === 'deathmatch' ? f.hp : f.lives * 10000 - f.damage;
}

export function endMatch(ctx: Ctx, winner: number, reason: 'last-standing' | 'time' | 'sudden-death'): void {
  const s = ctx.state;
  s.phase = 'over';
  s.winner = winner;
  s.endReason = reason;
  ctx.events.push({ type: 'matchEnd', winner, reason });
  if (winner >= 0) ctx.events.push({ type: 'voice', player: winner, event: 'victory' });
  const w = s.fighters[winner];
  if (w && s.settings.mode === 'deathmatch' && w.hp >= w.maxHp) ctx.events.push({ type: 'noScratch', player: winner });
}

/** Ends the match when one (or no) fighter is left. Returns true if over. */
export function checkLastStanding(ctx: Ctx): boolean {
  const s = ctx.state;
  const left = alive(ctx);
  if (left.length > 1) return false;
  endMatch(ctx, left.length === 1 ? left[0].index : -1, s.phase === 'suddenDeath' ? 'sudden-death' : 'last-standing');
  return true;
}

/** Time is up: the leader wins; a tie for the lead starts sudden death among the leaders. */
export function timeUp(ctx: Ctx): void {
  const s = ctx.state;
  const left = alive(ctx);
  let best = -Infinity;
  for (const f of left) best = Math.max(best, standingOf(ctx, f));
  const leaders = left.filter((f) => standingOf(ctx, f) === best);
  // everyone else is out, ordered by their standing
  const losers = left.filter((f) => !leaders.includes(f)).sort((a, b) => standingOf(ctx, a) - standingOf(ctx, b));
  for (const f of losers) {
    f.standing = standingOf(ctx, f);
    f.eliminated = true;
    f.outTick = s.tick;
    f.outOrder = ++s.outCount;
    ctx.events.push({ type: 'eliminated', player: f.index, place: alive(ctx).length + 1 });
  }
  if (leaders.length === 1) { endMatch(ctx, leaders[0].index, 'time'); return; }
  startSuddenDeath(ctx, leaders.map((f) => f.index));
}

export function startSuddenDeath(ctx: Ctx, players: number[]): void {
  const s = ctx.state;
  s.phase = 'suddenDeathIntro';
  s.phaseT = 0;
  s.timeLeft = -1;
  s.entities = [];
  s.items = [];
  if (s.hazard) { s.hazard.phase = 'idle'; s.hazard.nextT = 60 * 20; s.hazard.x = -999; }
  const spawns = ctx.arena.spawns;
  players.forEach((i, n) => {
    const f = s.fighters[i];
    if (f.act === 'attack') endMove(ctx, f);
    if (f.grabbing >= 0) releaseGrab(ctx, f);
    f.heldItem = -1;
    const sp = spawns[n % spawns.length];
    f.x = sp.x; f.y = sp.y; f.vx = 0; f.vy = 0; f.lvx = 0; f.lvy = 0;
    f.pend = null; f.hitstop = 0; f.grabbedBy = -1;
    f.facing = sp.x < GAME_W / 2 ? 1 : -1;
    f.grounded = false;
    for (const k of STATUS_KINDS) f.status[k] = 0;
    f.damage = SUDDEN_DEATH_PERCENT;
    f.hp = 1;
    f.lives = 1;
    f.invulnT = 0;
    setAct(f, 'entrance');
  });
  for (const f of s.fighters) if (f.eliminated && f.act !== 'out') setAct(f, 'out');
  ctx.events.push({ type: 'suddenDeath', players });
  ctx.events.push({ type: 'countdown', n: SUDDEN_DEATH_INTRO / 60 });
}

/** Sudden death intro countdown and its hard cap. */
export function stepSuddenDeath(ctx: Ctx): void {
  const s = ctx.state;
  if (s.phase === 'suddenDeathIntro') {
    const left = SUDDEN_DEATH_INTRO - s.phaseT;
    if (left % 60 === 0 && left > 0 && left < SUDDEN_DEATH_INTRO) ctx.events.push({ type: 'countdown', n: left / 60 });
    if (s.phaseT >= SUDDEN_DEATH_INTRO) {
      s.phase = 'suddenDeath';
      s.phaseT = 0;
      ctx.events.push({ type: 'countdown', n: 0 });
      for (const f of s.fighters) if (!f.eliminated && f.act === 'entrance') setAct(f, f.grounded ? 'idle' : 'air');
    }
  } else if (s.phase === 'suddenDeath' && s.phaseT >= SUDDEN_DEATH_MAX) {
    // hard cap: most damage dealt during the match wins, then lowest index
    const left = alive(ctx).sort((a, b) => b.stats.damageDealt - a.stats.damageDealt || a.index - b.index);
    for (const f of left.slice(1).reverse()) {
      f.eliminated = true;
      f.outTick = s.tick;
      f.outOrder = ++s.outCount;
    }
    endMatch(ctx, left[0]?.index ?? -1, 'sudden-death');
  }
}

/** Placements by elimination order; same-tick eliminations break ties by KOs, then damage dealt. */
export function computePlacements(ctx: Ctx, slotOf: (i: number) => number): Placement[] {
  const fs = [...ctx.state.fighters];
  const key = (f: FighterState): number[] => [
    f.eliminated ? 0 : 1,
    f.eliminated ? f.outTick : standingOf(ctx, f),
    f.eliminated ? f.standing : 0,
    f.stats.kos,
    Math.round(f.stats.damageDealt),
  ];
  const cmp = (a: FighterState, b: FighterState): number => {
    const ka = key(a);
    const kb = key(b);
    for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return kb[i] - ka[i];
    return 0;
  };
  fs.sort((a, b) => cmp(a, b) || a.index - b.index);
  const out: Placement[] = [];
  fs.forEach((f, i) => {
    const rank = i > 0 && cmp(fs[i - 1], f) === 0 ? out[i - 1].rank : i + 1;
    const dmg = Math.round(f.stats.damageDealt);
    out.push({
      playerIndex: slotOf(f.index), rank, score: f.stats.kos,
      detail: `${f.stats.kos} KO${f.stats.kos === 1 ? '' : 's'} · ${dmg} dmg`,
    });
  });
  return out;
}
