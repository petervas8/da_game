/**
 * Action Arena simulation entry point. Pure and deterministic: same config + same inputs = same state.
 *
 * Tick order: platforms -> hazard -> items -> fighters (input, moves, physics) -> entities ->
 * melee hits -> entity hits -> KOs/respawns -> timer -> end check -> animation hints.
 */
import { type GameSim, type InputFrame, type Placement, type SettingValue } from '@/core/contracts';
import { startLevelFrom } from '@/core/progress/ladder';
import { Rng } from '@/core/rng';
import { ARENA_IDS, getArena } from '../data/arenas';
import { ARENA_LADDER } from '../data/ladder';
import { getKit } from '../kits';
import { ENTRANCE_TICKS } from './constants';
import { resolveMelee } from './combat';
import { type Ctx, registerKits } from './ctx';
import { HAZARD_KIT, ITEM_KIT, resolveEntities, stepEntities } from './entities';
import { createFighter, setAct, stepFighter, updateAnim } from './fighter';
import { createHazard, stepHazard, volleyEntity } from './hazards';
import { createCrane, ITEM_ENTITIES, stepItems } from './items';
import { checkLastStanding, computePlacements, stepKos, stepSuddenDeath, timeUp } from './match';
import { createPlatforms, stepPlatforms } from './stage';
import { noFinish, stepFinish } from './finisher';
import type { ArenaDef, ArenaEvent, ArenaRules, ArenaSettings, ArenaState, EntityDef, KitDef } from './types';

export interface ArenaPlayerConfig {
  /** Hero / kit id. Unknown ids use the default kit. */
  kitId: string;
  /** PlayerSlot.index reported in placements. Defaults to the sim index. */
  slotIndex?: number;
  /** Explicit kit data (tests, mods). Overrides the registry lookup. */
  kit?: KitDef;
}

export interface ArenaSimConfig {
  players: ArenaPlayerConfig[];
  /** Training hook: switches the sim reads every tick (see README "Training hook"). */
  rules?: Partial<ArenaRules>;
  settings?: Record<string, SettingValue>;
  seed: number;
  /** Ticks of entrance pose before fighters can act (default 30). */
  entranceTicks?: number;
  /** Explicit arena data (tests, arenas not yet registered). Overrides settings.arena. */
  arenaDef?: ArenaDef;
}

export type ArenaSim = GameSim<ArenaState, ArenaEvent> & {
  /** Kit per sim player, for the scene and bots. */
  readonly kits: readonly KitDef[];
  /** Training hook: the live rule switches (same object as state.rules; change fields between steps). */
  readonly rules: ArenaRules;
};

const str = (v: SettingValue | undefined, d: string): string => (v === undefined ? d : String(v));
const num = (v: SettingValue | undefined, d: number): number => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : d;
};

/**
 * Reads the MatchSettings record (ids from def.ts) into typed settings.
 * Arena "By level" plays the ladder level `startLevel` (stage, hazard on/off, items, hazard tempo). A
 * missing `arena` key is the old default, 'random', so older callers and tests keep their behaviour.
 * Items and Hazards set to "By level" follow the ladder level while the arena is "By level", and fall
 * back to the old defaults (Low items, hazards on) when an arena was picked by hand.
 */
export function resolveSettings(raw: Record<string, SettingValue> = {}, rng: Rng): ArenaSettings {
  // Health ('deathmatch') is the default since Arena v2; Knockout stays a setting
  const mode = str(raw.mode, 'deathmatch') === 'knockout' ? 'knockout' : 'deathmatch';
  let arena = str(raw.arena, 'random');
  let row: (typeof ARENA_LADDER)[number] | undefined;
  let ladderLevel = 0;
  if (arena === 'by_level') {
    ladderLevel = startLevelFrom(raw, ARENA_LADDER.length);
    row = ARENA_LADDER[ladderLevel - 1];
    arena = row.location;
  } else if (!ARENA_IDS.includes(arena)) arena = rng.pick(ARENA_IDS);
  const itemsRaw = str(raw.items, 'by_level');
  const items = itemsRaw === 'off' || itemsRaw === 'high' || itemsRaw === 'low' ? itemsRaw : row?.items ?? 'low';
  const hz = raw.hazards;
  const hazards = hz === undefined || hz === 'by_level'
    ? row?.hazards ?? true
    : hz === true || hz === 'true' || hz === 'on' || hz === 1;
  return {
    mode,
    lives: Math.max(1, Math.min(5, Math.round(num(raw.lives, 3)))),
    health: [100, 150, 200].includes(num(raw.health, 150)) ? num(raw.health, 150) : 150,
    timeLimit: Math.max(0, num(raw.timeLimit, 0)),
    arena,
    items,
    hazards,
    ladderLevel,
    ladderId: row?.id ?? '',
    hazardTempo: row?.hazardTempo ?? 1,
    easySpecials: raw.easySpecials === undefined ? true : raw.easySpecials === true || raw.easySpecials === 'true' || raw.easySpecials === 'on' || raw.easySpecials === 1,
  };
}

