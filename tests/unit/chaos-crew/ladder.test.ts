import { describe, expect, it } from 'vitest';
import { ARENAS } from '@/games/chaos-crew/data/arenas';
import { DANCES } from '@/games/chaos-crew/data/guests';
import { CHAOS_LADDER, LEVELS, populationTarget } from '@/games/chaos-crew/data/levels';
import { validateLadder } from '@/games/chaos-crew/data/validate';
import { createChaosSim } from '@/games/chaos-crew/sim/sim';
import { GUEST_TYPES } from '@/games/chaos-crew/data/guests';
import { chaosCrewDef } from '@/games/chaos-crew/def';
import { eventsOf, neutrals, runToPlay, stepN } from './helpers';

const sim = (settings: Record<string, number | string>, players = 1, seed = 1) =>
  createChaosSim({ players, settings: { levels: 1, difficulty: 'normal', arena: 'ladder', ...settings }, seed });

describe('ladder data (UPDATE_2 section 1)', () => {
  it('has 12 levels and passes the ladder validator', () => {
    expect(LEVELS.length).toBe(12);
    expect(CHAOS_LADDER.length).toBe(12);
    expect(validateLadder()).toEqual([]);
  });

  it('level 1 is gentle: an empty hall, no power-ups, no special guests, no enemies', () => {
    const r = LEVELS[0];
    expect(ARENAS[r.arena].obstacles).toEqual([]);
    expect(ARENAS[r.arena].mechanic).toBeUndefined();
    expect([r.powerups, r.specials, r.bonus, r.bouncers]).toEqual([false, false, false, 0]);
  });

  it('only one new thing per level, and the last level is the hardest', () => {
    const things = (i: number) => {
      const r = LEVELS[i];
      const a = ARENAS[r.arena];
      return {
        props: a.obstacles.length > 0,
        moving: a.obstacles.some((o) => o.move),
        mechanic: a.mechanic?.kind ?? 'none',
        powerups: r.powerups,
        specials: r.specials,
        bonus: r.bonus,
        bouncers: r.bouncers,
      };
    };
    const seen = new Set<string>();
    const key = (k: string, v: unknown) => `${k}:${String(v)}`;
    for (let i = 0; i < LEVELS.length; i++) {
      const t = things(i);
      const fresh = Object.entries(t).filter(([k, v]) => v !== false && v !== 0 && v !== 'none' && !seen.has(key(k, v)));
      for (const [k, v] of Object.entries(t)) seen.add(key(k, v));
      // Level 3 adds power-ups together with the speedy / dancing guests they help catch.
      expect(fresh.length, `level ${i + 1}: ${JSON.stringify(fresh)}`).toBeLessThanOrEqual(i === 2 ? 2 : 1);
    }
    const last = LEVELS[LEVELS.length - 1];
    expect(last.stars).toBe(5);
    expect(last.bouncers).toBe(Math.max(...LEVELS.map((r) => r.bouncers)));
    expect(last.quota).toBe(Math.max(...LEVELS.map((r) => r.quota)));
  });

  it('every level sets its map; story maps sit in the middle of the ladder, not at the end', () => {
    for (const r of LEVELS) expect(ARENAS[r.arena]).toBeDefined();
    for (const story of ['doomas_manor', 'nakatomato', 'incontinental', 'volcano_lair'] as const) {
      const first = LEVELS.findIndex((r) => r.arena === story);
      expect(first, story).toBeGreaterThan(0);
      expect(first, story).toBeLessThan(LEVELS.length - 2);
    }
    // the ladder location is the map's look (theme), for the shared level picker
    LEVELS.forEach((r, i) => expect(CHAOS_LADDER[i].location).toBe(ARENAS[r.arena].theme));
  });

  it('ids are stable and unique (saved progress refers to them)', () => {
    expect(LEVELS.map((r) => r.id)).toEqual(Array.from({ length: 12 }, (_, i) => `cc_${String(i + 1).padStart(2, '0')}`));
  });

  it('every guest type has its own dance', () => {
    const looks = GUEST_TYPES.map((g) => JSON.stringify({ ...DANCES[g], name: undefined }));
    expect(new Set(looks).size).toBe(GUEST_TYPES.length);
    expect(new Set(GUEST_TYPES.map((g) => DANCES[g].name)).size).toBe(GUEST_TYPES.length);
  });

  it('more free guests than in update 2, but fewer than the floor shrank by (UPDATE_3 mini sprites)', () => {
    // Update 2 had 8 + 3 per player and 20 + 5 per player. Mini sprites are 2/3 the size (2.25x the
    // room), the leader is a bit slower: between 1.3x and 2x the guests.
    for (let p = 1; p <= 4; p++) {
      const normal = populationTarget(p, false, 'normal');
      const bonus = populationTarget(p, true, 'normal');
      expect(normal).toBeGreaterThan(1.3 * (8 + 3 * p));
      expect(normal).toBeLessThan(2 * (8 + 3 * p));
      expect(bonus).toBeGreaterThan(1.3 * (20 + 5 * p));
      expect(bonus).toBeLessThan(2 * (20 + 5 * p));
    }
  });
});

