import { describe, expect, it } from 'vitest';
import { emptyButtons, neutralInput, type InputFrame } from '@/core/contracts';
import { Rng } from '@/core/rng';
import { createArenaSim, hashState } from '@/games/action-arena/sim/arenaSim';
import { arenaBot } from '@/games/action-arena/sim/bot';

/** Pseudo-random but repeatable button mashing. */
function masher(seed: number, players: number) {
  const rng = new Rng(seed);
  const held = Array.from({ length: players }, () => emptyButtons());
  return (): InputFrame[] => held.map((h) => {
    const f = neutralInput();
    for (const b of ['a', 'b', 'x', 'y'] as const) {
      const was = h[b];
      if (rng.chance(0.08)) h[b] = !h[b];
      f.held[b] = h[b];
      f.pressed[b] = h[b] && !was;
      f.released[b] = !h[b] && was;
    }
    f.moveX = rng.chance(0.3) ? rng.pick([-1, -0.5, 0, 0.5, 1]) : 0;
    f.moveY = rng.chance(0.15) ? rng.pick([-1, 1]) : 0;
    return f;
  });
}

function run(seed: number, ticks: number, bots: boolean, settings: Record<string, string | number | boolean>) {
  const sim = createArenaSim({
    players: [{ kitId: 'tuxinator' }, { kitId: 'mcpain' }, { kitId: 'bride' }, { kitId: 'deadfool' }],
    settings, seed,
  });
  const mash = masher(seed * 31 + 7, 4);
  for (let i = 0; i < ticks && !sim.over; i++) {
    const inp = bots ? [0, 1, 2, 3].map((p) => arenaBot(sim.state, p, ((p % 3) + 1) as 1 | 2 | 3)) : mash();
    sim.step(inp);
  }
  return hashState(sim.state);
}

describe('determinism', () => {
  const settings = { arena: 'temple', items: 'high', hazards: true, lives: 5 };
  it('same seed + same inputs = same state hash after 6000 ticks (scripted inputs)', () => {
    expect(run(42, 6000, false, settings)).toBe(run(42, 6000, false, settings));
  });

  it('same seed + bots = same state hash after 6000 ticks', () => {
    expect(run(9, 6000, true, { ...settings, arena: 'rooftop' })).toBe(run(9, 6000, true, { ...settings, arena: 'rooftop' }));
  });

  it('different seeds diverge', () => {
    expect(run(1, 2000, true, settings)).not.toBe(run(2, 2000, true, settings));
  });
});
