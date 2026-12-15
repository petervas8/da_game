import { describe, expect, it } from 'vitest';
import { bridgeBrawlDef } from '@/games/bridge-brawl/def';
import { BRIDGE_LADDER } from '@/games/bridge-brawl/data/ladder';
import { LAYOUTS, layoutById } from '@/games/bridge-brawl/data/layouts';
import { ARENA_IDS } from '@/games/bridge-brawl/data/types';
import { expandLayout, validateLayout } from '@/games/bridge-brawl/data/validate';
import { startLevelFrom } from '@/core/progress/ladder';
import { eventsOf, makeSim, runBots, T } from './helpers';
import type { BridgeEvent } from '@/games/bridge-brawl/sim/types';

type BotLevel = 1 | 2 | 3;

/** What a level makes the player deal with, read from its layout (not from the ladder text). */
function features(i: number): Set<string> {
  const row = BRIDGE_LADDER[i];
  const def = layoutById(row.layout)!;
  const cells = expandLayout(def).cells.join('');
  const f = new Set<string>();
  if (cells.includes('B')) f.add('big');
  if (/[23]/.test(cells)) f.add('multiplier');
  if (/[WT]/.test(cells)) f.add('bonus');
  if (cells.includes('J')) f.add('jinx');
  if (cells.includes('X')) f.add('tnt');
  if (cells.includes('#')) f.add('stone');
  if (def.bumpers?.length) f.add('bumper');
  if (def.movers?.length) f.add('mover');
  if (def.drones?.length) f.add('drone');
  if (!row.wideShields) f.add('normal_shields');
  return f;
}

