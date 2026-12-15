import { GAME_W, type GameSim, type InputFrame, type Placement, type SettingValue } from '@/core/contracts';
import { levelsToPlay, startLevelFrom } from '@/core/progress/ladder';
import { Rng } from '@/core/rng';
import { triggerFrenzyDef } from '../def';
import { medalFor, TUNING, type Difficulty } from '../data/tuning';
import { THEME_IDS, type ThemeId } from '../data/themes';
import { buildWave } from '../data/waves';
import { stepAimer } from './crosshair';
import type { Ctx } from './ctx';
import { initDirector, runDirector } from './director';
import { finalizeRows, resolveShots, type Shot } from './hits';
import type { LevelCard, PlayerState, TriggerEvent, TriggerState } from './types';
import { blankBandit, updateBandits, updateThings } from './world';

export interface TriggerSimConfig {
  players: number;
  settings: Record<string, SettingValue>;
  seed: number;
}

export interface TriggerSim extends GameSim<TriggerState, TriggerEvent> {
  readonly ctx: Ctx;
}

const F = TUNING.fire;
const A = TUNING.ammo;

function newPlayer(i: number, n: number): PlayerState {
  return {
    index: i, x: Math.round(((i + 1) * GAME_W) / (n + 1)), y: TUNING.crosshair.startY, vx: 0, vy: 0, ramp: 0, precise: false,
    ammo: A.start, cooldown: 0, buffer: 0, hose: 0, empty: 0, shots: 0, hits: 0, friendlyHits: 0, fullRows: 0,
    critterPoints: 0, targetPoints: 0, penalty: 0, base: 0, score: 0, totalShots: 0, totalHits: 0, totalFriendlyHits: 0,
    lastShotTick: -1000,
  };
}

