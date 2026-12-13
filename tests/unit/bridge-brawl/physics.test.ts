import { describe, expect, it } from 'vitest';
import { neutralInput } from '@/core/contracts';
import { cellBox, paddleBox } from '@/games/bridge-brawl/sim/sim';
import { pushOutCircleBox } from '@/games/bridge-brawl/sim/geometry';
import { bridgeBot } from '@/games/bridge-brawl/sim/bot';
import { T, clearBricks, eventsOf, idleSteps, input, makeSim, placeBall, setBrick, shelveBall } from './helpers';
import type { BridgeEvent } from '@/games/bridge-brawl/sim/types';

/** Stop plank respawns and trophy endings from interfering with a physics experiment. */
function isolate(sim: ReturnType<typeof makeSim>): void {
  clearBricks(sim.state);
  sim.state.stepsToTrophy = 99;
  sim.state.players[0].steps = 99;
  sim.state.players[1].steps = 99; // need <= 0 so ensurePlanks never adds bricks
}

function stepUntil(sim: ReturnType<typeof makeSim>, pred: (e: BridgeEvent) => boolean, max = 600): BridgeEvent | null {
  for (let i = 0; i < max; i++) {
    const ev = sim.step([neutralInput(), neutralInput()]);
    const hit = ev.find(pred);
    if (hit) return hit;
  }
  return null;
}

describe('walls', () => {
  it('bounces off the top and the bottom wall', () => {
    const sim = makeSim();
    isolate(sim);
    shelveBall(sim.state, 1);
    const b = placeBall(sim.state, 0, 400, 100, 120, -300);
    const e = stepUntil(sim, (x) => x.type === 'wall_bounce') as Extract<BridgeEvent, { type: 'wall_bounce' }>;
    expect(e.wall).toBe('top');
    expect(b.vy).toBeGreaterThan(0);
    expect(b.y).toBeGreaterThanOrEqual(T.field.top + T.ball.radius - 0.01);

    placeBall(sim.state, 0, 400, 520, 120, 300);
    const e2 = stepUntil(sim, (x) => x.type === 'wall_bounce') as Extract<BridgeEvent, { type: 'wall_bounce' }>;
    expect(e2.wall).toBe('bottom');
    expect(b.vy).toBeLessThan(0);
  });

  it('keeps a near-vertical ball moving sideways (minimum horizontal component)', () => {
    const sim = makeSim();
    isolate(sim);
    shelveBall(sim.state, 1);
    const b = placeBall(sim.state, 0, 400, 100, 1, -300);
    stepUntil(sim, (x) => x.type === 'wall_bounce');
    expect(Math.abs(b.vx)).toBeGreaterThanOrEqual(b.speed * T.ball.minHFrac - 1e-6);
    expect(Math.hypot(b.vx, b.vy)).toBeCloseTo(b.speed, 6);
  });
});

