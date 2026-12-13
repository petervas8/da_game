import { neutralInput } from '@/core/contracts';
import type { InputFrame, SettingValue } from '@/core/contracts';
import { createBridgeSim } from '@/games/bridge-brawl/sim/sim';
import { bridgeBot } from '@/games/bridge-brawl/sim/bot';
import type { Ball, BridgeEvent, BridgeState, BrickType } from '@/games/bridge-brawl/sim/types';
import { TUNING } from '@/games/bridge-brawl/data/tuning';
import type { GameSim } from '@/core/contracts';

export const T = TUNING;
export const NEUTRAL = (): InputFrame => neutralInput();

export function input(opts: { moveY?: number; a?: boolean; x?: boolean } = {}): InputFrame {
  const f = neutralInput();
  f.moveY = opts.moveY ?? 0;
  if (opts.a) { f.pressed.a = true; f.held.a = true; }
  if (opts.x) { f.pressed.x = true; f.held.x = true; }
  return f;
}

export type Sim = GameSim<BridgeState, BridgeEvent>;

export function makeSim(settings: Record<string, SettingValue> = {}, seed = 1): Sim {
  return createBridgeSim({ players: 2, settings: { levels: 1, steps: 8, arena: 'canyon', ...settings }, seed });
}

/** Step with neutral inputs. Returns every event of the run. */
export function idleSteps(sim: Sim, n: number): BridgeEvent[] {
  const out: BridgeEvent[] = [];
  for (let i = 0; i < n; i++) out.push(...sim.step([NEUTRAL(), NEUTRAL()]));
  return out;
}

/** Remove every brick (so a scripted ball flies free) but keep the grid size. */
export function clearBricks(state: BridgeState): void {
  state.bricks.fill(null);
  state.bumpers.length = 0;
}

export function setBrick(state: BridgeState, col: number, row: number, type: BrickType): void {
  const hp = type === 'big' ? 2 : 1;
  state.bricks[row * state.cols + col] = { type, hp, maxHp: hp, variant: 0 };
}

/** Put player `owner`'s main ball in flight at a given spot and velocity. */
export function placeBall(
  state: BridgeState, owner: number, x: number, y: number, vx: number, vy: number, speed?: number,
): Ball {
  const b = state.balls.find((q) => q.owner === owner && !q.twin)!;
  b.mode = 'live';
  b.x = x; b.y = y; b.vx = vx; b.vy = vy;
  b.speed = speed ?? Math.hypot(vx, vy);
  b.hits = 0;
  b.anchorX = x;
  b.anchorTick = state.levelTick;
  return b;
}

/** Park a player's main ball far away so it cannot interfere (stuck on its paddle). */
export function shelveBall(state: BridgeState, owner: number): void {
  const b = state.balls.find((q) => q.owner === owner && !q.twin)!;
  b.mode = 'gone';
  b.timer = 100000;
}

export interface BotRun {
  sim: Sim;
  events: BridgeEvent[];
  ticks: number;
  /** Min over any 300-tick window of the largest x-range of every live ball (stall detector). */
  worstXRange: number;
  levelTicks: number[];
}

/**
 * Bot vs bot until the match is over (or maxTicks). Tracks x-progress of live balls so tests can
 * assert there are no stuck balls.
 */
export function runBots(
  seed: number,
  levels: [1 | 2 | 3, 1 | 2 | 3],
  settings: Record<string, SettingValue> = {},
  maxTicks = 60 * 60 * 12,
): BotRun {
  const sim = makeSim({ levels: 3, ...settings }, seed);
  const events: BridgeEvent[] = [];
  const WINDOW = 300;
  // Per ball: x history of the last WINDOW ticks while it was live.
  const hist = new Map<number, number[]>();
  let worst = Infinity;
  let ticks = 0;
  while (!sim.over && ticks < maxTicks) {
    const ins = [bridgeBot(sim.state, 0, levels[0]), bridgeBot(sim.state, 1, levels[1])];
    events.push(...sim.step(ins));
    ticks++;
    for (const b of sim.state.balls) {
      if (b.mode !== 'live' || sim.state.phase !== 'playing') { hist.delete(b.id); continue; }
      let h = hist.get(b.id);
      if (!h) { h = []; hist.set(b.id, h); }
      h.push(b.x);
      if (h.length > WINDOW) h.shift();
      if (h.length === WINDOW) {
        let lo = Infinity, hi = -Infinity;
        for (const x of h) { if (x < lo) lo = x; if (x > hi) hi = x; }
        worst = Math.min(worst, hi - lo);
      }
    }
  }
  const levelTicks = events.filter((e) => e.type === 'level_end').map((e) => (e as Extract<BridgeEvent, { type: 'level_end' }>).ticks);
  return { sim, events, ticks, worstXRange: worst, levelTicks };
}

export function eventsOf<K extends BridgeEvent['type']>(events: BridgeEvent[], type: K): Extract<BridgeEvent, { type: K }>[] {
  return events.filter((e) => e.type === type) as Extract<BridgeEvent, { type: K }>[];
}
