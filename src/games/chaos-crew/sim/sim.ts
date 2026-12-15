import type { GameSim, InputFrame, Placement, SettingValue } from '@/core/contracts';
import { Rng } from '@/core/rng';
import { levelsToPlay, startLevelFrom } from '@/core/progress/ladder';
import { ARENA_IDS, ARENAS, PICKABLE_ARENAS } from '../data/arenas';
import { GUEST_TYPES } from '../data/guests';
import { CHAOS_LADDER, isDifficulty, LEVELS, levelNumbers, populationTarget, type Difficulty } from '../data/levels';
import { FIELD, TUNING } from '../data/tuning';
import type { Ctx } from './ctx';
import { directorStep, fillInitial, updateDancers } from './dancers';
import { createObstacles, updateObstacles } from './geometry';
import {
  advanceLeader,
  catchDancers,
  collideLeaders,
  collideLines,
  collideSelf,
  collideSolids,
  createLeader,
  recordPath,
  steerLeader,
  tickLeaderTimers,
} from './leaders';
import { setupMechanics, updateBouncers, updateLightAndSpot, updateMechanics } from './mechanics';
import { ageFollowers, pathTrim } from './path';
import { scheduleFirstPickup, updatePickups } from './pickups';
import { buildCard } from './scoring';
import type { ArenaId, ChaosEvent, ChaosState, GuestType, LevelPlan } from './types';

export interface ChaosConfig {
  /** Number of players (1..4). */
  players: number;
  settings: Record<string, SettingValue>;
  seed: number;
  /** Optional PlayerSlot.index of each sim player, used for `Placement.playerIndex`. Default 0..n-1. */
  slotIndices?: number[];
}

export interface ChaosSim extends GameSim<ChaosState, ChaosEvent> {
  /** Parsed settings actually used. `levels` is the number of levels this match plays. */
  readonly options: { levels: number; difficulty: Difficulty; arena: string; startLevel: number };
}

type Options = ChaosSim['options'];

/**
 * Settings -> options. The ladder decides which levels play: `startLevel` (1-based, from the
 * "Start at level" setting) and then `levels` in a row, clamped at the end of the ladder.
 */
function parseOptions(settings: Record<string, SettingValue>): Options {
  const lv = Number(settings.levels);
  const count = Number.isFinite(lv) && lv >= 1 ? Math.min(LEVELS.length, Math.floor(lv)) : 3;
  const startLevel = startLevelFrom(settings, LEVELS.length);
  const levels = levelsToPlay(CHAOS_LADDER, startLevel, count).length;
  const difficulty: Difficulty = isDifficulty(settings.difficulty) ? settings.difficulty : 'normal';
  const a = String(settings.arena ?? 'ladder');
  const arena = a === 'random' || a === 'ladder' || (ARENA_IDS as readonly string[]).includes(a) ? a : 'ladder';
  return { levels, difficulty, arena, startLevel };
}

/**
 * Arena order for the match. 'ladder' = each level's own map; random = shuffled rounds of every
 * pickable arena, never the same twice in a row; anything else pins one arena.
 */
function buildArenaOrder(c: Ctx, opts: Options): ArenaId[] {
  const levels = opts.levels;
  if (opts.arena === 'ladder') {
    return Array.from({ length: levels }, (_, i) => LEVELS[opts.startLevel - 1 + i].arena);
  }
  if (opts.arena !== 'random') return Array.from({ length: levels }, () => opts.arena as ArenaId);
  const order: ArenaId[] = [];
  while (order.length < levels) {
    const round = c.rng.shuffle([...PICKABLE_ARENAS]);
    if (order.length > 0 && round[0] === order[order.length - 1]) round.push(round.shift() as ArenaId);
    order.push(...round);
  }
  return order.slice(0, levels);
}

