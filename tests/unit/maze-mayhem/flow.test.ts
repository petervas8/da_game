import { expect, it } from 'vitest';
import { neutralInput, type InputFrame } from '@/core/contracts';
import { mazeBot } from '@/games/maze-mayhem/sim/bot';
import { createMazeSim, type MazeSim } from '@/games/maze-mayhem/sim/sim';
import type { MazeEvent } from '@/games/maze-mayhem/sim/types';
import { advance, fixture, guard, place } from './fixtures';

// Six path tiles: (2..6, 1) and the spawn tile (4, 2). Exit above (4, 1).
const TINY = [
  '####E####',
  '#1.....2#',
  '####G####',
  '#########',
];

/** Bots play until `stop` says so or the level ends. Returns every event. */
function playBots(sim: MazeSim, stop: (e: MazeEvent) => boolean = () => false, limit = 5000): MazeEvent[] {
  const all: MazeEvent[] = [];
  const s = sim.state;
  for (let i = 0; i < limit && s.phase === 'play'; i++) {
    const events = sim.step(s.heroes.map(h => mazeBot(s, h.index, 3)));
    all.push(...events);
    if (events.some(stop)) break;
  }
  return all;
}

function pressA(): InputFrame {
  const input = neutralInput();
  input.pressed.a = true;
  return input;
}

it('solo: the last stamp opens the gate, walking out ends the level with a full score card', () => {
  const sim = fixture(TINY);
  expect(sim.state).toMatchObject({ mode: 'solo', phase: 'play', tilesLeft: 6, gateOpen: false, lives: 3 });
  const events = playBots(sim);
  const gate = events.findIndex(e => e.type === 'gateOpen');
  const exit = events.findIndex(e => e.type === 'exit');
  expect(gate).toBeGreaterThan(-1);
  expect(events.slice(0, gate).filter(e => e.type === 'stamp')).toHaveLength(6);
  expect(events[gate]).toEqual({ type: 'gateOpen', c: 4, r: 0 });
  expect(sim.state.gateTicks).toBe(-1); // no closing timer in solo
  expect(exit).toBeGreaterThan(gate);
  expect(events[exit]).toEqual({ type: 'exit', player: 0, bonus: 150 });
  const end = events.find(e => e.type === 'levelEnd');
  expect(end).toMatchObject({ reason: 'exit', lastLevel: true, mostTracks: [0] });
  expect(sim.state.lastCards![0]).toEqual({
    player: 0, tracks: 6, trackPoints: 60, fooled: 0, fooledPoints: 0, lured: 0, luredPoints: 0,
    scared: 0, scaredPoints: 0, captures: 0, cantCatchBonus: 300, exitBonus: 150, levelTotal: 510, total: 510,
  });
  expect(sim.state.phase).toBe('intermission');
});

it('solo: losing the last life ends the whole match with no Can\'t Catch Me bonus', () => {
  const sim = fixture(TINY, 1, { soloLives: 1 }, 3);
  place(sim, 3, 1);
  guard(sim, 3, 1);
  const events = sim.step([neutralInput()]);
  expect(events).toContainEqual(expect.objectContaining({ type: 'capture', player: 0, livesLeft: 0 }));
  expect(events).toContainEqual(expect.objectContaining({ type: 'levelEnd', reason: 'outOfLives', lastLevel: true }));
  expect(sim.state.lastCards![0]).toMatchObject({ captures: 1, cantCatchBonus: 0 });
  const rest = advance(sim, 360);
  expect(rest).toContainEqual(expect.objectContaining({ type: 'matchEnd' }));
  expect(sim.over).toBe(true);
  expect(sim.state.history).toHaveLength(1);
});

