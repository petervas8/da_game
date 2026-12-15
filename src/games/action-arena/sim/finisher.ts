/**
 * Health mode finisher (ARENA_V2 section 2): when the last rival hits 0 HP on stage, the match pauses
 * on "FINISH 'EM!" for FINISH_WINDOW ticks. The winner may still move; their finisher motion + button
 * (or L2) plays a short comic gag from kit data, then the match ends. No input: the loser just drops.
 *
 * The sim only times the gag steps and emits events; frames, props and captions are scene hints.
 */
import { FINISH_WINDOW } from './constants';
import { type Ctx, inPlay } from './ctx';
import { endMove, releaseGrab, setAct } from './fighter';
import { buttonMatches, motionAge } from './motion';
import { overlapsSolid } from './physics';
import type { FighterState } from './types';

export function noFinish(): import('./types').FinishState {
  return { phase: 'none', winner: -1, victim: -1, t: 0, step: 0, stepT: 0 };
}

/** True when this 0 HP should open the finisher window instead of a plain KO. */
export function canFinish(ctx: Ctx, v: FighterState): boolean {
  const s = ctx.state;
  if (s.settings.mode !== 'deathmatch' || s.phase !== 'playing' || s.rules.noFinisher) return false;
  if (s.finish.phase !== 'none' || v.eliminated || !inPlay(v)) return false;
  const left = s.fighters.filter((f) => !f.eliminated && f.index !== v.index);
  if (left.length !== 1 || !inPlay(left[0])) return false;
  // only over the stage (a floor right below, so the dazed loser lands on it): a 0 HP fall is a normal KO
  const b = s.stage.blast;
  if (!(v.x > b.x + 40 && v.x < b.x + b.w - 40 && v.y < b.y + b.h - 40)) return false;
  return s.stage.platforms.some((p) => p.active && v.x >= p.x + 4 && v.x <= p.x + p.w - 4 && p.y >= v.y - 2 && p.y - v.y < 260);
}

/**
 * Winner or loser left the screen during the finisher (a move carried them off, a moving platform):
 * the finisher is over, the winner still wins. Called by the KO check instead of a normal KO.
 */
export function finishInterrupted(ctx: Ctx): void {
  const s = ctx.state;
  if (s.phase !== 'finish') return;
  const w = s.fighters[s.finish.winner];
  const v = s.fighters[s.finish.victim];
  if (s.finish.phase === 'window') ctx.events.push({ type: 'finisherMissed', player: w.index, victim: v.index });
  finishOff(ctx, w, v);
}

export function startFinish(ctx: Ctx, v: FighterState): void {
  const s = ctx.state;
  const w = s.fighters.find((f) => !f.eliminated && f.index !== v.index)!;
  if (v.act === 'attack') endMove(ctx, v);
  if (v.grabbing >= 0) releaseGrab(ctx, v);
  if (w.grabbing === v.index) releaseGrab(ctx, w);
  v.pend = null;
  v.hitstop = 0;
  v.lvx = 0;
  v.lvy = 0;
  v.vx = 0;
  v.hp = 0;
  setAct(v, 'dazed');
  s.phase = 'finish';
  s.phaseT = 0;
  s.finish = { phase: 'window', winner: w.index, victim: v.index, t: FINISH_WINDOW, step: 0, stepT: 0 };
  ctx.events.push({ type: 'finishWindow', winner: w.index, victim: v.index, ticks: FINISH_WINDOW });
}

/**
 * Finisher handling inside a fighter's tick. Returns true when it took over this fighter (dazed loser,
 * winner frozen in the gag, or the winner just entered the finisher).
 */
