import { SIM_DT, neutralInput } from '@/core/contracts';
import type { BotFn, InputFrame } from '@/core/contracts';
import { TUNING } from '../data/tuning';
import { pushOutCircleBox, reflect } from './geometry';
import { cellBox, paddleFace } from './sim';
import type { Ball, BridgeState, BrickType } from './types';

/**
 * CPU player for Bridge Brawl. Three levels:
 *  1 Easy   : reacts late and with a big error, ignores brick targets, slower paddle.
 *  2 Normal : predicts wall bounces, aims at plank and special bricks with some noise.
 *  3 Hard   : predicts bounces off bricks too, aims precisely, uses the dash, and blocks the
 *             rival's goal attempts before it returns its own ball when both arrive together.
 *
 * Pure function of the state. Small per-match memory (plans, noise) hangs off the state object in a
 * WeakMap, so the bot stays deterministic and leaves the sim untouched.
 */

const T = TUNING;
const R = T.ball.radius;
const DEG = Math.PI / 180;
const { cols: COLS, rows: ROWS, cellW: CW, cellH: CH, x0: GX0, y0: GY0 } = T.grid;

interface LevelProfile {
  planEvery: number;
  noisePx: number;
  speedScale: number;
  useBricks: boolean;
  aim: boolean;
  aimNoise: number;
  launchWaitMin: number;
  launchWaitMax: number;
  dash: boolean;
  /** Prefer blocking the rival's ball when both are about to arrive. */
  blockFirst: boolean;
  /** Ticks of lag before a new plan is used. */
  lag: number;
}

const PROFILES: Record<1 | 2 | 3, LevelProfile> = {
  1: {
    planEvery: 22, noisePx: 42, speedScale: 0.7, useBricks: false, aim: false, aimNoise: 99,
    launchWaitMin: 50, launchWaitMax: 110, dash: false, blockFirst: false, lag: 14,
  },
  2: {
    planEvery: 8, noisePx: 10, speedScale: 0.95, useBricks: false, aim: true, aimNoise: 2.5,
    launchWaitMin: 20, launchWaitMax: 50, dash: false, blockFirst: false, lag: 3,
  },
  3: {
    planEvery: 3, noisePx: 2, speedScale: 1, useBricks: true, aim: true, aimNoise: 0.4,
    launchWaitMin: 8, launchWaitMax: 14, dash: true, blockFirst: true, lag: 0,
  },
};

interface Mem {
  planTick: number;
  targetY: number;
  /** Ticks until the ball we plan for reaches the paddle, as of planTick. */
  urgency: number;
  planned: boolean;
  launchWait: number;
  aimMove: number;
  aimTick: number;
  pendingY: number;
  pendingAt: number;
}

const memory = new WeakMap<BridgeState, Mem[]>();

function memFor(state: BridgeState, side: number): Mem {
  let arr = memory.get(state);
  if (!arr) {
    arr = [0, 1].map(() => ({
      planTick: -999, targetY: T.paddle.startY, urgency: 999, planned: false, launchWait: -1,
      aimMove: 0, aimTick: -999, pendingY: T.paddle.startY, pendingAt: -1,
    }));
    memory.set(state, arr);
  }
  return arr[side];
}

