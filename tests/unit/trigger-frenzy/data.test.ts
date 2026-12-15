import { describe, expect, it } from 'vitest';
import { GAME_H, GAME_W } from '@/core/contracts';
import { triggerFrenzyDef } from '@/games/trigger-frenzy/def';
import {
  LADDER, LANES, THEMES, THEME_IDS, TUNING, WAVES, buildWave, validateAll, validateLadder, validateTables, validateTheme, validateWave,
  type ThemeDef, type WaveDef,
} from '@/games/trigger-frenzy/data';

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

describe('wave tables', () => {
  it('ship 15 levels for each of the 7 themes and the validator finds nothing', () => {
    expect(THEME_IDS).toHaveLength(7);
    for (const id of THEME_IDS) expect(WAVES[id]).toHaveLength(15);
    expect(validateAll()).toEqual([]);
  });

  it('each level adds raccoons (never fewer) and the first and last differ clearly', () => {
    for (const id of THEME_IDS) {
      const counts = WAVES[id].map((w) => w.bandits.length);
      for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeGreaterThanOrEqual(counts[i - 1]);
      expect(counts[0]).toBe(0);
      expect(counts[14]).toBeGreaterThanOrEqual(7);
      expect(WAVES[id][14].bandits[0].sneakSpeed).toBeGreaterThan(WAVES[id][2].bandits[0].sneakSpeed);
    }
  });

  it('later levels use more flippers, more friendlies and faster spawning', () => {
    for (const id of THEME_IDS) {
      const row = (i: number) => WAVES[id][i].streams.find((s) => s.kind === 'row')!;
      const fr = (i: number) => WAVES[id][i].streams.find((s) => s.kind === 'friendly')?.max ?? 0;
      expect(row(14).flipChance!).toBeGreaterThan(row(0).flipChance!);
      expect(fr(14)).toBeGreaterThan(fr(1));
      expect(row(14).everyS[0]).toBeLessThan(row(0).everyS[0]);
    }
  });

  it('level 1 is targets only: no raccoons, no crew, no drones, no gold, no flippers; level 2 adds only the crew', () => {
    for (const id of THEME_IDS) {
      const kinds = (i: number) => WAVES[id][i].streams.map((s) => s.kind);
      expect(WAVES[id][0].bandits).toHaveLength(0);
      expect(kinds(0)).not.toContain('friendly');
      expect(kinds(0)).not.toContain('drone');
      expect(kinds(0)).not.toContain('gold');
      expect(WAVES[id][0].streams.find((s) => s.kind === 'row')!.flipChance).toBe(0);
      expect(WAVES[id][0].goal).toBeGreaterThan(0);
      expect(kinds(1)).toContain('friendly');
      expect(WAVES[id][1].bandits).toHaveLength(0);
      expect(WAVES[id][2].bandits).toHaveLength(1);
      expect(WAVES[id][2].goal).toBe(0);
    }
  });

  it('themes differ in layout and mix, not in the number of levels or bandits', () => {
    const lists = THEME_IDS.map((t) => THEMES[t]);
    expect(new Set(lists.map((t) => t.rails.length)).size).toBeGreaterThan(1);
    expect(new Set(lists.map((t) => JSON.stringify(t.counterSlots))).size).toBe(lists.length);
    for (let i = 0; i < 15; i++) {
      for (const id of THEME_IDS) expect(WAVES[id][i].bandits.length).toBe(WAVES.studio[i].bandits.length);
    }
  });

  it('the convoy map is the only one with drifting critters', () => {
    expect(THEME_IDS.filter((t) => THEMES[t].drift)).toEqual(['thunderdump']);
  });

  it('the safety timer is 50 s for targets-only levels, 75 s otherwise, and leaves room after the last bandit', () => {
    for (const id of THEME_IDS) for (const w of WAVES[id]) {
      expect(w.limitS).toBe(w.goal > 0 ? 50 : 75);
      if (w.bandits.length > 0) expect(w.limitS).toBeGreaterThan(w.bandits[w.bandits.length - 1].atS + 15);
    }
  });
});

