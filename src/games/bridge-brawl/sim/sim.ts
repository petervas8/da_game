import { SIM_DT, neutralInput } from '@/core/contracts';
import type { GameSim, InputFrame, Placement, SettingValue } from '@/core/contracts';
import { Rng } from '@/core/rng';
import { levelsToPlay, startLevelFrom } from '@/core/progress/ladder';
import { BRIDGE_LADDER } from '../data/ladder';
import { LAYOUTS } from '../data/layouts';
import { TUNING } from '../data/tuning';
import type { ArenaSetting, LayoutPick } from '../data/types';
import { ARENA_IDS } from '../data/types';
import { BRICK_CHARS, expandLayout, pickLayouts, reachableCells } from '../data/validate';
import {
  pushOutCircleBox,
  pushOutCircleCircle,
  reflect,
  SKIN,
  sweepCircleBox,
  sweepCircleCircle,
} from './geometry';
import type { Box, SweepHit } from './geometry';
import type {
  Ball,
  BridgeEvent,
  Drone,
  Mover,
  BridgeSettings,
  BridgeState,
  Brick,
  BrickType,
  LevelEndReason,
  Paddle,
  PlayerState,
  ScoreCard,
  ScoreColumn,
} from './types';

const T = TUNING;
const { cols: COLS, rows: ROWS, cellW: CW, cellH: CH, x0: GX0, y0: GY0 } = T.grid;
const R = T.ball.radius;
const DEG = Math.PI / 180;

// ---------------------------------------------------------------------------------------------
// Small helpers (exported for the bot, the scene and the tests)
// ---------------------------------------------------------------------------------------------

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function cellBox(col: number, row: number): Box {
  const l = GX0 + col * CW;
  const t = GY0 + row * CH;
  return { l, t, r: l + CW, b: t + CH };
}

/** Centre of a grid cell in screen pixels. */
export function cellCenter(col: number, row: number): { x: number; y: number } {
  return { x: GX0 + col * CW + CW / 2, y: GY0 + row * CH + CH / 2 };
}

export function paddleBox(p: Paddle): Box {
  return { l: p.x - p.w / 2, r: p.x + p.w / 2, t: p.y - p.h / 2, b: p.y + p.h / 2 };
}

/** +1 when the paddle faces right (the left paddle), -1 for the right paddle. */
export function paddleFace(side: number): 1 | -1 {
  return side === 0 ? 1 : -1;
}

export function resolveBridgeSettings(raw: Record<string, SettingValue>): BridgeSettings {
  const num = (v: SettingValue | undefined, lo: number, hi: number, def: number) => {
    const n = typeof v === 'number' ? v : Number(v);
    return Number.isFinite(n) ? clamp(Math.round(n), lo, hi) : def;
  };
  const arenaRaw = raw.arena;
  const arena: ArenaSetting =
    typeof arenaRaw === 'string' &&
    (arenaRaw === 'random' || arenaRaw === 'by_level' || (ARENA_IDS as readonly string[]).includes(arenaRaw))
      ? (arenaRaw as ArenaSetting)
      : 'by_level';
  return {
    levels: num(raw.levels, T.levels.min, T.levels.max, T.levels.default),
    steps: num(raw.steps, T.steps.min, T.steps.max, T.steps.default),
    arena,
    startLevel: startLevelFrom(raw, BRIDGE_LADDER.length),
  };
}

/** Level total as it stands right now (the score card without the running total). */
export function liveLevelTotal(state: BridgeState, player: number): number {
  const p = state.players[player];
  return p.blockPoints * p.multiplier + p.goals * T.scoring.goal - p.lostBalls * T.scoring.lostBall;
}

export function brickAt(state: BridgeState, col: number, row: number): Brick | null {
  if (col < 0 || row < 0 || col >= state.cols || row >= state.rows) return null;
  return state.bricks[row * state.cols + col];
}

export function countPlanks(state: BridgeState): number {
  let n = 0;
  for (const b of state.bricks) if (b && b.type === 'plank') n++;
  return n;
}

function makePaddle(side: number, wide = false): Paddle {
  const baseH = wide ? T.paddle.wideH : T.paddle.h;
  return {
    x: side === 0 ? T.paddle.leftX : T.paddle.rightX,
    y: T.paddle.startY,
    vy: 0,
    w: T.paddle.w,
    h: baseH,
    baseH,
    wideTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashDir: 0,
    lastDir: 0,
  };
}

function makePlayer(side: number, runningTotal = 0, trophies = 0, wide = false): PlayerState {
  return {
    steps: 0,
    blockPoints: 0,
    multiplier: 1,
    goals: 0,
    lostBalls: 0,
    bricksBroken: 0,
    planksBroken: 0,
    twinTimer: 0,
    paddle: makePaddle(side, wide),
    runningTotal,
    trophies,
  };
}

function readMoveY(input: InputFrame): number {
  if (Math.abs(input.moveY) > 0.05) return clamp(input.moveY, -1, 1);
  const up = input.held.up ? 1 : 0;
  const down = input.held.down ? 1 : 0;
  return down - up;
}

function brickPoints(type: BrickType): number {
  switch (type) {
    case 'color': return T.scoring.color;
    case 'big': return T.scoring.big;
    case 'plank': return T.scoring.plank;
    case 'stone': return 0;
    default: return T.scoring.special;
  }
}

interface Cand extends SweepHit {
  kind: 'wall' | 'brick' | 'paddle' | 'bumper' | 'drone';
  idx: number;
}