describe('the sim reads the level from config', () => {
  it('no start level means ladder level 1', () => {
    const m = sim({});
    m.step(neutrals(1));
    expect(m.state.plan.ladderLevel).toBe(1);
    expect(m.state.plan.ladderId).toBe('cc_01');
    expect(m.state.plan.arena).toBe('wedding_open');
  });

  it('starts at the given level with its map and rules', () => {
    for (let n = 1; n <= LEVELS.length; n++) {
      const m = sim({ startLevel: n });
      runToPlay(m);
      const row = LEVELS[n - 1];
      expect(m.state.plan.ladderLevel).toBe(n);
      expect(m.state.plan.ladderId).toBe(row.id);
      expect(m.state.plan.arena).toBe(row.arena);
      expect(m.state.plan.bonus).toBe(row.bonus);
      expect(m.state.bouncers.length).toBe(row.bouncers);
    }
  });

  it('plays "levels" in a row from the start level and stops at the end of the ladder', () => {
    const m = sim({ startLevel: 9, levels: 5 });
    expect(m.options.levels).toBe(4);
    expect(m.state.ladderOrder).toEqual([9, 10, 11, 12]);
    expect(m.state.arenaOrder).toEqual(LEVELS.slice(8).map((r) => r.arena));
  });

  it('a bad start level falls back to 1, a big one clamps to the last level', () => {
    expect(sim({ startLevel: 'nope' }).options.startLevel).toBe(1);
    expect(sim({ startLevel: 0 }).options.startLevel).toBe(1);
    expect(sim({ startLevel: 99 }).options.startLevel).toBe(12);
  });

  it('a pinned arena keeps the level rules but swaps the map', () => {
    const m = sim({ startLevel: 10, arena: 'rooftop_party' });
    runToPlay(m);
    expect(m.state.plan.arena).toBe('rooftop_party');
    expect(m.state.plan.ladderId).toBe('cc_10');
    expect(m.state.bouncers.length).toBe(1);
  });

  it('level 1 spawns no power-ups and no special guests in a whole level', () => {
    const m = sim({ startLevel: 1 }, 2, 5);
    const ev = stepN(m, 60 * 70, neutrals(2));
    expect(eventsOf(ev, 'powerup_spawn').length).toBe(0);
    expect(m.state.dancers.every((d) => d.trait === 'normal')).toBe(true);
    expect(eventsOf(ev, 'catch').every((e) => e.trait === 'normal')).toBe(true);
  });

  it('the def exposes the ladder and puts "By level" first', () => {
    expect(chaosCrewDef.ladder).toBe(CHAOS_LADDER);
    const arena = chaosCrewDef.settings.find((s) => s.id === 'arena')!;
    expect(arena.choices[0].value).toBe('ladder');
    expect(arena.default).toBe('ladder');
  });
});
