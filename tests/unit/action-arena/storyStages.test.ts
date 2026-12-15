/**
 * The four story stages (UPDATE_2 section 2): Le Doomas Manor, Freighter Nostromop, The Incontinental
 * Hotel and Thunderdump Scrapyard. Each has its own layout, one moving-platform trick and one hazard.
 * Hazards warn first, hit what they should and miss what they should not, and end.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ARENAS } from '@/games/action-arena/data/arenas';
import { createArenaSim, type ArenaSim } from '@/games/action-arena/sim/arenaSim';
import { platformPos } from '@/games/action-arena/sim/stage';
import type { ArenaDef, ArenaEvent } from '@/games/action-arena/sim/types';
import { Pad, place, step } from './helpers';

const STORY = ['doomas_manor', 'nostromop', 'incontinental', 'thunderdump'] as const;

function make(arena: string, players = 2, seed = 5): { sim: ArenaSim; pads: Pad[] } {
  const sim = createArenaSim({
    players: Array.from({ length: players }, () => ({ kitId: 'default' })),
    seed, entranceTicks: 0, settings: { arena, items: 'off', hazards: true },
  });
  sim.state.hazard!.nextT = 1;
  return { sim, pads: Array.from({ length: players }, () => new Pad()) };
}

/** Stand fighter i on platform `id` at x (feet on its top). */
function standOn(sim: ArenaSim, i: number, id: string, x: number): void {
  const idx = sim.state.stage.platforms.findIndex((p) => p.id === id);
  const p = sim.state.stage.platforms[idx];
  place(sim, i, x, 1, p.y);
  sim.state.fighters[i].groundId = idx;
}

function run(sim: ArenaSim, pads: Pad[], ticks: number): ArenaEvent[] {
  const ev: ArenaEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    ev.push(...step(sim, pads));
  }
  return ev;
}

const hazardHits = (ev: ArenaEvent[]) => ev.filter((e): e is Extract<ArenaEvent, { type: 'hit' }> => e.type === 'hit' && e.attacker === -1);

describe.each(STORY)('story stage %s: layout', (id) => {
  const arena: ArenaDef = ARENAS[id];

  it('is its own stage with its own art keys (not a copy of another stage)', () => {
    expect(arena.envKey).toBe(id);
    const sprites = arena.platforms.map((p) => p.sprite ?? '');
    for (const s of sprites) expect(s.startsWith(`arena_${id}_`), `${arena.id} ${s}`).toBe(true);
    for (const other of Object.values(ARENAS)) {
      if (other.id === id) continue;
      const same = other.platforms.length === arena.platforms.length
        && other.platforms.every((p, i) => p.x === arena.platforms[i].x && p.y === arena.platforms[i].y && p.w === arena.platforms[i].w);
      expect(same, `${id} copies ${other.id}`).toBe(false);
    }
  });

  it('has a moving platform (its signature trick)', () => {
    expect(arena.platforms.some((p) => p.motion)).toBe(true);
  });

  it('spawns do not overlap each other and no spawn is under the hazard when it starts', () => {
    const xs = arena.spawns.map((s) => s.x).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1], 'spawn gap').toBeGreaterThanOrEqual(80);
    const hz = arena.hazard!;
    if (hz.kind === 'jet') for (const s of arena.spawns) for (const v of hz.vents) expect(Math.abs(s.x - v.x), 'spawn on a vent').toBeGreaterThan(hz.w / 2 + 25);
  });
});

/**
 * Reachability: every platform can be reached from the main floor by jumps. A hop is allowed when the
 * target is at most 170 px higher (one jump plus one air jump) and at most 120 px sideways away, with
 * moving platforms taken at both ends of their path.
 */
describe('reachability on every stage', () => {
  const ends = (p: ArenaDef['platforms'][number]) => {
    const per = p.motion ? p.motion.period : 1;
    const out = [];
    for (let t = 0; t <= per; t += Math.max(1, Math.floor(per / 16))) out.push(platformPos(p, t));
    return out.map((q) => ({ x: q.x, y: q.y, w: p.w, id: p.id }));
  };
  it.each(Object.keys(ARENAS))('%s: nothing is out of reach', (id) => {
    const arena = ARENAS[id];
    const all = arena.platforms.flatMap(ends);
    const reached = new Set<string>([arena.platforms[0].id]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const to of all) {
        if (reached.has(to.id)) continue;
        for (const from of all) {
          if (!reached.has(from.id)) continue;
          const gapX = Math.max(0, Math.max(from.x, to.x) - Math.min(from.x + from.w, to.x + to.w));
          const up = from.y - to.y;
          if (gapX <= 120 && up <= 170) { reached.add(to.id); grew = true; break; }
        }
      }
    }
    expect([...reached].sort()).toEqual(arena.platforms.map((p) => p.id).sort());
  });
});

