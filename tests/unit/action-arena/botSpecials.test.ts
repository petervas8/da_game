/** The CPU must actually use each kit's three specials (not just basic attacks) at level 3. */
import { describe, expect, it } from 'vitest';
import { ARENA_IDS } from '@/games/action-arena/data/arenas';
import { KITS } from '@/games/action-arena/kits';
import { createArenaSim } from '@/games/action-arena/sim/arenaSim';
import { arenaBot } from '@/games/action-arena/sim/bot';

const SLOTS = ['nspec', 'sspec', 'dspec'] as const;
const MATCHES = 6;

function slotUse(kit: string, foe: string): Record<string, number> {
  const used: Record<string, number> = { nspec: 0, sspec: 0, dspec: 0, uspec: 0, heavy: 0 };
  for (let s = 0; s < MATCHES; s++) {
    const sim = createArenaSim({
      players: [{ kitId: kit }, { kitId: foe }], seed: 400 + s,
      settings: { mode: 'knockout', lives: 2, arena: ARENA_IDS[s % ARENA_IDS.length], items: 'off', hazards: true },
    });
    let n = 0;
    while (!sim.over && n++ < 60 * 150) {
      for (const e of sim.step([arenaBot(sim.state, 0, 3), arenaBot(sim.state, 1, 3)])) {
        if (e.type === 'move' && e.player === 0 && e.slot in used) used[e.slot]++;
      }
    }
  }
  return used;
}

describe('bot special use', () => {
  it.each(Object.keys(KITS))('%s: the level-3 bot fires every special (and the up special to recover)', { timeout: 120_000 }, (id) => {
    const foe = id === 'mcpain' ? 'governator' : 'mcpain';
    const used = slotUse(id, foe);
    for (const slot of SLOTS) expect(used[slot], `${id} ${slot}: ${JSON.stringify(used)}`).toBeGreaterThan(0);
    expect(used.uspec, `${id} uspec: ${JSON.stringify(used)}`).toBeGreaterThan(0);
  });
});
