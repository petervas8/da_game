import { describe, expect, it } from 'vitest';
import { TUNING, THEME_IDS } from '@/games/trigger-frenzy/data';
import { triggerFrenzyDef } from '@/games/trigger-frenzy/def';
import { triggerBot } from '@/games/trigger-frenzy/sim';
import { evOf, idle, makeSim, quietPlay, runBots, stepN } from './helpers';

describe('def', () => {
  it('matches the game design', () => {
    const d = triggerFrenzyDef;
    expect(d.id).toBe('trigger-frenzy');
    expect([d.minPlayers, d.maxPlayers, d.kind, d.supportsBots]).toEqual([1, 4, 'versus', true]);
    expect([d.sceneKey, d.previewKey, d.musicKey]).toEqual(['TriggerFrenzy', 'preview_trigger_frenzy', 'trigger']);
    expect(d.tagline.split(' ').length).toBeLessThanOrEqual(5);
    expect(d.rules.length).toBeGreaterThanOrEqual(3);
    expect(d.rules.length).toBeLessThanOrEqual(5);
    const levels = d.settings.find((s) => s.id === 'levels')!;
    expect(levels.choices.map((c) => c.value)).toEqual([3, 5, 7]);
    const theme = d.settings.find((s) => s.id === 'theme')!;
    expect(theme.choices.map((c) => c.value)).toEqual(['level', 'studio', 'desert', 'city', 'nakatomato', 'doomas_manor', 'volcano_lair', 'thunderdump', 'random']);
    expect(d.settings.find((s) => s.id === 'difficulty')!.choices).toHaveLength(3);
    expect(theme.default).toBe('level');
    expect(d.ladder).toHaveLength(15);
    for (const s of d.settings) expect(s.choices.some((c) => c.value === s.default)).toBe(true);
  });
});

