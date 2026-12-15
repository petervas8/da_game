import { describe, expect, it } from 'vitest';
import { Rng } from '@/core/rng';
import { chaosBot } from '@/games/chaos-crew/sim/bot';
import { sdObstacle } from '@/games/chaos-crew/sim/geometry';
import { createChaosSim } from '@/games/chaos-crew/sim/sim';
import { frame, runBotMatch, TUNING } from './helpers';

const LONG = 600_000;

/** Plain stdout so the balance numbers show up in a passing run too. */
function say(line: string): void {
  process.stdout.write(`${line}\n`);
}

function avg(a: number[]): number {
  return a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0;
}

describe('soak: solo bots (levels 1-3)', () => {
  const report: Record<number, { total: number; normalLine: number; bonusLine: number; crashesPerLevel: number; failed: number }> = {};

  for (const lv of [1, 2, 3] as const) {
    it(`bot level ${lv}: every match ends, no NaN, nobody stuck`, () => {
      const totals: number[] = [];
      const normal: number[] = [];
      const bonus: number[] = [];
      let crashes = 0;
      let levels = 0;
      let failed = 0;
      for (let seed = 1; seed <= 6; seed++) {
        const r = runBotMatch([lv], seed, { levels: 3, difficulty: 'normal', arena: 'random' });
        expect(r.finished).toBe(true);
        expect(r.nanSeen).toBe(false);
        expect(r.stuckMax).toBeLessThan(10); // a leader never stands still: it always moves 2.5 px per tick
        if (r.sim.state.runFailed) failed++;
        else expect(r.levelsPlayed).toBe(3);
        r.lines.forEach((lvLine, i) => (i === 1 ? bonus : normal).push(lvLine[0])); // ladder levels 4, 5 (bonus), 6
        totals.push(r.totals[0]);
        crashes += r.crashes[0];
        levels += r.levelsPlayed;
      }
      report[lv] = { total: avg(totals), normalLine: avg(normal), bonusLine: avg(bonus), crashesPerLevel: crashes / levels, failed };
    }, LONG);
  }

  it('level 3 outscores level 1 clearly, and reports the numbers', () => {
    // Runs after the three above (same file, same order).
    for (const lv of [1, 2, 3]) {
      const r = report[lv];
      say(
        `[soak] solo bot L${lv}: total ${r.total.toFixed(0)}, avg line ${r.normalLine.toFixed(1)} (normal levels) / ${r.bonusLine.toFixed(1)} (bonus), crashes per level ${r.crashesPerLevel.toFixed(2)}, failed runs ${r.failed}/6`,
      );
    }
    expect(report[3].total).toBeGreaterThan(report[1].total * 1.25);
    expect(report[3].crashesPerLevel).toBeLessThan(report[1].crashesPerLevel);
    expect(report[2].total).toBeGreaterThan(report[1].total);
  });
});

