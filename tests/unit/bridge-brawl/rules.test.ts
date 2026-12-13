import { describe, expect, it } from 'vitest';
import { neutralInput } from '@/core/contracts';
import { cellBox, countPlanks, liveLevelTotal } from '@/games/bridge-brawl/sim/sim';
import type { BridgeEvent } from '@/games/bridge-brawl/sim/types';
import { T, clearBricks, eventsOf, idleSteps, input, makeSim, placeBall, setBrick, shelveBall } from './helpers';

type Sim = ReturnType<typeof makeSim>;

/** A quiet field: no bricks, no respawns, no trophy by accident. */
function isolate(sim: Sim): void {
  clearBricks(sim.state);
  sim.state.stepsToTrophy = 99;
  sim.state.players[0].steps = 99;
  sim.state.players[1].steps = 99;
}

/** Same, but plank bricks may still end the level (steps count from 0, target given). */
function isolateWithSteps(sim: Sim, target: number): void {
  clearBricks(sim.state);
  sim.state.stepsToTrophy = target;
}

function run(sim: Sim, n: number): BridgeEvent[] {
  return idleSteps(sim, n);
}

describe('launch and return', () => {
  it('balls start stuck on their owner paddle and launch with A, toward the rival', () => {
    const sim = makeSim();
    const [b0, b1] = sim.state.balls;
    expect(b0.mode).toBe('stuck');
    expect(b1.mode).toBe('stuck');
    expect(b0.x).toBeGreaterThan(sim.state.players[0].paddle.x);
    expect(b1.x).toBeLessThan(sim.state.players[1].paddle.x);
    const ev = sim.step([input({ a: true }), neutralInput()]);
    expect(eventsOf(ev, 'launch')).toHaveLength(1);
    expect(b0.mode).toBe('live');
    expect(b0.vx).toBeGreaterThan(0);
    expect(b1.mode).toBe('stuck');
    sim.step([neutralInput(), input({ a: true })]);
    expect(b1.vx).toBeLessThan(0);
  });

  it('stuck balls follow the paddle', () => {
    const sim = makeSim();
    const b = sim.state.balls[0];
    for (let i = 0; i < 20; i++) sim.step([input({ moveY: 1 }), neutralInput()]);
    expect(b.y).toBeCloseTo(sim.state.players[0].paddle.y, 6);
    expect(b.y).toBeGreaterThan(T.paddle.startY + 20);
  });

  it('launches by itself after 2 seconds', () => {
    const sim = makeSim();
    const ev = run(sim, 119);
    expect(eventsOf(ev, 'launch')).toHaveLength(0);
    const ev2 = run(sim, 2);
    const l = eventsOf(ev2, 'launch');
    expect(l).toHaveLength(2);
    expect(l.every((e) => e.auto)).toBe(true);
  });

  it('up and down at launch steer the ball', () => {
    const angle = (moveY: number) => {
      const sim = makeSim();
      sim.step([input({ a: true, moveY }), neutralInput()]);
      const b = sim.state.balls[0];
      return Math.atan2(b.vy, b.vx) * 180 / Math.PI;
    };
    expect(angle(1)).toBeGreaterThan(25);
    expect(angle(-1)).toBeLessThan(-25);
    expect(Math.abs(angle(1))).toBeLessThanOrEqual(35.01);
  });

  it('a lost or scored ball returns to its owner paddle after 1 second, stuck, at base speed', () => {
    const sim = makeSim();
    isolate(sim);
    shelveBall(sim.state, 1);
    const b = placeBall(sim.state, 0, 900, 100, 300, 0);
    b.speed = 450; b.vx = 450;
    const ev = run(sim, 20);
    expect(eventsOf(ev, 'goal')).toHaveLength(1);
    expect(b.mode).toBe('gone');
    const ev2 = run(sim, T.ball.returnTicks);
    expect(eventsOf(ev2, 'ball_return')).toHaveLength(1);
    expect(b.mode).toBe('stuck');
    expect(b.speed).toBe(T.ball.baseSpeed);
    expect(b.x).toBeGreaterThan(sim.state.players[0].paddle.x);
  });
});

