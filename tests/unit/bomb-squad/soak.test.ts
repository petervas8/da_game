import { describe, expect, it } from 'vitest';
import { BOMB_LADDER } from '@/games/bomb-squad/data/ladder';
import { createBombSquadSim } from '@/games/bomb-squad/sim/sim';
import { bombBot } from '@/games/bomb-squad/sim/bot';
import { DEFAULTS } from './helpers';

interface Soak { done: boolean; ticks: number; deaths: number; lava: number; self: number; crush: number; maxStill: number }

/** One CPU-only match on a ladder level. `maxStill` = longest stretch of ticks with no hero moving or bomb dropped. */
function soak(level: number, seed: number, bots: (1 | 2 | 3)[], extra: Record<string, unknown> = {}, cap = 60_000): Soak {
  const sim = createBombSquadSim({
    players: bots.length, seed,
    settings: { ...DEFAULTS, arena: 'by_level', startLevel: level, wins: 1, roundTime: 60, ...extra } as never,
  });
  const s = sim.state;
  const r: Soak = { done: false, ticks: 0, deaths: 0, lava: 0, self: 0, crush: 0, maxStill: 0 };
  let still = 0;
  const px = s.players.map((p) => p.x + p.y);
  while (!sim.over && r.ticks < cap) {
    const ev = sim.step(bots.map((b, i) => bombBot(s, i, b)));
    r.ticks++;
    let live = ev.some((e) => e.type === 'bomb_placed');
    s.players.forEach((p, i) => { if (p.alive && px[i] !== p.x + p.y) live = true; px[i] = p.x + p.y; });
    still = live || s.phase !== 'play' ? 0 : still + 1;
    r.maxStill = Math.max(r.maxStill, still);
    for (const e of ev) {
      if (e.type !== 'player_died') continue;
      r.deaths++;
      if (e.self) r.self++;
      else if (e.killer < 0 && e.cause === 'flame') r.lava++;
      if (e.cause === 'crush') r.crush++;
    }
  }
  r.done = sim.over;
  return r;
}

describe('bots play every ladder level', () => {
  for (let level = 1; level <= BOMB_LADDER.length; level++) {
    it(`level ${level} (${BOMB_LADDER[level - 1].name}): four CPUs finish a match and keep moving`, () => {
      let lava = 0;
      let deaths = 0;
      for (let seed = 1; seed <= 4; seed++) {
        const r = soak(level, seed * 7 + level, [3, 2, 3, 2]);
        expect(r.done, `seed ${seed}`).toBe(true);
        expect(r.maxStill, `seed ${seed} stood still`).toBeLessThan(25 * 60);
        lava += r.lava;
        deaths += r.deaths;
      }
      // hazards may catch a CPU now and then, but they must not be what decides most rounds
      if (deaths > 0) expect(lava / deaths).toBeLessThan(0.2);
    });
  }

  it('a whole ladder run: one match that walks all 10 levels with beginner bots included', () => {
    // 15 rounds: levels 1..10 once, then the last level again
    const r = soak(1, 99, [1, 2, 3, 3], { wins: 5 }, 150_000);
    expect(r.done).toBe(true);
  });

  it('easy bots survive the hazard levels too (they finish, and lava is not their main killer)', () => {
    for (const level of [6, 7, 8, 9, 10]) {
      const r = soak(level, 40 + level, [1, 1, 1, 1]);
      expect(r.done, `level ${level}`).toBe(true);
      if (r.deaths > 0) expect(r.lava / r.deaths).toBeLessThan(0.5);
    }
  });
});