export function createArenaSim(cfg: ArenaSimConfig): ArenaSim {
  const rng = new Rng(cfg.seed);
  const settings = resolveSettings(cfg.settings, rng);
  const arena = cfg.arenaDef ?? getArena(settings.arena);
  if (cfg.arenaDef) settings.arena = cfg.arenaDef.id;
  const kits = cfg.players.map((p) => p.kit ?? getKit(p.kitId));
  const kitById = new Map(kits.map((k) => [k.id, k]));
  const n = cfg.players.length;
  const entranceTicks = cfg.entranceTicks ?? ENTRANCE_TICKS;
  const volley = arena.hazard ? volleyEntity(arena.hazard) : undefined;

  const state: ArenaState = {
    tick: 0,
    seed: cfg.seed,
    rngState: rng.state,
    settings,
    arenaId: arena.id,
    phase: entranceTicks > 0 ? 'entrance' : 'playing',
    phaseT: 0,
    timeLeft: settings.timeLimit > 0 ? settings.timeLimit * 60 : -1,
    stage: { platforms: createPlatforms(arena), blast: { ...arena.blast } },
    fighters: kits.map((k, i) => {
      const sp = arena.spawns[i % arena.spawns.length];
      return createFighter(i, k, sp, settings, sp.x < 480 ? 1 : -1, n);
    }),
    entities: [],
    items: [],
    crane: createCrane({ state: { settings } }),
    hazard: null,
    nextId: 1,
    outCount: 0,
    winner: -1,
    endReason: '',
    freezeT: 0,
    freezeBy: -1,
    finish: noFinish(),
    rules: {
      refillHealth: cfg.rules?.refillHealth ?? kits.map(() => false),
      meterFull: cfg.rules?.meterFull ?? kits.map(() => false),
      infiniteAmmo: cfg.rules?.infiniteAmmo ?? kits.map(() => false),
      noFinisher: cfg.rules?.noFinisher ?? false,
    },
  };
  state.hazard = createHazard(arena.hazard, settings.hazards, arena.hazard ? Math.round(arena.hazard.interval[0] * settings.hazardTempo) : 0, n);

  const ctx: Ctx = {
    state, arena, kits, rng, events: [], inputs: [],
    entityDef(kitId: string, key: string): EntityDef | undefined {
      if (kitId === ITEM_KIT) return ITEM_ENTITIES[key];
      if (kitId === HAZARD_KIT) return key === 'volley' ? volley : undefined;
      return (kitById.get(kitId) ?? getKit(kitId)).entities[key];
    },
  };
  registerKits(state, kits);
  if (state.phase === 'playing') for (const f of state.fighters) setAct(f, 'idle');
  // settle fighters onto the floor before the first frame is drawn
  for (const f of state.fighters) {
    f.grounded = true;
    f.groundId = state.stage.platforms.findIndex((p) => p.y === f.y && f.x >= p.x && f.x <= p.x + p.w);
    if (f.groundId < 0) f.grounded = false;
    updateAnim(ctx, f, false);
  }

  function step(inputs: readonly InputFrame[]): ArenaEvent[] {
    const s = state;
    if (s.phase === 'over') return [];
    const events: ArenaEvent[] = [];
    ctx.events = events;
    ctx.inputs = inputs;
    // super freeze-frame: nothing moves while the portrait slides in
    if (s.freezeT > 0) {
      s.freezeT--;
      return finish(events);
    }
    s.tick++;
    s.phaseT++;

    if (s.phase === 'entrance' && s.phaseT >= entranceTicks) {
      s.phase = 'playing';
      s.phaseT = 0;
      for (const f of s.fighters) if (f.act === 'entrance') setAct(f, f.grounded ? 'idle' : 'air');
    }
    stepSuddenDeath(ctx);
    if ((s.phase as string) === 'over') return finish(events);
    const live = s.phase === 'playing' || s.phase === 'suddenDeath';

    // platforms move first and carry whoever stands on them
    const stood = s.stage.platforms.map(() => false);
    for (const f of s.fighters) if (f.grounded && f.groundId >= 0) stood[f.groundId] = true;
    stepPlatforms(arena, s.stage.platforms, s.tick, stood, events);
    for (const f of s.fighters) {
      if (!f.grounded || f.groundId < 0) continue;
      const p = s.stage.platforms[f.groundId];
      if (!p) continue;
      if (!p.active) { f.grounded = false; f.groundId = -1; if (f.act === 'idle' || f.act === 'run') setAct(f, 'air'); continue; }
      f.x += p.dx;
      f.y += p.dy;
    }
    if (live) {
      stepHazard(ctx);
      stepItems(ctx);
    }
    for (const f of s.fighters) stepFighter(ctx, f);
    stepEntities(ctx);
    if (live) {
      resolveMelee(ctx);
      resolveEntities(ctx);
    }
    if (s.phase === 'finish') {
      stepFinish(ctx);
      if ((s.phase as string) === 'over') return finish(events);
    }
    stepKos(ctx);
    if (s.phase === 'playing' && s.timeLeft > 0) {
      s.timeLeft--;
      const t = s.timeLeft;
      if (t === 3600 || t === 1800 || t === 600) events.push({ type: 'timeWarning', seconds: t / 60 });
      if (t > 0 && t <= 300 && t % 60 === 0) events.push({ type: 'countdown', n: t / 60 });
      if (t === 0) timeUp(ctx);
    }
    if (s.phase === 'playing' || s.phase === 'suddenDeath') checkLastStanding(ctx);
    return finish(events);
  }

  function finish(events: ArenaEvent[]): ArenaEvent[] {
    for (const f of state.fighters) updateAnim(ctx, f, state.phase === 'over' && state.winner === f.index);
    state.rngState = rng.state;
    return events;
  }

  return {
    state,
    kits,
    rules: state.rules,
    step,
    get over() { return state.phase === 'over'; },
    placements(): Placement[] {
      return computePlacements(ctx, (i) => cfg.players[i]?.slotIndex ?? i);
    },
  };
}

/** FNV-1a hash of the whole state, for determinism tests and replays. */
export function hashState(s: ArenaState): number {
  const txt = JSON.stringify(s);
  let h = 0x811c9dc5;
  for (let i = 0; i < txt.length; i++) {
    h ^= txt.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
