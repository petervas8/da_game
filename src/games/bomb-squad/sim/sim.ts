import { SIM_DT, SIM_HZ, neutralInput, type GameSim, type InputFrame, type Placement, type SettingValue } from '@/core/contracts';
import { Rng } from '@/core/rng';
import { ARENA_IDS, type ArenaId } from '../data/arenas';
import { TUNING } from '../data/tuning';
import { SPIRAL, blastGeometry, buildArena, centerOf, idx, tileOf } from './grid';
import { bombBlocked, overlapMask, slideBomb } from './slide';
import { intentsFrom, moveHero, type MoveWorld } from './movement';
import {
  DIR_VEC, G_ICE, G_MUD, G_PAD, T_FLOOR, T_HARD, T_SOFT, T_STEEL,
  type Bomb, type BombEvent, type BombPlayer, type BombState, type Dir, type PowerUpKind,
} from './types';

const { cols: COLS, rows: ROWS, tile: TILE } = TUNING;

export interface BombSquadConfig {
  /** Player count, or the participating slots (their `index` becomes Placement.playerIndex). */
  players: number | readonly { index: number }[];
  settings: Record<string, SettingValue>;
  seed: number;
  /** Accepted for symmetry with other games; CPU players are driven by `bombBot` via MatchScene.botInput. */
  botLevels?: readonly (1 | 2 | 3 | null)[];
}

export interface BombSquadSim extends GameSim<BombState, BombEvent> {
  /** Resolved settings (handy for the HUD). */
  readonly config: ResolvedSettings;
}

export interface ResolvedSettings {
  wins: number;
  roundTicks: number;
  arena: ArenaId | 'random';
  powerupRate: number;
  suddenDeath: boolean;
}

export function resolveSettings(s: Record<string, SettingValue>): ResolvedSettings {
  const wins = Number(s.wins ?? 3);
  const secs = Number(s.roundTime ?? 120);
  const arenaRaw = String(s.arena ?? 'random');
  const arena = (ARENA_IDS as readonly string[]).includes(arenaRaw) ? (arenaRaw as ArenaId) : 'random';
  const rate = TUNING.powerupRates[String(s.powerups ?? 'normal')] ?? TUNING.powerupRates.normal;
  const sd = s.suddenDeath === undefined ? true : s.suddenDeath === true || s.suddenDeath === 'on' || s.suddenDeath === 1;
  return {
    wins: Number.isFinite(wins) && wins > 0 ? wins : 3,
    roundTicks: (Number.isFinite(secs) && secs > 0 ? secs : 120) * SIM_HZ,
    arena,
    powerupRate: rate,
    suddenDeath: sd,
  };
}

/** Clockwise corners TL, TR, BR, BL. Two players always start on opposite corners. */
export function cornerFor(player: number, players: number, round: number): number {
  const r = round - 1;
  return players === 2 ? (2 * player + r) % 4 : (player + r) % 4;
}

function newPlayer(index: number): BombPlayer {
  return {
    index, x: 0, y: 0, alive: true, dir: 'down', moving: false, moveDir: null, sliding: false,
    maxBombs: TUNING.startBombs, range: TUNING.startRange, speedSteps: 0, kick: false, shield: 0,
    blockedBlast: -1, activeBombs: 0, padLock: -1, corner: 0, wins: 0, kos: 0, selfKos: 0, deaths: 0, diedAt: -1,
  };
}

