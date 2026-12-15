import { SIM_DT, SIM_HZ, neutralInput, type GameSim, type InputFrame, type Placement, type SettingValue } from '@/core/contracts';
import { Rng } from '@/core/rng';
import { ARENA_IDS, type ArenaId } from '../data/arenas';
import { BOMB_LADDER } from '../data/ladder';
import { TUNING } from '../data/tuning';
import { SPIRAL, blastGeometry, buildArena, centerOf, idx, padPartner, tileOf } from './grid';
import { bombBlocked, overlapMask, slideBomb, ventPush } from './slide';
import { intentsFrom, moveHero, type MoveWorld } from './movement';
import {
  DIR_VEC, F_CENTER, G_BELT, G_ICE, G_MUD, G_PAD, T_FLOOR, T_HARD, T_SOFT, T_STEEL,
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
  /** 'by_level' = the ladder picks each round's arena (default), 'random' rolls one per round. */
  arena: ArenaId | 'random' | 'by_level';
  powerupRate: number;
  suddenDeath: boolean;
  /** First ladder level (1-based). Round r plays level startLevel + r - 1, clamped at the end. */
  startLevel: number;
}

export function resolveSettings(s: Record<string, SettingValue>): ResolvedSettings {
  const wins = Number(s.wins ?? 3);
  const secs = Number(s.roundTime ?? 120);
  const arenaRaw = String(s.arena ?? 'by_level');
  const arena = (ARENA_IDS as readonly string[]).includes(arenaRaw) ? (arenaRaw as ArenaId) : arenaRaw === 'random' ? 'random' : 'by_level';
  const lv = Math.floor(Number(s.startLevel));
  const rate = TUNING.powerupRates[String(s.powerups ?? 'normal')] ?? TUNING.powerupRates.normal;
  const sd = s.suddenDeath === undefined ? true : s.suddenDeath === true || s.suddenDeath === 'on' || s.suddenDeath === 1;
  return {
    wins: Number.isFinite(wins) && wins > 0 ? wins : 3,
    roundTicks: (Number.isFinite(secs) && secs > 0 ? secs : 120) * SIM_HZ,
    arena,
    powerupRate: rate,
    suddenDeath: sd,
    startLevel: Number.isFinite(lv) ? Math.min(BOMB_LADDER.length, Math.max(1, lv)) : 1,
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
    pads: [], flow: new Array(N).fill(null), lava: new Array(N).fill(-1), drum: new Array(N).fill(false),
    level: 0, levelId: '', ladderTotal: BOMB_LADDER.length, players: Array.from({ length: n }, (_, i) => newPlayer(i)), bombs: [], nextBombId: 1,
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
      const dest = padPartner(s.pads, i);
      if (dest < 0 || solid(dest) || bombAtIdx(dest)) return false;
      const dx = dest % COLS, dy = Math.floor(dest / COLS);
      cur.push({ type: 'teleport', who: 'player', id: p.index, fromX: p.x, fromY: p.y, toX: centerOf(dx), toY: centerOf(dy) });
      p.x = centerOf(dx);
      p.y = centerOf(dy);
      p.padLock = dest;
      return true;
    },
  };
  let cur: BombEvent[] = [];
  /** Who set a drum alight (credit for its blast) and the drums whose crumble just ended. */
  const drumOwner = new Array<number>(N).fill(-1);
  let lavaTiles: number[] = [];
  /** Belts carry a hero without kicking anything. */
  const beltWorld: MoveWorld = { blocked: world.blocked, arrive: world.arrive };

  // ---------------------------------------------------------------- round setup
  function setupRound(ev: BombEvent[]): void {
    s.round++;
    const row = cfg.arena === 'by_level' ? Math.min(BOMB_LADDER.length, cfg.startLevel + s.round - 1) - 1 : -1;
    const lvl = row >= 0 ? BOMB_LADDER[row] : null;
    s.level = lvl ? row + 1 : 0;
    s.levelId = lvl ? lvl.id : '';
    s.arena = lvl ? lvl.arena : cfg.arena === 'random' ? rng.pick(ARENA_IDS) : (cfg.arena as ArenaId);
    const built = buildArena(s.arena, rng, cfg.powerupRate, { density: lvl?.density, lava: lvl?.lava });
    s.tiles = built.tiles;
    s.ground = built.ground;
    s.hidden = built.hidden;
    s.pads = built.pads;
    s.flow = built.flow;
    s.lava = built.lava;
    s.drum = built.drum;
    drumOwner.fill(-1);
    lavaTiles = [];
    for (let i = 0; i < N; i++) if (s.lava[i] >= 0) lavaTiles.push(i);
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
    ev.push({ type: 'round_start', round: s.round, arena: s.arena, corners, level: s.level, levelId: s.levelId });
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
    // Conveyor: a gentle drift in the belt's direction. The hero's own heading and animation stay theirs.
    const bt = playerTile(p);
    const beltDir = s.ground[bt] === G_BELT ? s.flow[bt] : null;
    if (beltDir) {
      const keep = { dir: p.dir, moving: p.moving, moveDir: p.moveDir };
      p.moving = false;
      // First settle onto the belt's lane (always inside the hero's own tile), then drift along it.
      // Without this a hero sitting off-centre at a corner of the ring would never turn it.
      const horizontal = beltDir === 'left' || beltDir === 'right';
      const perp = horizontal ? p.y : p.x;
      const off = centerOf(tileOf(perp)) - perp;
      let carried: number;
      if (Math.abs(off) > 1e-6) {
        carried = Math.min(TUNING.beltSpeed, Math.abs(off));
        const d = Math.sign(off) * carried;
        if (horizontal) p.y += d; else p.x += d;
        if (Math.abs(centerOf(tileOf(horizontal ? p.y : p.x)) - (horizontal ? p.y : p.x)) < 1e-7) {
          if (horizontal) p.y = centerOf(tileOf(p.y)); else p.x = centerOf(tileOf(p.x));
        }
      } else carried = moveHero(beltWorld, p, [beltDir], TUNING.beltSpeed);
      p.dir = keep.dir;
      p.moving = keep.moving;
      p.moveDir = keep.moveDir;
      if (carried > 0 && !keep.moving) p.sliding = true;
    }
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

  /** `virtual` = an exploding drum: it is not in `s.bombs` and costs no hero a bomb slot. */
  function explode(b: Bomb, ev: BombEvent[], virtual = false): void {
    if (!virtual) {
      s.bombs.splice(s.bombs.indexOf(b), 1);
      const owner = s.players[b.owner];
      owner.activeBombs = Math.max(0, owner.activeBombs - 1);
    }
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
      if (s.drum[i]) drumOwner[i] = b.owner;
      ev.push({ type: 'block_destroyed', x: i % COLS, y: Math.floor(i / COLS) });
    }
    ev.push({
      type: 'bomb_exploded', id: b.id, player: b.owner, x: b.tx, y: b.ty, chained: b.chained,
      flames: g.flames.map((f) => ({ x: f.x, y: f.y, shape: f.shape })),
    });
  }

  function landSteel(i: number, ev: BombEvent[]): void {
    s.tiles[i] = T_STEEL;
    s.drum[i] = false;
    s.lava[i] = -1;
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
    const drums: number[] = [];
    for (let i = 0; i < N; i++) {
      if (s.flame[i] > 0 && --s.flame[i] === 0) {
        s.flameOwner[i] = -1;
        s.flameId[i] = -1;
        s.flameShape[i] = 0;
      }
      if (s.burning[i] > 0 && --s.burning[i] === 0) {
        s.tiles[i] = T_FLOOR;
        if (s.drum[i]) {
          s.drum[i] = false;
          drums.push(i);
        }
        const k = s.hidden[i];
        if (k) {
          s.hidden[i] = null;
          s.powerups[i] = k;
          ev.push({ type: 'powerup_spawned', x: i % COLS, y: Math.floor(i / COLS), kind: k });
        }
      }
    }
    // A drum cooks off the moment its body has crumbled: a small blast with the credit of whoever lit it.
    for (const i of drums) {
      const tx = i % COLS, ty = Math.floor(i / COLS);
      explode({
        id: s.nextBombId++, owner: drumOwner[i], x: centerOf(tx), y: centerOf(ty), tx, ty, fuse: 0,
        range: TUNING.drumRange, slide: null, passers: 0, chained: true, padLock: -1,
      }, ev, true);
      drumOwner[i] = -1;
    }
  }

  function erupt(ev: BombEvent[]): void {
    for (const i of lavaTiles) {
      if (s.lava[i] < 0 || s.tiles[i] !== T_FLOOR || --s.lava[i] > 0) continue;
      s.lava[i] = TUNING.lavaCycle;
      s.flame[i] = TUNING.flameTicks;
      s.flameOwner[i] = -1;
      s.flameId[i] = s.nextBombId++;
      s.flameShape[i] = F_CENTER;
      ev.push({ type: 'lava_erupt', x: i % COLS, y: Math.floor(i / COLS) });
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
      ventPush(s, b, ev);
      if (b.slide) slideBomb(s, b, ev);
    }
    // Flames and crumbling blocks age before new blasts so fresh flames last the full time.
    ageField(ev);
    erupt(ev);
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