describe('the ladder', () => {
  it('has 15 levels with stable unique ids, rising stars and real places', () => {
    expect(LADDER).toHaveLength(15);
    expect(new Set(LADDER.map((l) => l.id)).size).toBe(15);
    expect(triggerFrenzyDef.ladder).toBe(LADDER);
    for (const l of LADDER) {
      expect(THEME_IDS as readonly string[]).toContain(l.location);
      expect(l.name.length).toBeLessThanOrEqual(16);
      expect(l.intro?.length ?? 0).toBeGreaterThan(5);
    }
    expect(LADDER[0].stars).toBe(1);
    expect(LADDER[14].stars).toBe(5);
    expect(validateLadder()).toEqual([]);
  });

  it('visits every story map before the end and is not all at the end', () => {
    const first = (id: string) => LADDER.findIndex((l) => l.location === id);
    for (const id of ['nakatomato', 'doomas_manor', 'volcano_lair', 'thunderdump']) {
      expect(first(id)).toBeGreaterThanOrEqual(0);
      expect(first(id)).toBeLessThan(11);
    }
  });
});

describe('scaling for difficulty and player count', () => {
  it('hard is faster, shorter and meaner than easy', () => {
    const e = buildWave('studio', 8, 'easy', 2);
    const h = buildWave('studio', 8, 'hard', 2);
    expect(h.speedMul).toBeGreaterThan(e.speedMul);
    expect(h.showMul).toBeLessThan(e.showMul);
    expect(h.bandits[0].sneakSpeed).toBeGreaterThan(e.bandits[0].sneakSpeed);
    expect(h.bandits[0].grabS).toBeLessThan(e.bandits[0].grabS);
    const f = (w: WaveDef) => w.streams.find((s) => s.kind === 'friendly')!.max;
    expect(f(h)).toBeGreaterThan(f(e));
    expect(h.bandits.length).toBeGreaterThan(e.bandits.length);
  });

  it('normal difficulty with 1-2 players changes nothing in the bandit script', () => {
    const base = WAVES.city[7];
    const w = buildWave('city', 7, 'normal', 2);
    expect(w.bandits.map((b) => b.atS)).toEqual(base.bandits.map((b) => b.atS));
    expect(w.speedMul).toBe(1);
  });

  it('more players mean more targets: faster spawn and higher caps, plus one more bandit from 3 players', () => {
    const one = buildWave('studio', 7, 'normal', 1);
    const four = buildWave('studio', 7, 'normal', 4);
    const k = (w: WaveDef, kind: string) => w.streams.find((s) => s.kind === kind)!;
    expect(k(four, 'row').everyS[0]).toBeLessThan(k(one, 'row').everyS[0]);
    expect(k(four, 'row').max).toBeGreaterThan(k(one, 'row').max);
    expect(k(four, 'critter').max).toBeGreaterThan(k(one, 'critter').max);
    expect(four.bandits.length).toBe(one.bandits.length + 1);
    expect(buildWave('studio', 7, 'normal', 2).bandits.length).toBe(one.bandits.length);
  });

  it('never changes the shared tables and every scaled wave still validates', () => {
    const before = JSON.stringify(WAVES);
    for (const d of ['easy', 'normal', 'hard'] as const) for (const n of [1, 2, 3, 4]) for (const t of THEME_IDS) for (let l = 0; l < 15; l++) {
      expect(validateWave(buildWave(t, l, d, n))).toEqual([]);
    }
    expect(JSON.stringify(WAVES)).toBe(before);
  });

  it('asking for a level past the table repeats the last one', () => {
    expect(buildWave('studio', 99, 'normal', 1).level).toBe(15);
  });
});