export function createChaosSim(config: ChaosConfig): ChaosSim {
  const players = Math.max(1, Math.min(4, Math.floor(config.players)));
  const opts = parseOptions(config.settings);
  const slotOf = (i: number): number => config.slotIndices?.[i] ?? i;

  const state: ChaosState = {
    tick: 0,
    phase: 'intro',
    phaseTick: 0,
    level: 1,
    levelCount: opts.levels,
    plan: {
      level: 1,
      ladderLevel: 1,
      ladderId: LEVELS[0].id,
      arena: 'wedding_hall',
      bonus: false,
      vip: 'waiter',
      quota: 0,
      hearts: 30,
      population: 20,
      powerups: true,
      specials: true,
      bouncers: 0,
    },
    playerCount: players,
    field: { ...FIELD },
    obstacles: [],
    spawns: [],
    leaders: [],
    dancers: [],
    pickups: [],
    heartsTotal: 30,
    heartsLeft: 30,
    ticksLeft: 30 * TUNING.heartTicks,
    freezeTicks: 0,
    freezeOwner: -1,
    levelTick: 0,
    playTick: 0,
    cards: [],
    history: [],
    totals: new Array<number>(players).fill(0),
    matchStats: {
      bestLine: new Array<number>(players).fill(0),
      catches: new Array<number>(players).fill(0),
      crashes: new Array<number>(players).fill(0),
      freed: new Array<number>(players).fill(0),
    },
    ready: new Array<boolean>(players).fill(false),
    runFailed: false,
    arenaOrder: [],
    ladderOrder: [],
    bouncers: [],
    light: 1,
    spotlight: null,
  };

  const c: Ctx = {
    state,
    rng: new Rng(config.seed),
    events: [],
    arena: ARENAS.wedding_hall,
    difficulty: opts.difficulty,
    arenaSetting: opts.arena,
    nextId: 1,
    directorCooldown: 0,
    pickupTimer: 0,
    elevatorTimer: 0,
  };
  state.arenaOrder = buildArenaOrder(c, opts);
  state.ladderOrder = Array.from({ length: opts.levels }, (_, i) => opts.startLevel + i);

  let lastVip: GuestType | null = null;

  function startLevel(level: number): void {
    const ladderLevel = state.ladderOrder[level - 1] ?? 1;
    const row = LEVELS[ladderLevel - 1];
    const nums = levelNumbers(row, players, opts.difficulty);
    const arenaId = state.arenaOrder[level - 1] ?? row.arena;
    let vip: GuestType;
    do {
      vip = c.rng.pick(GUEST_TYPES);
    } while (vip === lastVip && GUEST_TYPES.length > 1);
    lastVip = vip;
    const plan: LevelPlan = {
      level,
      ladderLevel,
      ladderId: row.id,
      arena: arenaId,
      bonus: nums.bonus,
      vip,
      quota: nums.quota,
      hearts: nums.hearts,
      population: populationTarget(players, nums.bonus, opts.difficulty),
      powerups: row.powerups,
      specials: row.specials,
      bouncers: row.bouncers,
    };
    c.arena = ARENAS[arenaId];
    state.level = level;
    state.plan = plan;
    state.obstacles = createObstacles(c.arena);
    state.spawns = c.arena.spawns.map((s) => ({ ...s }));
    state.leaders = [];
    for (let i = 0; i < players; i++) state.leaders.push(createLeader(i, state.spawns[i]));
    state.dancers = [];
    state.pickups = [];
    state.heartsTotal = nums.hearts;
    state.heartsLeft = nums.hearts;
    state.ticksLeft = nums.hearts * TUNING.heartTicks;
    state.freezeTicks = 0;
    state.freezeOwner = -1;
    state.levelTick = 0;
    state.playTick = 0;
    state.cards = [];
    state.ready.fill(false);
    c.directorCooldown = 0;
    setupMechanics(c);
    scheduleFirstPickup(c);
    fillInitial(c);
    setPhase('intro');
    c.events.push({
      type: 'level_intro',
      level,
      levelCount: opts.levels,
      arena: arenaId,
      vip,
      bonus: plan.bonus,
      quota: plan.quota,
      hearts: plan.hearts,
    });
  }

  function setPhase(p: ChaosState['phase']): void {
    state.phase = p;
    state.phaseTick = 0;
    state.ready.fill(false);
  }

  function finishLevel(): void {
    const cards = state.leaders.map((l) =>
      buildCard(l.index, state.level, l.followers, state.plan.vip, state.plan.quota, state.totals[l.index]),
    );
    for (const card of cards) state.totals[card.player] = card.runningTotal;
    const ms = state.matchStats;
    for (const l of state.leaders) {
      ms.bestLine[l.index] = Math.max(ms.bestLine[l.index], l.stats.bestLine);
      ms.catches[l.index] += l.stats.catches;
      ms.crashes[l.index] += l.stats.crashes;
      ms.freed[l.index] += l.stats.freed;
    }
    state.cards = cards;
    state.history.push(cards);
    if (state.plan.quota > 0 && cards.some((k) => k.failed)) state.runFailed = true;
    setPhase('card');
    c.events.push({ type: 'level_end', level: state.level, cards, runFailed: state.runFailed });
  }

  function everyoneReady(): boolean {
    return state.ready.every((r) => r);
  }

  function collectReady(inputs: readonly InputFrame[]): void {
    for (let i = 0; i < players; i++) if (inputs[i]?.pressed.a) state.ready[i] = true;
  }

  function stepPlay(inputs: readonly InputFrame[]): void {
    state.playTick++;
    state.levelTick++;
    updateObstacles(state.obstacles, c.arena, state.levelTick);
    updateBouncers(c);
    updateLightAndSpot(c, true);

    for (const l of state.leaders) {
      tickLeaderTimers(c, l);
      steerLeader(l, inputs[l.index]);
      advanceLeader(l);
      collideSolids(c, l);
      recordPath(l);
      pathTrim(l.path, (l.followers.length + 6) * TUNING.spacing);
    }
    collideLeaders(c);
    collideLines(c);
    collideSelf(c);

    updateDancers(c);
    directorStep(c);
    updateMechanics(c);
    catchDancers(c);

    for (const l of state.leaders) {
      ageFollowers(l);
      if (l.followers.length > l.stats.bestLine) l.stats.bestLine = l.followers.length;
      const q = state.plan.quota;
      if (q > 0) {
        const reached = l.followers.length >= q;
        if (reached && !l.quotaReached) {
          c.events.push({ type: 'quota_reached', player: l.index, quota: q, lineLength: l.followers.length });
        }
        l.quotaReached = reached;
      }
    }
    updatePickups(c);

    state.ticksLeft--;
    const hearts = Math.max(0, Math.ceil(state.ticksLeft / TUNING.heartTicks));
    if (hearts < state.heartsLeft) {
      state.heartsLeft = hearts;
      c.events.push({ type: 'heart_lost', heartsLeft: hearts });
    }
    if (state.ticksLeft <= 0) {
      state.ticksLeft = 0;
      setPhase('timeup');
      c.events.push({ type: 'time_up', level: state.level });
    }
  }

  function step(inputs: readonly InputFrame[]): ChaosEvent[] {
    c.events = carry;
    carry = [];
    if (state.phase === 'over') return c.events;
    state.tick++;
    state.phaseTick++;

    switch (state.phase) {
      case 'intro': {
        state.levelTick++;
        updateObstacles(state.obstacles, c.arena, state.levelTick);
        updateLightAndSpot(c, false);
        updateDancers(c);
        directorStep(c);
        if (state.phaseTick >= TUNING.introTicks) {
          setPhase('play');
          c.events.push({ type: 'play_start', level: state.level });
        }
        break;
      }
      case 'play':
        stepPlay(inputs);
        break;
      case 'timeup': {
        if (state.phaseTick >= TUNING.timeupTicks) finishLevel();
        break;
      }
      case 'card': {
        if (state.phaseTick >= TUNING.cardMinTicks) collectReady(inputs);
        if (everyoneReady() || state.phaseTick >= TUNING.cardMaxTicks) {
          if (state.runFailed || state.level >= state.levelCount) {
            setPhase('over');
            c.events.push({ type: 'match_end', totals: [...state.totals], runFailed: state.runFailed });
          } else {
            setPhase('intermission');
            const next = state.level + 1;
            c.events.push({
              type: 'intermission',
              nextLevel: next,
              arena: state.arenaOrder[next - 1] ?? 'wedding_hall',
              totals: [...state.totals],
            });
          }
        }
        break;
      }
      case 'intermission': {
        if (state.phaseTick >= 30) collectReady(inputs);
        if (everyoneReady() || state.phaseTick >= TUNING.intermissionTicks) startLevel(state.level + 1);
        break;
      }
      default:
        break;
    }
    return c.events;
  }

  function placements(): Placement[] {
    const order = state.totals.map((total, i) => ({ i, total })).sort((a, b) => b.total - a.total || a.i - b.i);
    const out: Placement[] = [];
    let rank = 1;
    for (let k = 0; k < order.length; k++) {
      if (k > 0 && order[k].total < order[k - 1].total) rank = k + 1;
      const { i, total } = order[k];
      const best = state.matchStats.bestLine[i];
      out.push({ playerIndex: slotOf(i), rank, score: total, detail: `best line ${best}` });
    }
    return out;
  }

  startLevel(1);
  // The level-1 intro event is handed out by the first step().
  let carry: ChaosEvent[] = c.events;

  return {
    state,
    options: opts,
    step,
    get over() {
      return state.phase === 'over';
    },
    placements,
  };
}
