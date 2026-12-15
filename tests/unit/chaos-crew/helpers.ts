import { neutralInput, type InputFrame, type SettingValue } from '@/core/contracts';
import { createChaosSim, type ChaosSim } from '@/games/chaos-crew/sim/sim';
import type { ChaosEvent, ChaosState, Dancer, GuestTrait, GuestType, Leader } from '@/games/chaos-crew/sim/types';
import { makeFollower } from '@/games/chaos-crew/sim/path';
import { TUNING } from '@/games/chaos-crew/data/tuning';

export const DT = 1 / 60;

export function frame(moveX = 0, moveY = 0, a = false): InputFrame {
  const f = neutralInput();
  f.moveX = moveX;
  f.moveY = moveY;
  if (a) {
    f.pressed.a = true;
    f.held.a = true;
  }
  return f;
}

/** Input that asks for a heading (radians). */
export function toward(angle: number): InputFrame {
  return frame(Math.cos(angle), Math.sin(angle));
}

export function makeSim(
  players = 1,
  settings: Record<string, SettingValue> = {},
  seed = 1,
): ChaosSim {
  // Ladder level 4 by default: a plain level with power-ups and special guests switched on.
  return createChaosSim({ players, settings: { levels: 3, difficulty: 'normal', arena: 'wedding_hall', startLevel: 4, ...settings }, seed });
}

export function neutrals(n: number): InputFrame[] {
  return Array.from({ length: n }, () => neutralInput());
}

/** Steps until the phase is 'play' (the level intro takes a few seconds). Returns the events. */
export function runToPlay(sim: ChaosSim, inputs?: InputFrame[]): ChaosEvent[] {
  const ev: ChaosEvent[] = [];
  const n = sim.state.playerCount;
  let guard = 0;
  while (sim.state.phase !== 'play' && guard++ < 2000) ev.push(...sim.step(inputs ?? neutrals(n)));
  return ev;
}

export function stepN(sim: ChaosSim, n: number, inputs: InputFrame[] | ((tick: number) => InputFrame[])): ChaosEvent[] {
  const ev: ChaosEvent[] = [];
  for (let i = 0; i < n; i++) {
    ev.push(...sim.step(typeof inputs === 'function' ? inputs(i) : inputs));
  }
  return ev;
}

/** Removes every free dancer and stops the director, so a test can set up its own scene. */
export function clearFloor(state: ChaosState): void {
  state.dancers.length = 0;
  state.pickups.length = 0;
}

export function eventsOf<T extends ChaosEvent['type']>(ev: ChaosEvent[], type: T): Extract<ChaosEvent, { type: T }>[] {
  return ev.filter((e): e is Extract<ChaosEvent, { type: T }> => e.type === type);
}

/** Teleports a leader and rebuilds its path so followers stay consistent. */
export function placeLeader(l: Leader, x: number, y: number, heading: number): void {
  l.x = x;
  l.y = y;
  l.heading = heading;
  l.path.x = [x - Math.cos(heading) * 400, x];
  l.path.y = [y - Math.sin(heading) * 400, y];
  l.path.s = [0, 400];
  l.path.start = 0;
}

export { TUNING };

let dancerSeq = 90000;

/** A free dancer with sensible defaults, added to the state. */
export function addDancer(
  sim: ChaosSim,
  o: { x: number; y: number; type?: GuestType; trait?: GuestTrait; mode?: Dancer['mode']; heading?: number; speed?: number; dazed?: number; life?: number },
): Dancer {
  const d: Dancer = {
    id: dancerSeq++,
    type: o.type ?? 'waiter',
    trait: o.trait ?? 'normal',
    x: o.x,
    y: o.y,
    heading: o.heading ?? 0,
    speed: o.speed ?? 0,
    mode: o.mode ?? 'wander',
    life: o.life ?? 100000,
    dazed: o.dazed ?? 0,
    vx: 0,
    vy: 0,
    tx: o.x,
    ty: o.y,
    steerTimer: 100000,
    wantHeading: o.heading ?? 0,
    anim: 0,
    stuckTicks: 0,
    stuckCount: 0,
    anchorX: o.x,
    anchorY: o.y,
    frozen: false,
    groove: 0,
  };
  sim.state.dancers.push(d);
  return d;
}