describe('goals and lost balls', () => {
  it('own ball past the rival paddle: +100', () => {
    const sim = makeSim();
    isolate(sim);
    shelveBall(sim.state, 1);
    placeBall(sim.state, 0, 900, 100, 300, 0); // right paddle sits at y=310: the ball goes by
    const ev = run(sim, 30);
    const g = eventsOf(ev, 'goal');
    expect(g).toHaveLength(1);
    expect(g[0]).toMatchObject({ player: 0, points: 100, twin: false });
    expect(sim.state.players[0].goals).toBe(1);
    expect(sim.state.players[0].lostBalls).toBe(0);
    expect(liveLevelTotal(sim.state, 0)).toBe(100);
  });

  it('own ball past the own paddle: -75, no lives', () => {
    const sim = makeSim();
    isolate(sim);
    shelveBall(sim.state, 1);
    placeBall(sim.state, 0, 60, 100, -300, 0);
    const ev = run(sim, 30);
    const l = eventsOf(ev, 'lost_ball');
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ player: 0, points: -75 });
    expect(sim.state.players[0].lostBalls).toBe(1);
    expect(liveLevelTotal(sim.state, 0)).toBe(-75);
    expect(sim.state.phase).toBe('playing');
  });

  it('the rival ball past MY paddle scores for the rival, not for me', () => {
    const sim = makeSim();
    isolate(sim);
    shelveBall(sim.state, 0);
    placeBall(sim.state, 1, 60, 100, -300, 0);
    const ev = run(sim, 30);
    expect(eventsOf(ev, 'goal')[0]).toMatchObject({ player: 1, points: 100 });
    expect(sim.state.players[0].goals).toBe(0);
    expect(sim.state.players[1].goals).toBe(1);
    expect(liveLevelTotal(sim.state, 0)).toBe(0);
    expect(liveLevelTotal(sim.state, 1)).toBe(100);
  });

  it('the paddle saves the ball when it is in the way', () => {
    const sim = makeSim();
    isolate(sim);
    shelveBall(sim.state, 1);
    placeBall(sim.state, 0, 100, T.paddle.startY, -300, 0);
    const ev = run(sim, 30);
    expect(eventsOf(ev, 'paddle_hit')).toHaveLength(1);
    expect(eventsOf(ev, 'lost_ball')).toHaveLength(0);
  });
});

