import type { GameSim, InputFrame, Placement, SettingValue } from '@/core/contracts';
import { startLevelFrom } from '@/core/progress/ladder';
import { Rng } from '@/core/rng';
import { MAZE_LADDER } from '../data/ladder';
import { TUNING, type Difficulty, type Tuning } from '../data/tuning';
import { CHASER_IDS, newChasers, stepChaser } from './chasers';
import { newHero, stepHeroes } from './hero';
import { planLadder, type LevelPlanItem } from './levels';
import { centre, dirBetween, parseMaze } from './maze';
import { rankHeroes, scoreCard } from './scoring';
import { contacts, tickObjects } from './tools';
import type { CartState, CrateState, LevelEndReason, MazeEvent, MazeGrid, MazeState, PickupState } from './types';
import { rebuildCrateIndex, recountTiles, type World } from './world';

export { buildCrateIndex } from './world';
export { pushBlockReason, type PushBlock } from './crates';
export { readDirs } from './hero';
export { planLadder } from './levels';

export interface MazeSimConfig {
  /** Number of sim players (1 = solo with lives, 2-4 = versus). */
  players: number;
  /**
   * Resolved settings: levels (1/3/5, versus only: solo keeps going up the ladder until the lives
   * run out), difficulty ('easy'|'normal'|'hard'), theme ('ladder' = each level's own place, a
   * place id, or 'random'), startLevel (1-based ladder level, see src/core/progress).
   */
  settings: Record<string, SettingValue>;
  seed: number;
  /** PlayerSlot.index per sim player, used in placements(). Defaults to 0..n-1. */
  slotIndices?: readonly number[];
  /** Tests: play these maps (cycled) instead of the shipped list. */
  customMazes?: readonly (readonly string[])[];
  /** Tests and tuning experiments. */
  tuning?: Partial<Tuning>;
}

function settingNumber(v: SettingValue | undefined, fallback: number): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

/**
 * Maze Mayhem rules. Phases: ready -> play -> intermission (score cards) -> ready (next level) ...
 * -> over. The rules live in small modules (hero, crates, tools, chasers, drone) that share the
 * World context built here.
 */
export class MazeSim implements GameSim<MazeState, MazeEvent> {
  readonly state: MazeState;
  private readonly w: World;
  private readonly plan: LevelPlanItem[];
  private readonly slotIndices: readonly number[];
  private events: MazeEvent[] = [];
  private intermissionAge = 0;
  private lastLevelFlag = false;

  constructor(cfg: MazeSimConfig) {
    const n = Math.max(1, Math.min(4, cfg.players));
    const rng = new Rng(cfg.seed);
    const tun: Tuning = { ...TUNING, ...(cfg.tuning ?? {}) };
    this.slotIndices = cfg.slotIndices ?? Array.from({ length: n }, (_, i) => i);
    const difficulty = (['easy', 'normal', 'hard'].includes(String(cfg.settings.difficulty))
      ? cfg.settings.difficulty
      : 'normal') as Difficulty;
    const count = settingNumber(cfg.settings.levels, 3);
    const versusCount = count === 1 || count === 5 ? count : 3;
    if (cfg.customMazes && cfg.customMazes.length > 0) {
      const list = cfg.customMazes;
      this.plan = Array.from({ length: versusCount }, (_, i) => ({
        rows: list[i % list.length], def: null, level: null, ladderNo: 0, theme: 'nakatomato' as const,
        chasers: CHASER_IDS, speed: null,
      }));
    } else {
      const start = startLevelFrom(cfg.settings, MAZE_LADDER.length);
      // Solo is a run: level after level until the lives run out or the ladder ends.
      const wanted = n === 1 ? MAZE_LADDER.length : versusCount;
      this.plan = planLadder(String(cfg.settings.theme ?? 'ladder'), start, wanted, rng);
    }
    const levelCount = this.plan.length;
    const first = this.parseLevel(0);
    this.state = {
      mode: n === 1 ? 'solo' : 'versus',
      difficulty,
      phase: 'ready',
      phaseTicks: 0,
      tick: 0,
      levelTick: 0,
      level: 0,
      levelCount,
      levelId: null,
      ladderNo: 0,
      ladderTotal: cfg.customMazes && cfg.customMazes.length > 0 ? 0 : MAZE_LADDER.length,
      maze: first,
      stamps: [],
      tilesLeft: 0,
      tilesTotal: 0,
      heroes: Array.from({ length: n }, (_, i) => newHero(i)),
      chasers: [],
      crates: [],
      pickups: [],
      carts: [],
      smokeOn: [],
      gateOpen: false,
      gateTicks: -1,
      lives: n === 1 ? tun.soloLives : null,
      guardSpeed: 0,
      droneSpeed: 0,
      lastCards: null,
      lastReason: null,
      history: [],
    };
    this.w = {
      s: this.state,
      t: tun,
      rng,
      crateAt: [],
      distA: new Int16Array(0),
      distB: new Int16Array(0),
      emit: (e) => this.events.push(e),
      endLevel: (reason) => this.endLevel(reason),
    };
    this.loadLevel(0, first);
  }

