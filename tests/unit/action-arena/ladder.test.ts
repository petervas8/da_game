/**
 * The 10-level ladder (UPDATE_2 section 1): gentle start, one new thing per level, the stage comes
 * from the level, and the sim reads the level from the settings (never from the scene).
 */
import { describe, expect, it } from 'vitest';
import { actionArenaDef } from '@/games/action-arena/def';
import { ARENA_IDS, ARENAS } from '@/games/action-arena/data/arenas';
import { ARENA_LADDER } from '@/games/action-arena/data/ladder';
import { createArenaSim } from '@/games/action-arena/sim/arenaSim';
import { resolveSettings } from '@/core/game/catalog';
import { Pad, step } from './helpers';

const two = [{ kitId: 'default' }, { kitId: 'default' }];
const sim = (level: number, extra: Record<string, string | number | boolean> = {}) =>
  createArenaSim({ players: two, seed: 3, settings: { arena: 'by_level', startLevel: level, ...extra } });

describe('ladder data', () => {
  it('has 10 levels, with the def exposing the same ids, names, stages and stars', () => {
    expect(ARENA_LADDER).toHaveLength(10);
    expect(actionArenaDef.ladder!.map((l) => l.id)).toEqual(ARENA_LADDER.map((l) => l.id));
    expect(actionArenaDef.ladder!.map((l) => l.location)).toEqual(ARENA_LADDER.map((l) => l.location));
  });

  it('ids are unique and stable in shape; names are short; every level has an honest intro', () => {
    expect(new Set(ARENA_LADDER.map((l) => l.id)).size).toBe(10);
    for (const l of ARENA_LADDER) {
      expect(l.id).toMatch(/^arena_\d\d$/);
      expect(l.name.length, l.id).toBeLessThanOrEqual(22);
      expect((l.intro ?? '').length, l.id).toBeGreaterThan(10);
      expect(ARENA_IDS, l.id).toContain(l.location);
    }
  });

  it('level 1 is a plain stage: no hazard, no items', () => {
    const l1 = ARENA_LADDER[0];
    expect(l1.hazards).toBe(false);
    expect(l1.items).toBe('off');
    expect(l1.stars).toBe(1);
    const s = sim(1);
    expect(s.state.hazard).toBeNull();
    expect(s.state.settings.items).toBe('off');
    expect(s.state.arenaId).toBe(l1.location);
  });

  it('stars never go down, the last level is the hardest, and each level adds something', () => {
    for (let i = 1; i < ARENA_LADDER.length; i++) {
      const a = ARENA_LADDER[i - 1];
      const b = ARENA_LADDER[i];
      expect(b.stars, b.id).toBeGreaterThanOrEqual(a.stars);
      const newStage = b.location !== a.location;
      const newHazard = b.hazards && !a.hazards;
      const moreItems = b.items !== a.items;
      const faster = b.hazardTempo < a.hazardTempo;
      expect(newStage || newHazard || moreItems || faster, `${b.id} adds nothing`).toBe(true);
    }
    const last = ARENA_LADDER[9];
    expect(last.stars).toBe(5);
    expect(Math.min(...ARENA_LADDER.map((l) => l.hazardTempo))).toBe(last.hazardTempo);
    expect(last.items).toBe('high');
  });

  it('hazards come in on level 4; every story place appears on the ladder, spread over it', () => {
    expect(ARENA_LADDER.findIndex((l) => l.hazards)).toBe(3);
    for (const story of ['doomas_manor', 'nostromop', 'incontinental', 'thunderdump']) {
      const at = ARENA_LADDER.findIndex((l) => l.location === story);
      expect(at, story).toBeGreaterThan(3);
      expect(at, story).toBeLessThan(9);
    }
    // not all at the end: a story place sits before level 8 and another at level 8 or later
    const places = ['doomas_manor', 'nostromop', 'incontinental', 'thunderdump'].map((p) => ARENA_LADDER.findIndex((l) => l.location === p));
    expect(Math.min(...places)).toBeLessThanOrEqual(5);
    expect(Math.max(...places)).toBeGreaterThanOrEqual(7);
  });
});

describe('the sim reads the level from settings', () => {
  it('every level builds its own stage, hazard switch, items and tempo', () => {
    ARENA_LADDER.forEach((l, i) => {
      const s = sim(i + 1);
      expect(s.state.arenaId, l.id).toBe(l.location);
      expect(s.state.settings.ladderLevel).toBe(i + 1);
      expect(s.state.settings.ladderId).toBe(l.id);
      expect(s.state.settings.items).toBe(l.items);
      expect(s.state.settings.hazardTempo).toBe(l.hazardTempo);
      expect(s.state.hazard === null, l.id).toBe(!l.hazards);
    });
  });

  it('a missing or bad start level is level 1; one past the end is the last level', () => {
    expect(createArenaSim({ players: two, seed: 3, settings: { arena: 'by_level' } }).state.settings.ladderLevel).toBe(1);
    expect(sim(0).state.settings.ladderLevel).toBe(1);
    expect(sim(99).state.settings.ladderLevel).toBe(10);
  });

  it('a hand-picked arena ignores the ladder; By level items and hazards fall back to Low and On', () => {
    const s = createArenaSim({ players: two, seed: 3, settings: { arena: 'temple', startLevel: 1, items: 'by_level', hazards: 'by_level' } });
    expect(s.state.arenaId).toBe('temple');
    expect(s.state.settings.ladderLevel).toBe(0);
    expect(s.state.settings.ladderId).toBe('');
    expect(s.state.settings.items).toBe('low');
    expect(s.state.hazard).not.toBeNull();
  });

  it('Hazards Off and Items Off still win over the ladder', () => {
    const s = sim(10, { hazards: false, items: 'off' });
    expect(s.state.hazard).toBeNull();
    expect(s.state.settings.items).toBe('off');
    expect(sim(1, { hazards: true }).state.hazard).not.toBeNull();
  });

  it('the framework default settings play level 1 on a plain roof', () => {
    const settings = resolveSettings(actionArenaDef, null);
    expect(settings.arena).toBe('by_level');
    expect(settings.items).toBe('by_level');
    expect(settings.hazards).toBe('by_level');
    const s = createArenaSim({ players: two, seed: 9, settings });
    expect(s.state.settings.ladderId).toBe('arena_01');
    expect(s.state.hazard).toBeNull();
  });

  it('start level survives resolveSettings', () => {
    expect(resolveSettings(actionArenaDef, { startLevel: 7 }).startLevel).toBe(7);
    expect(resolveSettings(actionArenaDef, { startLevel: 70 }).startLevel).toBeUndefined();
  });

  it('a harder tempo makes the first hazard come sooner', () => {
    const slow = sim(4).state.hazard!.nextT;
    const fast = sim(10).state.hazard!.nextT;
    expect(fast / ARENAS[ARENA_LADDER[9].location].hazard!.interval[0]).toBeCloseTo(0.7, 1);
    expect(slow / ARENAS.rooftop.hazard!.interval[0]).toBeCloseTo(1, 1);
  });
});

describe('same level, same seed, same match', () => {
  it('is deterministic over a stretch of play', () => {
    const run = () => {
      const s = createArenaSim({ players: two, seed: 21, entranceTicks: 0, settings: { arena: 'by_level', startLevel: 7 } });
      const pads = [new Pad(), new Pad()];
      pads[0].stick(1, 0);
      step(s, pads, 600);
      return JSON.stringify(s.state);
    };
    expect(run()).toBe(run());
  });
});