describe('bricks and collisions', () => {
  it('a face hit reflects the ball and breaks a colour brick for its owner', () => {
    const sim = makeSim();
    isolate(sim);
    shelveBall(sim.state, 1);
    setBrick(sim.state, 12, 10, 'color'); // x 480..504, y 290..310
    const b = placeBall(sim.state, 0, 400, 300, 300, 0);
    const ev = idleSteps(sim, 60);
    const broken = eventsOf(ev, 'brick_broken');
    expect(broken).toHaveLength(1);
    expect(broken[0]).toMatchObject({ owner: 0, col: 12, row: 10, brick: 'color', points: 20, viaTnt: false });
    expect(sim.state.bricks[10 * 24 + 12]).toBeNull();
    expect(b.vx).toBeLessThan(0);
    expect(sim.state.players[0].blockPoints).toBe(20);
  });

  it('a corner hit bounces diagonally and the ball is not stuck in the brick', () => {
    const sim = makeSim();
    isolate(sim);
    shelveBall(sim.state, 1);
    setBrick(sim.state, 12, 10, 'stone');
    const box = cellBox(12, 10);
    // Fly at the top-left corner at 45 degrees.
    const b = placeBall(sim.state, 0, box.l - 60, box.t - 60, 212, 212);
    let touched = false;
    for (let i = 0; i < 120; i++) {
      const ev = sim.step([neutralInput(), neutralInput()]);
      expect(pushOutCircleBox(b.x, b.y, T.ball.radius - 0.05, box)).toBeNull();
      if (eventsOf(ev, 'brick_hit').length) touched = true;
      if (touched && b.x < box.l - 20 && b.y < box.t - 20) break;
    }
    expect(touched).toBe(true);
    // After a symmetric corner hit it leaves roughly back where it came from.
    expect(b.vx).toBeLessThan(0);
    expect(b.vy).toBeLessThan(0);
  });

  it('never tunnels through a stone wall at max speed (random angles)', () => {
    let seed = 99;
    const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let n = 0; n < 150; n++) {
      const sim = makeSim({}, n + 1);
      isolate(sim);
      shelveBall(sim.state, 1);
      for (let r = 0; r < 22; r++) setBrick(sim.state, 12, r, 'stone');
      const wallL = cellBox(12, 0).l;
      const ang = (rnd() - 0.5) * Math.PI * 0.8;
      const b = placeBall(sim.state, 0, 330 + rnd() * 100, 120 + rnd() * 400, Math.cos(ang) * 540, Math.sin(ang) * 540, 540);
      for (let i = 0; i < 240; i++) {
        sim.step([neutralInput(), neutralInput()]);
        if (b.mode !== 'live') break;
        expect(b.x).toBeLessThanOrEqual(wallL - T.ball.radius + 0.05);
      }
    }
  });

  it('two bricks at once: a hit on the seam breaks both, the ball bounces once', () => {
    const sim = makeSim();
    isolate(sim);
    shelveBall(sim.state, 1);
    setBrick(sim.state, 12, 10, 'color'); // y 290..310
    setBrick(sim.state, 12, 11, 'color'); // y 310..330
    const b = placeBall(sim.state, 0, 400, 310, 300, 0);
    const ev = idleSteps(sim, 60);
    expect(eventsOf(ev, 'brick_broken')).toHaveLength(2);
    expect(b.vx).toBeLessThan(0);
    expect(b.vx).toBeCloseTo(-300, 3);
    expect(b.vy).toBeCloseTo(0, 3);
  });

  it('big bricks need two hits; stone is never broken', () => {
    const sim = makeSim();
    isolate(sim);
    shelveBall(sim.state, 1);
    setBrick(sim.state, 12, 10, 'big');
    setBrick(sim.state, 12, 3, 'stone');
    placeBall(sim.state, 0, 400, 300, 300, 0);
    const ev: BridgeEvent[] = [];
    for (let i = 0; i < 300; i++) {
      ev.push(...sim.step([neutralInput(), neutralInput()]));
      const ball = sim.state.balls.find((q) => q.owner === 0 && !q.twin)!;
      if (ball.mode === 'live' && ball.x < 450 && ball.vx < 0) {
        // Send it back at the brick for the second hit.
        ball.vx = 300; ball.vy = 0; ball.y = 300; ball.x = 400;
      }
      if (eventsOf(ev, 'brick_broken').length) break;
    }
    expect(eventsOf(ev, 'brick_hit').filter((e) => e.brick === 'big')).toHaveLength(2);
    expect(eventsOf(ev, 'brick_broken')[0]).toMatchObject({ brick: 'big', points: 50 });

    const stoneBox = cellBox(12, 3);
    placeBall(sim.state, 0, stoneBox.l - 80, (stoneBox.t + stoneBox.b) / 2, 300, 0);
    const ev2 = idleSteps(sim, 80);
    expect(eventsOf(ev2, 'brick_hit').some((e) => e.brick === 'stone')).toBe(true);
    expect(sim.state.bricks[3 * 24 + 12]).not.toBeNull();
    expect(eventsOf(ev2, 'brick_broken')).toHaveLength(0);
  });

  it('ball-ball: two max-speed balls head on bounce and never pass each other', () => {
    const sim = makeSim();
    isolate(sim);
    const a = placeBall(sim.state, 0, 400, 300, 540, 0, 540);
    const c = placeBall(sim.state, 1, 560, 300, -540, 0, 540);
    let bounced = 0;
    for (let i = 0; i < 20; i++) {
      bounced += eventsOf(sim.step([neutralInput(), neutralInput()]), 'ball_bounce').length;
      expect(a.x).toBeLessThan(c.x);
    }
    expect(bounced).toBeGreaterThanOrEqual(1);
    expect(a.vx).toBeLessThan(0);
    expect(c.vx).toBeGreaterThan(0);
    expect(Math.hypot(a.vx, a.vy)).toBeCloseTo(540, 6);
    expect(Math.hypot(c.vx, c.vy)).toBeCloseTo(540, 6);
  });

  it('ball-ball: a glancing hit changes both directions and keeps both speeds', () => {
    const sim = makeSim();
    isolate(sim);
    const a = placeBall(sim.state, 0, 400, 300, 300, 0, 300);
    const c = placeBall(sim.state, 1, 520, 308, -300, 0, 300);
    const ev = idleSteps(sim, 40);
    expect(eventsOf(ev, 'ball_bounce').length).toBeGreaterThanOrEqual(1);
    expect(Math.abs(a.vy)).toBeGreaterThan(5);
    expect(Math.abs(c.vy)).toBeGreaterThan(5);
    expect(Math.hypot(a.vx, a.vy)).toBeCloseTo(300, 6);
    expect(Math.hypot(c.vx, c.vy)).toBeCloseTo(300, 6);
  });

  it('a moving bumper deflects a ball', () => {
    const sim = makeSim({ arena: 'rooftop' }, 3);
    const state = sim.state;
    state.bricks.fill(null);
    state.stepsToTrophy = 99; state.players[0].steps = 99; state.players[1].steps = 99;
    shelveBall(state, 1);
    const bu = state.bumpers[0];
    expect(bu).toBeDefined();
    bu.amp = 0; // hold it still so the aim is exact
    bu.y = bu.baseY;
    const b = placeBall(state, 0, bu.x - 100, bu.y, 300, 0);
    let hit = false;
    for (let i = 0; i < 60 && !hit; i++) {
      hit = sim.step([neutralInput(), neutralInput()]).some((e) => e.type === 'bumper_hit');
    }
    expect(hit).toBe(true);
    expect(b.vx).toBeLessThan(0);
  });

  it('bumpers stay on their rail', () => {
    const sim = makeSim({ arena: 'rooftop' }, 3);
    const bu = sim.state.bumpers[0];
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < 1000; i++) {
      sim.step([neutralInput(), neutralInput()]);
      lo = Math.min(lo, bu.y); hi = Math.max(hi, bu.y);
    }
    expect(lo).toBeGreaterThanOrEqual(bu.baseY - bu.amp - 1e-9);
    expect(hi).toBeLessThanOrEqual(bu.baseY + bu.amp + 1e-9);
    expect(hi - lo).toBeGreaterThan(bu.amp);
  });

  it('anti-stall: a ball sealed in a tiny stone pocket gets nudged and never escapes', () => {
    const sim = makeSim();
    isolate(sim);
    shelveBall(sim.state, 1);
    // Pocket: interior cells (9, 9..11), stone all around.
    for (let c = 8; c <= 10; c++) { setBrick(sim.state, c, 8, 'stone'); setBrick(sim.state, c, 12, 'stone'); }
    for (let r = 9; r <= 11; r++) { setBrick(sim.state, 8, r, 'stone'); setBrick(sim.state, 10, r, 'stone'); }
    const inner = { l: cellBox(9, 9).l, r: cellBox(9, 9).r, t: cellBox(9, 9).t, b: cellBox(9, 11).b };
    const b = placeBall(sim.state, 0, (inner.l + inner.r) / 2, (inner.t + inner.b) / 2, 100, 280);
    const ev: BridgeEvent[] = [];
    for (let i = 0; i < 700; i++) {
      ev.push(...sim.step([neutralInput(), neutralInput()]));
      expect(b.x).toBeGreaterThanOrEqual(inner.l + T.ball.radius - 0.1);
      expect(b.x).toBeLessThanOrEqual(inner.r - T.ball.radius + 0.1);
      expect(b.y).toBeGreaterThanOrEqual(inner.t + T.ball.radius - 0.1);
      expect(b.y).toBeLessThanOrEqual(inner.b - T.ball.radius + 0.1);
    }
    expect(eventsOf(ev, 'nudge').length).toBeGreaterThanOrEqual(1);
  });
});