/** Deterministic noise in [0, 1) from three integers. */
function hash01(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca6b) ^ Math.imul(c | 0, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

// ---------------------------------------------------------------------------------------------
// Ball path tracing (cheap, tick by tick)
// ---------------------------------------------------------------------------------------------

interface Trace {
  /** 'plane' = reached the paddle plane, 'brick' = first breakable brick, 'none' = ran out of time. */
  kind: 'plane' | 'brick' | 'none';
  ticks: number;
  y: number;
  brick: number;
}

function trace(
  state: BridgeState, x0: number, y0: number, vx0: number, vy0: number,
  o: { planeX?: number; useBricks: boolean; stopAtBrick: boolean; maxTicks: number },
): Trace {
  let x = x0, y = y0, vx = vx0, vy = vy0;
  const removed = new Set<number>();
  for (let t = 1; t <= o.maxTicks; t++) {
    const px = x;
    x += vx * SIM_DT;
    y += vy * SIM_DT;
    if (y < T.field.top + R) { y = 2 * (T.field.top + R) - y; vy = -vy; }
    else if (y > T.field.bottom - R) { y = 2 * (T.field.bottom - R) - y; vy = -vy; }

    if (o.planeX !== undefined) {
      const crossed = vx < 0 ? x <= o.planeX && px > o.planeX : x >= o.planeX && px < o.planeX;
      if (crossed) {
        const f = (o.planeX - px) / (x - px);
        return { kind: 'plane', ticks: t, y: y - vy * SIM_DT * (1 - f), brick: -1 };
      }
    }

    if (o.useBricks || o.stopAtBrick) {
      const c0 = Math.max(0, Math.floor((x - R - GX0) / CW));
      const c1 = Math.min(COLS - 1, Math.floor((x + R - GX0) / CW));
      const r0 = Math.max(0, Math.floor((y - R - GY0) / CH));
      const r1 = Math.min(ROWS - 1, Math.floor((y + R - GY0) / CH));
      let hit = false;
      for (let r = r0; r <= r1 && !hit; r++) {
        for (let c = c0; c <= c1 && !hit; c++) {
          const idx = r * COLS + c;
          const br = state.bricks[idx];
          if (!br || removed.has(idx)) continue;
          const po = pushOutCircleBox(x, y, R, cellBox(c, r));
          if (!po) continue;
          if (o.stopAtBrick && br.type !== 'stone') return { kind: 'brick', ticks: t, y, brick: idx };
          const rf = reflect(vx, vy, po.nx, po.ny);
          vx = rf.vx; vy = rf.vy; x = po.x; y = po.y;
          if (br.type !== 'stone') removed.add(idx);
          hit = true;
        }
      }
    }
  }
  return { kind: 'none', ticks: o.maxTicks, y, brick: -1 };
}

// ---------------------------------------------------------------------------------------------
// Brick valuation for aiming
// ---------------------------------------------------------------------------------------------

function brickValue(state: BridgeState, side: number, idx: number, type: BrickType): number {
  const me = state.players[side];
  const rival = state.players[1 - side];
  const behind = rival.steps - me.steps;
  switch (type) {
    case 'plank': return 10 + Math.max(0, behind) * 1.5;
    case 'x3': return me.multiplier < 3 ? 6 : 1;
    case 'x2': return me.multiplier < 2 ? 5 : 1;
    case 'twin': return 5;
    case 'wide': return 3.5;
    case 'jinx': return me.multiplier > 1 ? -8 : 0.5;
    case 'tnt': {
      const c = idx % COLS;
      const r = Math.floor(idx / COLS);
      let v = 2;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const n = state.bricks[(r + dr) * COLS + (c + dc)];
          if (n && (dr || dc) && c + dc >= 0 && c + dc < COLS && r + dr >= 0 && r + dr < ROWS) {
            if (n.type === 'plank') v += 4;
            else if (n.type !== 'stone') v += 0.7;
          }
        }
      }
      return v;
    }
    case 'big': return 2.5;
    case 'color': return 2;
    default: return 0;
  }
}