  /** The ladder's intro line for the current level (what is new), null for test mazes. */
  levelIntro(): string | null {
    return this.plan[this.state.level]?.level?.intro ?? null;
  }

  get over(): boolean {
    return this.state.phase === 'over';
  }

  placements(): Placement[] {
    return rankHeroes(this.state.heroes, this.slotIndices);
  }

  step(inputs: readonly InputFrame[]): MazeEvent[] {
    const s = this.state;
    if (s.phase === 'over') return this.flush();
    s.tick++;
    if (s.phase === 'ready') {
      if (s.phaseTicks > 0) s.phaseTicks--;
      if (s.phaseTicks <= 0) {
        s.phase = 'play';
        this.w.emit({ type: 'go' });
      }
    } else if (s.phase === 'intermission') {
      this.stepIntermission(inputs);
    } else {
      this.stepPlay(inputs);
    }
    return this.flush();
  }

  // --- Level flow ------------------------------------------------------------

  private parseLevel(i: number): MazeGrid {
    const p = this.plan[i];
    return parseMaze(p.rows, {
      id: p.def?.id ?? `custom_${i}`,
      name: p.level?.name ?? p.def?.name ?? 'Test Maze',
      theme: p.theme,
      tier: p.level?.stars ?? p.def?.tier ?? 1,
    });
  }

  private loadLevel(level: number, grid: MazeGrid): void {
    const s = this.state;
    const w = this.w;
    const t = w.t;
    const item = this.plan[level];
    s.level = level;
    s.levelId = item.level?.id ?? null;
    s.ladderNo = item.ladderNo;
    s.maze = grid;
    s.levelTick = 0;
    s.stamps = grid.tiles.map(() => -1);
    s.gateOpen = false;
    s.gateTicks = -1;
    s.lastCards = null;
    s.lastReason = null;
    if (w.distA.length !== grid.tiles.length) {
      w.distA = new Int16Array(grid.tiles.length);
      w.distB = new Int16Array(grid.tiles.length);
    }
    s.crates = grid.crates.map((c, id): CrateState => ({ id, c: c.c, r: c.r, fromC: c.c, fromR: c.r, slideTicks: 0 }));
    rebuildCrateIndex(w);
    let pid = 0;
    s.pickups = [
      ...grid.boxes.map((b): PickupState => ({ id: pid++, kind: 'box', c: b.c, r: b.r, present: true, respawnTicks: 0 })),
      ...grid.horns.map((b): PickupState => ({ id: pid++, kind: 'horn', c: b.c, r: b.r, present: true, respawnTicks: 0 })),
    ];
    s.carts = grid.carts.map((c, id): CartState => ({ id, c: c.c, r: c.r, full: true, refillTicks: 0 }));
    // Machines start off; tickObjects switches them on by their cycle (and tells the scene).
    s.smokeOn = grid.smokers.map(() => false);
    const steps = item.speed ?? Math.min(level, t.levelSpeedMaxSteps) * t.levelSpeedStep;
    s.guardSpeed = t.heroSpeed * (t.guardSpeed[s.difficulty] + steps);
    s.droneSpeed = t.heroSpeed * (t.droneSpeed + steps);

    for (const h of s.heroes) {
      const pen = grid.pens[h.index];
      if (pen.c < 0) throw new Error(`maze ${grid.id} has no pen for player ${h.index + 1}`);
      Object.assign(h, newHero(h.index), { total: h.total, totalTracks: h.totalTracks, totalCaptures: h.totalCaptures });
      h.x = centre(pen.c);
      h.y = centre(pen.r);
      h.dir = dirBetween(pen, grid.penMouths[h.index]) ?? 'right';
      h.inPen = true;
      h.graceTicks = t.graceTicks;
    }
    s.chasers = newChasers(w, grid, item.chasers);
    recountTiles(w);
    s.phase = 'ready';
    s.phaseTicks = level === 0 ? t.firstReadyTicks : item.level ? t.introReadyTicks : t.readyTicks;
    w.emit({ type: 'levelStart', level, mazeId: grid.id, theme: grid.theme });
    if (s.phaseTicks <= 0) {
      s.phase = 'play';
      w.emit({ type: 'go' });
    }
  }

