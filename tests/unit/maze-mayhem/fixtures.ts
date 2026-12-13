import { neutralInput, type InputFrame } from '@/core/contracts';
import { centre, DX, DY } from '@/games/maze-mayhem/sim/maze';
import { createMazeSim, type MazeSim } from '@/games/maze-mayhem/sim/sim';
import type { Dir, MazeEvent } from '@/games/maze-mayhem/sim/types';
import type { Tuning } from '@/games/maze-mayhem/data/tuning';

export const LOOP = [
  '######E######',
  '#1.........2#',
  '###.##.##.###',
  '#.....G.....#',
  '#.#.##.##.#.#',
  '#...........#',
  '#############',
];

export function fixture(rows = LOOP, players = 1, tuning: Partial<Tuning> = {}, levels = 1): MazeSim {
  return createMazeSim({
    players, settings: { levels }, seed: 17, customMazes: [rows],
    tuning: { releaseTicks: [99999, 99999, 99999], ...tuning },
  });
}

export function walk(dir: Dir): InputFrame {
  const frame = neutralInput();
  frame.moveX = DX[dir];
  frame.moveY = DY[dir];
  return frame;
}

export function advance(sim: MazeSim, ticks: number, ...inputs: InputFrame[]): MazeEvent[] {
  const events: MazeEvent[] = [];
  for (let i = 0; i < ticks; i++) events.push(...sim.step(inputs));
  return events;
}

export function place(sim: MazeSim, c: number, r: number, player = 0) {
  const hero = sim.state.heroes[player];
  Object.assign(hero, { x: centre(c), y: centre(r), inPen: false, graceTicks: 0 });
  return hero;
}

export function guard(sim: MazeSim, c: number, r: number, index = 0) {
  const ch = sim.state.chasers[index];
  Object.assign(ch, {
    x: centre(c), y: centre(r), mode: index === 2 ? 'hover' : 'chase',
    modeTicks: index === 2 ? 90 : 0, dir: null, mayReverse: true,
  });
  return ch;
}
