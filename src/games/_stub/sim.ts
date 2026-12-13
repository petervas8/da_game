/**
 * Stub "game" used until a real game folder exists. Pure and deterministic like every sim:
 * heroes run on a flat floor (stick), hop (A), attack (X); first to press Y `presses` times wins.
 */
import { neutralInput, SIM_DT, type GameSim, type InputFrame, type Placement, type SettingValue } from '@/core/contracts';
import { Rng } from '@/core/rng';

export const STUB_FLOOR_LEFT = 140;
export const STUB_FLOOR_RIGHT = 820;
const RUN_SPEED = 180; // px/s
const HOP_V = 300; // px/s
const GRAVITY = 1100; // px/s^2
const ATTACK_TICKS = 12;

export interface StubPlayer {
  x: number;
  /** Height above the floor (px, >= 0). */
  z: number;
  vz: number;
  facing: 1 | -1;
  running: boolean;
  attackTicks: number;
  presses: number;
}

export interface StubState {
  tick: number;
  target: number;
  players: StubPlayer[];
  winner: number | null;
}

export type StubEvent =
  | { type: 'hop'; player: number }
  | { type: 'land'; player: number }
  | { type: 'attack'; player: number }
  | { type: 'press'; player: number; count: number }
  | { type: 'win'; player: number };

export interface StubConfig {
  players: number;
  settings: Record<string, SettingValue>;
  seed: number;
}

export function createStubSim(config: StubConfig): GameSim<StubState, StubEvent> {
  const target = typeof config.settings.presses === 'number' ? config.settings.presses : 5;
  const span = STUB_FLOOR_RIGHT - STUB_FLOOR_LEFT;
  const state: StubState = {
    tick: 0,
    target,
    winner: null,
    players: Array.from({ length: config.players }, (_, i) => ({
      x: STUB_FLOOR_LEFT + Math.round((span * (i + 1)) / (config.players + 1)),
      z: 0,
      vz: 0,
      facing: i < config.players / 2 ? 1 : -1,
      running: false,
      attackTicks: 0,
      presses: 0,
    })),
  };

  function step(inputs: readonly InputFrame[]): StubEvent[] {
    const events: StubEvent[] = [];
    if (state.winner !== null) return events;
    state.tick++;
    state.players.forEach((p, i) => {
      const f = inputs[i];
      if (!f) return;
      const mx = Math.abs(f.moveX) > 0.2 ? f.moveX : 0;
      p.running = mx !== 0;
      if (mx !== 0) p.facing = mx > 0 ? 1 : -1;
      p.x = Math.max(STUB_FLOOR_LEFT, Math.min(STUB_FLOOR_RIGHT, p.x + mx * RUN_SPEED * SIM_DT));
      if (f.pressed.a && p.z === 0) {
        p.vz = HOP_V;
        events.push({ type: 'hop', player: i });
      }
      if (p.z > 0 || p.vz > 0) {
        p.vz -= GRAVITY * SIM_DT;
        p.z = Math.max(0, p.z + p.vz * SIM_DT);
        if (p.z === 0) {
          p.vz = 0;
          events.push({ type: 'land', player: i });
        }
      }
      if (p.attackTicks > 0) p.attackTicks--;
      if (f.pressed.x && p.attackTicks === 0) {
        p.attackTicks = ATTACK_TICKS;
        events.push({ type: 'attack', player: i });
      }
      if (f.pressed.y && state.winner === null) {
        p.presses++;
        events.push({ type: 'press', player: i, count: p.presses });
        if (p.presses >= state.target) {
          state.winner = i;
          events.push({ type: 'win', player: i });
        }
      }
    });
    return events;
  }

  function placements(): Placement[] {
    // Sim indices; the scene maps them to PlayerSlot.index.
    const order = state.players
      .map((p, i) => ({ i, presses: p.presses, win: state.winner === i }))
      .sort((a, b) => Number(b.win) - Number(a.win) || b.presses - a.presses || a.i - b.i);
    const out: Placement[] = [];
    order.forEach((o, k) => {
      const prev = order[k - 1];
      const tied = prev && !prev.win && !o.win && prev.presses === o.presses;
      out.push({ playerIndex: o.i, rank: tied ? out[k - 1].rank : k + 1, score: o.presses });
    });
    return out;
  }

  return {
    get state() {
      return state;
    },
    get over() {
      return state.winner !== null;
    },
    step,
    placements,
  };
}

/** CPU: wanders and presses Y now and then; harder bots press more often. */
export function createStubBot(seed: number): (state: StubState, simPlayer: number, level: 1 | 2 | 3) => InputFrame {
  const rng = new Rng(seed);
  let dir = 0;
  return (state, simPlayer, level) => {
    const f = neutralInput();
    if (state.tick % 40 === 0) dir = rng.pick([-1, 0, 1]);
    f.moveX = dir;
    const p = state.players[simPlayer];
    if (p && (p.x <= STUB_FLOOR_LEFT || p.x >= STUB_FLOOR_RIGHT)) dir = -dir;
    if (rng.chance(0.004 * level)) f.pressed.y = f.held.y = true;
    if (rng.chance(0.01)) f.pressed.a = f.held.a = true;
    if (rng.chance(0.01)) f.pressed.x = f.held.x = true;
    return f;
  };
}