it('versus: the first hero out ends the level and alone gets the exit bonus', () => {
  const sim = fixture(TINY, 2);
  const events = playBots(sim);
  const exits = events.filter(e => e.type === 'exit');
  expect(exits).toHaveLength(1);
  const winner = (exits[0] as Extract<MazeEvent, { type: 'exit' }>).player;
  const cards = sim.state.lastCards!;
  expect(cards[0].tracks + cards[1].tracks).toBe(6);
  expect(cards[winner].exitBonus).toBe(150);
  expect(cards[1 - winner].exitBonus).toBe(0);
  expect(sim.state.lastReason).toBe('exit');
});

it('versus: the gate shuts ten seconds after opening, counting down each second', () => {
  const sim = fixture(TINY, 2);
  playBots(sim, e => e.type === 'gateOpen');
  expect(sim.state).toMatchObject({ gateOpen: true, gateTicks: 600 });
  const idle = [neutralInput(), neutralInput()];
  const events = advance(sim, 599, ...idle);
  expect(events.filter(e => e.type === 'gateCountdown').map(e => (e as { secondsLeft: number }).secondsLeft))
    .toEqual([9, 8, 7, 6, 5, 4, 3, 2, 1]);
  expect(sim.state.phase).toBe('play');
  const last = sim.step(idle);
  expect(last).toContainEqual(expect.objectContaining({ type: 'levelEnd', reason: 'gateTimer' }));
  expect(sim.state.lastCards!.every(c => c.exitBonus === 0)).toBe(true);
});

it('versus: each capture costs 100 of the Can\'t Catch Me bonus but no life', () => {
  const sim = fixture(TINY, 2);
  expect(sim.state.lives).toBeNull();
  for (let k = 0; k < 2; k++) {
    place(sim, 3, 1);
    guard(sim, 3, 1);
    sim.step([neutralInput(), neutralInput()]);
    advance(sim, 200, neutralInput(), neutralInput());
  }
  guard(sim, 4, 2).mode = 'waiting';
  expect(sim.state.heroes[0].captures).toBe(2);
  playBots(sim);
  const cards = sim.state.lastCards!;
  expect(cards[0]).toMatchObject({ captures: 2, cantCatchBonus: 100 });
  expect(cards[1]).toMatchObject({ captures: 0, cantCatchBonus: 300 });
  for (const c of cards) {
    expect(c.levelTotal).toBe(c.trackPoints + c.fooledPoints + c.luredPoints + c.scaredPoints + c.cantCatchBonus + c.exitBonus);
  }
});

it('runs a three-level match: intermission, skip with A, ready, totals and placements', () => {
  const sim = fixture(TINY, 2, {}, 3);
  const seen: MazeEvent[] = [];
  for (let level = 0; level < 3; level++) {
    seen.push(...playBots(sim));
    expect(sim.state.phase).toBe('intermission');
    expect(sim.state.phaseTicks).toBe(360);
    // A is ignored for the first 1.5 s so a held button does not skip the score cards.
    seen.push(...advance(sim, 89, pressA(), pressA()));
    expect(sim.state.phase).toBe('intermission');
    seen.push(...sim.step([pressA(), neutralInput()]));
    if (level < 2) {
      expect(sim.state).toMatchObject({ phase: 'ready', phaseTicks: 60, level: level + 1, gateOpen: false });
      expect(sim.state.heroes.every(h => h.tracks === 0 && h.inPen)).toBe(true);
      seen.push(...advance(sim, 60, neutralInput(), neutralInput()));
      expect(sim.state.phase).toBe('play');
    }
  }
  expect(sim.over).toBe(true);
  expect(seen.filter(e => e.type === 'levelStart').map(e => (e as { level: number }).level)).toEqual([0, 1, 2]);
  expect(seen.filter(e => e.type === 'levelEnd').map(e => (e as { lastLevel: boolean }).lastLevel))
    .toEqual([false, false, true]);
  const s = sim.state;
  expect(s.history).toHaveLength(3);
  for (const h of s.heroes) {
    expect(h.total).toBe(s.history.reduce((sum, cards) => sum + cards[h.index].levelTotal, 0));
    expect(h.totalTracks).toBe(s.history.reduce((sum, cards) => sum + cards[h.index].tracks, 0));
  }
  const end = seen.find(e => e.type === 'matchEnd') as Extract<MazeEvent, { type: 'matchEnd' }>;
  expect(end.placements).toEqual(sim.placements());
  const [first, second] = sim.placements();
  expect(first.score).toBeGreaterThanOrEqual(second.score);
  expect(first.rank).toBe(1);
  expect(sim.step([])).toEqual([]);
});