describe('soak: several bots', () => {
  const mixes: (1 | 2 | 3)[][] = [[1, 3], [3, 3], [1, 2, 3], [2, 2, 2], [1, 2, 3, 3], [3, 3, 3, 3]];
  for (const mix of mixes) {
    it(`bots ${mix.join('/')}: all levels end, no NaN, no stuck leaders`, () => {
      const seeds = mix.length >= 4 ? [11, 12] : [11, 12, 13];
      const kinds: Record<string, number> = {};
      const lines: number[] = [];
      let crashes = 0;
      let levels = 0;
      const tot = mix.map(() => 0);
      for (const seed of seeds) {
        const r = runBotMatch(mix, seed, { levels: 3, difficulty: 'normal', arena: 'random' });
        expect(r.finished).toBe(true);
        expect(r.levelsPlayed).toBe(3);
        expect(r.nanSeen).toBe(false);
        expect(r.stuckMax).toBeLessThan(10);
        r.totals.forEach((v, i) => (tot[i] += v / seeds.length));
        r.crashes.forEach((c) => (crashes += c));
        levels += r.levelsPlayed * mix.length;
        for (const [k, v] of Object.entries(r.byKind)) kinds[k] = (kinds[k] ?? 0) + v;
        for (const lv of r.lines) lines.push(...lv);
      }
      say(
        `[soak] bots ${mix.join('/')}: avg totals ${tot.map((v) => v.toFixed(0)).join('/')}, avg line ${avg(lines).toFixed(1)}, crashes per bot-level ${(crashes / levels).toFixed(2)} ${JSON.stringify(kinds)}`,
      );
      // Every seat plays sensibly: nobody ends with nothing.
      for (const v of tot) expect(v).toBeGreaterThan(500);
    }, LONG);
  }

  it('skill shows in a mixed match: the level-3 bot beats the level-1 bot over several seeds', () => {
    let wins = 0;
    const seeds = [21, 22, 23, 24];
    for (const seed of seeds) {
      const r = runBotMatch([1, 3], seed, { levels: 3, difficulty: 'normal', arena: 'random' });
      if (r.totals[1] > r.totals[0]) wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(3);
  }, LONG);
});

describe('soak: the whole ladder (UPDATE_2: CPUs can play every level)', () => {
  it('every ladder level, solo and in a crowd: ends, no NaN, nobody stuck, nobody set down', () => {
    const rows: string[] = [];
    for (let n = 1; n <= 12; n++) {
      const runs = [
        runBotMatch([3], n, { levels: 1, startLevel: n, arena: 'ladder' }),
        runBotMatch([2], 100 + n, { levels: 1, startLevel: n, arena: 'ladder', difficulty: 'hard' }),
        runBotMatch([1, 2, 3, 3], 200 + n, { levels: 1, startLevel: n, arena: 'ladder' }),
      ];
      for (const r of runs) {
        expect(r.finished, `level ${n}`).toBe(true);
        expect(r.levelsPlayed).toBe(1);
        expect(r.nanSeen).toBe(false);
        expect(r.stuckMax, `level ${n}`).toBeLessThan(10);
        // One tick of running plus a bounce push-out; a safety-net set-down moves much further.
        expect(r.jumpMax, `level ${n}`).toBeLessThan(TUNING.baseSpeed * TUNING.hotSauceMult / 60 + 12);
        for (const c of r.catches) expect(c, `level ${n}: a bot caught nobody`).toBeGreaterThan(0);
      }
      const solo = runs[0];
      rows.push(`L${n} ${solo.sim.state.plan.arena}: solo L3 line ${solo.lines[0][0]} (quota ${solo.sim.state.plan.quota}${solo.sim.state.runFailed ? ' MISSED' : ''}), crowd lines ${runs[2].lines[0].join('/')}, kinds ${JSON.stringify(runs[2].byKind)}`);
    }
    for (const r of rows) say(`[ladder] ${r}`);
  }, LONG);
});

describe('soak: hostile and silly inputs', () => {
  it('random sticks, idle players and stuck-down players never break an invariant', () => {
    for (let seed = 1; seed <= 24; seed++) {
      const players = 1 + (seed % 4);
      const sim = createChaosSim({ players, settings: { levels: 3, difficulty: 'normal', arena: 'random' }, seed });
      const rng = new Rng(seed * 977);
      const holds = Array.from({ length: players }, () => ({ a: rng.range(0, 6.28), t: 0 }));
      let ticks = 0;
      while (!sim.over && ticks < 40000) {
        const inputs = holds.map((h, p) => {
          if (--h.t <= 0) {
            h.a = rng.range(0, Math.PI * 2);
            h.t = rng.intRange(3, 80);
          }
          if (p === 0 && seed % 3 === 0) return frame(); // an idle player
          if (p === 1 && seed % 5 === 0) return frame(-1, 0); // holds left forever
          return frame(Math.cos(h.a) * rng.range(0, 1), Math.sin(h.a) * rng.range(0, 1), rng.chance(0.3));
        });
        sim.step(inputs);
        ticks++;
        const s = sim.state;
        if (s.phase === 'play') {
          for (const l of s.leaders) {
            const f = s.field;
            if (!(Number.isFinite(l.x) && Number.isFinite(l.y) && Number.isFinite(l.heading))) throw new Error('NaN');
            if (l.x < f.x + TUNING.headR - 0.01 || l.x > f.x + f.w - TUNING.headR + 0.01 || l.y < f.y + TUNING.headR - 0.01 || l.y > f.y + f.h - TUNING.headR + 0.01)
              throw new Error(`seed ${seed}: leader left the field at tick ${ticks}`);
            for (const o of s.obstacles) {
              if (sdObstacle(o, l.x, l.y) < TUNING.headR - 0.01) throw new Error(`seed ${seed}: leader inside ${o.id} at tick ${ticks}`);
            }
            if (l.invulnTicks < 0 || l.invulnTicks > TUNING.invulnTicks) throw new Error('invuln out of range');
            for (const fo of l.followers) if (!Number.isFinite(fo.x) || !Number.isFinite(fo.y)) throw new Error('follower NaN');
          }
          if (s.dancers.length > 140) throw new Error(`seed ${seed}: dancer flood (${s.dancers.length})`);
          for (const d of s.dancers) if (!Number.isFinite(d.x) || !Number.isFinite(d.y)) throw new Error('dancer NaN');
        }
      }
      expect(sim.over).toBe(true);
      expect(sim.placements().length).toBe(players);
    }
  }, LONG);
});