export function createBombSquadSim(config: BombSquadConfig): BombSquadSim {
  const n = typeof config.players === 'number' ? config.players : config.players.length;
  const slotIndex = typeof config.players === 'number'
    ? Array.from({ length: n }, (_, i) => i)
    : config.players.map((p) => p.index);
  const cfg = resolveSettings(config.settings);
  const rng = new Rng(config.seed);
  const N = COLS * ROWS;

  const s: BombState = {
    cols: COLS, rows: ROWS, tile: TILE, seed: config.seed >>> 0, tick: 0,
    arena: 'bunker', phase: 'start', phaseTicks: 0, round: 0, roundTick: 0,
    timeLeft: cfg.roundTicks, hurry: false, suddenDeath: false, sdEnabled: cfg.suddenDeath, sdNext: -1, sdTimer: 0,
    winsNeeded: cfg.wins, roundWinner: null, matchWinner: null,
    tiles: new Array(N).fill(T_FLOOR), ground: new Array(N).fill(0),
    powerups: new Array(N).fill(null), hidden: new Array(N).fill(null), burning: new Array(N).fill(0),
    flame: new Array(N).fill(0), flameOwner: new Array(N).fill(-1), flameId: new Array(N).fill(-1), flameShape: new Array(N).fill(0),
    pads: [], players: Array.from({ length: n }, (_, i) => newPlayer(i)), bombs: [], nextBombId: 1,
  };
  let sdCursor = 0;
  let pending: BombEvent[] = [];

  // ---------------------------------------------------------------- helpers
  const solid = (i: number) => s.tiles[i] !== T_FLOOR;
  const bombAtIdx = (i: number): Bomb | undefined => {
    for (const b of s.bombs) if (b.ty * COLS + b.tx === i) return b;
    return undefined;
  };
  const playerTile = (p: BombPlayer) => idx(tileOf(p.x), tileOf(p.y));
  const world: MoveWorld = {
    blocked(p, tx, ty) {
      const i = idx(tx, ty);
      if (solid(i)) return true;
      const b = bombAtIdx(i);
      return !!b && (b.passers & (1 << p.index)) === 0;
    },
    push(p, tx, ty, d) {
      if (!p.kick) return;
      const b = bombAtIdx(idx(tx, ty));
      if (!b || b.slide) return;
      const v = DIR_VEC[d];
      if (bombBlocked(s, tx + v.x, ty + v.y)) return;
      b.slide = d;
      cur.push({ type: 'kick', player: p.index, bomb: b.id, dir: d });
    },
    arrive(p, tx, ty) {
      const i = idx(tx, ty);
      if (s.ground[i] !== G_PAD || p.padLock === i) return false;
      p.padLock = i;
      const dest = s.pads.find((j) => j !== i);
      if (dest === undefined || solid(dest) || bombAtIdx(dest)) return false;
      const dx = dest % COLS, dy = Math.floor(dest / COLS);
      cur.push({ type: 'teleport', who: 'player', id: p.index, fromX: p.x, fromY: p.y, toX: centerOf(dx), toY: centerOf(dy) });
      p.x = centerOf(dx);
      p.y = centerOf(dy);
      p.padLock = dest;
      return true;
    },
  };
  let cur: BombEvent[] = [];

  // ---------------------------------------------------------------- round setup
  function setupRound(ev: BombEvent[]): void {
    s.round++;
    s.arena = cfg.arena === 'random' ? rng.pick(ARENA_IDS) : cfg.arena;
    const built = buildArena(s.arena, rng, cfg.powerupRate);
    s.tiles = built.tiles;
    s.ground = built.ground;
    s.hidden = built.hidden;
    s.pads = built.pads;
    s.powerups.fill(null);
    s.burning.fill(0);
    s.flame.fill(0);
    s.flameOwner.fill(-1);
    s.flameId.fill(-1);
    s.flameShape.fill(0);
    s.bombs = [];
    s.timeLeft = cfg.roundTicks;
    s.hurry = false;
    s.suddenDeath = false;
    s.sdNext = -1;
    s.sdTimer = 0;
    sdCursor = 0;
    s.roundTick = 0;
    s.roundWinner = null;
    const corners: number[] = [];
    for (const p of s.players) {
      const keep = { wins: p.wins, kos: p.kos, selfKos: p.selfKos, deaths: p.deaths };
      Object.assign(p, newPlayer(p.index), keep);
      p.corner = cornerFor(p.index, n, s.round);
      const sp = built.spawns[p.corner];
      p.x = centerOf(sp % COLS);
      p.y = centerOf(Math.floor(sp / COLS));
      p.dir = p.corner < 2 ? 'down' : 'up';
      corners.push(p.corner);
    }
    s.phaseTicks = s.round === 1 ? TUNING.firstRoundFreeze : TUNING.roundFreeze;
    ev.push({ type: 'round_start', round: s.round, arena: s.arena, corners });
    if (s.phaseTicks <= 0) {
      s.phase = 'play';
      ev.push({ type: 'round_go', round: s.round });
    } else {
      s.phase = 'start';
    }
  }

  function nextSdTile(): number {
    while (sdCursor < SPIRAL.length) {
      const i = SPIRAL[sdCursor++];
      if (s.tiles[i] !== T_HARD && s.tiles[i] !== T_STEEL) return i;
    }
    return -1;
  }

  function endRound(winner: number, ev: BombEvent[]): void {
    s.roundWinner = winner;
    if (winner >= 0) s.players[winner].wins++;
    s.phase = 'end';
    s.phaseTicks = TUNING.roundEndPause;
    ev.push({ type: 'round_end', round: s.round, winner, wins: s.players.map((p) => p.wins) });
  }

  function ranked(): BombPlayer[] {
    return [...s.players].sort((a, b) => b.wins - a.wins || b.kos - a.kos || a.selfKos - b.selfKos || a.index - b.index);
  }
  const sameRank = (a: BombPlayer, b: BombPlayer) => a.wins === b.wins && a.kos === b.kos && a.selfKos === b.selfKos;

  function matchDecided(): boolean {
    return s.players.some((p) => p.wins >= cfg.wins);
  }

  // ---------------------------------------------------------------- per tick pieces
  function kill(p: BombPlayer, killer: number, cause: 'flame' | 'crush', ev: BombEvent[]): void {
    p.alive = false;
    p.moving = false;
    p.sliding = false;
    p.diedAt = s.roundTick;
    p.deaths++;
    const self = killer === p.index;
    if (self) p.selfKos++;
    else if (killer >= 0) s.players[killer].kos++;
    ev.push({ type: 'player_died', player: p.index, killer, cause, self, x: p.x, y: p.y });
  }

  function collect(p: BombPlayer, i: number, ev: BombEvent[]): void {
    const kind = s.powerups[i] as PowerUpKind;
    s.powerups[i] = null;
    let capped = false;
    switch (kind) {
      case 'bomb': capped = p.maxBombs >= TUNING.maxBombs; if (!capped) p.maxBombs++; break;
      case 'range': capped = p.range >= TUNING.maxRange; if (!capped) p.range++; break;
      case 'speed': capped = p.speedSteps >= TUNING.speedStepsMax; if (!capped) p.speedSteps++; break;
      case 'kick': capped = p.kick; p.kick = true; break;
      case 'shield': capped = p.shield > 0; p.shield = TUNING.shieldTicks; break;
    }
    ev.push({ type: 'powerup_collected', player: p.index, x: i % COLS, y: Math.floor(i / COLS), kind, capped });
  }

  function updatePlayer(p: BombPlayer, input: InputFrame, ev: BombEvent[]): void {
    if (p.shield > 0 && --p.shield === 0) ev.push({ type: 'shield_expired', player: p.index });
    let mx = input.moveX, my = input.moveY;
    if (mx === 0 && my === 0) {
      mx = (input.held.right ? 1 : 0) - (input.held.left ? 1 : 0);
      my = (input.held.down ? 1 : 0) - (input.held.up ? 1 : 0);
    }
    let intents: Dir[] = intentsFrom(mx, my);
    const here = playerTile(p);
    p.sliding = false;
    if (intents.length === 0 && s.ground[here] === G_ICE && p.moving) {
      intents = [p.moveDir ?? p.dir]; // no stopping on ice
      p.sliding = true;
    }
    const speed = ((TUNING.baseSpeed + TUNING.speedStep * p.speedSteps) * SIM_DT) * (s.ground[here] === G_MUD ? TUNING.mudFactor : 1);
    moveHero(world, p, intents, speed);
    if (!p.moving) p.sliding = false;
    if (p.padLock >= 0 && playerTile(p) !== p.padLock) p.padLock = -1;

    if (input.pressed.a || input.pressed.x) {
      const tx = tileOf(p.x), ty = tileOf(p.y);
      const i = idx(tx, ty);
      if (p.activeBombs < p.maxBombs && !solid(i) && !bombAtIdx(i)) {
        const b: Bomb = {
          id: s.nextBombId++, owner: p.index, x: centerOf(tx), y: centerOf(ty), tx, ty,
          fuse: TUNING.fuseTicks, range: p.range, slide: null, passers: overlapMask(s, tx, ty), chained: false, padLock: -1,
        };
        s.bombs.push(b);
        p.activeBombs++;
        ev.push({ type: 'bomb_placed', id: b.id, player: p.index, x: tx, y: ty });
      }
    }
    const t = playerTile(p);
    if (s.powerups[t]) collect(p, t, ev);
  }

  function explode(b: Bomb, ev: BombEvent[]): void {
    s.bombs.splice(s.bombs.indexOf(b), 1);
    const owner = s.players[b.owner];
    owner.activeBombs = Math.max(0, owner.activeBombs - 1);
    const g = blastGeometry(s, (i) => !!bombAtIdx(i), b.tx, b.ty, b.range);
    for (const f of g.flames) {
      s.flameShape[f.i] = s.flame[f.i] > 0 ? s.flameShape[f.i] | f.shape : f.shape;
      s.flame[f.i] = TUNING.flameTicks;
      s.flameOwner[f.i] = b.owner;
      s.flameId[f.i] = b.id;
    }
    for (const i of g.soft) {
      if (s.burning[i] > 0) continue;
      s.burning[i] = TUNING.flameTicks;
      ev.push({ type: 'block_destroyed', x: i % COLS, y: Math.floor(i / COLS) });
    }
    ev.push({
      type: 'bomb_exploded', id: b.id, player: b.owner, x: b.tx, y: b.ty, chained: b.chained,
      flames: g.flames.map((f) => ({ x: f.x, y: f.y, shape: f.shape })),
    });
  }

  function landSteel(i: number, ev: BombEvent[]): void {
    s.tiles[i] = T_STEEL;
    s.hidden[i] = null;
    s.powerups[i] = null;
    s.burning[i] = 0;
    s.flame[i] = 0;
    s.flameOwner[i] = -1;
    s.flameId[i] = -1;
    s.flameShape[i] = 0;
    const b = bombAtIdx(i);
    if (b) {
      s.bombs.splice(s.bombs.indexOf(b), 1);
      const o = s.players[b.owner];
      o.activeBombs = Math.max(0, o.activeBombs - 1);
    }
    const crushed: number[] = [];
    for (const p of s.players) {
      if (p.alive && playerTile(p) === i) {
        crushed.push(p.index);
        kill(p, -1, 'crush', ev);
      }
    }
    ev.push({ type: 'sd_block', x: i % COLS, y: Math.floor(i / COLS), crushed });
  }

  /** Flames burn down and hit soft blocks crumble (revealing their power-up). */
  function ageField(ev: BombEvent[]): void {
    for (let i = 0; i < N; i++) {
      if (s.flame[i] > 0 && --s.flame[i] === 0) {
        s.flameOwner[i] = -1;
        s.flameId[i] = -1;
        s.flameShape[i] = 0;
      }
      if (s.burning[i] > 0 && --s.burning[i] === 0) {
        s.tiles[i] = T_FLOOR;
        const k = s.hidden[i];
        if (k) {
          s.hidden[i] = null;
          s.powerups[i] = k;
          ev.push({ type: 'powerup_spawned', x: i % COLS, y: Math.floor(i / COLS), kind: k });
        }
      }
    }
  }

  function playTick(inputs: readonly InputFrame[], ev: BombEvent[]): void {
    s.roundTick++;
    const droppingSteel = s.suddenDeath;
    // Clock.
    if (!s.suddenDeath && s.timeLeft > 0) {
      s.timeLeft--;
      if (!s.hurry && s.timeLeft <= TUNING.hurryTicks) {
        s.hurry = true;
        ev.push({ type: 'hurry_up' });
      }
      if (s.timeLeft === 0) {
        ev.push({ type: 'time_up' });
        if (!cfg.suddenDeath) {
          endRound(-1, ev);
          return;
        }
        s.suddenDeath = true;
        s.sdNext = nextSdTile();
        s.sdTimer = TUNING.suddenDeathInterval;
        ev.push({ type: 'sudden_death' });
      }
    }
    // Heroes.
    for (const p of s.players) {
      if (!p.alive) continue;
      updatePlayer(p, inputs[p.index] ?? neutralInput(), ev);
    }
    // Bombs: walk-off solidity, kicks, flames lighting fuses.
    for (const b of s.bombs) {
      b.passers &= overlapMask(s, b.tx, b.ty);
      if (b.slide) slideBomb(s, b, ev);
    }
    // Flames and crumbling blocks age before new blasts so fresh flames last the full time.
    ageField(ev);
    // Age ordinary fuses first. A bomb entering old fire gets the same six full
    // ticks as one caught by an explosion later in this step.
    for (const b of s.bombs) b.fuse--;
    for (const b of s.bombs.filter((b) => b.fuse <= 0)) explode(b, ev);
    for (const b of s.bombs) {
      const i = idx(b.tx, b.ty);
      if (s.flame[i] > 0 && !b.chained) {
        b.chained = true;
        if (b.fuse > TUNING.chainDelay) b.fuse = TUNING.chainDelay;
        ev.push({ type: 'chain_lit', id: b.id, by: s.flameOwner[i] });
      }
    }
    // Exposed power-ups burn.
    for (let i = 0; i < N; i++) {
      const k = s.powerups[i];
      if (k && s.flame[i] > 0) {
        s.powerups[i] = null;
        ev.push({ type: 'powerup_burned', x: i % COLS, y: Math.floor(i / COLS), kind: k });
      }
    }
    // Sudden death.
    if (droppingSteel && s.sdNext >= 0 && --s.sdTimer <= 0) {
      landSteel(s.sdNext, ev);
      s.sdNext = nextSdTile();
      s.sdTimer = TUNING.suddenDeathInterval;
    }
    // Flames hurt.
    for (const p of s.players) {
      if (!p.alive) continue;
      const i = playerTile(p);
      if (s.flame[i] <= 0 || (p.blockedBlast >= 0 && p.blockedBlast === s.flameId[i])) continue;
      if (p.shield > 0) {
        p.shield = 0;
        p.blockedBlast = s.flameId[i];
        ev.push({ type: 'shield_popped', player: p.index });
      } else {
        kill(p, s.flameOwner[i], 'flame', ev);
      }
    }
    // Round result.
    const alive = s.players.filter((p) => p.alive);
    if (alive.length === 0) endRound(-1, ev);
    else if (alive.length === 1) endRound(alive[0].index, ev);
  }

  setupRound(pending);

  const sim: BombSquadSim = {
    state: s,
    config: cfg,
    get over() {
      return s.phase === 'over';
    },
    step(inputs: readonly InputFrame[]): BombEvent[] {
      if (s.phase === 'over') return [];
      const ev = pending;
      pending = [];
      cur = ev;
      s.tick++;
      switch (s.phase) {
        case 'start':
          if (--s.phaseTicks <= 0) {
            s.phase = 'play';
            ev.push({ type: 'round_go', round: s.round });
          }
          break;
        case 'end':
          // Let the last flames burn out on screen; fuses, heroes and the result stay frozen.
          ageField(ev);
          if (--s.phaseTicks <= 0) {
            if (matchDecided()) {
              s.phase = 'over';
              const top = ranked()[0];
              s.matchWinner = top.index;
              ev.push({ type: 'match_end', winner: top.index });
            } else {
              setupRound(ev);
            }
          }
          break;
        case 'play':
          playTick(inputs, ev);
          break;
      }
      return ev;
    },
    placements(): Placement[] {
      const order = ranked();
      const out: Placement[] = [];
      order.forEach((p, k) => {
        const rank = k > 0 && sameRank(p, order[k - 1]) ? out[k - 1].rank : k + 1;
        out.push({
          playerIndex: slotIndex[p.index], rank, score: p.wins,
          detail: `${p.kos} KO${p.kos === 1 ? '' : 's'}`,
        });
      });
      return out;
    },
  };
  return sim;
}