describe('level and match flow', () => {
  it('runs intro -> play, announcing level_start (with the first tick) and go', () => {
    const sim = makeSim(2);
    const first = sim.step([idle(), idle()]);
    expect(evOf(first, 'level_start')).toHaveLength(1);
    expect(sim.state.phase).toBe('intro');
    const ev = stepN(sim, TUNING.flow.introTicks);
    expect(evOf(ev, 'go')).toHaveLength(1);
    expect(sim.state.phase).toBe('play');
  });

  it('plays clear -> card -> next level, and the card can be skipped with Y after a short wait', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    for (const b of sim.state.bandits) { b.stage = 'done'; b.hittable = false; }
    sim.state.banditsChased = sim.state.banditsTotal;
    stepN(sim, 1);
    expect(sim.state.phase).toBe('clear');
    stepN(sim, TUNING.flow.clearTicks);
    expect(sim.state.phase).toBe('card');
    const pressY = (): ReturnType<typeof idle> => { const f = idle(); f.pressed.y = true; return f; };
    stepN(sim, 20, () => pressY());
    expect(sim.state.phase).toBe('card');
    stepN(sim, TUNING.flow.cardSkipAfter, () => pressY());
    expect(sim.state.phase).toBe('intro');
    expect(sim.state.levelIndex).toBe(1);
  });

  it('the card ends by itself', () => {
    const sim = makeSim(1);
    quietPlay(sim);
    for (const b of sim.state.bandits) { b.stage = 'done'; b.hittable = false; }
    sim.state.banditsChased = sim.state.banditsTotal;
    stepN(sim, 1 + TUNING.flow.clearTicks + TUNING.flow.cardTicks);
    expect(sim.state.levelIndex).toBe(1);
  });

  it('after the last level the match is over, match_end carries placements, and stepping is a no-op', () => {
    const sim = makeSim(2, { levels: 1 });
    const ev = runBots(sim, [2]);
    expect(sim.over).toBe(true);
    expect(sim.state.phase).toBe('over');
    const end = evOf(ev, 'match_end');
    expect(end).toHaveLength(1);
    expect(end[0].placements).toHaveLength(2);
    const t = sim.state.tick;
    expect(sim.step([idle(), idle()])).toEqual([]);
    expect(sim.state.tick).toBe(t);
    const pl = sim.placements();
    expect(pl).toHaveLength(2);
    expect(pl.every((p) => p.rank >= 1 && p.rank <= 2)).toBe(true);
  });

  it('plays exactly the number of levels in the setting', () => {
    for (const n of [3, 5]) {
      const sim = makeSim(1, { levels: n });
      const ev = runBots(sim, [3]);
      expect(evOf(ev, 'level_start')).toHaveLength(n);
      expect(evOf(ev, 'level_end')).toHaveLength(n);
      expect(sim.state.cards).toHaveLength(n);
    }
  });

  it('later levels bring more bandits and faster ones', () => {
    const counts: number[] = [];
    const evs = runBots(makeSim(1, { levels: 7 }), [3]);
    for (const e of evOf(evs, 'level_start')) counts.push(e.bandits);
    for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeGreaterThanOrEqual(counts[i - 1]);
    expect(counts[6]).toBeGreaterThan(counts[0]);
  });

  it('fixed themes stay fixed; Random never repeats the previous level theme', () => {
    const fixed = makeSim(1, { levels: 5, theme: 'desert' });
    const e1 = runBots(fixed, [3]);
    expect(evOf(e1, 'level_start').every((e) => e.theme === 'desert')).toBe(true);
    for (let seed = 1; seed <= 4; seed++) {
      const r = makeSim(1, { levels: 7, theme: 'random' }, seed);
      const themes = evOf(runBots(r, [3]), 'level_start').map((e) => e.theme);
      for (let i = 1; i < themes.length; i++) expect(themes[i]).not.toBe(themes[i - 1]);
      for (const t of themes) expect(THEME_IDS).toContain(t);
    }
  });

  it('players keep their running total and cards add up to the final score', () => {
    const sim = makeSim(2, { levels: 3 });
    runBots(sim, [2]);
    for (const p of sim.state.players) {
      const sum = sim.state.cards.reduce((a, c) => a + c[p.index].levelTotal, 0);
      expect(p.score).toBe(sum);
      expect(sim.state.cards[sim.state.cards.length - 1][p.index].runningTotal).toBe(sum);
    }
  });

  it('clamps the player count to 1..4 and unknown settings fall back to defaults', () => {
    const sim = makeSim(9, { levels: 'x' as unknown as number, difficulty: 'weird', theme: 'nowhere' });
    expect(sim.state.players).toHaveLength(4);
    expect(sim.state.levelCount).toBe(3);
    expect(sim.state.difficulty).toBe('normal');
    expect(THEME_IDS).toContain(sim.state.theme);
  });

  it('never reads characterId (no such field anywhere in the state)', () => {
    const sim = makeSim(2);
    expect(JSON.stringify(sim.state)).not.toMatch(/characterId/);
  });
});

describe('determinism', () => {
  it('the same seed and inputs give identical events and state; different seeds differ', () => {
    const run = (seed: number) => {
      const sim = makeSim(3, { levels: 3, theme: 'random' }, seed);
      const ev = runBots(sim, [1, 2, 3]);
      return { ev: JSON.stringify(ev), state: JSON.stringify(sim.state), placements: JSON.stringify(sim.placements()) };
    };
    const a = run(77);
    const b = run(77);
    expect(a.ev).toBe(b.ev);
    expect(a.state).toBe(b.state);
    expect(a.placements).toBe(b.placements);
    expect(run(78).ev).not.toBe(a.ev);
  });

  it('bots are pure readers: calling them does not change the state', () => {
    const sim = makeSim(2);
    quietPlay(sim);
    sim.state.directorOn = true;
    stepN(sim, 200);
    const before = JSON.stringify(sim.state);
    for (let i = 0; i < 3; i++) triggerBot(sim.state, i % 2, ((i % 3) + 1) as 1 | 2 | 3);
    expect(JSON.stringify(sim.state)).toBe(before);
  });
});