export function finisherInput(ctx: Ctx, f: FighterState, dir: number): boolean {
  const s = ctx.state;
  const fin = s.finish;
  if (fin.phase === 'none') return false;
  if (f.index === fin.victim) return f.act === 'dazed';
  if (f.index !== fin.winner) return false;
  if (fin.phase === 'gag') return true;
  // window: L2, or the finisher motion + button, from anywhere
  const kit = ctx.kits[f.index];
  const fd = kit.finisher;
  const motionOk = !!f.btnBuf && f.btnBufT > 0 && buttonMatches(fd.button, f.btnBuf) && motionAge(f.dirHist, fd.motion) >= 0;
  if (f.superBuf <= 0 && !motionOk) return false;
  void dir;
  f.superBuf = 0;
  f.btnBuf = '';
  f.btnBufT = 0;
  beginGag(ctx, f);
  return true;
}

function beginGag(ctx: Ctx, w: FighterState): void {
  const s = ctx.state;
  const v = s.fighters[s.finish.victim];
  if (w.act === 'attack') endMove(ctx, w);
  // step up to the loser, facing them
  const side = w.x <= v.x ? -1 : 1;
  const st = ctx.kits[w.index].stats;
  const tx = v.x + side * 44;
  if (!overlapsSolid(s.stage.platforms, tx, v.y, st.width, st.height)) {
    w.x = tx;
    w.y = v.y;
    w.grounded = v.grounded;
    w.groundId = v.groundId;
  }
  w.facing = (-side) as 1 | -1;
  v.facing = side as 1 | -1;
  w.vx = 0; w.vy = 0; w.lvx = 0; w.lvy = 0;
  setAct(w, 'finisher');
  const fd = ctx.kits[w.index].finisher;
  s.finish = { ...s.finish, phase: 'gag', t: 0, step: 0, stepT: 0 };
  ctx.events.push({ type: 'finisher', player: w.index, victim: v.index, name: fd.name, caption: fd.caption });
  ctx.events.push({ type: 'finisherStep', player: w.index, victim: v.index, step: 0 });
  ctx.events.push({ type: 'voice', player: w.index, event: 'taunt' });
}

/** Per-tick: count the window down or play the gag; returns true when the match should end. */
export function stepFinish(ctx: Ctx): void {
  const s = ctx.state;
  const fin = s.finish;
  if (s.phase !== 'finish') return;
  const w = s.fighters[fin.winner];
  const v = s.fighters[fin.victim];
  if (fin.phase === 'window') {
    if (--fin.t > 0) return;
    ctx.events.push({ type: 'finisherMissed', player: w.index, victim: v.index });
    finishOff(ctx, w, v);
    return;
  }
  const steps = ctx.kits[w.index].finisher.steps;
  fin.t++;
  fin.stepT++;
  if (fin.stepT >= steps[fin.step].ticks) {
    if (fin.step + 1 >= steps.length) { finishOff(ctx, w, v); return; }
    fin.step++;
    fin.stepT = 0;
    ctx.events.push({ type: 'finisherStep', player: w.index, victim: v.index, step: fin.step });
  }
}

/** The loser is out; the winner wins. No KO blast: the gag (or the drop) was the ending. */
function finishOff(ctx: Ctx, w: FighterState, v: FighterState): void {
  const s = ctx.state;
  v.eliminated = true;
  v.outTick = s.tick;
  v.outOrder = ++s.outCount;
  v.stats.falls++;
  w.stats.kos++;
  setAct(v, 'ko');
  ctx.events.push({ type: 'eliminated', player: v.index, place: 2 });
  const gag = s.finish.phase === 'gag';
  s.phase = 'over';
  s.winner = w.index;
  s.endReason = gag ? 'finisher' : 'last-standing';
  if (w.act === 'finisher' || w.act === 'attack') setAct(w, w.grounded ? 'idle' : 'air');
  ctx.events.push({ type: 'matchEnd', winner: w.index, reason: s.endReason });
  ctx.events.push({ type: 'voice', player: w.index, event: 'victory' });
  if (w.hp >= w.maxHp) ctx.events.push({ type: 'noScratch', player: w.index });
}