describe('Le Doomas Manor: the goat', () => {
  it('warns, charges across the floor, hits a fighter on the hall floor, and leaves', () => {
    const { sim, pads } = make('doomas_manor');
    standOn(sim, 0, 'hall', 480);
    standOn(sim, 1, 'stairL1', 110);
    const ev = run(sim, pads, 700);
    const warn = ev.find((e) => e.type === 'hazardWarning');
    expect(warn).toBeDefined();
    const hits = hazardHits(ev);
    expect(hits.some((h) => h.victim === 0)).toBe(true);
    expect(ev.some((e) => e.type === 'hazardEnd')).toBe(true);
  });

  it('the goat runs under the stairs: a fighter on a stair is not hit', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const { sim, pads } = make('doomas_manor', 2, seed);
      standOn(sim, 0, 'stairL1', 110);
      standOn(sim, 1, 'stairR1', 820);
      const ev = run(sim, pads, 700);
      expect(ev.some((e) => e.type === 'hazardActive'), `seed ${seed}`).toBe(true);
      expect(hazardHits(ev), `seed ${seed}`).toEqual([]);
    }
  });

  it('the dumbwaiter lift rides up and carries a fighter with it', () => {
    const { sim, pads } = make('doomas_manor');
    sim.state.hazard = null;
    const idx = sim.state.stage.platforms.findIndex((p) => p.id === 'dumbwaiter');
    standOn(sim, 0, 'dumbwaiter', 480);
    const y0 = sim.state.fighters[0].y;
    step(sim, pads, 120);
    expect(sim.state.stage.platforms[idx].y).toBeLessThan(y0 - 30);
    expect(sim.state.fighters[0].y).toBeLessThan(y0 - 30);
    expect(sim.state.fighters[0].grounded).toBe(true);
  });
});

describe('Freighter Nostromop: steam jets and the loader cage', () => {
  it('a jet warns for at least 100 ticks, then hits the fighter standing over that vent, and ends', () => {
    const hz = ARENAS.nostromop.hazard!;
    const vents = hz.kind === 'jet' ? hz.vents : [];
    expect(vents).toHaveLength(3);
    const seen = new Set<number>();
    for (let seed = 1; seed <= 40 && seen.size < 3; seed++) {
      const { sim, pads } = make('nostromop', 3, seed);
      vents.forEach((v, i) => standOn(sim, i, 'deck', v.x));
      const ev = run(sim, pads, 420);
      const warn = ev.find((e): e is Extract<ArenaEvent, { type: 'hazardWarning' }> => e.type === 'hazardWarning')!;
      const act = ev.findIndex((e) => e.type === 'hazardActive');
      expect(warn, `seed ${seed}`).toBeDefined();
      expect(warn.ticks).toBeGreaterThanOrEqual(100);
      expect(act).toBeGreaterThan(-1);
      // the warning marks the vent that fires
      expect(warn.x).toBe(vents[warn.variant].x);
      seen.add(warn.variant);
      const victims = new Set(hazardHits(ev).map((h) => h.victim));
      expect(victims.has(warn.variant), `seed ${seed}: fighter over the vent is hit`).toBe(true);
      for (const v of victims) expect(v, `seed ${seed}: only that fighter`).toBe(warn.variant);
      expect(ev.some((e) => e.type === 'hazardEnd')).toBe(true);
    }
    expect(seen.size, 'every vent fires on some seed').toBe(3);
  });

  it('fighters on the shelf above a vent, or between vents, are not hit', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { sim, pads } = make('nostromop', 2, seed);
      standOn(sim, 0, 'shelfL', 200);
      standOn(sim, 1, 'deck', 325);
      const ev = run(sim, pads, 420);
      expect(ev.some((e) => e.type === 'hazardActive'), `seed ${seed}`).toBe(true);
      expect(hazardHits(ev), `seed ${seed}`).toEqual([]);
    }
  });

  it('the loader cage rides sideways and carries a fighter with it', () => {
    const { sim, pads } = make('nostromop');
    sim.state.hazard = null;
    standOn(sim, 0, 'loader', 310);
    const x0 = sim.state.fighters[0].x;
    step(sim, pads, 150);
    expect(sim.state.fighters[0].x).toBeGreaterThan(x0 + 40);
    expect(sim.state.fighters[0].grounded).toBe(true);
  });
});