it('ranks by total, then tracks, shares exact ties and reports slot indices', () => {
  const sim = createMazeSim({ players: 3, settings: { levels: 1 }, seed: 1, slotIndices: [2, 0, 3] });
  const [a, b, c] = sim.state.heroes;
  Object.assign(a, { total: 500, totalTracks: 20 });
  Object.assign(b, { total: 500, totalTracks: 30 });
  Object.assign(c, { total: 500, totalTracks: 20 });
  expect(sim.placements()).toEqual([
    { playerIndex: 0, rank: 1, score: 500, detail: '30 tracks' },
    { playerIndex: 2, rank: 2, score: 500, detail: '20 tracks' },
    { playerIndex: 3, rank: 2, score: 500, detail: '20 tracks' },
  ]);
});

it('is deterministic: same seed and inputs give the same match, a new seed a different one', () => {
  const run = (seed: number) => {
    const sim = createMazeSim({ players: 3, settings: { levels: 3, difficulty: 'hard', theme: 'random' }, seed });
    const log: MazeEvent[] = [];
    const s = sim.state;
    while (!sim.over && s.tick < 60000) log.push(...sim.step(s.heroes.map(h => mazeBot(s, h.index, 2))));
    return JSON.stringify({ log, history: s.history, placements: sim.placements() });
  };
  const first = run(42);
  expect(run(42)).toBe(first);
  expect(run(43)).not.toBe(first);
}, 60_000);

it('reads the level count, start level, difficulty and theme settings with safe fallbacks', () => {
  const s = createMazeSim({ players: 2, settings: { levels: 5, difficulty: 'easy', theme: 'tropic_blunder', startLevel: 17 }, seed: 3 }).state;
  expect(s).toMatchObject({ levelCount: 5, difficulty: 'easy', ladderNo: 17, ladderTotal: 40, levelId: 'maze_17' });
  expect(s.maze.theme).toBe('tropic_blunder');
  expect(s.maze.name).toBe('Cargo Bay');
  const byLevel = createMazeSim({ players: 2, settings: { levels: 3, startLevel: 17 }, seed: 3 }).state;
  expect(byLevel.maze.theme).toBe('nostromop');
  const bad = createMazeSim({ players: 9, settings: { levels: 7, difficulty: 'insane', startLevel: 'oops' }, seed: 3 }).state;
  expect(bad).toMatchObject({ levelCount: 3, difficulty: 'normal', mode: 'versus', ladderNo: 1 });
  expect(bad.heroes).toHaveLength(4);
  // Versus near the top of the ladder plays what is left.
  expect(createMazeSim({ players: 2, settings: { levels: 5, startLevel: 38 }, seed: 3 }).state.levelCount).toBe(3);
});

it('solo is a run up the ladder: it ignores the level count and goes on until the lives run out', () => {
  const sim = createMazeSim({ players: 1, settings: { levels: 1, startLevel: 37 }, seed: 9 });
  const s = sim.state;
  expect(s.levelCount).toBe(4);
  const starts: number[] = [];
  while (!sim.over && s.tick < 200000) {
    for (const e of sim.step([mazeBot(s, 0, 3)])) if (e.type === 'levelStart') starts.push(s.ladderNo);
  }
  expect(sim.over).toBe(true);
  // Either it cleared 37..40, or it stopped where the third life was lost.
  if (s.lastReason === 'outOfLives') expect(s.lives).toBe(0);
  else expect(s.history).toHaveLength(4);
  expect(starts).toEqual([37, 38, 39, 40].slice(0, s.history.length));
}, 60_000);
