import { expect, it } from 'vitest';
import { TILE } from '@/games/maze-mayhem/data/tuning';
import { ALL_MAZES } from '@/games/maze-mayhem/sim/levels';
import { mazeBot } from '@/games/maze-mayhem/sim/bot';
import { createMazeSim } from '@/games/maze-mayhem/sim/sim';
import type { MazeState } from '@/games/maze-mayhem/sim/types';

type Skill = 1 | 2 | 3;
function checkState(s: MazeState) {
  for (const actor of [...s.heroes, ...s.chasers]) {
    if (!(actor.x >= 0 && actor.x < s.maze.cols * TILE && actor.y >= 0 && actor.y < s.maze.rows * TILE)) {
      throw new Error(`Invalid position at tick ${s.tick}: ${JSON.stringify(actor)}`);
    }
  }
  if (s.tilesLeft < 0 || s.tilesLeft > s.tilesTotal) throw new Error('Invalid progress');
}

interface Stats { capsPerLevel: number; capsPerMin: number; soloLossRate: number; secPerLevel: number }
const stats: Record<string, Stats> = {};

for (const difficulty of ['easy', 'normal', 'hard']) {
  it(`finishes ${difficulty} matches on all 40 floors with 1–4 bots`, () => {
    const started = performance.now();
    let ticks = 0, levels = 0, captures = 0, lost = 0, exits = 0, solo = 0;
    for (const [mapIndex, map] of ALL_MAZES.entries()) {
      for (let players = 1; players <= 4; players++) {
        for (let run = 0; run < 3; run++) {
          const skill = (1 + run % 3) as Skill;
          const seed = 100 * mapIndex + players * 10 + run;
          const sim = createMazeSim({ players, customMazes: [map.rows], settings: { levels: 1, difficulty }, seed });
          const s = sim.state;
          while (!sim.over && s.tick < 18000) {
            sim.step(s.heroes.map(h => mazeBot(s, h.index, skill)));
            if (s.tick % 60 === 0) checkState(s);
          }
          expect(sim.over, `${map.id} seed ${seed}, ${s.tilesLeft} left`).toBe(true);
          expect(sim.placements().every(p => Number.isFinite(p.score))).toBe(true);
          if (players === 1) solo++;
          if (s.lastReason === 'outOfLives') {
            expect(players).toBe(1);
            expect(s.lives).toBe(0);
            lost++;
          } else {
            expect(s.tilesLeft).toBe(0);
            expect(s.gateOpen).toBe(true);
            expect(s.lastReason === 'exit' || (players > 1 && s.lastReason === 'gateTimer')).toBe(true);
            if (s.lastReason === 'exit') exits++;
          }
          ticks += s.levelTick;
          captures += s.heroes.reduce((sum,h) => sum + h.captures, 0);
          levels++;
        }
      }
    }
    stats[difficulty] = {
      capsPerLevel: captures / levels,
      capsPerMin: captures / (ticks / 3600),
      soloLossRate: lost / solo,
      secPerLevel: ticks / levels / 60,
    };
    console.log(difficulty, levels, 'levels', (ticks / levels / 60).toFixed(1), 's/level',
      (captures / levels).toFixed(2), 'captures/level', (captures / (ticks / 3600)).toFixed(2), 'captures/min',
      lost, '/', solo, 'solo losses', exits, 'exits',
      Math.round(ticks * 1000 / (performance.now() - started)), 'play ticks/s');
  }, 120_000);
}

it('each difficulty step is clearly harder: more captures per level and minute, more solo losses', () => {
  const { easy, normal, hard } = stats;
  for (const [lower, higher] of [[easy, normal], [normal, hard]]) {
    expect(higher.capsPerLevel).toBeGreaterThan(lower.capsPerLevel * 1.1);
    expect(higher.capsPerMin).toBeGreaterThan(lower.capsPerMin * 1.1);
    expect(higher.soloLossRate).toBeGreaterThan(lower.soloLossRate);
  }
  // These floors run all three chasers at full speed with no ladder discount: some solo runs
  // still finish even on Hard. The ladder's own fairness is checked in the ladder soak below.
  expect(hard.soloLossRate).toBeLessThan(0.95);
});

