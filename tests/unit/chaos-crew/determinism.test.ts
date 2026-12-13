import { describe, expect, it } from 'vitest';
import { chaosBot } from '@/games/chaos-crew/sim/bot';
import { createChaosSim } from '@/games/chaos-crew/sim/sim';
import type { ChaosEvent } from '@/games/chaos-crew/sim/types';

function run(seed: number, ticks: number) {
  const sim = createChaosSim({ players: 3, settings: { levels: 3, difficulty: 'normal', arena: 'random' }, seed });
  const events: ChaosEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    events.push(...sim.step([0, 1, 2].map((p) => chaosBot(sim.state, p, ((p % 3) + 1) as 1 | 2 | 3))));
  }
  return { state: JSON.stringify(sim.state), events: JSON.stringify(events), n: events.length };
}

describe('determinism', () => {
  it('same seed + same inputs = identical state and events', () => {
    const a = run(42, 3000);
    const b = run(42, 3000);
    expect(a.n).toBeGreaterThan(20);
    expect(a.events).toBe(b.events);
    expect(a.state).toBe(b.state);
  }, 120_000);

  it('a different seed plays differently', () => {
    expect(run(42, 1500).state).not.toBe(run(43, 1500).state);
  }, 120_000);

  it('the sim never touches Math.random or Date.now', () => {
    const rnd = Math.random;
    const now = Date.now;
    let used = 0;
    Math.random = () => { used++; return rnd(); };
    Date.now = () => { used++; return now(); };
    try {
      run(7, 600);
    } finally {
      Math.random = rnd;
      Date.now = now;
    }
    expect(used).toBe(0);
  });
});
