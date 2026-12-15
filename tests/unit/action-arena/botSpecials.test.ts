/**
 * The CPU must actually use each kit's tools (not just basic attacks) at level 3: the three specials,
 * the recovery and the weapon per kit, plus blocks, throws, supers and finishers across the roster.
 */
import { describe, expect, it } from 'vitest';
import { ARENA_IDS } from '@/games/action-arena/data/arenas';
import { KITS } from '@/games/action-arena/kits';
import { createArenaSim } from '@/games/action-arena/sim/arenaSim';
import { arenaBot } from '@/games/action-arena/sim/bot';

const MATCHES = 6;

function moveUse(kit: string, foe: string, mode: 'knockout' | 'deathmatch', matches = MATCHES): Record<string, number> {
  const used: Record<string, number> = { sp1: 0, sp2: 0, sp3: 0, rec: 0, weapon: 0, super: 0, throw: 0, block: 0, finisher: 0 };
  for (let s = 0; s < matches; s++) {
    const sim = createArenaSim({
      players: [{ kitId: kit }, { kitId: foe }], seed: 400 + s,
      settings: { mode, lives: 2, arena: ARENA_IDS[s % ARENA_IDS.length], items: 'off', hazards: true },
    });
    let n = 0;
    while (!sim.over && n++ < 60 * 150) {
      for (const e of sim.step([arenaBot(sim.state, 0, 3), arenaBot(sim.state, 1, 3)])) {
        if (e.type === 'move' && e.player === 0 && e.move in used) used[e.move]++;
        if (e.type === 'block' && e.victim === 0) used.block++;
        if (e.type === 'finisher' && e.player === 0) used.finisher++;
      }
    }
  }
  return used;
}

describe('bot move use', () => {
  it.each(Object.keys(KITS))('%s: the level-3 bot fires every special, the weapon and the recovery', { timeout: 120_000 }, (id) => {
    const foe = id === 'mcpain' ? 'governator' : 'mcpain';
    const used = moveUse(id, foe, 'knockout');
    for (const m of ['sp1', 'sp2', 'sp3', 'rec', 'weapon']) expect(used[m], `${id} ${m}: ${JSON.stringify(used)}`).toBeGreaterThan(0);
  });

  it('in Health mode the level-3 bot blocks, throws, supers and finishes', { timeout: 300_000 }, () => {
    const total: Record<string, number> = {};
    for (const [a, b] of [['mcpain', 'wuhoo'], ['slayclaus', 'tuxinator'], ['wuhoo', 'bride'], ['governator', 'slayclaus']]) {
      for (const [k, v] of Object.entries(moveUse(a, b, 'deathmatch', 3))) total[k] = (total[k] ?? 0) + v;
    }
    for (const m of ['block', 'throw', 'super', 'finisher']) expect(total[m], `${m}: ${JSON.stringify(total)}`).toBeGreaterThan(0);
  });
});
