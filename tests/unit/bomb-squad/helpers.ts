import { neutralInput, type InputFrame, type SettingValue } from '@/core/contracts';
import { createBombSquadSim, type BombSquadSim } from '@/games/bomb-squad/sim/sim';
import { bombBot } from '@/games/bomb-squad/sim/bot';
import type { BombEvent, BombState } from '@/games/bomb-squad/sim/types';
import { T_FLOOR, T_HARD, T_SOFT } from '@/games/bomb-squad/sim/types';
import { idx } from '@/games/bomb-squad/sim/grid';

export const DEFAULTS: Record<string, SettingValue> = {
  wins: 3, roundTime: 120, arena: 'bunker', powerups: 'normal', suddenDeath: true,
};

export function makeSim(players = 2, settings: Record<string, SettingValue> = {}, seed = 1): BombSquadSim {
  return createBombSquadSim({ players, settings: { ...DEFAULTS, ...settings }, seed });
}

/** Empties every soft block and power-up so geometry tests control the field. */
export function clearField(s: BombState): void {
  for (let i = 0; i < s.tiles.length; i++) {
    if (s.tiles[i] === T_SOFT) s.tiles[i] = T_FLOOR;
    s.hidden[i] = null;
    s.powerups[i] = null;
  }
}

export const setTile = (s: BombState, x: number, y: number, t: number) => { s.tiles[idx(x, y)] = t; };
export const center = (t: number) => t * 48 + 24;

export function place(s: BombState, p: number, tx: number, ty: number): void {
  s.players[p].x = center(tx);
  s.players[p].y = center(ty);
}

export function input(mx = 0, my = 0, opts: { a?: boolean } = {}): InputFrame {
  const f = neutralInput();
  f.moveX = mx;
  f.moveY = my;
  if (opts.a) { f.pressed.a = true; f.held.a = true; }
  return f;
}

export function idle(n: number): InputFrame[] {
  return Array.from({ length: n }, () => neutralInput());
}

/** Steps with per-player inputs; returns all events. */
export function run(sim: BombSquadSim, ticks: number, inputs: (tick: number) => InputFrame[]): BombEvent[] {
  const ev: BombEvent[] = [];
  for (let t = 0; t < ticks; t++) ev.push(...sim.step(inputs(t)));
  return ev;
}

export interface MatchStats {
  elapsedMs: number;
  ticks: number;
  over: boolean;
  winner: number | null;
  rounds: number;
  draws: number;
  /** Self-KOs that happened in the first 600 ticks of a round. */
  earlySuicides: number;
  suicides: number;
  deaths: number;
  roundTicks: number[];
  placements: ReturnType<BombSquadSim['placements']>;
}

export function botMatch(seed: number, levels: (1 | 2 | 3)[], settings: Record<string, SettingValue> = {}, maxTicks = 200_000): MatchStats {
  const sim = createBombSquadSim({ players: levels.length, settings: { ...DEFAULTS, ...settings }, seed });
  const s = sim.state;
  const start = performance.now();
  const st: MatchStats = { elapsedMs: 0, ticks: 0, over: false, winner: null, rounds: 0, draws: 0, earlySuicides: 0, suicides: 0, deaths: 0, roundTicks: [], placements: [] };
  while (!sim.over && st.ticks < maxTicks) {
    const inputs = levels.map((lv, i) => bombBot(s, i, lv));
    const ev = sim.step(inputs);
    st.ticks++;
    for (const e of ev) {
      if (e.type === 'player_died') {
        st.deaths++;
        if (e.self) {
          st.suicides++;
          if (s.roundTick <= 600) st.earlySuicides++;
        }
      } else if (e.type === 'round_end') {
        st.rounds++;
        st.roundTicks.push(s.roundTick);
        if (e.winner < 0) st.draws++;
      }
    }
  }
  st.elapsedMs = performance.now() - start;
  st.over = sim.over;
  st.winner = s.matchWinner;
  if (sim.over) st.placements = sim.placements();
  return st;
}

export { T_HARD, T_SOFT, T_FLOOR, idx };
