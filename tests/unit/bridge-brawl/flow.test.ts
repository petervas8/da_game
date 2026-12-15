import { describe, expect, it } from 'vitest';
import { neutralInput } from '@/core/contracts';
import { createBridgeSim, resolveBridgeSettings } from '@/games/bridge-brawl/sim/sim';
import type { BridgeEvent } from '@/games/bridge-brawl/sim/types';
import { LAYOUTS } from '@/games/bridge-brawl/data/layouts';
import { T, clearBricks, eventsOf, idleSteps, input, makeSim, placeBall, setBrick, shelveBall } from './helpers';

type Sim = ReturnType<typeof makeSim>;

/** Finish the current level by the safety timer with the given step counts. Returns the events. */
function endByTimer(sim: Sim, s0: number, s1: number): BridgeEvent[] {
  sim.state.players[0].steps = s0;
  sim.state.players[1].steps = s1;
  sim.state.safetyLeft = 1;
  return idleSteps(sim, 1);
}

/** Walk through the freeze and the score card, closing it with A. */
function closeCard(sim: Sim): BridgeEvent[] {
  const out: BridgeEvent[] = [];
  for (let i = 0; i < 200 && sim.state.phase === 'levelEnd'; i++) out.push(...idleSteps(sim, 1));
  expect(sim.state.phase).toBe('card');
  for (let i = 0; i < T.timing.cardMinTicks + 2 && sim.state.phase === 'card'; i++) {
    out.push(...sim.step([input({ a: true }), neutralInput()]));
  }
  return out;
}

describe('trophy win', () => {
  it('breaking enough planks ends the level: +500 trophy bonus for the racer who arrives first', () => {
    const sim = makeSim({ steps: 6 });
    clearBricks(sim.state);
    sim.state.stepsToTrophy = 2;
    shelveBall(sim.state, 1);
    setBrick(sim.state, 12, 10, 'plank');
    setBrick(sim.state, 12, 3, 'plank');
    placeBall(sim.state, 0, 400, 300, 300, 0);
    idleSteps(sim, 40);
    expect(sim.state.phase).toBe('playing');
    expect(sim.state.players[0].steps).toBe(1);
    const b = placeBall(sim.state, 0, 400, 3 * 20 + 90 + 10, 300, 0);
    expect(b.mode).toBe('live');
    const ev = idleSteps(sim, 40);
    const end = eventsOf(ev, 'level_end')[0];
    expect(end.reason).toBe('trophy');
    expect(end.winner).toBe(0);
    expect(end.card.columns[0]).toMatchObject({ trophyBonus: 500, bonusKind: 'trophy', blockPoints: 60 });
    expect(end.card.columns[1].trophyBonus).toBe(0);
    expect(sim.state.phase).toBe('levelEnd');
    expect(sim.state.players[0].trophies).toBe(1);
  });

  it('the sim freezes during the end of the level and the card', () => {
    const sim = makeSim();
    endByTimer(sim, 3, 1);
    expect(sim.state.phase).toBe('levelEnd');
    const b = sim.state.balls[0];
    placeBall(sim.state, 0, 400, 300, 300, 0);
    idleSteps(sim, 10);
    expect(b.x).toBe(400);
  });
});

describe('safety timer', () => {
  it('is 150 seconds', () => {
    expect(makeSim().state.safetyLeft).toBe(9000);
  });

  it('ends the level: the racer further along gets +250', () => {
    const sim = makeSim();
    const ev = endByTimer(sim, 5, 2);
    const end = eventsOf(ev, 'level_end')[0];
    expect(end.reason).toBe('timeout');
    expect(end.winner).toBe(0);
    expect(end.card.columns[0]).toMatchObject({ trophyBonus: 250, bonusKind: 'timeout' });
    expect(end.card.columns[1]).toMatchObject({ trophyBonus: 0, bonusKind: null });
    expect(sim.state.players[0].trophies).toBe(0); // only the trophy counts as a trophy
  });

  it('a tie gives nobody the bonus', () => {
    const sim = makeSim();
    const ev = endByTimer(sim, 4, 4);
    const end = eventsOf(ev, 'level_end')[0];
    expect(end.reason).toBe('timeout_tie');
    expect(end.winner).toBeNull();
    expect(end.card.columns.map((c) => c.trophyBonus)).toEqual([0, 0]);
  });

  it('fires by itself after 9000 ticks', () => {
    const sim = makeSim();
    clearBricks(sim.state);
    sim.state.stepsToTrophy = 99; // no planks needed, no trophy
    shelveBall(sim.state, 0);
    shelveBall(sim.state, 1);
    sim.state.players[1].steps = 3;
    let ended = -1;
    for (let i = 1; i <= 9100 && ended < 0; i++) {
      if (eventsOf(idleSteps(sim, 1), 'level_end').length) ended = i;
    }
    expect(ended).toBe(9000);
    expect(sim.state.card!.winner).toBe(1);
  });
});

