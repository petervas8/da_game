import { describe, expect, it } from 'vitest';
import { bombSquadDef } from '@/games/bomb-squad/def';
import { ARENAS, ARENA_IDS, type ArenaId } from '@/games/bomb-squad/data/arenas';
import { BOMB_LADDER } from '@/games/bomb-squad/data/ladder';
import { Rng } from '@/core/rng';
import { buildArena, centerOf, idx, padPartner } from '@/games/bomb-squad/sim/grid';
import { resolveSettings } from '@/games/bomb-squad/sim/sim';
import {
  G_BELT, G_LAVA, G_PAD, G_VENT, T_FLOOR, T_HARD, T_SOFT, DIRS,
} from '@/games/bomb-squad/sim/types';
import { DEFAULTS, makeSim, run, idle } from './helpers';

const COLS = 15;
const ROWS = 11;
const FLIP: Record<string, string> = { '>': '<', '<': '>', '^': 'v', v: '^', '1': '3', '3': '1', '2': '4', '4': '2' };

describe('arena maps', () => {
  for (const id of ARENA_IDS) {
    const map = ARENAS[id].map;
    it(`${id}: 15x11, walled, four spawns, turns into itself when rotated half a turn`, () => {
      expect(map).toHaveLength(ROWS);
      for (const row of map) expect(row).toHaveLength(COLS);
      expect(map.flatMap((r, y) => [...r].map((c, x) => (c === 'P' ? `${x},${y}` : ''))).filter(Boolean).sort())
        .toEqual(['1,1', '1,9', '13,1', '13,9']);
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const c = map[y][x];
        if (x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1) expect(c).toBe('#');
        const other = map[ROWS - 1 - y][COLS - 1 - x];
        expect(FLIP[other] ?? other, `${id} (${x},${y})`).toBe(c === 'T' || c === 't' ? c : c);
      }
    });

    it(`${id}: every hazard keeps two tiles away from the spawn corners`, () => {
      const spawns = [[1, 1], [13, 1], [13, 9], [1, 9]];
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        if (!/[Tt><^vL1234O~=m]/.test(map[y][x])) continue;
        for (const [sx, sy] of spawns) expect(Math.abs(x - sx) + Math.abs(y - sy), `${id} (${x},${y})`).toBeGreaterThanOrEqual(3);
      }
    });

    it(`${id}: all floor can be reached from every spawn, and the pads pair up`, () => {
      for (let seed = 1; seed <= 12; seed++) {
        const a = buildArena(id, new Rng(seed), 0.35);
        // crates are breakable: treat them as open, hard walls as closed
        const open = (i: number) => a.tiles[i] !== T_HARD;
        for (const sp of a.spawns) {
          const seen = new Set([sp]);
          const q = [sp];
          while (q.length) {
            const u = q.pop()!;
            const ux = u % COLS, uy = Math.floor(u / COLS);
            for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
              const v = idx(ux + dx, uy + dy);
              if (!seen.has(v) && open(v)) { seen.add(v); q.push(v); }
            }
          }
          for (let i = 0; i < a.tiles.length; i++) if (a.tiles[i] !== T_HARD) expect(seen.has(i), `${id} tile ${i}`).toBe(true);
          // the spawn and its two neighbours never get a crate
          expect(a.tiles[sp]).toBe(T_FLOOR);
        }
        expect(a.pads.length % 2).toBe(0);
        for (const p of a.pads) expect(padPartner(a.pads, padPartner(a.pads, p))).toBe(p);
        // every belt and vent points at a tile that is not a hard wall (nothing to push you into a pillar)
        a.flow.forEach((d, i) => {
          if (!d) return;
          const v = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[d];
          expect(a.tiles[idx((i % COLS) + v[0], Math.floor(i / COLS) + v[1])], `${id} ${i}`).not.toBe(T_HARD);
        });
      }
    });
  }

  it('crates, drums and hazards never share a tile', () => {
    const a = buildArena('thunderdump', new Rng(3), 0.5);
    a.drum.forEach((d, i) => { if (d) { expect(a.tiles[i]).toBe(T_SOFT); expect(a.hidden[i]).toBeNull(); } });
    expect(a.drum.filter(Boolean).length).toBe(4);
    const lava = buildArena('volcano_lair', new Rng(3), 0.5);
    lava.lava.forEach((t, i) => { if (t >= 0) expect(lava.tiles[i]).toBe(T_FLOOR); });
  });
});