describe('paddles and balls', () => {
  it('bounce angle table: offset x 60 degrees on both paddles, speed +4%', () => {
    for (const side of [0, 1]) {
      for (const off of [-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9]) {
        const sim = makeSim();
        isolate(sim);
        shelveBall(sim.state, 1 - side);
        const pad = sim.state.players[side].paddle;
        const face = side === 0 ? 1 : -1;
        const half = pad.h / 2 + T.ball.radius;
        const b = placeBall(sim.state, side, pad.x + face * 80, pad.y + off * half, -face * 300, 0, 300);
        const e = stepUntil(sim, (x) => x.type === 'paddle_hit', 60) as Extract<BridgeEvent, { type: 'paddle_hit' }>;
        expect(e).not.toBeNull();
        expect(e.paddle).toBe(side);
        expect(e.offset).toBeCloseTo(off, 6);
        expect(e.angleDeg).toBeCloseTo(off * 60, 4);
        expect(Math.sign(b.vx)).toBe(face);
        expect(b.speed).toBeCloseTo(312, 9);
        expect(Math.hypot(b.vx, b.vy)).toBeCloseTo(312, 6);
        expect(Math.atan2(b.vy, Math.abs(b.vx)) * 180 / Math.PI).toBeCloseTo(off * 60, 4);
      }
    }
  });

  it('a hit on the very edge never gives more than 60 degrees', () => {
    for (const y of [-40, -38, -36, -33, 33, 36, 38, 40]) {
      const sim = makeSim();
      isolate(sim);
      shelveBall(sim.state, 1);
      const pad = sim.state.players[0].paddle;
      placeBall(sim.state, 0, pad.x + 80, pad.y + y, -300, 0, 300);
      const e = stepUntil(sim, (x) => x.type === 'paddle_hit', 60) as Extract<BridgeEvent, { type: 'paddle_hit' }> | null;
      if (e) expect(Math.abs(e.angleDeg)).toBeLessThanOrEqual(60.0001);
    }
  });

  it('a moving paddle adds spin in its direction of travel', () => {
    const run = (moveY: number) => {
      const sim = makeSim();
      isolate(sim);
      shelveBall(sim.state, 1);
      const pad = sim.state.players[0].paddle;
      pad.vy = moveY * T.paddle.maxSpeed;
      // The paddle keeps moving while the ball flies in: aim where it will be (34 px at 300 px/s).
      placeBall(sim.state, 0, pad.x + 46, pad.y + moveY * T.paddle.maxSpeed * (34 / 300), -300, 0, 300);
      let angle = NaN;
      for (let i = 0; i < 40 && Number.isNaN(angle); i++) {
        const ev = sim.step([input({ moveY }), neutralInput()]);
        const h = eventsOf(ev, 'paddle_hit')[0];
        if (h) angle = h.angleDeg;
      }
      return angle;
    };
    const still = run(0);
    const up = run(-1);
    const down = run(1);
    expect(still).toBeCloseTo(0, 3);
    expect(up).toBeLessThan(-8);
    expect(up).toBeGreaterThan(-25);
    expect(down).toBeGreaterThan(8);
    expect(down).toBeLessThan(25);
  });

  it('speed grows 4% per paddle hit, caps at 540 and resets on relaunch', () => {
    const sim = makeSim();
    isolate(sim);
    shelveBall(sim.state, 1);
    const pad = sim.state.players[0].paddle;
    const b = placeBall(sim.state, 0, pad.x + 80, pad.y, -300, 0, 300);
    const speeds: number[] = [];
    for (let n = 0; n < 40; n++) {
      b.x = pad.x + 80; b.y = pad.y; b.vx = -b.speed; b.vy = 0;
      const e = stepUntil(sim, (x) => x.type === 'paddle_hit', 60) as Extract<BridgeEvent, { type: 'paddle_hit' }>;
      speeds.push(e.speed);
    }
    for (let n = 0; n < 40; n++) expect(speeds[n]).toBeCloseTo(Math.min(540, 300 * Math.pow(1.04, n + 1)), 6);
    expect(speeds[39]).toBe(540);
    expect(Math.max(...speeds)).toBe(540);
    // Lose it, wait for the return, launch again: base speed.
    b.x = 0; b.y = 300;
    idleSteps(sim, T.ball.returnTicks + 5);
    expect(b.mode).toBe('stuck');
    idleSteps(sim, 1);
    sim.step([input({ a: true }), neutralInput()]);
    expect(b.mode).toBe('live');
    expect(b.speed).toBe(300);
  });

  it('paddle accelerates snappily, stops at the walls and dashes', () => {
    const sim = makeSim();
    isolate(sim);
    shelveBall(sim.state, 0);
    shelveBall(sim.state, 1);
    const pad = sim.state.players[0].paddle;
    const y0 = pad.y;
    for (let i = 0; i < 6; i++) sim.step([input({ moveY: -1 }), neutralInput()]);
    expect(pad.vy).toBeLessThan(-250); // snappy: more than 60% of top speed in 6 ticks
    expect(pad.y).toBeLessThan(y0);
    for (let i = 0; i < 200; i++) sim.step([input({ moveY: -1 }), neutralInput()]);
    expect(pad.y).toBeCloseTo(T.field.top + pad.h / 2, 6);
    expect(pad.vy).toBe(0);
    // Stops quickly when released.
    for (let i = 0; i < 6; i++) sim.step([input({ moveY: 1 }), neutralInput()]);
    for (let i = 0; i < 12; i++) sim.step([input({ moveY: 0 }), neutralInput()]);
    expect(Math.abs(pad.vy)).toBeLessThan(1);
    // Dash: much faster than normal speed, then a 20 tick cooldown.
    const before = pad.y;
    const ev = sim.step([input({ moveY: 1, x: true }), neutralInput()]);
    expect(eventsOf(ev, 'dash')).toHaveLength(1);
    for (let i = 0; i < 6; i++) sim.step([input({ moveY: 1 }), neutralInput()]);
    expect(pad.y - before).toBeGreaterThan(55);
    // Dash again is blocked until the cooldown ends.
    const ev2 = sim.step([input({ moveY: 1, x: true }), neutralInput()]);
    expect(eventsOf(ev2, 'dash')).toHaveLength(0);
    for (let i = 0; i < 20; i++) sim.step([input({ moveY: 0 }), neutralInput()]);
    const ev3 = sim.step([input({ moveY: -1, x: true }), neutralInput()]);
    expect(eventsOf(ev3, 'dash')).toHaveLength(1);
  });
});