/** Triangle wave -1..1 with period `period` ticks (exact, no trig: the sim stays bit-exact). */
function tri(tick: number, period: number, phase: number): number {
  const u = (((tick / period + phase) % 1) + 1) % 1;
  return u < 0.5 ? -1 + 4 * u : 3 - 4 * u;
}

const TOP_WALL: Box = { l: -1000, t: -1000, r: 2000, b: T.field.top };
const BOTTOM_WALL: Box = { l: -1000, t: T.field.bottom, r: 2000, b: 2000 };

// ---------------------------------------------------------------------------------------------
// The simulation
// ---------------------------------------------------------------------------------------------

export function createBridgeSim(config: {
  players: number;
  settings: Record<string, SettingValue>;
  seed: number;
}): GameSim<BridgeState, BridgeEvent> {
  // Bridge Brawl is always a duel. `players` other than 2 is ignored on purpose: the scene fills
  // a lone seat with a CPU rival and heats (3-4 players) run duels one after another.
  const settings = resolveBridgeSettings(config.settings);
  const rng = new Rng(config.seed);
  // By level: the ladder decides (start level + how many levels in a row, clamped at the end of the
  // ladder). Any other arena keeps the old behaviour: layouts of that arena, seeded order.
  let picks: LayoutPick[];
  if (settings.arena === 'by_level') {
    const plan = levelsToPlay(BRIDGE_LADDER, settings.startLevel, settings.levels);
    picks = plan.map((l) => {
      const row = BRIDGE_LADDER.find((q) => q.id === l.id)!;
      const layout = LAYOUTS.find((q) => q.id === row.layout)!;
      return { layout, flipV: false, remix: 0, ladderId: row.id, wideShields: row.wideShields };
    });
  } else {
    picks = pickLayouts(settings.arena, settings.levels, rng);
  }

  let events: BridgeEvent[] = [];
  const emit = (e: BridgeEvent) => { events.push(e); };
  let nextBallId = 1;
  let reachable = new Set<number>();
  let pendingWinner: number | null = null;
  let isOver = false;

  const state: BridgeState = {
    tick: 0,
    levelTick: 0,
    phase: 'playing',
    phaseTimer: 0,
    level: 0,
    levels: picks.length,
    stepsToTrophy: settings.steps,
    arena: 'canyon',
    layoutId: '',
    layoutName: '',
    ladderId: '',
    ladderNumber: 0,
    ladderTotal: 0,
    bricks: [],
    cols: COLS,
    rows: ROWS,
    bumpers: [],
    drones: [],
    movers: [],
    players: [makePlayer(0), makePlayer(1)],
    balls: [],
    blasts: [],
    safetyLeft: T.timing.safetyTicks,
    card: null,
    history: [],
    winner: null,
  };

  // ------------------------------------------------------------------ level setup

  function startLevel(level: number): void {
    const pick = picks[level - 1];
    const lay = expandLayout(pick.layout, { flipV: pick.flipV, remix: pick.remix });
    state.level = level;
    state.arena = lay.arena;
    state.layoutId = lay.id;
    state.layoutName = lay.name;
    state.ladderId = pick.ladderId ?? '';
    state.ladderNumber = pick.ladderId ? BRIDGE_LADDER.findIndex((q) => q.id === pick.ladderId) + 1 : 0;
    state.ladderTotal = pick.ladderId ? BRIDGE_LADDER.length : 0;
    state.bricks = new Array<Brick | null>(COLS * ROWS).fill(null);
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const def = BRICK_CHARS[lay.cells[r][c]];
        if (!def) continue;
        const hp = def.type === 'big' ? 2 : 1;
        state.bricks[r * COLS + c] = { type: def.type, hp, maxHp: hp, variant: def.variant };
      }
    }
    reachable = reachableCells(lay);
    state.bumpers = lay.bumpers.map((b) => ({
      x: b.x, y: b.y, r: T.bumper.radius, baseY: b.y, amp: b.amp, period: b.period, phase: b.phase,
    }));
    updateBumpers(0);
    state.drones = lay.drones.map((d): Drone => ({
      x: d.x, y: d.y, r: T.drone.radius, baseX: d.x, baseY: d.y, ampX: d.ampX, ampY: d.ampY,
      periodX: d.periodX, periodY: d.periodY, phase: d.phase,
    }));
    updateDrones(0);
    state.movers = lay.movers.map((m): Mover => ({ ...m, timer: 0 }));
    const wide = pick.wideShields === true;
    state.players = [
      makePlayer(0, state.players[0].runningTotal, state.players[0].trophies, wide),
      makePlayer(1, state.players[1].runningTotal, state.players[1].trophies, wide),
    ];
    state.blasts = [];
    state.balls = [];
    for (let i = 0; i < 2; i++) {
      const b = newBall(i, false);
      placeStuck(b);
      state.balls.push(b);
    }
    state.levelTick = 0;
    state.safetyLeft = T.timing.safetyTicks;
    state.phase = 'playing';
    state.phaseTimer = 0;
    pendingWinner = null;
    emit({
      type: 'level_start', level, levels: state.levels, arena: lay.arena, layoutId: lay.id, name: lay.name,
      ladderId: state.ladderId, ladderNumber: state.ladderNumber,
    });
  }

  function newBall(owner: number, twin: boolean): Ball {
    return {
      id: nextBallId++, owner, twin, mode: 'stuck', x: 0, y: 0, vx: 0, vy: 0,
      speed: T.ball.baseSpeed, hits: 0, timer: 0, anchorX: 0, anchorTick: 0,
    };
  }

  function placeStuck(b: Ball): void {
    const pad = state.players[b.owner].paddle;
    b.x = pad.x + paddleFace(b.owner) * (pad.w / 2 + R + 1);
    b.y = pad.y;
    b.vx = 0;
    b.vy = 0;
    b.speed = T.ball.baseSpeed;
    b.hits = 0;
    b.timer = 0;
    b.mode = 'stuck';
  }

  function updateBumpers(levelTick: number): void {
    for (const b of state.bumpers) {
      const u = (((levelTick / b.period + b.phase) % 1) + 1) % 1;
      const tri = u < 0.5 ? -1 + 4 * u : 3 - 4 * u; // -1..1..-1
      b.y = b.baseY + b.amp * tri;
    }
  }

  function updateDrones(levelTick: number): void {
    for (const d of state.drones) {
      d.x = d.baseX + d.ampX * tri(levelTick, d.periodX, d.phase);
      d.y = d.baseY + d.ampY * tri(levelTick, d.periodY, d.phase + 0.25);
    }
  }

  /** True when a live ball is in or next to a band: the band waits so it never squeezes a ball. */
  function ballNearBand(m: Mover): boolean {
    const l = cellBox(m.c0, m.row).l - R - 2;
    const r = cellBox(m.c1, m.row).r + R + 2;
    const t = cellBox(m.c0, m.row).t - R - 2;
    const b = cellBox(m.c0, m.row).b + R + 2;
    for (const ball of state.balls) {
      if (ball.mode !== 'live') continue;
      if (ball.x >= l && ball.x <= r && ball.y >= t && ball.y <= b) return true;
    }
    return false;
  }

  /** Slide every due band one cell (bricks wrap round inside the band). */
  function shiftMovers(): void {
    for (const m of state.movers) {
      m.timer++;
      if (m.timer < m.every) continue;
      if (m.timer < m.every + T.moverMaxWait && ballNearBand(m)) continue;
      m.timer = 0;
      const base = m.row * COLS;
      const band: (Brick | null)[] = [];
      for (let c = m.c0; c <= m.c1; c++) band.push(state.bricks[base + c]);
      const n = band.length;
      for (let i = 0; i < n; i++) state.bricks[base + m.c0 + ((i + m.dir + n) % n)] = band[i];
      emit({ type: 'row_shift', row: m.row, c0: m.c0, c1: m.c1, dir: m.dir });
    }
  }

  // ------------------------------------------------------------------ paddles

  function updatePaddleVelocity(side: number, input: InputFrame): void {
    const pl = state.players[side];
    const pad = pl.paddle;
    const mv = readMoveY(input);
    if (Math.abs(mv) > 0.1) pad.lastDir = mv > 0 ? 1 : -1;
    if (pad.dashCooldown > 0) pad.dashCooldown--;
    if (input.pressed.x && pad.dashCooldown === 0 && pad.dashTimer === 0) {
      const fallback = pad.lastDir || (pad.y < (T.field.top + T.field.bottom) / 2 ? 1 : -1);
      pad.dashDir = Math.abs(mv) > 0.1 ? (mv > 0 ? 1 : -1) : fallback;
      pad.dashTimer = T.paddle.dashTicks;
      pad.dashCooldown = T.paddle.dashCooldown;
      emit({ type: 'dash', player: side, dir: pad.dashDir });
    }
    if (pad.dashTimer > 0) {
      pad.vy = pad.dashDir * T.paddle.dashSpeed;
      pad.dashTimer--;
    } else {
      const target = mv * T.paddle.maxSpeed;
      const braking = target * pad.vy < 0 || Math.abs(target) < Math.abs(pad.vy);
      const a = (braking ? T.paddle.brake : T.paddle.accel) * SIM_DT;
      pad.vy += clamp(target - pad.vy, -a, a);
    }
    pad.h = pad.wideTimer > 0 ? T.paddle.wideH : pad.baseH;
  }

  // ------------------------------------------------------------------ ball movement

  function normalizeBall(b: Ball): void {
    const s = Math.hypot(b.vx, b.vy);
    if (s < 1e-6) {
      b.vx = paddleFace(b.owner) * b.speed;
      b.vy = 0;
    } else {
      b.vx = (b.vx / s) * b.speed;
      b.vy = (b.vy / s) * b.speed;
    }
    const minH = b.speed * T.ball.minHFrac;
    if (Math.abs(b.vx) < minH) {
      const sx = b.vx !== 0 ? Math.sign(b.vx) : paddleFace(b.owner);
      b.vx = sx * minH;
      b.vy = (b.vy >= 0 ? 1 : -1) * Math.sqrt(b.speed * b.speed - minH * minH);
    }
  }

  function launchBall(b: Ball, moveY: number, auto: boolean): void {
    let ang = clamp(moveY, -1, 1) * T.ball.launchMaxDeg * DEG;
    if (Math.abs(moveY) < 0.2) ang += rng.range(-T.ball.launchJitterDeg, T.ball.launchJitterDeg) * DEG;
    const face = paddleFace(b.owner);
    b.mode = 'live';
    b.hits = 0;
    b.speed = T.ball.baseSpeed;
    b.vx = face * Math.cos(ang) * b.speed;
    b.vy = Math.sin(ang) * b.speed;
    b.anchorX = b.x;
    b.anchorTick = state.levelTick;
    b.timer = 0;
    emit({ type: 'launch', ball: b.id, owner: b.owner, auto, twin: b.twin, x: b.x, y: b.y });
  }

  function paddleBounce(b: Ball, side: number, nx: number, ny: number): void {
    const pl = state.players[side];
    const pad = pl.paddle;
    const face = paddleFace(side);
    if (nx * face > 0.25) {
      const half = pad.h / 2 + R;
      const offset = clamp((b.y - pad.y) / half, -1, 1);
      b.hits++;
      b.speed = Math.min(T.ball.speedCap, b.speed * T.ball.speedUp);
      const ang = offset * T.ball.maxBounceDeg * DEG;
      let vx = face * Math.cos(ang) * b.speed;
      let vy = Math.sin(ang) * b.speed + pad.vy * T.ball.spin;
      // Keep the speed constant and the angle inside the spin limit.
      const maxA = T.ball.maxSpinAngleDeg * DEG;
      let a = Math.atan2(vy, Math.abs(vx));
      a = clamp(a, -maxA, maxA);
      vx = face * Math.cos(a) * b.speed;
      vy = Math.sin(a) * b.speed;
      b.vx = vx;
      b.vy = vy;
      emit({
        type: 'paddle_hit', ball: b.id, owner: b.owner, paddle: side, x: b.x, y: b.y,
        offset, angleDeg: a / DEG, speed: b.speed,
      });
    } else {
      // Top or bottom edge (or a corner seen from the side): plain reflection plus the paddle's push.
      const r = reflect(b.vx, b.vy, nx, ny);
      b.vx = r.vx;
      // A paddle edge that moves into the ball gives it a shove.
      b.vy = r.vy + (pad.vy * ny > 0 ? pad.vy * 0.5 : 0);
    }
    normalizeBall(b);
  }

  /** Push a ball out of anything it overlaps (moving paddles, bumpers). Returns true if it moved. */
  function resolveOverlaps(b: Ball): void {
    // Walls
    if (b.y < T.field.top + R) b.y = T.field.top + R;
    if (b.y > T.field.bottom - R) b.y = T.field.bottom - R;
    // Paddles
    for (let s = 0; s < 2; s++) {
      const pad = state.players[s].paddle;
      if (paddleFace(s) * (b.x - pad.x) < 0) continue; // behind the paddle: lost, the paddle cannot touch it
      const po = pushOutCircleBox(b.x, b.y, R, paddleBox(pad));
      if (po) {
        b.x = po.x;
        b.y = po.y;
        paddleBounce(b, s, po.nx, po.ny);
      }
    }
    // Bumpers
    for (let i = 0; i < state.bumpers.length; i++) {
      const bu = state.bumpers[i];
      const po = pushOutCircleCircle(b.x, b.y, R, bu.x, bu.y, bu.r);
      if (po) {
        b.x = po.x;
        b.y = po.y;
        const r = reflect(b.vx, b.vy, po.nx, po.ny);
        b.vx = r.vx;
        b.vy = r.vy;
        normalizeBall(b);
        emit({ type: 'bumper_hit', ball: b.id, owner: b.owner, x: b.x, y: b.y, bumper: i });
      }
    }
    // Drones (they move through bricks, so a ball can end up in a drone between ticks)
    for (let i = 0; i < state.drones.length; i++) {
      const dr = state.drones[i];
      const po = pushOutCircleCircle(b.x, b.y, R, dr.x, dr.y, dr.r);
      if (po) {
        b.x = po.x;
        b.y = po.y;
        const r = reflect(b.vx, b.vy, po.nx, po.ny);
        b.vx = r.vx;
        b.vy = r.vy;
        normalizeBall(b);
        emit({ type: 'drone_hit', ball: b.id, owner: b.owner, x: b.x, y: b.y, drone: i });
      }
    }
    // Bricks (only after a plank respawn or a ball-ball shove put a ball into one)
    const c0 = Math.max(0, Math.floor((b.x - R - GX0) / CW));
    const c1 = Math.min(COLS - 1, Math.floor((b.x + R - GX0) / CW));
    const r0 = Math.max(0, Math.floor((b.y - R - GY0) / CH));
    const r1 = Math.min(ROWS - 1, Math.floor((b.y + R - GY0) / CH));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (!state.bricks[r * COLS + c]) continue;
        const po = pushOutCircleBox(b.x, b.y, R, cellBox(c, r));
        if (po) {
          b.x = po.x;
          b.y = po.y;
          const rf = reflect(b.vx, b.vy, po.nx, po.ny);
          b.vx = rf.vx;
          b.vy = rf.vy;
          normalizeBall(b);
        }
      }
    }
    b.y = clamp(b.y, T.field.top + R, T.field.bottom - R);
  }

  function advanceBall(b: Ball): void {
    const sub = T.substeps;
    let rem = 1;
    for (let iter = 0; iter < 8 && rem > 1e-6; iter++) {
      const dx = (b.vx * SIM_DT * rem) / sub;
      const dy = (b.vy * SIM_DT * rem) / sub;
      const cands: Cand[] = [];

      let h = sweepCircleBox(b.x, b.y, dx, dy, R, TOP_WALL);
      if (h) cands.push({ ...h, kind: 'wall', idx: 0 });
      h = sweepCircleBox(b.x, b.y, dx, dy, R, BOTTOM_WALL);
      if (h) cands.push({ ...h, kind: 'wall', idx: 1 });
      for (let s = 0; s < 2; s++) {
        const pad = state.players[s].paddle;
        if (paddleFace(s) * (b.x - pad.x) < 0) continue;
        h = sweepCircleBox(b.x, b.y, dx, dy, R, paddleBox(pad));
        if (h) cands.push({ ...h, kind: 'paddle', idx: s });
      }
      for (let i = 0; i < state.bumpers.length; i++) {
        const bu = state.bumpers[i];
        h = sweepCircleCircle(b.x, b.y, dx, dy, R, bu.x, bu.y, bu.r);
        if (h) cands.push({ ...h, kind: 'bumper', idx: i });
      }
      for (let i = 0; i < state.drones.length; i++) {
        const dr = state.drones[i];
        h = sweepCircleCircle(b.x, b.y, dx, dy, R, dr.x, dr.y, dr.r);
        if (h) cands.push({ ...h, kind: 'drone', idx: i });
      }
      const minX = Math.min(b.x, b.x + dx) - R;
      const maxX = Math.max(b.x, b.x + dx) + R;
      const minY = Math.min(b.y, b.y + dy) - R;
      const maxY = Math.max(b.y, b.y + dy) + R;
      const c0 = Math.max(0, Math.floor((minX - GX0) / CW));
      const c1 = Math.min(COLS - 1, Math.floor((maxX - GX0) / CW));
      const r0 = Math.max(0, Math.floor((minY - GY0) / CH));
      const r1 = Math.min(ROWS - 1, Math.floor((maxY - GY0) / CH));
      if (maxX >= GX0 && minX <= GX0 + COLS * CW && maxY >= GY0 && minY <= GY0 + ROWS * CH) {
        for (let r = r0; r <= r1; r++) {
          for (let c = c0; c <= c1; c++) {
            if (!state.bricks[r * COLS + c]) continue;
            h = sweepCircleBox(b.x, b.y, dx, dy, R, cellBox(c, r));
            if (h) cands.push({ ...h, kind: 'brick', idx: r * COLS + c });
          }
        }
      }

      if (cands.length === 0) {
        b.x += dx;
        b.y += dy;
        return;
      }
      let best = cands[0];
      for (const c of cands) if (c.t < best.t - 1e-9) best = c;

      b.x += dx * best.t;
      b.y += dy * best.t;

      if (best.kind === 'wall') {
        const r = reflect(b.vx, b.vy, best.nx, best.ny);
        b.vx = r.vx;
        b.vy = r.vy;
        emit({ type: 'wall_bounce', ball: b.id, owner: b.owner, x: b.x, y: b.y, wall: best.idx === 0 ? 'top' : 'bottom' });
      } else if (best.kind === 'paddle') {
        paddleBounce(b, best.idx, best.nx, best.ny);
      } else if (best.kind === 'bumper') {
        const r = reflect(b.vx, b.vy, best.nx, best.ny);
        b.vx = r.vx;
        b.vy = r.vy;
        emit({ type: 'bumper_hit', ball: b.id, owner: b.owner, x: b.x, y: b.y, bumper: best.idx });
      } else if (best.kind === 'drone') {
        const r = reflect(b.vx, b.vy, best.nx, best.ny);
        b.vx = r.vx;
        b.vy = r.vy;
        emit({ type: 'drone_hit', ball: b.id, owner: b.owner, x: b.x, y: b.y, drone: best.idx });
      } else {
        const r = reflect(b.vx, b.vy, best.nx, best.ny);
        b.vx = r.vx;
        b.vy = r.vy;
        // A seam hit touches two bricks at the same instant: both take the hit, the ball bounces once.
        const hitIdx: number[] = [best.idx];
        for (const c of cands) {
          if (c.kind === 'brick' && c.idx !== best.idx && c.flat && best.flat && Math.abs(c.t - best.t) < 1e-6 &&
              Math.abs(c.nx - best.nx) < 1e-6 && Math.abs(c.ny - best.ny) < 1e-6) hitIdx.push(c.idx);
        }
        for (const idx of hitIdx) hitBrick(b, idx);
      }
      normalizeBall(b);
      b.x += best.nx * SKIN;
      b.y += best.ny * SKIN;
      rem *= 1 - best.t;
    }
  }

  function ballBall(): void {
    const balls = state.balls;
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      if (a.mode !== 'live') continue;
      for (let j = i + 1; j < balls.length; j++) {
        const c = balls[j];
        if (c.mode !== 'live') continue;
        let dx = c.x - a.x;
        let dy = c.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 >= 4 * R * R) continue;
        let d = Math.sqrt(d2);
        if (d < 1e-6) { dx = 1; dy = 0; d = 1; }
        const nx = dx / d;
        const ny = dy / d;
        const vrel = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
        if (vrel > 0) {
          a.vx -= vrel * nx; a.vy -= vrel * ny;
          c.vx += vrel * nx; c.vy += vrel * ny;
          normalizeBall(a);
          normalizeBall(c);
          emit({ type: 'ball_bounce', a: a.id, b: c.id, x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 });
        }
        const push = (2 * R - d) / 2 + SKIN;
        a.x -= nx * push; a.y -= ny * push;
        c.x += nx * push; c.y += ny * push;
        a.y = clamp(a.y, T.field.top + R, T.field.bottom - R);
        c.y = clamp(c.y, T.field.top + R, T.field.bottom - R);
      }
    }
  }

  // ------------------------------------------------------------------ bricks and specials

  function hitBrick(b: Ball, idx: number): void {
    const br = state.bricks[idx];
    if (!br) return;
    const col = idx % COLS;
    const row = Math.floor(idx / COLS);
    if (br.type === 'stone') {
      emit({ type: 'brick_hit', ball: b.id, owner: b.owner, col, row, brick: 'stone', hpLeft: br.hp });
      return;
    }
    br.hp--;
    emit({ type: 'brick_hit', ball: b.id, owner: b.owner, col, row, brick: br.type, hpLeft: Math.max(0, br.hp) });
    if (br.hp <= 0) breakBrick(idx, b.owner, false, b);
  }

  function breakBrick(idx: number, owner: number, viaTnt: boolean, ball: Ball | null): void {
    const br = state.bricks[idx];
    if (!br || br.type === 'stone') return;
    const col = idx % COLS;
    const row = Math.floor(idx / COLS);
    state.bricks[idx] = null;
    const pl = state.players[owner];
    const points = brickPoints(br.type);
    pl.blockPoints += points;
    pl.bricksBroken++;
    emit({
      type: 'brick_broken', ball: ball ? ball.id : null, owner, col, row, brick: br.type, points, viaTnt,
    });
    switch (br.type) {
      case 'plank':
        pl.planksBroken++;
        pl.steps++;
        emit({ type: 'step', player: owner, steps: pl.steps, target: state.stepsToTrophy, col, row });
        if (pl.steps >= state.stepsToTrophy && pendingWinner === null) pendingWinner = owner;
        break;
      case 'x2':
        pl.multiplier = 2;
        emit({ type: 'special', player: owner, kind: 'x2', col, row, multiplier: 2 });
        break;
      case 'x3':
        pl.multiplier = 3;
        emit({ type: 'special', player: owner, kind: 'x3', col, row, multiplier: 3 });
        break;
      case 'jinx':
        pl.multiplier = 1;
        emit({ type: 'special', player: owner, kind: 'jinx', col, row, multiplier: 1 });
        break;
      case 'wide':
        pl.paddle.wideTimer = T.timing.wideTicks;
        pl.paddle.h = T.paddle.wideH;
        emit({ type: 'special', player: owner, kind: 'wide', col, row });
        break;
      case 'twin':
        emit({ type: 'special', player: owner, kind: 'twin', col, row });
        activateTwin(owner);
        break;
      case 'tnt':
        state.blasts.push({
          // +1: the countdown also ticks in the tick the brick broke.
          col, row, owner, fuse: (viaTnt ? T.timing.tntChainFuse : T.timing.tntFuse) + 1, chain: viaTnt,
        });
        break;
      default:
        break;
    }
  }

  function activateTwin(owner: number): void {
    const pl = state.players[owner];
    const already = state.balls.some((b) => b.owner === owner && b.twin);
    pl.twinTimer = T.timing.twinTicks;
    if (already) return; // pick-up while active only refreshes the timer
    const pad = pl.paddle;
    const tw = newBall(owner, true);
    tw.x = pad.x + paddleFace(owner) * (pad.w / 2 + R + 1);
    tw.y = pad.y;
    tw.mode = 'live';
    const ang = (rng.chance(0.5) ? 1 : -1) * rng.range(12, 28) * DEG;
    tw.speed = T.ball.baseSpeed;
    tw.vx = paddleFace(owner) * Math.cos(ang) * tw.speed;
    tw.vy = Math.sin(ang) * tw.speed;
    tw.anchorX = tw.x;
    tw.anchorTick = state.levelTick;
    state.balls.push(tw);
    emit({ type: 'twin_spawn', ball: tw.id, owner, x: tw.x, y: tw.y });
  }

  function processBlasts(): void {
    if (state.blasts.length === 0) return;
    const due: typeof state.blasts = [];
    const keep: typeof state.blasts = [];
    for (const bl of state.blasts) {
      bl.fuse--;
      (bl.fuse <= 0 ? due : keep).push(bl);
    }
    state.blasts = keep;
    for (const bl of due) {
      emit({ type: 'tnt_explode', col: bl.col, row: bl.row, owner: bl.owner, chain: bl.chain });
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const c = bl.col + dc;
          const r = bl.row + dr;
          if (c < 0 || r < 0 || c >= COLS || r >= ROWS) continue;
          const br = state.bricks[r * COLS + c];
          if (br && br.type !== 'stone') breakBrick(r * COLS + c, bl.owner, true, null);
        }
      }
    }
  }

  /**
   * Keep the level finishable: if the planks left cannot get the trailing racer to the trophy,
   * new planks appear in 4-way symmetric groups on free cells (or replace colour bricks).
   */
  function ensurePlanks(): void {
    const target = state.stepsToTrophy;
    const need = Math.max(target - state.players[0].steps, target - state.players[1].steps);
    const alive = countPlanks(state);
    if (alive >= need) return;
    let want = need + 2 - alive;
    const placed: { col: number; row: number }[] = [];
    const half = COLS / 2;

    const freeOfBalls = (c: number, r: number): boolean => {
      const box = cellBox(c, r);
      for (const b of state.balls) {
        if (b.mode === 'gone') continue;
        const cx = clamp(b.x, box.l, box.r);
        const cy = clamp(b.y, box.t, box.b);
        if ((b.x - cx) ** 2 + (b.y - cy) ** 2 < (R + 3) ** 2) return false;
      }
      for (const bu of state.bumpers) {
        if (box.r > bu.x - bu.r - 4 && box.l < bu.x + bu.r + 4 &&
            box.b > bu.baseY - bu.amp - bu.r - 4 && box.t < bu.baseY + bu.amp + bu.r + 4) return false;
      }
      return true;
    };

    for (const mode of ['empty', 'replace'] as const) {
      if (want <= 0) break;
      const spots: [number, number][] = [];
      for (let r = 1; r < ROWS / 2; r++) for (let c = 3; c < half; c++) spots.push([c, r]);
      rng.shuffle(spots);
      for (const [c, r] of spots) {
        if (want <= 0) break;
        const quad: [number, number][] = [
          [c, r], [COLS - 1 - c, r], [c, ROWS - 1 - r], [COLS - 1 - c, ROWS - 1 - r],
        ];
        const ok = quad.every(([qc, qr]) => {
          const idx = qr * COLS + qc;
          if (!reachable.has(idx) || !freeOfBalls(qc, qr)) return false;
          const br = state.bricks[idx];
          if (mode === 'empty') return br === null;
          return br !== null && (br.type === 'color' || br.type === 'big');
        });
        if (!ok) continue;
        for (const [qc, qr] of quad) {
          state.bricks[qr * COLS + qc] = { type: 'plank', hp: 1, maxHp: 1, variant: 0 };
          placed.push({ col: qc, row: qr });
        }
        want -= 4;
      }
    }
    if (placed.length) emit({ type: 'planks_spawned', cells: placed });
  }

  // ------------------------------------------------------------------ goals

  function checkGoals(b: Ball): void {
    if (b.mode !== 'live') return;
    const leftLimit = T.paddle.leftX - T.paddle.w / 2 - R;
    const rightLimit = T.paddle.rightX + T.paddle.w / 2 + R;
    let behind = -1; // which paddle the ball got behind
    if (b.x < leftLimit) behind = 0;
    else if (b.x > rightLimit) behind = 1;
    if (behind < 0) return;
    const pl = state.players[b.owner];
    if (behind === b.owner) {
      // Own ball behind own paddle: a lost ball.
      const points = b.twin ? 0 : -T.scoring.lostBall;
      if (!b.twin) pl.lostBalls++;
      emit({ type: 'lost_ball', player: b.owner, ball: b.id, twin: b.twin, points, x: b.x, y: b.y });
    } else {
      pl.goals++;
      emit({ type: 'goal', player: b.owner, ball: b.id, twin: b.twin, points: T.scoring.goal, x: b.x, y: b.y });
    }
    if (b.twin) {
      state.balls = state.balls.filter((x) => x !== b);
      pl.twinTimer = 0;
      emit({ type: 'special_expired', player: b.owner, kind: 'twin' });
    } else {
      b.mode = 'gone';
      b.timer = T.ball.returnTicks;
      b.vx = 0;
      b.vy = 0;
    }
  }

  // ------------------------------------------------------------------ level end and score card

  function buildCard(reason: LevelEndReason, winner: number | null): ScoreCard {
    const cols = [0, 1].map((i): ScoreColumn => {
      const pl = state.players[i];
      const won = winner === i;
      const trophyBonus = won ? (reason === 'trophy' ? T.scoring.trophy : T.scoring.timeoutLead) : 0;
      const blockTotal = pl.blockPoints * pl.multiplier;
      const goalPoints = pl.goals * T.scoring.goal;
      const lostPenalty = pl.lostBalls * T.scoring.lostBall;
      const levelTotal = trophyBonus + blockTotal + goalPoints - lostPenalty;
      pl.runningTotal += levelTotal;
      if (won && reason === 'trophy') pl.trophies++;
      return {
        player: i,
        trophyBonus,
        bonusKind: won ? (reason === 'trophy' ? 'trophy' : 'timeout') : null,
        blockPoints: pl.blockPoints,
        multiplier: pl.multiplier,
        blockTotal,
        goals: pl.goals,
        goalPoints,
        lostBalls: pl.lostBalls,
        lostPenalty,
        levelTotal,
        runningTotal: pl.runningTotal,
      };
    });
    return { level: state.level, reason, winner, ticks: state.levelTick, columns: [cols[0], cols[1]] };
  }

  function endLevel(reason: LevelEndReason, winner: number | null): void {
    const card = buildCard(reason, winner);
    state.card = card;
    state.history.push(card);
    state.phase = 'levelEnd';
    state.phaseTimer = 0;
    state.blasts = [];
    emit({ type: 'level_end', reason, winner, ticks: state.levelTick, card });
  }

  function closeCard(): void {
    emit({ type: 'card_closed' });
    if (state.level < state.levels) {
      startLevel(state.level + 1);
      return;
    }
    const a = state.players[0].runningTotal;
    const b = state.players[1].runningTotal;
    let winner: number | null = null;
    if (a !== b) winner = a > b ? 0 : 1;
    else if (state.players[0].trophies !== state.players[1].trophies) {
      winner = state.players[0].trophies > state.players[1].trophies ? 0 : 1;
    }
    state.winner = winner;
    state.phase = 'matchEnd';
    isOver = true;
    emit({ type: 'match_end', winner, totals: [a, b] });
  }

  // ------------------------------------------------------------------ the tick

  function playTick(inputs: readonly InputFrame[]): void {
    state.tick++;
    state.levelTick++;
    const neutral = neutralInput();
    const inp = (i: number): InputFrame => inputs[i] ?? neutral;

    for (let s = 0; s < 2; s++) updatePaddleVelocity(s, inp(s));
    updateBumpers(state.levelTick);
    updateDrones(state.levelTick);
    shiftMovers();

    // Launch stuck balls (A, or automatically after a while).
    for (const b of state.balls) {
      if (b.mode !== 'stuck') continue;
      b.timer++;
      const input = inp(b.owner);
      if (input.pressed.a) launchBall(b, readMoveY(input), false);
      else if (b.timer >= T.ball.autoLaunchTicks) launchBall(b, 0, true);
    }

    // Paddle targets for this tick.
    const y0 = [0, 0];
    const y1 = [0, 0];
    for (let s = 0; s < 2; s++) {
      const pad = state.players[s].paddle;
      const lo = T.field.top + pad.h / 2;
      const hi = T.field.bottom - pad.h / 2;
      pad.y = clamp(pad.y, lo, hi); // Wide may have grown the paddle past an edge
      y0[s] = pad.y;
      const ny = pad.y + pad.vy * SIM_DT;
      if (ny < lo || ny > hi) pad.vy = 0;
      y1[s] = clamp(ny, lo, hi);
    }

    // Order balls so neither side is always processed first.
    const order = state.tick % 2 === 0 ? [0, 1] : [1, 0];
    const sub = T.substeps;
    for (let k = 1; k <= sub; k++) {
      for (let s = 0; s < 2; s++) state.players[s].paddle.y = y0[s] + ((y1[s] - y0[s]) * k) / sub;
      for (const b of state.balls) if (b.mode === 'stuck') placeStuck2(b);
      const snapshot = state.balls.slice();
      for (const o of order) {
        for (const b of snapshot) {
          if (b.owner !== o || b.mode !== 'live' || !state.balls.includes(b)) continue;
          resolveOverlaps(b);
          advanceBall(b);
          checkGoals(b);
        }
      }
      ballBall();
    }

    // Per-tick bookkeeping.
    for (const b of state.balls.slice()) {
      if (b.mode === 'gone') {
        b.timer--;
        if (b.timer <= 0) {
          placeStuck(b);
          emit({ type: 'ball_return', ball: b.id, owner: b.owner });
        }
      } else if (b.mode === 'live') {
        if (Math.abs(b.x - b.anchorX) >= T.ball.stallPx) {
          b.anchorX = b.x;
          b.anchorTick = state.levelTick;
        } else if (state.levelTick - b.anchorTick >= T.ball.stallTicks) {
          nudge(b);
        }
      }
    }

    for (let s = 0; s < 2; s++) {
      const pl = state.players[s];
      if (pl.paddle.wideTimer > 0) {
        pl.paddle.wideTimer--;
        if (pl.paddle.wideTimer === 0) {
          pl.paddle.h = pl.paddle.baseH;
          emit({ type: 'special_expired', player: s, kind: 'wide' });
        }
      }
      if (pl.twinTimer > 0) {
        pl.twinTimer--;
        if (pl.twinTimer === 0) {
          state.balls = state.balls.filter((b) => !(b.owner === s && b.twin));
          emit({ type: 'special_expired', player: s, kind: 'twin' });
        }
      }
    }

    processBlasts();
    if (state.levelTick % T.timing.respawnCheckTicks === 0) ensurePlanks();

    state.safetyLeft--;
    if (pendingWinner !== null) {
      endLevel('trophy', pendingWinner);
    } else if (state.safetyLeft <= 0) {
      const a = state.players[0].steps;
      const b = state.players[1].steps;
      if (a === b) endLevel('timeout_tie', null);
      else endLevel('timeout', a > b ? 0 : 1);
    }
  }

  /** Stuck balls ride on the paddle, also in the middle of a tick. */
  function placeStuck2(b: Ball): void {
    const pad = state.players[b.owner].paddle;
    b.x = pad.x + paddleFace(b.owner) * (pad.w / 2 + R + 1);
    b.y = pad.y;
  }

  function nudge(b: Ball): void {
    const dir = b.x < (T.field.left + T.field.right) / 2 ? 1 : -1;
    const ang = (rng.chance(0.5) ? 1 : -1) * rng.range(15, 40) * DEG;
    b.vx = dir * Math.cos(ang) * b.speed;
    b.vy = Math.sin(ang) * b.speed;
    b.anchorX = b.x;
    b.anchorTick = state.levelTick;
    emit({ type: 'nudge', ball: b.id, owner: b.owner });
  }

  function placements(): Placement[] {
    const order = [0, 1].sort((a, b) => {
      const pa = state.players[a];
      const pb = state.players[b];
      return pb.runningTotal - pa.runningTotal || pb.trophies - pa.trophies || a - b;
    });
    const out: Placement[] = [];
    let rank = 1;
    order.forEach((idx, i) => {
      const pl = state.players[idx];
      if (i > 0) {
        const prev = state.players[order[i - 1]];
        if (prev.runningTotal !== pl.runningTotal || prev.trophies !== pl.trophies) rank = i + 1;
      }
      out.push({
        playerIndex: idx,
        rank,
        score: pl.runningTotal,
        detail: `${pl.trophies} ${pl.trophies === 1 ? 'trophy' : 'trophies'}`,
      });
    });
    return out;
  }

  startLevel(1);
  // The first level_start is delivered with the first step() call.
  let carry: BridgeEvent[] = events;

  return {
    state,
    get over() { return isOver; },
    placements,
    step(inputs: readonly InputFrame[]): BridgeEvent[] {
      events = carry;
      carry = [];
      switch (state.phase) {
        case 'playing':
          playTick(inputs);
          break;
        case 'levelEnd':
          state.tick++;
          state.phaseTimer++;
          if (state.phaseTimer >= T.timing.levelEndTicks) {
            state.phase = 'card';
            state.phaseTimer = 0;
          }
          break;
        case 'card': {
          state.tick++;
          state.phaseTimer++;
          const pressed = inputs.some((i) => i && i.pressed.a);
          if ((pressed && state.phaseTimer >= T.timing.cardMinTicks) || state.phaseTimer >= T.timing.cardAutoTicks) {
            closeCard();
          }
          break;
        }
        case 'matchEnd':
          state.tick++;
          break;
      }
      return events;
    },
  };
}