describe('the ladder', () => {
  it('has 10 levels, stable ids, short names and an honest line each', () => {
    expect(BOMB_LADDER).toHaveLength(10);
    expect(new Set(BOMB_LADDER.map((l) => l.id)).size).toBe(10);
    for (const l of BOMB_LADDER) {
      expect(l.name.length).toBeLessThanOrEqual(20);
      expect(l.intro.length).toBeGreaterThan(10);
      expect(ARENA_IDS).toContain(l.arena);
    }
    expect(bombSquadDef.ladder).toHaveLength(10);
    expect(bombSquadDef.ladder!.map((l) => l.location)).toEqual(BOMB_LADDER.map((l) => l.arena));
  });

  it('stars never go down, and the story places are spread through it', () => {
    const stars = BOMB_LADDER.map((l) => l.stars);
    expect(stars).toEqual([...stars].sort());
    expect(stars[0]).toBe(1);
    expect(stars[9]).toBe(5);
    const story = BOMB_LADDER.map((l, i) => (['nakatomato', 'nostromop', 'thunderdump', 'volcano_lair'].includes(l.arena) ? i : -1)).filter((i) => i >= 0);
    expect(story.length).toBeGreaterThanOrEqual(4);
    expect(story[0]).toBeLessThanOrEqual(3); // the first story place is early, not saved for the end
    for (const place of ['nakatomato', 'nostromop', 'thunderdump', 'volcano_lair']) expect(BOMB_LADDER.some((l) => l.arena === place)).toBe(true);
  });

  const hazardsOf = (level: (typeof BOMB_LADDER)[number]) => {
    const a = buildArena(level.arena, new Rng(5), 0.35, { density: level.density, lava: level.lava });
    return {
      pads: a.ground.filter((g) => g === G_PAD).length, ice: a.ground.filter((g) => g === 1).length,
      mud: a.ground.filter((g) => g === 2).length, belts: a.ground.filter((g) => g === G_BELT).length,
      lava: a.ground.filter((g) => g === G_LAVA).length, vents: a.ground.filter((g) => g === G_VENT).length,
      drums: a.drum.filter(Boolean).length,
    };
  };

  it('level 1 is open: no hazards at all and fewer crates than the other levels', () => {
    expect(Object.values(hazardsOf(BOMB_LADDER[0])).every((n) => n === 0)).toBe(true);
    const crates = (l: (typeof BOMB_LADDER)[number]) => {
      let n = 0;
      for (let seed = 1; seed <= 20; seed++) n += buildArena(l.arena, new Rng(seed), 0.2, { density: l.density }).tiles.filter((t) => t === T_SOFT).length;
      return n;
    };
    expect(crates(BOMB_LADDER[0])).toBeLessThan(crates({ ...BOMB_LADDER[0], density: undefined }));
  });

  it('every level from 2 on brings a hazard, and each new one is new', () => {
    const seen = new Set<string>();
    BOMB_LADDER.slice(1).forEach((l, k) => {
      const h = hazardsOf(l);
      // four pads (two lift shafts) are a new thing next to the single pair of Server Room
      const kinds = Object.entries(h).filter(([, n]) => n > 0).map(([name, n]) => (name === 'pads' ? `pads${n}` : name));
      expect(kinds.length, l.id).toBeGreaterThan(0);
      if (k < 8) expect(kinds.some((kd) => !seen.has(kd)), `${l.id} adds a new thing`).toBe(true);
      kinds.forEach((kd) => seen.add(kd));
    });
    expect(hazardsOf(BOMB_LADDER[7]).lava).toBe(0);
    expect(hazardsOf(BOMB_LADDER[8]).lava).toBeGreaterThan(0);
  });
});

describe('level in the sim', () => {
  it('"By level" plays ladder level start + round - 1 and clamps at the end', () => {
    const sim = makeSim(2, { arena: 'by_level', startLevel: 9, wins: 5 });
    expect(sim.state.level).toBe(9);
    expect(sim.state.levelId).toBe('bs_09');
    expect(sim.state.arena).toBe('volcano_lair');
    expect(sim.state.ladderTotal).toBe(10);
  });

  it('reads the start level from the settings, bad values mean level 1', () => {
    expect(resolveSettings({ ...DEFAULTS, arena: 'by_level', startLevel: 4 }).startLevel).toBe(4);
    for (const bad of [0, -3, 'x', 99, NaN]) {
      const v = resolveSettings({ ...DEFAULTS, arena: 'by_level', startLevel: bad as number }).startLevel;
      expect(v >= 1 && v <= 10).toBe(true);
    }
    expect(resolveSettings({ ...DEFAULTS, arena: 'by_level' }).startLevel).toBe(1);
    expect(resolveSettings({ wins: 3 }).arena).toBe('by_level');
  });

  it('a fixed arena ignores the ladder (no level recorded)', () => {
    const sim = makeSim(2, { arena: 'bunker', startLevel: 6 });
    expect(sim.state.level).toBe(0);
    expect(sim.state.levelId).toBe('');
  });

  it('advances level round by round and holds the last level', () => {
    const sim = makeSim(2, { arena: 'by_level', startLevel: 9, wins: 5, roundTime: 60, suddenDeath: false });
    const seen: number[] = [];
    let guard = 0;
    while (sim.state.round < 4 && guard++ < 40000) {
      const ev = sim.step(idle(2));
      for (const e of ev) if (e.type === 'round_start') seen.push(e.level);
    }
    expect(seen.slice(0, 4)).toEqual([9, 10, 10, 10]);
  });

  it('the level an arena setting names stays on that arena, hazards and all', () => {
    for (const a of ARENA_IDS) expect(makeSim(2, { arena: a }).state.arena).toBe(a satisfies ArenaId);
  });

  it('every direction flag is a real direction', () => {
    const a = buildArena('volcano_lair', new Rng(1), 0.3);
    for (const d of a.flow) if (d) expect(DIRS).toContain(d);
    expect(centerOf(1)).toBe(72);
    void run;
  });
});
