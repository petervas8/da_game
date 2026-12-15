import { describe, expect, it } from 'vitest';
import { THEMES, TUNING } from '@/games/trigger-frenzy/data';
import type { Thing } from '@/games/trigger-frenzy/sim';
import { evOf, makeSim, stepN, toPlay } from './helpers';

function playFor(sim: ReturnType<typeof makeSim>, seconds: number, onTick?: () => void) {
  const evs = [];
  for (let i = 0; i < seconds * 60; i++) {
    evs.push(...stepN(sim, 1));
    onTick?.();
  }
  return evs;
}

describe('the director', () => {
  it('spawns nothing when switched off, but the bandit script still runs', () => {
    const sim = makeSim(1);
    toPlay(sim);
    sim.state.directorOn = false;
    const ev = playFor(sim, 12);
    expect(sim.state.things).toHaveLength(0);
    expect(evOf(ev, 'bandit_enter').length).toBeGreaterThanOrEqual(1);
  });

  it('puts bullseye rows, critters, refills, friendlies and drones on the stage over a level', () => {
    const sim = makeSim(2, { levels: 5 }, 5);
    toPlay(sim);
    // Jump to level 3 so every stream exists.
    const kinds = new Set<string>();
    const subs = new Set<string>();
    const sizes = new Set<number>();
    const ev = [];
    for (let l = 0; l < 3 && !sim.over; l++) {
      for (const b of sim.state.bandits) b.wait = Math.min(b.wait, 40 * 60);
      for (let i = 0; i < 55 * 60 && sim.state.phase !== 'clear'; i++) ev.push(...stepN(sim, 1));
      for (const e of ev) if (e.type === 'spawn') { kinds.add(e.kind); subs.add(`${e.kind}:${e.sub}`); }
      for (const r of sim.state.rows) sizes.add(r.size);
      if (sim.state.phase === 'clear') break;
    }
    for (const k of ['disc', 'critter', 'bucket', 'friendly', 'crate']) expect(kinds.has(k)).toBe(true);
    expect(subs.size).toBeGreaterThan(6);
  });

  it('never double-books a rail or a spot and never puts two rows on one rail', () => {
    const sim = makeSim(4, {}, 9);
    toPlay(sim);
    playFor(sim, 40, () => {
      const rails = sim.state.rows.filter((r) => !r.done).map((r) => r.rail);
      expect(new Set(rails).size).toBe(rails.length);
      const spots = sim.state.things.filter((t) => t.kind === 'critter' || t.kind === 'bucket' || t.kind === 'hose').map((t) => t.slot);
      expect(new Set(spots).size).toBe(spots.length);
    });
  });

  it('keeps every target inside the screen while it is hittable', () => {
    const sim = makeSim(3, {}, 4);
    toPlay(sim);
    playFor(sim, 40, () => {
      for (const t of sim.state.things) if (t.hittable) {
        expect(t.x).toBeGreaterThan(-60);
        expect(t.x).toBeLessThan(1020);
        expect(t.y).toBeGreaterThan(40);
        expect(t.y).toBeLessThan(500);
      }
    });
  });

  it('rows have 2-3 discs and the same lane scale for every disc in a row', () => {
    const sim = makeSim(2, {}, 3);
    toPlay(sim);
    const seen: Record<number, Thing[]> = {};
    playFor(sim, 40, () => { for (const t of sim.state.things) if (t.kind === 'disc') (seen[t.rowId] ??= []).push(t); });
    const rows = Object.values(seen);
    expect(rows.length).toBeGreaterThan(2);
    for (const r of rows) {
      const ids = new Set(r.map((t) => t.id));
      expect(ids.size).toBeGreaterThanOrEqual(2);
      expect(ids.size).toBeLessThanOrEqual(3);
      expect(new Set(r.map((t) => t.lane)).size).toBe(1);
      expect(new Set(r.map((t) => t.r)).size).toBe(1);
    }
  });

  it('friendlies often cross at the height of a target (a pass-near path)', () => {
    let near = 0;
    let total = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const sim = makeSim(1, { levels: 5 }, seed);
      toPlay(sim);
      const seenF = new Set<number>();
      playFor(sim, 40, () => {
        for (const f of sim.state.things) {
          if (f.kind !== 'friendly' || seenF.has(f.id)) continue;
          seenF.add(f.id);
          total++;
          if (sim.state.things.some((t) => (t.kind === 'disc' || t.kind === 'critter') && Math.abs(t.y - f.y) < 25)) near++;
        }
      });
    }
    expect(total).toBeGreaterThan(3);
    expect(near / total).toBeGreaterThan(0.3);
  });

  it('keeps near-lane friendlies out while a raccoon is at the counter', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const sim = makeSim(1, { levels: 5 }, seed);
      toPlay(sim);
      playFor(sim, 45, () => {
        const busy = sim.state.bandits.some((b) => b.stage === 'pop' && b.t === 1);
        if (!busy) return;
        // right at pop time no NEW near-lane friendly may have just appeared on top of it
        const fresh = sim.state.things.filter((t) => t.kind === 'friendly' && t.lane === 2 && t.age <= 1);
        expect(fresh).toHaveLength(0);
      });
    }
  });

  it('scales with the number of players: 4 players see clearly more targets than 1', () => {
    const avg = (players: number): number => {
      let sum = 0;
      let n = 0;
      for (let seed = 1; seed <= 3; seed++) {
        const sim = makeSim(players, { levels: 3 }, seed);
        toPlay(sim);
        playFor(sim, 30, () => {
          sum += sim.state.things.filter((t) => t.hittable && ['disc', 'gold', 'critter', 'drone'].includes(t.kind)).length;
          n++;
        });
      }
      return sum / n;
    };
    const one = avg(1);
    const four = avg(4);
    expect(four).toBeGreaterThan(one * 1.4);
    expect(four).toBeGreaterThan(4);
  });

  it('there is always a refill chance: crates and buckets show up regularly', () => {
    const sim = makeSim(2, {}, 8);
    toPlay(sim);
    const ev = playFor(sim, 40);
    const crates = evOf(ev, 'spawn').filter((e) => e.kind === 'crate').length;
    const buckets = evOf(ev, 'spawn').filter((e) => e.kind === 'bucket').length;
    expect(crates).toBeGreaterThanOrEqual(2);
    expect(buckets).toBeGreaterThanOrEqual(3);
  });

  it('crate sways below the crane and crosses the stage', () => {
    const sim = makeSim(1, {}, 2);
    toPlay(sim);
    let crate: Thing | undefined;
    playFor(sim, 30, () => { crate ??= sim.state.things.find((t) => t.kind === 'crate'); });
    expect(crate).toBeDefined();
    expect(Math.abs(crate!.y - THEMES.studio.crane.y)).toBeLessThanOrEqual(THEMES.studio.crane.sway + 8);
    expect(crate!.hittable).toBe(true);
  });

  it('theme layouts are used: desert rows only on desert rails', () => {
    const sim = makeSim(2, { theme: 'desert' }, 11);
    toPlay(sim);
    const rails = new Set(THEMES.desert.rails.map((r) => r.id));
    playFor(sim, 30, () => { for (const r of sim.state.rows) expect(rails.has(r.rail)).toBe(true); });
  });

  it('the level timer counts down only while playing', () => {
    const sim = makeSim(1);
    expect(sim.state.timeLeft).toBe(TUNING.flow.levelLimitTicks);
    toPlay(sim);
    stepN(sim, 120);
    expect(sim.state.timeLeft).toBe(TUNING.flow.levelLimitTicks - 120);
    expect(sim.state.levelTick).toBe(120);
  });
});