function num(v: SettingValue | undefined, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

/** Rank by total score. Equal scores share a rank (1, 1, 3, ...). */
export function rankScores(scores: readonly number[]): number[] {
  return scores.map((sc) => 1 + scores.filter((o) => o > sc).length);
}

export function createTriggerSim(config: TriggerSimConfig): TriggerSim {
  const n = Math.max(1, Math.min(4, Math.floor(config.players)));
  const rng = new Rng(config.seed);
  const levelCount = Math.max(1, Math.round(num(config.settings.levels, 3)));
  const dRaw = String(config.settings.difficulty ?? 'normal');
  const difficulty: Difficulty = dRaw === 'easy' || dRaw === 'hard' ? dRaw : 'normal';
  const themeSetting = String(config.settings.theme ?? 'level');
  const fixed = (THEME_IDS as readonly string[]).includes(themeSetting) ? (themeSetting as ThemeId) : null;
  // Which ladder levels this match plays (start level from the settings, then `levels` in a row).
  const ladder = triggerFrenzyDef.ladder ?? [];
  const firstLevel = startLevelFrom(config.settings, ladder.length);
  const plan = levelsToPlay(ladder, firstLevel, levelCount);
  const levelCountPlayed = plan.length;
  const ladderIndex = (index: number): number => firstLevel - 1 + index;

  const pickTheme = (prev: ThemeId | null, index: number): ThemeId => {
    if (fixed) return fixed;
    if (themeSetting !== 'random') {
      const loc = plan[index]?.location;
      return (THEME_IDS as readonly string[]).includes(loc) ? (loc as ThemeId) : 'studio';
    }
    const pool = THEME_IDS.filter((t) => t !== prev);
    return pool[rng.int(pool.length)];
  };
  const firstTheme = pickTheme(null, 0);

  const state: TriggerState = {
    seed: config.seed, tick: 0, phase: 'intro', phaseTick: 0, levelIndex: 0, levelCount: levelCountPlayed, difficulty, themeSetting,
    startLevel: firstLevel, ladderLevel: firstLevel, goalDone: 0, goal: 0,
    theme: firstTheme, levelTick: 0, timeLeft: TUNING.flow.levelLimitTicks,
    wave: buildWave(firstTheme, ladderIndex(0), difficulty, n),
    players: Array.from({ length: n }, (_, i) => newPlayer(i, n)),
    things: [], bandits: [], rows: [], banditsTotal: 0, banditsChased: 0, cards: [], levelTicks: [], endReason: null,
    directorOn: true, streamNext: [], busy: {}, pending: [], nextId: 1,
  };
  const ctx: Ctx = { s: state, rng, ev: [] };
  let over = false;
  /** Events produced before the first step (level 1 start); handed out with the first tick. */
  let carry: TriggerEvent[] = [];

  function startLevel(c: Ctx, index: number): void {
    const s = c.s;
    s.levelIndex = index;
    s.theme = index === 0 ? firstTheme : pickTheme(s.theme, index);
    s.ladderLevel = firstLevel + index;
    s.wave = buildWave(s.theme, ladderIndex(index), s.difficulty, n);
    s.goal = s.wave.goal;
    s.goalDone = 0;
    s.phase = 'intro';
    s.phaseTick = 0;
    s.levelTick = 0;
    s.timeLeft = Math.round(s.wave.limitS * 60);
    s.things = [];
    s.rows = [];
    s.bandits = s.wave.bandits.map((b, i) => blankBandit(s, i, {
      wait: Math.max(90, Math.round(b.atS * 60 + c.rng.range(-45, 45))),
    }));
    s.banditsTotal = s.bandits.length;
    s.banditsChased = 0;
    s.endReason = null;
    for (const p of s.players) {
      p.ammo = A.start; p.cooldown = 0; p.buffer = 0; p.hose = 0; p.empty = 0;
      p.shots = 0; p.hits = 0; p.friendlyHits = 0; p.fullRows = 0;
      p.critterPoints = 0; p.targetPoints = 0; p.penalty = 0; p.base = p.score;
    }
    initDirector(c);
    const lv = plan[index];
    c.ev.push({
      type: 'level_start', level: index + 1, ladderLevel: s.ladderLevel, levelId: lv?.id ?? '', name: lv?.name ?? '', intro: lv?.intro ?? '',
      stars: lv?.stars ?? 1, theme: s.theme, bandits: s.banditsTotal, goal: s.goal,
    });
  }

  function endLevel(c: Ctx, reason: 'cleared' | 'timeout'): void {
    const s = c.s;
    s.endReason = reason;
    const cards: LevelCard[] = s.players.map((p) => {
      const accuracy = p.shots > 0 ? p.hits / p.shots : 0;
      const accuracyBonus = Math.round(accuracy * TUNING.points.accuracyMax);
      const levelTotal = p.critterPoints + p.targetPoints + p.penalty + accuracyBonus;
      return {
        player: p.index, level: s.ladderLevel, theme: s.theme, critterPoints: p.critterPoints,
        targetPoints: p.targetPoints, friendlyPenalty: p.penalty, friendlyHits: p.friendlyHits, shots: p.shots,
        hits: p.hits, accuracy, accuracyBonus, levelTotal, runningTotal: p.base + levelTotal, fullRows: p.fullRows,
        medal: medalFor(ladderIndex(s.levelIndex), levelTotal),
      };
    });
    s.players.forEach((p, i) => { p.score = cards[i].runningTotal; p.hose = 0; });
    // Raccoons still on the loose when the timer ends are called off.
    for (const b of s.bandits) {
      if (b.stage === 'done' || b.stage === 'flee') continue;
      if (b.stage !== 'queued') c.ev.push({ type: 'despawn', id: b.id, kind: 'bandit' });
      b.stage = 'done';
      b.hittable = false;
    }
    s.cards.push(cards);
    s.levelTicks.push(s.levelTick);
    s.phase = 'clear';
    s.phaseTick = 0;
    c.ev.push({ type: 'level_end', level: s.levelIndex + 1, reason, cards });
  }

  function movePlayers(inputs: readonly InputFrame[]): void {
    state.players.forEach((p, i) => { if (inputs[i]) stepAimer(p, inputs[i]); });
  }

  /** Cooldowns, ammo, the dry click, the hose and the emergency drip. Returns the shots fired. */
  function handleFire(c: Ctx, inputs: readonly InputFrame[]): Shot[] {
    const shots: Shot[] = [];
    for (const p of c.s.players) {
      const f = inputs[p.index];
      if (!f) continue;
      if (p.cooldown > 0) p.cooldown--;
      if (p.buffer > 0) p.buffer--;
      if (f.pressed.a || f.pressed.x) p.buffer = F.buffer;
      const held = f.held.a || f.held.x;
      const hose = p.hose > 0;
      if (p.cooldown === 0 && (p.buffer > 0 || (hose && held))) {
        if (hose || p.ammo > 0) {
          if (!hose) p.ammo--;
          p.cooldown = F.cooldown;
          p.buffer = 0;
          p.shots++;
          p.totalShots++;
          p.lastShotTick = c.s.tick;
          shots.push({ player: p.index, x: p.x, y: p.y });
          c.ev.push({ type: 'shot', player: p.index, x: p.x, y: p.y, hose, ammo: p.ammo });
        } else {
          p.cooldown = F.dryCooldown;
          p.buffer = 0;
          c.ev.push({ type: 'dry', player: p.index, x: p.x, y: p.y });
        }
      }
      if (p.hose > 0) {
        p.hose--;
        if (p.hose === 0) c.ev.push({ type: 'hose_end', player: p.index });
      }
      if (p.ammo === 0 && p.hose === 0) {
        if (++p.empty >= A.dripAfter) {
          p.ammo = Math.min(A.max, A.drip);
          p.empty = 0;
          c.ev.push({ type: 'refill', player: p.index, source: 'drip', amount: A.drip, ammo: p.ammo });
        }
      } else p.empty = 0;
    }
    return shots;
  }

  function step(inputs: readonly InputFrame[]): TriggerEvent[] {
    const c = ctx;
    c.ev = carry;
    carry = [];
    const s = c.s;
    if (over) return c.ev;
    s.tick++;
    s.phaseTick++;

    switch (s.phase) {
      case 'intro':
        movePlayers(inputs);
        if (s.phaseTick >= TUNING.flow.introTicks) {
          s.phase = 'play';
          s.phaseTick = 0;
          c.ev.push({ type: 'go', level: s.levelIndex + 1 });
        }
        break;
      case 'play': {
        const shots = handleFire(c, inputs);
        resolveShots(c, shots);
        finalizeRows(c);
        movePlayers(inputs);
        s.levelTick++;
        s.timeLeft--;
        runDirector(c);
        updateThings(c);
        updateBandits(c);
        if (s.goal > 0 ? s.goalDone >= s.goal : s.banditsChased >= s.banditsTotal) endLevel(c, 'cleared');
        else if (s.timeLeft <= 0) endLevel(c, 'timeout');
        break;
      }
      case 'clear':
        movePlayers(inputs);
        updateThings(c);
        updateBandits(c);
        if (s.phaseTick >= TUNING.flow.clearTicks) {
          if (s.levelIndex + 1 >= s.levelCount) {
            s.phase = 'over';
            over = true;
            c.ev.push({ type: 'match_end', placements: placementsNow() });
          } else {
            s.phase = 'card';
            s.phaseTick = 0;
          }
        }
        break;
      case 'card': {
        movePlayers(inputs);
        const skip = s.phaseTick >= TUNING.flow.cardSkipAfter && inputs.some((f) => f?.pressed.y);
        if (skip || s.phaseTick >= TUNING.flow.cardTicks) {
          c.ev.push({ type: 'card_end', level: s.levelIndex + 1 });
          startLevel(c, s.levelIndex + 1);
        }
        break;
      }
      default: break;
    }
    return c.ev;
  }

  function placementsNow(): Placement[] {
    const scores = state.players.map((p) => p.score);
    const ranks = rankScores(scores);
    return state.players
      .map((p, i): Placement => ({
        playerIndex: p.index, rank: ranks[i], score: p.score,
        detail: `${p.totalShots > 0 ? Math.round((100 * p.totalHits) / p.totalShots) : 0}% accuracy`,
      }))
      .sort((a, b) => a.rank - b.rank || a.playerIndex - b.playerIndex);
  }

  startLevel(ctx, 0);
  carry = ctx.ev;

  return {
    state,
    ctx,
    step,
    get over() { return over; },
    placements: placementsNow,
  };
}