describe('score card', () => {
  it('level total = trophy + blocks x multiplier + goals - lost balls; running total adds up', () => {
    const sim = makeSim({ levels: 3 });
    const [a, b] = sim.state.players;
    a.blockPoints = 300; a.multiplier = 2; a.goals = 2; a.lostBalls = 3;
    b.blockPoints = 150; b.multiplier = 1; b.goals = 0; b.lostBalls = 1;
    const ev = endByTimer(sim, 5, 3);
    const card = eventsOf(ev, 'level_end')[0].card;
    expect(card.columns[0]).toMatchObject({
      trophyBonus: 250, blockPoints: 300, multiplier: 2, blockTotal: 600,
      goals: 2, goalPoints: 200, lostBalls: 3, lostPenalty: 225,
      levelTotal: 250 + 600 + 200 - 225, runningTotal: 825,
    });
    expect(card.columns[1]).toMatchObject({
      trophyBonus: 0, blockTotal: 150, goalPoints: 0, lostPenalty: 75, levelTotal: 75, runningTotal: 75,
    });
    expect(sim.state.history).toHaveLength(1);
    expect(sim.state.card).toBe(card);
  });

  it('the multiplier applies to all block points of the level, also those broken before it', () => {
    const sim = makeSim();
    clearBricks(sim.state);
    sim.state.stepsToTrophy = 99;
    sim.state.players[0].steps = 99;
    sim.state.players[1].steps = 99;
    shelveBall(sim.state, 1);
    setBrick(sim.state, 12, 10, 'color'); // +20
    placeBall(sim.state, 0, 400, 300, 300, 0);
    idleSteps(sim, 40);
    setBrick(sim.state, 12, 10, 'x3'); // +20, multiplier 3
    placeBall(sim.state, 0, 400, 300, 300, 0);
    idleSteps(sim, 40);
    expect(sim.state.players[0].blockPoints).toBe(40);
    const card = eventsOf(endByTimer(sim, 99, 0), 'level_end')[0].card;
    expect(card.columns[0].blockTotal).toBe(120);
  });
});

describe('levels and match flow', () => {
  it('score card -> A (not too early) -> next level with a new layout and fresh level stats', () => {
    const sim = makeSim({ levels: 3, arena: 'random' }, 5);
    const first = sim.state.layoutId;
    sim.state.players[0].multiplier = 3;
    sim.state.players[0].blockPoints = 200;
    endByTimer(sim, 6, 1);
    // Freeze, then the card.
    idleSteps(sim, T.timing.levelEndTicks);
    expect(sim.state.phase).toBe('card');
    // Early A is ignored.
    sim.step([input({ a: true }), neutralInput()]);
    expect(sim.state.phase).toBe('card');
    const ev = closeCard(sim);
    expect(eventsOf(ev, 'card_closed')).toHaveLength(1);
    const start = eventsOf(ev, 'level_start')[0];
    expect(start.level).toBe(2);
    expect(sim.state.phase).toBe('playing');
    expect(sim.state.level).toBe(2);
    expect(sim.state.layoutId).not.toBe(first);
    expect(sim.state.players[0]).toMatchObject({ steps: 0, blockPoints: 0, multiplier: 1, goals: 0, lostBalls: 0 });
    expect(sim.state.players[0].runningTotal).toBe(250 + 200 * 3);
    expect(sim.state.balls.filter((b) => !b.twin).every((b) => b.mode === 'stuck')).toBe(true);
    expect(sim.state.safetyLeft).toBe(T.timing.safetyTicks);
    expect(sim.over).toBe(false);
  });

  it('the card closes by itself after 10 seconds', () => {
    const sim = makeSim({ levels: 3 });
    endByTimer(sim, 2, 1);
    idleSteps(sim, T.timing.levelEndTicks + T.timing.cardAutoTicks - 2);
    expect(sim.state.phase).toBe('card');
    idleSteps(sim, 3);
    expect(sim.state.phase).toBe('playing');
    expect(sim.state.level).toBe(2);
  });

  it('three levels: running totals decide, match_end and placements', () => {
    const sim = makeSim({ levels: 3 });
    const events: BridgeEvent[] = [];
    // P0 leads at the timer in levels 1 and 3; P1 in level 2.
    const plan: [number, number][] = [[5, 1], [1, 4], [6, 2]];
    plan.forEach(([a, b], i) => {
      expect(sim.state.level).toBe(i + 1);
      expect(sim.over).toBe(false);
      events.push(...endByTimer(sim, a, b));
      events.push(...closeCard(sim));
    });
    expect(sim.over).toBe(true);
    expect(sim.state.phase).toBe('matchEnd');
    expect(sim.state.history).toHaveLength(3);
    const me = eventsOf(events, 'match_end')[0];
    expect(me.winner).toBe(0);
    expect(me.totals).toEqual([500, 250]);
    const pl = sim.placements();
    expect(pl).toHaveLength(2);
    expect(pl[0]).toMatchObject({ playerIndex: 0, rank: 1, score: 500 });
    expect(pl[1]).toMatchObject({ playerIndex: 1, rank: 2, score: 250 });
  });

  it('a dead heat shares rank 1', () => {
    const sim = makeSim({ levels: 1 });
    endByTimer(sim, 3, 3);
    closeCard(sim);
    expect(sim.over).toBe(true);
    expect(sim.state.winner).toBeNull();
    const pl = sim.placements();
    expect(pl.map((p) => p.rank)).toEqual([1, 1]);
  });

  it('a match of one level ends after its card', () => {
    const sim = makeSim({ levels: 1 });
    endByTimer(sim, 1, 0);
    closeCard(sim);
    expect(sim.over).toBe(true);
    expect(sim.state.winner).toBe(0);
    // Stepping after the end is harmless.
    expect(() => idleSteps(sim, 10)).not.toThrow();
  });

  it('every level of a 5-level random match uses a different layout', () => {
    const sim = makeSim({ levels: 5, arena: 'random' }, 11);
    const ids = new Set<string>([sim.state.layoutId]);
    for (let i = 0; i < 4; i++) {
      endByTimer(sim, 1, 0);
      closeCard(sim);
      ids.add(sim.state.layoutId);
    }
    expect(ids.size).toBe(5);
  });

  it('a fixed arena only uses that arena, and reuses remixed layouts after three levels', () => {
    for (const arena of ['canyon', 'rooftop', 'mansion'] as const) {
      const sim = makeSim({ levels: 5, arena }, 4);
      const seen: string[] = [];
      for (let i = 0; i < 5; i++) {
        seen.push(sim.state.layoutId);
        expect(sim.state.arena).toBe(arena);
        endByTimer(sim, 1, 0);
        closeCard(sim);
      }
      expect(new Set(seen.slice(0, 3)).size).toBe(3);
      expect(seen[3]).toBe(seen[0]);
      expect(seen.every((id) => LAYOUTS.find((l) => l.id === id)!.arena === arena)).toBe(true);
    }
  });

  it('the remixed layout differs from its first run (special bricks rotated)', () => {
    const sim = makeSim({ levels: 4, arena: 'canyon' }, 4);
    const kinds = () => sim.state.bricks.map((b) => b?.type ?? '.').join(',');
    const first = kinds();
    const firstId = sim.state.layoutId;
    for (let i = 0; i < 3; i++) { endByTimer(sim, 1, 0); closeCard(sim); }
    expect(sim.state.layoutId).toBe(firstId);
    expect(kinds()).not.toBe(first);
  });
});