/** Best launch angle input (-1..1 of the max launch angle) from a stuck ball, or 0. */
function bestLaunchMove(state: BridgeState, side: number, ball: Ball, prof: LevelProfile, tick: number): number {
  if (!prof.aim) return 0;
  const face = paddleFace(side);
  let best = 0;
  let bestScore = -Infinity;
  for (let k = -5; k <= 5; k++) {
    const m = k / 5;
    const ang = m * T.ball.launchMaxDeg * DEG;
    const tr = trace(state, ball.x, ball.y, face * Math.cos(ang) * T.ball.baseSpeed, Math.sin(ang) * T.ball.baseSpeed,
      { useBricks: true, stopAtBrick: true, maxTicks: 260 });
    let score = -1;
    if (tr.kind === 'brick') {
      const br = state.bricks[tr.brick];
      if (br) score = brickValue(state, side, tr.brick, br.type) - tr.ticks * 0.004;
    }
    score += (hash01(tick, side, k + 31) - 0.5) * prof.aimNoise * 2;
    if (Math.abs(m) < 0.15) score -= 0.01; // avoid the jittery near-zero launch
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

/** Best paddle offset (-1..1 of half height) for a ball arriving at (x,y,vx,vy) at the paddle plane. */
function bestOffset(state: BridgeState, side: number, ball: Ball, yCross: number, prof: LevelProfile, tick: number): number {
  if (!prof.aim) return 0;
  const face = paddleFace(side);
  const planeX = state.players[side].paddle.x + face * (state.players[side].paddle.w / 2 + R);
  const speed = Math.min(T.ball.speedCap, ball.speed * T.ball.speedUp);
  let best = 0;
  let bestScore = -Infinity;
  for (let k = -6; k <= 6; k++) {
    const off = k * 0.15;
    const ang = off * T.ball.maxBounceDeg * DEG;
    const tr = trace(state, planeX + face * 2, yCross, face * Math.cos(ang) * speed, Math.sin(ang) * speed,
      { useBricks: true, stopAtBrick: true, maxTicks: 220 });
    let score = -1;
    if (tr.kind === 'brick') {
      const br = state.bricks[tr.brick];
      if (br) score = brickValue(state, side, tr.brick, br.type) - tr.ticks * 0.004;
    }
    score += (hash01(tick, side, k + 77) - 0.5) * prof.aimNoise * 2;
    score -= Math.abs(off) * 0.25; // safer hits are nearer the centre
    if (score > bestScore) { bestScore = score; best = off; }
  }
  return best;
}

// ---------------------------------------------------------------------------------------------
// Planning where the paddle should be
// ---------------------------------------------------------------------------------------------

interface Threat {
  ball: Ball;
  ticks: number;
  y: number;
  rivalBall: boolean;
}

function findThreats(state: BridgeState, side: number, prof: LevelProfile): Threat[] {
  const pad = state.players[side].paddle;
  const face = paddleFace(side);
  const planeX = pad.x + face * (pad.w / 2 + R);
  const out: Threat[] = [];
  for (const b of state.balls) {
    if (b.mode !== 'live') continue;
    const towards = face > 0 ? b.vx < 0 : b.vx > 0;
    const behindPlane = face > 0 ? b.x <= planeX : b.x >= planeX;
    if (!towards || behindPlane) continue;
    const tr = trace(state, b.x, b.y, b.vx, b.vy, { planeX, useBricks: prof.useBricks, stopAtBrick: false, maxTicks: 420 });
    if (tr.kind !== 'plane') continue;
    out.push({ ball: b, ticks: tr.ticks, y: tr.y, rivalBall: b.owner !== side });
  }
  out.sort((a, b) => a.ticks - b.ticks);
  return out;
}

function reachable(pad: { y: number; h: number }, yCross: number, ticks: number, prof: LevelProfile): boolean {
  const slack = pad.h / 2 + R - 6;
  const travel = T.paddle.maxSpeed * prof.speedScale * (ticks / 60) * 0.9;
  return Math.abs(yCross - pad.y) <= slack + travel;
}

function plan(state: BridgeState, side: number, prof: LevelProfile, mem: Mem): void {
  const pad = state.players[side].paddle;
  const half = pad.h / 2 + R;
  const lo = T.field.top + pad.h / 2;
  const hi = T.field.bottom - pad.h / 2;
  const threats = findThreats(state, side, prof);
  const noise = (hash01(state.tick, side, 5) * 2 - 1) * prof.noisePx;

  let chosen: Threat | null = null;
  if (threats.length > 0) {
    chosen = threats[0];
    if (prof.blockFirst && threats.length > 1) {
      const [a, b] = threats;
      // Both coming: take the one we can reach; when both are reachable block the rival's goal first.
      const ra = reachable(pad, a.y, a.ticks, prof);
      const rb = reachable(pad, b.y, b.ticks, prof);
      if (ra && rb) {
        // Can we still make b after a? If yes keep the order, else prefer the rival's ball.
        const gap = (b.ticks - a.ticks) / 60;
        const afterA = Math.abs(b.y - a.y) <= half - 6 + T.paddle.maxSpeed * gap * 0.9;
        if (!afterA && b.rivalBall && !a.rivalBall) chosen = b;
      } else if (rb && !ra) chosen = b;
    }
  }

  if (chosen) {
    const off = chosen.rivalBall ? 0.35 * (hash01(state.tick >> 4, side, 9) < 0.5 ? -1 : 1)
      : bestOffset(state, side, chosen.ball, chosen.y, prof, state.tick);
    mem.targetY = clamp(chosen.y - off * (half - 2) + noise, lo, hi);
    mem.urgency = chosen.ticks;
  } else {
    // Nothing is coming: wait near the middle, leaning toward balls that are in flight.
    const stuck = state.balls.find((b) => b.owner === side && b.mode === 'stuck');
    if (stuck) {
      mem.targetY = pad.y;
    } else {
      let lean = T.paddle.startY;
      let count = 0;
      for (const b of state.balls) if (b.mode === 'live') { lean += b.y; count++; }
      mem.targetY = clamp(count ? (T.paddle.startY * 0.5 + (lean - T.paddle.startY) / count * 0.5) : T.paddle.startY, lo, hi);
    }
    mem.urgency = 999;
  }
  mem.planTick = state.tick;
  mem.planned = true;
}

// ---------------------------------------------------------------------------------------------
// The bot
// ---------------------------------------------------------------------------------------------

function frame(): InputFrame {
  return neutralInput();
}

export const bridgeBot: BotFn<BridgeState> = (state, side, level) => {
  const f = frame();
  const mem = memFor(state, side);
  const prof = PROFILES[level];

  if (state.phase === 'card') {
    if (state.phaseTimer >= T.timing.cardMinTicks + level * 12) f.pressed.a = true;
    return f;
  }
  if (state.phase !== 'playing') return f;

  const pad = state.players[side].paddle;

  // New level: forget old plans.
  if (state.levelTick <= 1) {
    mem.planned = false;
    mem.launchWait = -1;
    mem.pendingAt = -1;
  }

  // Re-plan on schedule, apply the plan after the level's reaction lag.
  if (!mem.planned || state.tick - mem.planTick >= prof.planEvery) {
    plan(state, side, prof, mem);
    mem.pendingY = mem.targetY;
    mem.pendingAt = state.tick + prof.lag;
  }
  const appliedY = state.tick >= mem.pendingAt ? mem.pendingY : pad.y;
  const target = mem.pendingAt >= 0 ? appliedY : pad.y;

  // Paddle control: speed that can still stop in time.
  const dy = target - pad.y;
  const maxV = T.paddle.maxSpeed * prof.speedScale;
  let move = 0;
  if (Math.abs(dy) > 1.5) {
    const stopV = Math.sqrt(2 * T.paddle.brake * 0.6 * Math.abs(dy));
    move = (Math.sign(dy) * Math.min(maxV, stopV)) / T.paddle.maxSpeed;
  }
  f.moveY = clamp(move, -1, 1);
  f.held.up = f.moveY < -0.3;
  f.held.down = f.moveY > 0.3;

  // Dash when we would otherwise be late.
  if (prof.dash && mem.urgency < 40 && pad.dashCooldown === 0 && pad.dashTimer === 0) {
    const need = Math.abs(dy) - (pad.h / 2 - 8);
    const can = T.paddle.maxSpeed * (mem.urgency / 60);
    if (need > can * 0.85 && need < (T.paddle.dashSpeed * T.paddle.dashTicks) / 60 + can) {
      f.pressed.x = true;
      f.held.x = true;
      f.moveY = Math.sign(dy);
    }
  }

  // Launch a stuck ball.
  const stuck = state.balls.find((b) => b.owner === side && b.mode === 'stuck');
  if (stuck) {
    if (mem.launchWait < 0) {
      mem.launchWait = prof.launchWaitMin +
        Math.floor(hash01(state.tick, side, 3) * (prof.launchWaitMax - prof.launchWaitMin + 1));
    }
    // A hard bot does not launch while it needs the paddle for a block that is about to land.
    const busy = prof.blockFirst && mem.urgency < 20;
    if (stuck.timer >= mem.launchWait && !busy) {
      f.pressed.a = true;
      f.held.a = true;
      f.moveY = bestLaunchMove(state, side, stuck, prof, state.tick);
      mem.launchWait = -1;
    }
  } else {
    mem.launchWait = -1;
  }
  return f;
};