  private stepIntermission(inputs: readonly InputFrame[]): void {
    const s = this.state;
    this.intermissionAge++;
    s.phaseTicks--;
    const skip = this.intermissionAge >= this.w.t.intermissionSkipTicks && inputs.some((i) => i?.pressed.a);
    if (s.phaseTicks > 0 && !skip) return;
    if (this.lastLevelFlag) {
      s.phase = 'over';
      s.phaseTicks = 0;
      this.w.emit({ type: 'matchEnd', placements: this.placements() });
      return;
    }
    this.loadLevel(s.level + 1, this.parseLevel(s.level + 1));
  }

  private endLevel(reason: LevelEndReason): void {
    const s = this.state;
    const t = this.w.t;
    const cards = s.heroes.map((h) => scoreCard(h, reason, t));
    for (const h of s.heroes) {
      h.total = cards[h.index].total;
      h.totalTracks += h.tracks;
    }
    const best = Math.max(...s.heroes.map((h) => h.tracks));
    // Solo out of lives ends the whole run.
    const lastLevel = reason === 'outOfLives' || s.level + 1 >= s.levelCount;
    this.lastLevelFlag = lastLevel;
    s.lastCards = cards;
    s.lastReason = reason;
    s.history.push(cards);
    s.phase = 'intermission';
    s.phaseTicks = t.intermissionTicks;
    this.intermissionAge = 0;
    this.w.emit({
      type: 'levelEnd',
      level: s.level,
      reason,
      cards,
      mostTracks: s.heroes.filter((h) => h.tracks === best).map((h) => h.index),
      lastLevel,
    });
  }

  // --- Play ------------------------------------------------------------------

  private stepPlay(inputs: readonly InputFrame[]): void {
    const s = this.state;
    const w = this.w;
    s.levelTick++;
    const gateWasOpen = s.gateOpen;
    tickObjects(w);
    stepHeroes(w, inputs);
    if (s.phase !== 'play') return;
    for (const ch of s.chasers) stepChaser(w, ch);
    contacts(w);
    if (s.phase !== 'play') return;

    if (gateWasOpen && s.mode === 'versus' && s.gateTicks > 0) {
      s.gateTicks--;
      if (s.gateTicks > 0 && s.gateTicks % 60 === 0) w.emit({ type: 'gateCountdown', secondsLeft: s.gateTicks / 60 });
      if (s.gateTicks === 0) {
        this.endLevel('gateTimer');
        return;
      }
    }
  }

  private flush(): MazeEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }
}

export function createMazeSim(cfg: MazeSimConfig): MazeSim {
  return new MazeSim(cfg);
}