/** Gives a leader `n` followers (types cycle or are given). Positions come from the path on the next step. */
export function giveFollowers(l: Leader, n: number, types?: GuestType[], traits?: GuestTrait[]): void {
  const cycle: GuestType[] = types ?? ['waiter', 'granny', 'dj', 'flower_kid', 'dog'];
  for (let i = 0; i < n; i++) {
    const f = makeFollower(cycle[i % cycle.length], traits?.[i] ?? 'normal', l.x, l.y);
    f.joinAge = 255;
    l.followers.push(f);
  }
}

/** A level in the 'play' phase with an empty floor and no spawning, ready for a hand-made scene. */
export function scenario(players = 1, settings: Record<string, SettingValue> = {}, seed = 1): ChaosSim {
  const sim = makeSim(players, settings, seed);
  runToPlay(sim);
  quiet(sim);
  return sim;
}

/** Empties the floor and tells the director to want nobody. */
export function quiet(sim: ChaosSim): void {
  sim.state.plan.population = 0;
  clearFloor(sim.state);
}

// ---------------------------------------------------------------------------------------------
// Whole-match runner for bots (soak and balance tests)
// ---------------------------------------------------------------------------------------------

import { chaosBot } from '@/games/chaos-crew/sim/bot';

export interface MatchReport {
  sim: ChaosSim;
  ticks: number;
  finished: boolean;
  /** Per level and player: line length at level end. */
  lines: number[][];
  /** Per player totals. */
  totals: number[];
  crashes: number[];
  catches: number[];
  /** Crashes by kind, summed over players. */
  byKind: Record<string, number>;
  /** Every leader's stuck-ness: longest run of ticks where a leader stayed within 4 px of a spot (play only). */
  stuckMax: number;
  /** Biggest one-tick move of any leader during play (a safety-net set-down would show here). */
  jumpMax: number;
  nanSeen: boolean;
  levelsPlayed: number;
  events: Record<string, number>;
}

export function runBotMatch(
  botLevels: (1 | 2 | 3)[],
  seed: number,
  settings: Record<string, SettingValue> = {},
  maxTicks = 90000,
): MatchReport {
  const players = botLevels.length;
  const sim = makeSim(players, settings, seed);
  const s = sim.state;
  const events: Record<string, number> = {};
  const byKind: Record<string, number> = {};
  const lines: number[][] = [];
  let nanSeen = false;
  let stuckMax = 0;
  let jumpMax = 0;
  const last = botLevels.map((_, i) => ({ x: s.leaders[i].x, y: s.leaders[i].y, play: false }));
  const anchor = botLevels.map((_, i) => ({ x: s.leaders[i].x, y: s.leaders[i].y, t: 0 }));
  let ticks = 0;
  while (!sim.over && ticks < maxTicks) {
    const inputs = botLevels.map((lv, i) => chaosBot(s, i, lv));
    const ev = sim.step(inputs);
    ticks++;
    for (const e of ev) {
      events[e.type] = (events[e.type] ?? 0) + 1;
      if (e.type === 'crash') byKind[e.kind] = (byKind[e.kind] ?? 0) + 1;
      if (e.type === 'level_end') lines.push(e.cards.map((k) => k.lineLength));
    }
    if (s.phase === 'play') {
      for (let i = 0; i < players; i++) {
        const l = s.leaders[i];
        if (!Number.isFinite(l.x) || !Number.isFinite(l.y) || !Number.isFinite(l.heading)) nanSeen = true;
        if (last[i].play) jumpMax = Math.max(jumpMax, Math.hypot(l.x - last[i].x, l.y - last[i].y));
        last[i].x = l.x;
        last[i].y = l.y;
        last[i].play = true;
        const a = anchor[i];
        if (Math.hypot(l.x - a.x, l.y - a.y) > 4) {
          a.x = l.x;
          a.y = l.y;
          a.t = 0;
        } else if (++a.t > stuckMax) stuckMax = a.t;
      }
    } else {
      for (let i = 0; i < players; i++) {
        last[i].play = false;
        anchor[i].t = 0;
        anchor[i].x = s.leaders[i].x;
        anchor[i].y = s.leaders[i].y;
      }
    }
  }
  const ms = s.matchStats;
  return {
    sim,
    ticks,
    finished: sim.over,
    lines,
    totals: [...s.totals],
    crashes: [...ms.crashes],
    catches: [...ms.catches],
    byKind,
    stuckMax,
    jumpMax,
    nanSeen,
    levelsPlayed: s.history.length,
    events,
  };
}