describe('brick types and points', () => {
  it('colour brick: +20, plank: +30 and one step, specials +20', () => {
    const sim = makeSim();
    isolateWithSteps(sim, 8);
    shelveBall(sim.state, 1);
    setBrick(sim.state, 12, 10, 'color');
    placeBall(sim.state, 0, 400, 300, 300, 0);
    run(sim, 40);
    expect(sim.state.players[0].blockPoints).toBe(20);

    setBrick(sim.state, 12, 10, 'plank');
    placeBall(sim.state, 0, 400, 300, 300, 0);
    const ev = run(sim, 40);
    expect(sim.state.players[0].blockPoints).toBe(50);
    expect(sim.state.players[0].steps).toBe(1);
    expect(eventsOf(ev, 'step')[0]).toMatchObject({ player: 0, steps: 1, target: 8 });

    setBrick(sim.state, 12, 10, 'wide');
    placeBall(sim.state, 0, 400, 300, 300, 0);
    run(sim, 40);
    expect(sim.state.players[0].blockPoints).toBe(70);
  });

  it('a brick counts for the OWNER of the ball, whoever touched it last', () => {
    const sim = makeSim();
    isolateWithSteps(sim, 8);
    shelveBall(sim.state, 0);
    setBrick(sim.state, 12, 10, 'plank');
    // Player 1's ball, bounced by player 0's paddle on the way (the owner stays player 1).
    placeBall(sim.state, 1, 600, 300, -300, 0);
    sim.state.balls.find((b) => b.owner === 1)!.hits = 3;
    const ev = run(sim, 60);
    const broken = eventsOf(ev, 'brick_broken')[0];
    expect(broken.owner).toBe(1);
    expect(sim.state.players[1].steps).toBe(1);
    expect(sim.state.players[0].steps).toBe(0);
  });

  it('x2, x3 and Jinx set the block multiplier (Jinx back to x1, never 0)', () => {
    const sim = makeSim();
    isolateWithSteps(sim, 8);
    shelveBall(sim.state, 1);
    expect(sim.state.players[0].multiplier).toBe(1);
    const hit = (type: Parameters<typeof setBrick>[3]) => {
      setBrick(sim.state, 12, 10, type);
      placeBall(sim.state, 0, 400, 300, 300, 0);
      return run(sim, 40);
    };
    expect(eventsOf(hit('x2'), 'special')[0]).toMatchObject({ kind: 'x2', multiplier: 2, player: 0 });
    expect(sim.state.players[0].multiplier).toBe(2);
    hit('x3');
    expect(sim.state.players[0].multiplier).toBe(3);
    hit('jinx');
    expect(sim.state.players[0].multiplier).toBe(1);
    expect(sim.state.players[1].multiplier).toBe(1);
  });

  it('Wide: paddle is longer for 10 seconds, then shrinks again', () => {
    const sim = makeSim();
    isolateWithSteps(sim, 8);
    shelveBall(sim.state, 1);
    setBrick(sim.state, 12, 10, 'wide');
    placeBall(sim.state, 0, 400, 300, 300, 0);
    run(sim, 40);
    const pad = sim.state.players[0].paddle;
    expect(pad.h).toBe(T.paddle.wideH);
    expect(sim.state.players[1].paddle.h).toBe(T.paddle.h);
    expect(pad.wideTimer).toBeGreaterThan(T.timing.wideTicks - 60);
    // It stays inside the field even at the wall.
    for (let i = 0; i < 100; i++) sim.step([input({ moveY: -1 }), neutralInput()]);
    expect(pad.y - pad.h / 2).toBeGreaterThanOrEqual(T.field.top - 1e-9);
    // Not yet expired a tick before, expired right after.
    const left = pad.wideTimer;
    const ev = run(sim, left - 1);
    expect(eventsOf(ev, 'special_expired')).toHaveLength(0);
    expect(pad.h).toBe(T.paddle.wideH);
    const ev2 = run(sim, 1);
    expect(eventsOf(ev2, 'special_expired')[0]).toMatchObject({ player: 0, kind: 'wide' });
    expect(pad.h).toBe(T.paddle.h);
  });

  it('a wide paddle bounces edge hits that a normal one would miss', () => {
    const sim = makeSim();
    isolate(sim);
    shelveBall(sim.state, 1);
    const pad = sim.state.players[0].paddle;
    pad.wideTimer = 100;
    const y = pad.y + 36 + T.ball.radius + 6; // would pass a 72 px paddle, hits a 108 px one
    placeBall(sim.state, 0, pad.x + 80, y, -300, 0);
    const ev = run(sim, 40);
    expect(eventsOf(ev, 'paddle_hit')).toHaveLength(1);
  });

  it('Twin: a second ball for 10 seconds, refreshed (not doubled) by another Twin', () => {
    const sim = makeSim();
    isolateWithSteps(sim, 8);
    shelveBall(sim.state, 1);
    setBrick(sim.state, 12, 10, 'twin');
    setBrick(sim.state, 12, 3, 'twin');
    placeBall(sim.state, 0, 400, 300, 300, 0);
    const ev = run(sim, 40);
    expect(eventsOf(ev, 'twin_spawn')).toHaveLength(1);
    const twins = () => sim.state.balls.filter((b) => b.twin && b.owner === 0);
    expect(twins()).toHaveLength(1);
    expect(twins()[0].mode).toBe('live');
    expect(sim.state.players[0].twinTimer).toBeGreaterThan(T.timing.twinTicks - 60);

    // A second Twin while one is active only refreshes the timer.
    sim.state.players[0].twinTimer = 100;
    const b = placeBall(sim.state, 0, 400, cellBox(12, 3).t + 10, 300, 0);
    expect(b.mode).toBe('live');
    run(sim, 40);
    expect(twins()).toHaveLength(1);
    expect(sim.state.players[0].twinTimer).toBeGreaterThan(T.timing.twinTicks - 60);
  });

  it('Twin expires after 10 seconds and its ball vanishes', () => {
    const sim = makeSim();
    isolateWithSteps(sim, 8);
    shelveBall(sim.state, 1);
    setBrick(sim.state, 12, 10, 'twin');
    placeBall(sim.state, 0, 400, 300, 300, 0);
    run(sim, 40);
    const left = sim.state.players[0].twinTimer;
    // Keep the field quiet (no respawn planks, no trophy) and the twin inside it: it bounces
    // between the walls and is turned around before it can score.
    isolate(sim);
    shelveBall(sim.state, 0);
    const tw = sim.state.balls.find((b) => b.twin)!;
    tw.x = 480; tw.y = 200; tw.vx = 100; tw.vy = 285;
    let expired: BridgeEvent | undefined;
    let n = 0;
    while (!expired && n < left + 5) {
      const ev = sim.step([neutralInput(), neutralInput()]);
      expired = ev.find((e) => e.type === 'special_expired' && e.kind === 'twin');
      // Bounce it back if it is about to leave through a side goal.
      if (tw.x < 100 || tw.x > 860) tw.vx = -tw.vx;
      n++;
    }
    expect(expired).toBeDefined();
    expect(n).toBeGreaterThanOrEqual(left - 1);
    expect(n).toBeLessThanOrEqual(left + 1);
    expect(sim.state.balls.some((b) => b.twin)).toBe(false);
  });

  it('a Twin ball that scores gives +100; a lost Twin ball costs nothing', () => {
    const sim = makeSim();
    isolate(sim);
    shelveBall(sim.state, 1);
    shelveBall(sim.state, 0);
    const mk = (x: number, vx: number) => {
      const tw = { ...sim.state.balls[0], id: 77, twin: true, mode: 'live' as const, owner: 0, x, y: 100, vx, vy: 0, speed: 300, timer: 0 };
      sim.state.balls.push(tw);
      sim.state.players[0].twinTimer = 500;
      return tw;
    };
    mk(900, 300);
    const g = eventsOf(run(sim, 30), 'goal');
    expect(g[0]).toMatchObject({ player: 0, twin: true, points: 100 });
    expect(sim.state.players[0].goals).toBe(1);
    expect(sim.state.balls.some((b) => b.twin)).toBe(false);

    mk(60, -300);
    const l = eventsOf(run(sim, 30), 'lost_ball');
    expect(l[0]).toMatchObject({ player: 0, twin: true, points: 0 });
    expect(sim.state.players[0].lostBalls).toBe(0);
    expect(liveLevelTotal(sim.state, 0)).toBe(100);
  });
});