describe('layouts: nothing unreachable, nothing in the HUD corners, nothing overlapping', () => {
  it('every target position is on the screen and below/above the HUD zone', () => {
    for (const id of THEME_IDS) {
      const t = THEMES[id];
      const pts = [...t.rails.flatMap((r) => [[r.x0, r.y], [r.x1, r.y]]), ...t.spots.map((s) => [s.x, s.y]), ...t.counterSlots.map((c) => [c.x, c.y])];
      for (const [x, y] of pts) {
        expect(x).toBeGreaterThanOrEqual(30);
        expect(x).toBeLessThanOrEqual(GAME_W - 30);
        expect(y).toBeGreaterThanOrEqual(60);
        expect(y).toBeLessThanOrEqual(GAME_H - 50);
      }
    }
  });

  it('each lane has a rail and a critter spot, and each theme has 4+ rails (room for 4 players)', () => {
    for (const id of THEME_IDS) {
      const t = THEMES[id];
      expect(t.rails.length).toBeGreaterThanOrEqual(4);
      for (const lane of [0, 1, 2]) {
        expect(t.rails.some((r) => r.lane === lane)).toBe(true);
        expect(t.spots.some((s) => s.lane === lane && s.use === 'critter')).toBe(true);
      }
    }
  });

  it('lanes get bigger toward the viewer', () => {
    expect(LANES.map((l) => l.scale)).toEqual([0.5, 0.75, 1]);
    expect(TUNING.radius.disc[0]).toBeLessThan(TUNING.radius.disc[1]);
    expect(TUNING.radius.disc[1]).toBeLessThan(TUNING.radius.disc[2]);
    expect(TUNING.points.disc[0]).toBeGreaterThan(TUNING.points.disc[2]);
  });
});

describe('the validator catches bad data', () => {
  it('rejects a wave without bandits, a bad slot, a missing stream and an over-long timer', () => {
    const w = clone(WAVES.studio[2]);
    w.bandits = [];
    expect(validateWave(w).join()).toMatch(/bandit or a target goal/);
    const w2 = clone(WAVES.studio[2]);
    w2.bandits[0].slot = 99;
    expect(validateWave(w2).join()).toMatch(/slot 99/);
    const w3 = clone(WAVES.studio[2]);
    w3.streams = w3.streams.filter((s) => s.kind !== 'crate');
    expect(validateWave(w3).join()).toMatch(/missing crate/);
    const w4 = clone(WAVES.studio[2]);
    w4.limitS = 90;
    expect(validateWave(w4).join()).toMatch(/30\.\.75 s/);
  });

  it('rejects unordered bandits, bad ranges, unknown subs and a grab time that cannot be reacted to', () => {
    const w = clone(WAVES.studio[5]);
    w.bandits[1].atS = 0;
    w.bandits[0].grabS = 1;
    const text = validateWave(w).join();
    expect(text).toMatch(/sorted/);
    expect(text).toMatch(/grabS/);
    const w2 = clone(WAVES.studio[2]);
    w2.streams[0].everyS = [5, 2];
    w2.streams[1].subs = ['unicorn'];
    w2.streams[0].flipChance = 1.5;
    const t2 = validateWave(w2).join();
    expect(t2).toMatch(/everyS/);
    expect(t2).toMatch(/unknown sub unicorn/);
    expect(t2).toMatch(/chance/);
  });

  it('rejects layouts with overlapping spots, off-screen rails, rails too short and slots too close', () => {
    const t: ThemeDef = clone(THEMES.studio);
    t.spots.push({ id: 'dup', use: 'critter', lane: 1, x: t.spots.find((s) => s.lane === 1 && s.use === 'critter')!.x + 4, y: t.spots.find((s) => s.lane === 1 && s.use === 'critter')!.y });
    t.rails[0].x1 = 990;
    t.rails[1].x1 = t.rails[1].x0 + 100;
    t.counterSlots[1].x = t.counterSlots[0].x + 20;
    const text = validateTheme(t).join();
    expect(text).toMatch(/overlap/);
    expect(text).toMatch(/x range/);
    expect(text).toMatch(/too short/);
    expect(text).toMatch(/too close/);
  });

  it('rejects tables that get easier', () => {
    const saved = WAVES.studio[6].bandits;
    // validateTables reads the live tables; emulate a regression on a copy via a Proxy-free swap.
    (WAVES.studio as WaveDef[])[6] = { ...WAVES.studio[6], bandits: WAVES.studio[6].bandits.slice(0, 1) };
    try {
      expect(validateTables().join()).toMatch(/fewer bandits/);
    } finally {
      (WAVES.studio as WaveDef[])[6] = { ...WAVES.studio[6], bandits: saved };
    }
    expect(validateTables()).toEqual([]);
  });
});