describe('fuzz: balls never overlap solids and keep their speed', () => {
  it('random inputs on a real layout for 6000 ticks', () => {
    for (const seed of [1, 2, 3]) {
      const sim = makeSim({ arena: 'rooftop', levels: 1 }, seed);
      let s = seed * 7919;
      const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
      for (let tick = 0; tick < 6000 && !sim.over; tick++) {
        const ins = [0, 1].map(() => {
          const f = input({ moveY: rnd() < 0.3 ? 0 : rnd() * 2 - 1, a: rnd() < 0.05, x: rnd() < 0.03 });
          return f;
        });
        sim.step(ins);
        if (sim.state.phase !== 'playing') continue;
        for (const b of sim.state.balls) {
          if (b.mode !== 'live') continue;
          expect(b.y).toBeGreaterThanOrEqual(T.field.top + T.ball.radius - 0.01);
          expect(b.y).toBeLessThanOrEqual(T.field.bottom - T.ball.radius + 0.01);
          expect(Math.hypot(b.vx, b.vy)).toBeCloseTo(b.speed, 4);
          expect(Math.abs(b.vx)).toBeGreaterThanOrEqual(b.speed * T.ball.minHFrac - 1e-4);
          for (let r = 0; r < 22; r++) {
            for (let c = 0; c < 24; c++) {
              if (!sim.state.bricks[r * 24 + c]) continue;
              const box = cellBox(c, r);
              if (b.x < box.l - 8 || b.x > box.r + 8 || b.y < box.t - 8 || b.y > box.b + 8) continue;
              expect(pushOutCircleBox(b.x, b.y, T.ball.radius - 0.05, box)).toBeNull();
            }
          }
          sim.state.players.forEach((p, side) => {
            if ((side === 0 ? 1 : -1) * (b.x - p.paddle.x) < 0) return; // lost balls are behind the paddle
            expect(pushOutCircleBox(b.x, b.y, T.ball.radius - 0.05, paddleBox(p.paddle))).toBeNull();
          });
        }
      }
    }
  });
});

describe('the bot does not break the physics either', () => {
  it('bot inputs are well formed', () => {
    const sim = makeSim();
    for (let i = 0; i < 300; i++) {
      const f = bridgeBot(sim.state, i % 2, 3);
      expect(Math.abs(f.moveY)).toBeLessThanOrEqual(1);
      sim.step([bridgeBot(sim.state, 0, 3), bridgeBot(sim.state, 1, 2)]);
    }
  });
});