describe('TNT', () => {
  it('breaks its neighbours for the ball owner (stone survives, big dies in one go)', () => {
    const sim = makeSim();
    isolateWithSteps(sim, 8);
    shelveBall(sim.state, 1);
    setBrick(sim.state, 12, 10, 'tnt');
    setBrick(sim.state, 12, 9, 'color');
    setBrick(sim.state, 13, 9, 'plank');
    setBrick(sim.state, 13, 10, 'big');
    setBrick(sim.state, 12, 11, 'stone');
    setBrick(sim.state, 13, 11, 'color');
    setBrick(sim.state, 20, 20, 'color'); // far away: untouched
    placeBall(sim.state, 0, 400, 300, 300, 0);
    const ev = run(sim, 40);
    const broken = eventsOf(ev, 'brick_broken');
    expect(broken).toHaveLength(5);
    expect(broken.filter((e) => e.viaTnt)).toHaveLength(4);
    expect(broken.every((e) => e.owner === 0)).toBe(true);
    expect(eventsOf(ev, 'tnt_explode')).toHaveLength(1);
    expect(sim.state.bricks[11 * 24 + 12]?.type).toBe('stone');
    expect(sim.state.bricks[20 * 24 + 20]).not.toBeNull();
    // 20 (tnt) + 20 + 30 + 50 + 20
    expect(sim.state.players[0].blockPoints).toBe(140);
    expect(sim.state.players[0].steps).toBe(1);
  });

  it('the explosion is delayed by the fuse (a few ticks) so the scene can animate it', () => {
    const sim = makeSim();
    isolateWithSteps(sim, 8);
    shelveBall(sim.state, 1);
    setBrick(sim.state, 12, 10, 'tnt');
    setBrick(sim.state, 13, 10, 'color');
    placeBall(sim.state, 0, 400, 300, 300, 0);
    let hitTick = -1;
    let boomTick = -1;
    for (let i = 0; i < 80 && boomTick < 0; i++) {
      const ev = sim.step([neutralInput(), neutralInput()]);
      if (hitTick < 0 && eventsOf(ev, 'brick_broken').length) hitTick = i;
      if (eventsOf(ev, 'tnt_explode').length) boomTick = i;
    }
    expect(boomTick - hitTick).toBe(T.timing.tntFuse);
  });

  it('credits the owner of the ball: the right player gets it when their ball hits TNT', () => {
    const sim = makeSim();
    isolateWithSteps(sim, 8);
    shelveBall(sim.state, 0);
    setBrick(sim.state, 12, 10, 'tnt');
    setBrick(sim.state, 11, 9, 'color');
    setBrick(sim.state, 11, 11, 'color');
    placeBall(sim.state, 1, 600, 300, -300, 0);
    run(sim, 40);
    expect(sim.state.players[1].blockPoints).toBe(60);
    expect(sim.state.players[0].blockPoints).toBe(0);
  });

  it('chain reaction: TNT next to TNT keeps exploding, every brick credited to the first owner', () => {
    const sim = makeSim();
    isolateWithSteps(sim, 8);
    shelveBall(sim.state, 1);
    setBrick(sim.state, 12, 10, 'tnt');
    setBrick(sim.state, 13, 10, 'tnt');
    setBrick(sim.state, 14, 10, 'tnt');
    setBrick(sim.state, 15, 10, 'color');
    setBrick(sim.state, 14, 9, 'color');
    placeBall(sim.state, 0, 400, 300, 300, 0);
    const ev: BridgeEvent[] = [];
    let after20: boolean | null = null;
    for (let i = 0; i < 80; i++) {
      ev.push(...sim.step([neutralInput(), neutralInput()]));
      if (i === 15) after20 = sim.state.bricks[10 * 24 + 15] !== null;
    }
    expect(after20).toBe(true); // the far brick waits for the chain
    expect(sim.state.bricks[10 * 24 + 15]).toBeNull();
    expect(sim.state.bricks[9 * 24 + 14]).toBeNull();
    expect(eventsOf(ev, 'tnt_explode')).toHaveLength(3);
    expect(eventsOf(ev, 'tnt_explode').filter((e) => e.chain)).toHaveLength(2);
    expect(eventsOf(ev, 'brick_broken').every((e) => e.owner === 0)).toBe(true);
    expect(sim.state.players[1].blockPoints).toBe(0);
    expect(sim.state.players[0].blockPoints).toBe(20 * 5);
  });

  it('TNT planks count as steps and can win the level', () => {
    const sim = makeSim();
    isolateWithSteps(sim, 2);
    shelveBall(sim.state, 1);
    setBrick(sim.state, 12, 10, 'tnt');
    setBrick(sim.state, 13, 10, 'plank');
    setBrick(sim.state, 13, 9, 'plank');
    placeBall(sim.state, 0, 400, 300, 300, 0);
    const ev = run(sim, 40);
    expect(sim.state.players[0].steps).toBe(2);
    expect(eventsOf(ev, 'level_end')[0]).toMatchObject({ reason: 'trophy', winner: 0 });
  });
});

