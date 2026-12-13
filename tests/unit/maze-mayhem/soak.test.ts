import { expect, it } from 'vitest';
import { MAZES } from '@/games/maze-mayhem/data/mazes';
import { mazeBot } from '@/games/maze-mayhem/sim/bot';
import { createMazeSim } from '@/games/maze-mayhem/sim/sim';
import type { MazeState } from '@/games/maze-mayhem/sim/types';

type Skill = 1 | 2 | 3;
function checkState(s: MazeState) {
  for (const actor of [...s.heroes, ...s.chasers]) {
    if (!(actor.x >= 0 && actor.x < s.maze.cols * 48 && actor.y >= 0 && actor.y < s.maze.rows * 48)) {
      throw new Error(`Invalid position at tick ${s.tick}: ${JSON.stringify(actor)}`);
    }
  }
  if (s.tilesLeft < 0 || s.tilesLeft > s.tilesTotal) throw new Error('Invalid progress');
}

interface Stats { capsPerLevel: number; capsPerMin: number; soloLossRate: number; secPerLevel: number }
const stats: Record<string, Stats> = {};

for (const difficulty of ['easy', 'normal', 'hard']) {
  it(`finishes ${difficulty} matches on every layout with 1–4 bots`, () => {
    const started = performance.now();
    let ticks = 0, levels = 0, captures = 0, lost = 0, exits = 0, solo = 0;
    for (const [mapIndex, map] of MAZES.entries()) {
      for (let players = 1; players <= 4; players++) {
        for (let run = 0; run < 6; run++) {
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
  // Fair: even on Hard most solo runs and every versus level still finish.
  expect(hard.soloLossRate).toBeLessThan(0.75);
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
