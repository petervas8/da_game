import { neutralInput, type InputFrame, type SettingValue } from '@/core/contracts';
import { createTriggerSim, triggerBot, type TriggerSim, type TriggerEvent } from '@/games/trigger-frenzy/sim';
import type { TriggerState, Bandit, Thing, ThingKind } from '@/games/trigger-frenzy/sim';
import { blankBandit, blankThing } from '@/games/trigger-frenzy/sim';
import { TUNING, type Lane } from '@/games/trigger-frenzy/data';

export function frame(opts: { mx?: number; my?: number; held?: string[]; pressed?: string[] } = {}): InputFrame {
  const f = neutralInput();
  f.moveX = opts.mx ?? 0;
  f.moveY = opts.my ?? 0;
  for (const b of opts.held ?? []) (f.held as Record<string, boolean>)[b] = true;
  for (const b of opts.pressed ?? []) { (f.pressed as Record<string, boolean>)[b] = true; (f.held as Record<string, boolean>)[b] = true; }
  return f;
}

export const idle = (): InputFrame => neutralInput();

export function makeSim(
  players = 1,
  settings: Record<string, SettingValue> = {},
  seed = 1,
): TriggerSim {
  return createTriggerSim({ players, seed, settings: { levels: 3, difficulty: 'normal', theme: 'studio', startLevel: 8, ...settings } });
}

/** Steps with neutral inputs until the phase is 'play' (skips the level intro). */
export function toPlay(sim: TriggerSim): void {
  let guard = 0;
  while (sim.state.phase !== 'play' && guard++ < 1000) sim.step(sim.state.players.map(idle));
}

/** Play with a quiet world: no director, no queued bandits (they are put far in the future). */
export function quietPlay(sim: TriggerSim): void {
  toPlay(sim);
  sim.state.directorOn = false;
  for (const b of sim.state.bandits) b.wait = 1e9;
}

export function stepN(sim: TriggerSim, n: number, inputs?: (i: number, tick: number) => InputFrame): TriggerEvent[] {
  const out: TriggerEvent[] = [];
  for (let k = 0; k < n; k++) {
    out.push(...sim.step(sim.state.players.map((p, i) => (inputs ? inputs(i, k) : idle()))));
  }
  return out;
}

export function runBots(sim: TriggerSim, levels: (1 | 2 | 3)[], maxTicks = 60 * 60 * 10): TriggerEvent[] {
  const all: TriggerEvent[] = [];
  let t = 0;
  while (!sim.over && t++ < maxTicks) {
    const st: TriggerState = sim.state;
    all.push(...sim.step(st.players.map((_, i) => triggerBot(st, i, levels[i % levels.length]))));
  }
  return all;
}

/** Drop a ready-to-hit target into a quiet world. */
export function addThing(sim: TriggerSim, kind: ThingKind, lane: Lane, x: number, y: number, init: Partial<Thing> = {}): Thing {
  const r = kind === 'disc' ? TUNING.radius.disc[lane] : kind === 'critter' ? TUNING.radius.critter[lane] : 18;
  const phase = kind === 'friendly' ? 'walk' : kind === 'crate' ? 'swing' : kind === 'drone' ? 'fly' : 'up';
  const th = blankThing(sim.state, kind, lane, { x, y, r, phase, hittable: true, anim: 1, ...init });
  sim.state.things.push(th);
  return th;
}

/** Put the first bandit at the counter, ready to be shot. */
export function addCounterBandit(sim: TriggerSim, init: Partial<Bandit> = {}): Bandit {
  const b = sim.state.bandits[0];
  Object.assign(b, {
    stage: 'grab', lane: 2, x: 400, y: 436, r: TUNING.radius.banditCounter, hittable: true, slot: 1, t: 0, wait: 1e9,
    grabTotal: TUNING.bandit.grabTicks, grabLeft: TUNING.bandit.grabTicks, hits: 0, ...init,
  });
  return b;
}
export { blankBandit };

export function place(sim: TriggerSim, player: number, x: number, y: number): void {
  const p = sim.state.players[player];
  p.x = x; p.y = y; p.vx = 0; p.vy = 0;
}

/** One tick in which `who` presses fire and everybody else is idle. */
export function fire(sim: TriggerSim, who: number | number[] = 0): TriggerEvent[] {
  const list = Array.isArray(who) ? who : [who];
  return sim.step(sim.state.players.map((_, i) => (list.includes(i) ? frame({ pressed: ['a'] }) : idle())));
}

export const evOf = <T extends TriggerEvent['type']>(evs: TriggerEvent[], type: T): Extract<TriggerEvent, { type: T }>[] =>
  evs.filter((e): e is Extract<TriggerEvent, { type: T }> => e.type === type);