it('hard bots beat beginners across five-level matches with alternating seats', () => {
  let wins = 0, losses = 0;
  for (let seed = 0; seed < 12; seed++) {
    const sim = createMazeSim({ players: 2, settings: { levels: 5, difficulty: 'normal', theme: 'random' }, seed });
    const skills: Skill[] = seed % 2 ? [1, 3] : [3, 1];
    const s = sim.state;
    while (!sim.over && s.tick < 90000) {
      sim.step(skills.map((skill,i) => mazeBot(s, i, skill)));
      if (s.tick % 60 === 0) checkState(s);
    }
    expect(sim.over, `seed ${seed}`).toBe(true);
    expect(s.history).toHaveLength(5);
    const [first, second] = sim.placements();
    if (first.rank !== second.rank) {
      if (skills[first.playerIndex] === 3) wins++;
      else losses++;
    }
  }
  expect(wins).toBeGreaterThan(losses);
}, 120_000);

it('CPUs play every ladder level on every difficulty with 1-4 seats without getting stuck', () => {
  const caps: number[] = Array(40).fill(0);
  const runs: number[] = Array(40).fill(0);
  const lost: number[] = Array(40).fill(0);
  const soloLost: Record<string, number> = { easy: 0, normal: 0, hard: 0 };
  for (let level = 1; level <= 40; level++) {
    for (const difficulty of ['easy', 'normal', 'hard']) {
      for (let players = 1; players <= 4; players++) {
        for (let run = 0; run < 2; run++) {
          const skill = (run === 0 ? 2 : players === 1 ? 3 : 1 + ((level + players) % 3)) as Skill;
          const seed = 1000 * level + 10 * players + run;
          const sim = createMazeSim({ players, settings: { levels: 1, difficulty, startLevel: level }, seed });
          const s = sim.state;
          // Solo runs go on up the ladder: stop when the first level is done.
          while (s.history.length === 0 && s.tick < 18000) {
            sim.step(s.heroes.map(h => mazeBot(s, h.index, skill)));
            if (s.tick % 60 === 0) checkState(s);
          }
          const where = `level ${level} ${difficulty} ${players}p seed ${seed}: ${s.tilesLeft} left`;
          expect(s.history.length, where).toBe(1);
          if (s.lastReason === 'outOfLives') {
            expect(players, where).toBe(1);
            lost[level - 1]++;
            soloLost[difficulty]++;
          } else {
            expect(s.tilesLeft, where).toBe(0);
          }
          caps[level - 1] += s.heroes.reduce((sum, h) => sum + h.captures, 0);
          runs[level - 1]++;
        }
      }
    }
  }
  const band = (a: number, b: number) => caps.slice(a, b).reduce((x, y) => x + y, 0) / runs.slice(a, b).reduce((x, y) => x + y, 0);
  console.log('ladder captures per level by band of ten:', [0, 10, 20, 30].map(a => band(a, a + 10).toFixed(2)).join(' '),
    'solo losses per band:', [0, 10, 20, 30].map(a => lost.slice(a, a + 10).reduce((x, y) => x + y, 0)).join(' '),
    'solo losses of 80 by difficulty:', JSON.stringify(soloLost));
  expect(caps[0]).toBe(0);
  expect(band(30, 40)).toBeGreaterThan(band(0, 10) * 2);
  expect(band(20, 30)).toBeGreaterThan(band(0, 10));
  // Fair: a single ladder level costs a good CPU all three lives in well under half the runs on
  // Normal, and under two thirds on Hard. Each difficulty step is harder.
  expect(soloLost.easy).toBeLessThan(soloLost.normal);
  expect(soloLost.normal).toBeLessThan(soloLost.hard);
  expect(soloLost.normal / 80).toBeLessThan(0.35);
  expect(soloLost.hard / 80).toBeLessThan(0.65);
}, 180_000);