describe('plank respawn keeps every level finishable', () => {
  it('adds 4-way symmetric planks when too few are left for the trailing racer', () => {
    const sim = makeSim({ steps: 8 });
    clearBricks(sim.state);
    sim.state.stepsToTrophy = 8;
    setBrick(sim.state, 12, 10, 'plank');
    shelveBall(sim.state, 0);
    shelveBall(sim.state, 1);
    const ev = run(sim, 31);
    const spawned = eventsOf(ev, 'planks_spawned');
    expect(spawned).toHaveLength(1);
    expect(spawned[0].cells.length % 4).toBe(0);
    expect(countPlanks(sim.state)).toBeGreaterThanOrEqual(8);
    for (const { col, row } of spawned[0].cells) {
      expect(sim.state.bricks[row * 24 + (23 - col)]?.type).toBe('plank');
      expect(sim.state.bricks[(21 - row) * 24 + col]?.type).toBe('plank');
    }
  });

  it('the trailing racer decides: planks are topped up for whoever is behind', () => {
    const sim = makeSim({ steps: 8 });
    clearBricks(sim.state);
    sim.state.players[0].steps = 7;
    sim.state.players[1].steps = 0;
    for (let c = 4; c < 12; c++) setBrick(sim.state, c, 5, 'plank'); // 8 planks: enough for P2 (needs 8)
    shelveBall(sim.state, 0);
    shelveBall(sim.state, 1);
    expect(eventsOf(run(sim, 31), 'planks_spawned')).toHaveLength(0);
    sim.state.bricks[5 * 24 + 4] = null; // now 7 < 8
    expect(eventsOf(run(sim, 30), 'planks_spawned')).toHaveLength(1);
    expect(countPlanks(sim.state)).toBeGreaterThanOrEqual(8);
  });

  it('turns colour bricks into planks when there is no free cell', () => {
    const sim = makeSim({ steps: 8 });
    for (let i = 0; i < sim.state.bricks.length; i++) {
      sim.state.bricks[i] = { type: 'color', hp: 1, maxHp: 1, variant: 0 };
    }
    sim.state.bumpers.length = 0;
    shelveBall(sim.state, 0);
    shelveBall(sim.state, 1);
    run(sim, 31);
    expect(countPlanks(sim.state)).toBeGreaterThanOrEqual(8);
  });

  it('never drops a new plank onto a ball', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const sim = makeSim({ steps: 8 }, seed);
      clearBricks(sim.state);
      const b = sim.state.balls[0];
      b.mode = 'live'; b.x = 400; b.y = 300; b.vx = 0.001; b.vy = 0.001; b.speed = 0.0015;
      shelveBall(sim.state, 1);
      run(sim, 31);
      for (let r = 0; r < 22; r++) {
        for (let c = 0; c < 24; c++) {
          if (!sim.state.bricks[r * 24 + c]) continue;
          const box = cellBox(c, r);
          const dx = Math.max(box.l - b.x, 0, b.x - box.r);
          const dy = Math.max(box.t - b.y, 0, b.y - box.b);
          expect(Math.hypot(dx, dy)).toBeGreaterThan(T.ball.radius);
        }
      }
    }
  });
});
