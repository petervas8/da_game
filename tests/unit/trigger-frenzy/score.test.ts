import { describe, expect, it } from 'vitest';
import { TUNING, medalFor } from '@/games/trigger-frenzy/data';
import { rankScores } from '@/games/trigger-frenzy/sim';
import { addThing, evOf, fire, makeSim, place, quietPlay, stepN } from './helpers';

/** Force the level to end now with "cleared" and return the card events. */
function endNow(sim: ReturnType<typeof makeSim>) {
  for (const b of sim.state.bandits) { b.stage = 'done'; b.hittable = false; }
  sim.state.banditsChased = sim.state.banditsTotal;
  return stepN(sim, 1);
}

describe('score card arithmetic', () => {
  it('level total = critter + target + penalty + accuracy bonus; running total adds levels up', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    addThing(sim, 'critter', 1, 100, 300, { sub: 'robot' });
    addThing(sim, 'disc', 0, 300, 150);
    addThing(sim, 'friendly', 2, 500, 440, { sub: 'cat', r: 20 });
    place(sim, 0, 100, 300); fire(sim); stepN(sim, 14);
    place(sim, 0, 300, 150); fire(sim); stepN(sim, 14);
    place(sim, 0, 500, 440); fire(sim); stepN(sim, 14);
    place(sim, 0, 800, 100); fire(sim); stepN(sim, 14); // miss
    const ev = endNow(sim);
    const card = evOf(ev, 'level_end')[0].cards[0];
    expect(card.critterPoints).toBe(25);
    expect(card.targetPoints).toBe(50);
    expect(card.friendlyPenalty).toBe(-100);
    expect(card.shots).toBe(4);
    expect(card.hits).toBe(2); // the friendly is not a hit
    expect(card.accuracy).toBeCloseTo(0.5, 5);
    expect(card.accuracyBonus).toBe(250);
    expect(card.levelTotal).toBe(25 + 50 - 100 + 250);
    expect(card.runningTotal).toBe(card.levelTotal);
    expect(sim.state.players[0].score).toBe(card.runningTotal);
  });

  it('accuracy bonus is hits/shots x 500 rounded, and 0 with no shots', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    const p = sim.state.players[0];
    p.shots = 3; p.hits = 1;
    expect(evOf(endNow(sim), 'level_end')[0].cards[0].accuracyBonus).toBe(Math.round((1 / 3) * 500));
    const sim2 = makeSim(1);
    quietPlay(sim2);
    const c2 = evOf(endNow(sim2), 'level_end')[0].cards[0];
    expect(c2.accuracy).toBe(0);
    expect(c2.accuracyBonus).toBe(0);
    const sim3 = makeSim(1);
    quietPlay(sim3);
    sim3.state.players[0].shots = 7; sim3.state.players[0].hits = 7;
    expect(evOf(endNow(sim3), 'level_end')[0].cards[0].accuracyBonus).toBe(TUNING.points.accuracyMax);
  });

  it('the live score excludes the accuracy bonus until the level ends', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    addThing(sim, 'disc', 1, 300, 250);
    place(sim, 0, 300, 250);
    fire(sim);
    expect(sim.state.players[0].score).toBe(30);
    endNow(sim);
    expect(sim.state.players[0].score).toBe(30 + 500);
  });

  it('carries the running total into the next level and resets per-level counters', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    addThing(sim, 'disc', 1, 300, 250);
    place(sim, 0, 300, 250);
    fire(sim);
    endNow(sim);
    stepN(sim, TUNING.flow.clearTicks + TUNING.flow.cardTicks + 5);
    const p = sim.state.players[0];
    expect(sim.state.levelIndex).toBe(1);
    expect(p.base).toBe(530);
    expect(p.score).toBe(530);
    expect(p.shots).toBe(0);
    expect(p.critterPoints + p.targetPoints + p.penalty).toBe(0);
    expect(p.ammo).toBe(TUNING.ammo.start);
  });

  it('cards keep every finished level, per player', () => {
    const sim = makeSim(2);
    quietPlay(sim);
    endNow(sim);
    expect(sim.state.cards).toHaveLength(1);
    expect(sim.state.cards[0]).toHaveLength(2);
    expect(sim.state.cards[0][1].player).toBe(1);
  });

  it('medals follow the thresholds', () => {
    const [b, s, g] = TUNING.medals[0];
    expect(medalFor(0, b - 1)).toBe('none');
    expect(medalFor(0, b)).toBe('bronze');
    expect(medalFor(0, s)).toBe('silver');
    expect(medalFor(0, g)).toBe('gold');
    expect(medalFor(99, g + 5000)).toBe('gold');
  });
});

describe('placements', () => {
  it('ranks by total score, ties share the better rank', () => {
    expect(rankScores([300, 500, 100])).toEqual([2, 1, 3]);
    expect(rankScores([200, 200, 100])).toEqual([1, 1, 3]);
    expect(rankScores([50])).toEqual([1]);
    expect(rankScores([-100, 0])).toEqual([2, 1]);
  });

  it('match placements use PlayerSlot order as playerIndex and carry a detail line', () => {
    const sim = makeSim(3, { levels: 1 });
    quietPlay(sim);
    sim.state.players[0].score = 10;
    sim.state.players[1].score = 90;
    sim.state.players[2].score = 90;
    const pl = sim.placements();
    expect(pl.map((x) => x.playerIndex)).toEqual([1, 2, 0]);
    expect(pl.map((x) => x.rank)).toEqual([1, 1, 3]);
    expect(pl[0].detail).toMatch(/accuracy/);
  });
});
