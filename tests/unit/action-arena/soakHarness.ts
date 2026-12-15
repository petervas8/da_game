/** Bot-vs-bot match runner shared by the soak and win-rate tests. */
import type { SettingValue } from '@/core/contracts';
import { createArenaSim, type ArenaSim } from '@/games/action-arena/sim/arenaSim';
import { arenaBot } from '@/games/action-arena/sim/bot';
import { overlapsSolid } from '@/games/action-arena/sim/physics';
import type { ArenaEvent, FighterAct, FighterState } from '@/games/action-arena/sim/types';

/** Ten minutes of play: no match may run longer (sudden death has its own one-minute cap). */
export const MATCH_TICK_CAP = 60 * 60 * 10;

/** Acts a fighter must leave within this many ticks, or the sim is stuck. */
const ACT_LIMITS: Partial<Record<FighterAct, number>> = {
  attack: 240, hitstun: 60, tumble: 600, stunned: 60, grabbed: 160, shieldbreak: 130, roll: 30, airdodge: 30,
  knockdown: 45, getup: 20, land: 30, respawn: 160, ko: 70, entrance: 200, dazed: 520, finisher: 320,
};

export interface MatchReport {
  sim: ArenaSim;
  ticks: number;
  winner: number;
  /** Longest stretch without any hit, shield hit or KO. */
  longestQuiet: number;
  problems: string[];
}

export interface MatchSpec {
  kits: string[];
  levels: (1 | 2 | 3)[];
  seed: number;
  settings: Record<string, SettingValue>;
  /** Run the expensive per-tick invariant checks. */
  checks?: boolean;
  /** Called after every tick (test setups such as forcing a tie). */
  onTick?: (sim: ArenaSim) => void;
}

const inPlay = (f: FighterState): boolean => f.act !== 'out' && f.act !== 'ko' && f.act !== 'respawn';

/** True if the fighter's body sits inside a solid piece by more than 1 px. */
function insideSolid(sim: ArenaSim, f: FighterState): boolean {
  const st = sim.kits[f.index].stats;
  return overlapsSolid(sim.state.stage.platforms, f.x, f.y - 1, st.width - 2, st.height - 2);
}

const finite = (...v: number[]): boolean => v.every(Number.isFinite);

export function runBotMatch(spec: MatchSpec): MatchReport {
  const sim = createArenaSim({ players: spec.kits.map((kitId) => ({ kitId })), settings: spec.settings, seed: spec.seed });
  const problems: string[] = [];
  let quietSince = 0;
  let longestQuiet = 0;
  let ticks = 0;
  while (!sim.over && ticks < MATCH_TICK_CAP) {
    const events: ArenaEvent[] = sim.step(spec.kits.map((_, p) => arenaBot(sim.state, p, spec.levels[p])));
    ticks++;
    spec.onTick?.(sim);
    if (events.some((e) => e.type === 'hit' || e.type === 'block' || e.type === 'ko' || e.type === 'suddenDeath')) quietSince = ticks;
    longestQuiet = Math.max(longestQuiet, ticks - quietSince);
    if (!spec.checks || problems.length > 5) continue;
    const s = sim.state;
    for (const f of s.fighters) {
      if (!finite(f.x, f.y, f.vx, f.vy, f.lvx, f.lvy, f.damage, f.hp, f.shieldHp)) problems.push(`t${s.tick} P${f.index} NaN`);
      // actT restarts on every state change (a new hit restarts hit-stun) and pauses in hit-stop
      const limit = ACT_LIMITS[f.act];
      if (limit !== undefined && f.actT === limit + 1) problems.push(`t${s.tick} P${f.index} stuck in ${f.act}${f.act === 'attack' ? ` (${f.moveId})` : ''}`);
      if (inPlay(f) && f.act !== 'grabbed' && insideSolid(sim, f)) problems.push(`t${s.tick} P${f.index} inside a solid (${f.act})`);
    }
    for (const e of s.entities) if (!finite(e.x, e.y, e.vx, e.vy)) problems.push(`t${s.tick} entity ${e.def} NaN`);
    for (const it of s.items) if (!finite(it.x, it.y, it.vx, it.vy)) problems.push(`t${s.tick} item ${it.kind} NaN`);
  }
  if (!sim.over) problems.push(`no result after ${ticks} ticks`);
  return { sim, ticks, winner: sim.state.winner, longestQuiet, problems };
}