describe('The Incontinental Hotel: gold coin shower and the winch chandeliers', () => {
  it('warns 90 ticks, then drops ten coins from the ceiling that all end', () => {
    const { sim, pads } = make('incontinental');
    standOn(sim, 0, 'lobby', 470);
    standOn(sim, 1, 'lobby', 520);
    const ev = run(sim, pads, 900);
    const warn = ev.findIndex((e) => e.type === 'hazardWarning');
    const act = ev.findIndex((e) => e.type === 'hazardActive');
    expect(warn).toBeGreaterThan(-1);
    expect(act).toBeGreaterThan(warn);
    const coins = ev.filter((e) => e.type === 'entitySpawn' && e.def === 'volley');
    expect(coins).toHaveLength(10);
    for (const c of coins) expect(c.type === 'entitySpawn' && c.y).toBeLessThanOrEqual(60);
    expect(ev.filter((e) => e.type === 'entityEnd' && e.sprite === 'arena_hazard_coin').length).toBe(10);
    expect(ev.some((e) => e.type === 'hazardEnd')).toBe(true);
  });

  it('the coins come down in a fan and can hit a fighter standing in it', () => {
    let hit = false;
    for (let seed = 1; seed <= 10 && !hit; seed++) {
      const { sim, pads } = make('incontinental', 2, seed);
      // the fan fills the floor between the corner and the middle on either side
      standOn(sim, 0, 'lobby', 200);
      standOn(sim, 1, 'lobby', 760);
      hit = hazardHits(run(sim, pads, 900)).length > 0;
    }
    expect(hit).toBe(true);
  });

  it('the two winch chandeliers move in opposite directions', () => {
    const { sim, pads } = make('incontinental');
    sim.state.hazard = null;
    const find = (id: string) => sim.state.stage.platforms.find((p) => p.id === id)!;
    const l0 = find('winchL').y;
    const r0 = find('winchR').y;
    step(sim, pads, 60);
    expect(find('winchL').y).toBeLessThan(l0);
    expect(find('winchR').y).toBeGreaterThan(r0);
  });
});

describe('Thunderdump Scrapyard: the concert truck and the trailer', () => {
  it('the truck warns 120 ticks, barrels along the deck, hits a floor fighter and not one on a ledge', () => {
    for (const seed of [1, 2, 3, 4]) {
      const { sim, pads } = make('thunderdump', 2, seed);
      standOn(sim, 0, 'rig', 480);
      standOn(sim, 1, 'ledgeL', 240);
      const ev = run(sim, pads, 700);
      const warn = ev.find((e): e is Extract<ArenaEvent, { type: 'hazardWarning' }> => e.type === 'hazardWarning')!;
      expect(warn.ticks, `seed ${seed}`).toBe(120);
      const victims = new Set(hazardHits(ev).map((h) => h.victim));
      expect(victims.has(0), `seed ${seed}`).toBe(true);
      expect(victims.has(1), `seed ${seed}`).toBe(false);
      expect(ev.some((e) => e.type === 'hazardEnd')).toBe(true);
    }
  });

  it('the trailer drives across the deck and carries a fighter with it', () => {
    const { sim, pads } = make('thunderdump');
    sim.state.hazard = null;
    standOn(sim, 0, 'trailer', 215);
    const x0 = sim.state.fighters[0].x;
    step(sim, pads, 200);
    expect(sim.state.fighters[0].x).toBeGreaterThan(x0 + 80);
    expect(sim.state.fighters[0].grounded).toBe(true);
  });
});

/** PNG width and height straight from the IHDR chunk. */
function pngSize(path: string): { w: number; h: number } {
  const b = readFileSync(path);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

describe('shipped platform art matches the collision boxes', () => {
  it.each(Object.keys(ARENAS))('%s: every shipped platform image is exactly as big as its platform', (id) => {
    for (const p of ARENAS[id].platforms) {
      const file = `public/assets/games/action-arena/${p.sprite}.png`;
      if (!p.sprite || !existsSync(file)) continue;
      expect(pngSize(file), `${id}/${p.id} ${p.sprite}`).toEqual({ w: p.w, h: p.h });
    }
  });

  it.each(STORY)('%s: every platform of the story stages has shipped art, and so do both backdrops', (id) => {
    for (const p of ARENAS[id].platforms) expect(existsSync(`public/assets/games/action-arena/${p.sprite}.png`), `${id}/${p.id}`).toBe(true);
    expect(existsSync(`public/assets/env/${id}/far.png`)).toBe(true);
    expect(existsSync(`public/assets/env/${id}/mid.png`)).toBe(true);
  });
});