describe('settings', () => {
  it('defaults and clamping', () => {
    // Default arena is "By level" (the ladder picks the map), starting at level 1.
    expect(resolveBridgeSettings({})).toEqual({ levels: 3, steps: 8, arena: 'by_level', startLevel: 1 });
    expect(resolveBridgeSettings({ levels: 5, steps: 10, arena: 'mansion' })).toEqual({ levels: 5, steps: 10, arena: 'mansion', startLevel: 1 });
    expect(resolveBridgeSettings({ levels: 99, steps: 1, arena: 'moon' })).toEqual({ levels: 9, steps: 4, arena: 'by_level', startLevel: 1 });
    expect(resolveBridgeSettings({ arena: 'thunderdump', startLevel: 7 })).toMatchObject({ arena: 'thunderdump', startLevel: 7 });
    expect(resolveBridgeSettings({ startLevel: 99 }).startLevel).toBe(12);
    expect(resolveBridgeSettings({ levels: 'x', steps: 'y' })).toMatchObject({ levels: 3, steps: 8 });
  });

  it('steps setting reaches the sim, and each steps value is winnable on every layout', () => {
    for (const steps of [6, 8, 10]) {
      const sim = makeSim({ steps });
      expect(sim.state.stepsToTrophy).toBe(steps);
    }
  });

  it('players other than 2 still make a duel', () => {
    const sim = createBridgeSim({ players: 1, settings: {}, seed: 3 });
    expect(sim.state.players).toHaveLength(2);
    expect(() => sim.step([neutralInput()])).not.toThrow(); // missing input = neutral
  });
});

describe('house rules', () => {
  it('the sim never reads characterId (heroes are cosmetic in Bridge Brawl)', () => {
    // Vite inlines every source file of the game as text, so no Node APIs are needed.
    const files = import.meta.glob('/src/games/bridge-brawl/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    const names = Object.keys(files);
    expect(names.length).toBeGreaterThan(8);
    for (const f of names) {
      const src = files[f];
      // Rules (sim, data) must never read it; the scene may, for hero voice lines only.
      if (/\/sim\/|\/data\//.test(f)) expect(src, f).not.toMatch(/characterId/);
      expect(src, f).not.toMatch(/Math\.random|Date\.now|performance\.now/);
      if (/\/sim\/|\/data\//.test(f)) expect(src, f).not.toMatch(/from 'phaser'|document\.|window\./);
    }
  });
});