describe('ladder data', () => {
  it('has 12 levels with stable ids, short names and honest intros', () => {
    expect(BRIDGE_LADDER).toHaveLength(12);
    expect(bridgeBrawlDef.ladder).toHaveLength(12);
    expect(new Set(BRIDGE_LADDER.map((l) => l.id)).size).toBe(12);
    BRIDGE_LADDER.forEach((l, i) => {
      expect(l.id).toBe(`bb_${String(i + 1).padStart(2, '0')}`);
      expect(l.name.length).toBeLessThanOrEqual(20);
      expect((l.intro ?? '').length).toBeGreaterThan(10);
      expect((l.intro ?? '').length).toBeLessThanOrEqual(80);
      expect(bridgeBrawlDef.ladder![i]).toEqual({ id: l.id, name: l.name, location: l.location, stars: l.stars, intro: l.intro });
    });
  });

  it('stars never go down, start at 1 and end at 5', () => {
    const stars = BRIDGE_LADDER.map((l) => l.stars);
    expect(stars[0]).toBe(1);
    expect(stars[11]).toBe(5);
    for (let i = 1; i < stars.length; i++) expect(stars[i]).toBeGreaterThanOrEqual(stars[i - 1]);
  });

  it('every level names a real layout of its own location, and every layout is valid', () => {
    for (const l of BRIDGE_LADDER) {
      const def = layoutById(l.layout);
      expect(def, l.id).toBeDefined();
      expect(def!.arena, l.id).toBe(l.location);
      expect(validateLayout(def!), l.id).toEqual([]);
    }
  });

  it('uses all seven maps, and the story maps start early (not all at the end)', () => {
    const used = new Set(BRIDGE_LADDER.map((l) => l.location));
    for (const a of ARENA_IDS) expect(used.has(a), a).toBe(true);
    const firstStory = BRIDGE_LADDER.findIndex((l) => ['nakatomato', 'nostromop', 'volcano_lair', 'thunderdump'].includes(l.location));
    expect(firstStory).toBeLessThanOrEqual(3);
    const storyIn = (from: number, to: number) => BRIDGE_LADDER.slice(from, to).filter((l) => !['canyon', 'rooftop', 'mansion'].includes(l.location)).length;
    expect(storyIn(0, 6)).toBeGreaterThanOrEqual(1);
    expect(storyIn(6, 12)).toBeGreaterThanOrEqual(1);
  });

  it('level 1 is gentle: no stone, bumpers, movers, drones, TNT or specials, and wide shields', () => {
    expect([...features(0)]).toEqual([]);
    expect(BRIDGE_LADDER[0].wideShields).toBe(true);
    const cells = expandLayout(layoutById(BRIDGE_LADDER[0].layout)!).cells.join('');
    expect(cells).not.toMatch(/[#23JWTXB]/);
  });

  it('each level adds at most one new thing; the last one adds none and has the most going on', () => {
    const seen = new Set<string>();
    BRIDGE_LADDER.forEach((l, i) => {
      const f = features(i);
      const fresh = [...f].filter((x) => !seen.has(x));
      expect(fresh.length, `${l.id} adds ${fresh.join(',')}`).toBeLessThanOrEqual(1);
      f.forEach((x) => seen.add(x));
    });
    // Everything is introduced by the end, and the finale holds more of it than any earlier level.
    expect([...seen].sort()).toEqual(['big', 'bonus', 'bumper', 'drone', 'jinx', 'mover', 'multiplier', 'normal_shields', 'stone', 'tnt'].sort());
    expect(features(11).size).toBeGreaterThanOrEqual(Math.max(...Array.from({ length: 11 }, (_, i) => features(i).size)));
  });

  it('the hazards arrive in order: stone, bumpers, movers, TNT, drone', () => {
    const first = (name: string) => BRIDGE_LADDER.findIndex((_, i) => features(i).has(name));
    expect(first('stone')).toBeLessThan(first('bumper'));
    expect(first('bumper')).toBeLessThan(first('mover'));
    expect(first('mover')).toBeLessThan(first('tnt'));
    expect(first('tnt')).toBeLessThan(first('drone'));
  });

  it('the arena setting starts with "By level", which is the default', () => {
    const arena = bridgeBrawlDef.settings.find((s) => s.id === 'arena')!;
    expect(arena.choices[0].value).toBe('by_level');
    expect(arena.default).toBe('by_level');
    // old choices still exist
    const values = arena.choices.map((c) => c.value);
    for (const v of ['random', 'canyon', 'rooftop', 'mansion', 'nakatomato', 'nostromop', 'volcano_lair', 'thunderdump']) expect(values).toContain(v);
  });

  it('every layout of every story map is in a fixed-arena pool', () => {
    for (const a of ['nakatomato', 'nostromop', 'volcano_lair', 'thunderdump']) {
      expect(LAYOUTS.filter((l) => l.arena === a && !l.ladderOnly).length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('ladder in the sim', () => {
  const byLevel = (startLevel: number, levels = 1, seed = 1) => makeSim({ arena: 'by_level', startLevel, levels }, seed);

  it('starts at the start level from the settings and reports it', () => {
    const sim = byLevel(9, 1);
    const e = eventsOf(sim.step([]) as BridgeEvent[], 'level_start')[0];
    expect(e.ladderId).toBe('bb_09');
    expect(e.ladderNumber).toBe(9);
    expect(sim.state.layoutId).toBe('nakatomato_elevator');
    expect(sim.state.arena).toBe('nakatomato');
    expect(sim.state.ladderTotal).toBe(12);
  });

  it('a missing or bad start level means level 1', () => {
    expect(startLevelFrom({}, 12)).toBe(1);
    expect(makeSim({ arena: 'by_level' }, 1).state.ladderId).toBe('bb_01');
    expect(makeSim({ arena: 'by_level', startLevel: 0 }, 1).state.ladderId).toBe('bb_01');
    expect(makeSim({ arena: 'by_level', startLevel: 99 }, 1).state.ladderId).toBe('bb_12');
  });

  it('plays the levels in a row and clamps at the end of the ladder', () => {
    const sim = byLevel(11, 5);
    expect(sim.state.levels).toBe(2);
    expect(byLevel(3, 5).state.levels).toBe(5);
    expect(byLevel(1, 1).state.levels).toBe(1);
  });

  it('the level order follows the ladder through a whole match', () => {
    const r = runBots(4, [3, 3], { arena: 'by_level', startLevel: 2, levels: 3 });
    const ids = eventsOf(r.events, 'level_start').map((e) => e.ladderId);
    expect(ids).toEqual(['bb_02', 'bb_03', 'bb_04']);
    expect(r.sim.over).toBe(true);
  });

  it('wide shields on the gentle levels only, and Wide expiry returns to the level size', () => {
    const l1 = byLevel(1);
    expect(l1.state.players[0].paddle.h).toBe(T.paddle.wideH);
    expect(l1.state.players[1].paddle.baseH).toBe(T.paddle.wideH);
    const l4 = byLevel(4);
    expect(l4.state.players[0].paddle.h).toBe(T.paddle.h);
    // a Wide brick on a wide level must not shrink the shield below the level size when it ends
    const p = l1.state.players[0];
    p.paddle.wideTimer = 2;
    for (let i = 0; i < 4; i++) l1.step([]);
    expect(p.paddle.h).toBe(T.paddle.wideH);
    expect(p.paddle.wideTimer).toBe(0);
  });

  it('fixed arenas still work and never use ladder rules', () => {
    const sim = makeSim({ arena: 'mansion', levels: 3 }, 3);
    expect(sim.state.ladderId).toBe('');
    expect(sim.state.players[0].paddle.h).toBe(T.paddle.h);
    expect(sim.state.arena).toBe('mansion');
    const story = makeSim({ arena: 'thunderdump', levels: 2 }, 3);
    expect(story.state.arena).toBe('thunderdump');
  });
});

describe('bot soak over the whole ladder', () => {
  const configs: { name: string; bots: [BotLevel, BotLevel]; seeds: number[] }[] = [
    { name: 'hard vs hard', bots: [3, 3], seeds: [1, 2] },
    { name: 'normal vs normal', bots: [2, 2], seeds: [3] },
    { name: 'easy vs easy', bots: [1, 1], seeds: [4] },
  ];
  for (const cfg of configs) {
    it(`${cfg.name}: CPUs finish every ladder level, nothing gets stuck`, () => {
      const lines: string[] = [];
      for (let level = 1; level <= 12; level++) {
        const secs: number[] = [];
        for (const seed of cfg.seeds) {
          const r = runBots(seed * 7 + level, cfg.bots, { arena: 'by_level', startLevel: level, levels: 1 });
          expect(r.sim.over, `level ${level} seed ${seed}`).toBe(true);
          expect(r.worstXRange, `level ${level} seed ${seed} stuck ball`).toBeGreaterThanOrEqual(25);
          const end = eventsOf(r.events, 'level_end')[0];
          expect(end.ticks / 60, `level ${level}`).toBeLessThanOrEqual(150.01);
          secs.push(end.ticks / 60);
          // Level 1 has to be a real race, not a timeout.
          if (level === 1) expect(end.reason).toBe('trophy');
        }
        lines.push(`L${level}:${(secs.reduce((a, b) => a + b, 0) / secs.length).toFixed(0)}s`);
      }
      // eslint-disable-next-line no-console
      console.log(`ladder soak ${cfg.name}: ${lines.join(' ')}`);
    }, 240_000);
  }

  it('the pool-only story layouts (Vent Maze, War Rig Convoy) are soaked too', () => {
    for (const arena of ['nakatomato', 'nostromop', 'volcano_lair', 'thunderdump'] as const) {
      const r = runBots(11, [3, 2], { arena, levels: 2 });
      expect(r.sim.over, arena).toBe(true);
      expect(r.worstXRange, arena).toBeGreaterThanOrEqual(25);
    }
  }, 240_000);
});
