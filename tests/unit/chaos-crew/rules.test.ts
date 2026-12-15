import { neutralInput } from '@/core/contracts';
import { describe, expect, it } from 'vitest';
import { LEVELS, levelNumbers, populationTarget } from '@/games/chaos-crew/data/levels';
import { analyseRuns, buildCard, cardRows, tailRun } from '@/games/chaos-crew/sim/scoring';
import { heartsView, livePoints } from '@/games/chaos-crew/sim/view';
import type { Follower, GuestTrait, GuestType } from '@/games/chaos-crew/sim/types';
import { chaosCrewDef } from '@/games/chaos-crew/def';
import { eventsOf, frame, giveFollowers, makeSim, neutrals, placeLeader, runToPlay, scenario, stepN, TUNING } from './helpers';
import { createChaosSim } from '@/games/chaos-crew/sim/sim';

const line = (types: GuestType[], traits: GuestTrait[] = []): Follower[] =>
  types.map((type, i) => ({ type, trait: traits[i] ?? 'normal', x: 0, y: 0, angle: 0, joinAge: 255, fromX: 0, fromY: 0 }));

/** Presses A (after the minimum wait) until the phase changes. */
function skip(sim: ReturnType<typeof makeSim>) {
  const from = sim.state.phase;
  const n = sim.state.playerCount;
  const ev = [];
  for (let i = 0; i < 2000 && sim.state.phase === from; i++) ev.push(...sim.step(Array.from({ length: n }, () => frame(0, 0, true))));
  return ev;
}

/** Ends the current level at once with the given line for player 0 (and runs to the score card). */
function endLevel(sim: ReturnType<typeof makeSim>, followers?: Follower[]) {
  if (sim.state.phase === 'intro') runToPlay(sim);
  if (followers) sim.state.leaders[0].followers = followers;
  sim.state.ticksLeft = 1;
  const ev = [];
  for (let i = 0; i < 400 && sim.state.phase !== 'card'; i++) ev.push(...sim.step(neutrals(sim.state.playerCount)));
  return ev;
}

describe('hearts and time', () => {
  it('30 hearts at level 1 = 60 s of play; one heart goes every 2 s; the clock waits for play to start', () => {
    const sim = makeSim(1, { levels: 1, arena: 'wedding_hall', startLevel: 1 });
    const s = sim.state;
    expect(s.phase).toBe('intro');
    expect(s.heartsTotal).toBe(30);
    let intro = 0;
    while (s.phase === 'intro') {
      sim.step(neutrals(1));
      intro++;
    }
    expect(intro).toBe(TUNING.introTicks);
    expect(s.ticksLeft).toBe(3600);
    expect(s.heartsLeft).toBe(30);
    const lost: number[] = [];
    let playTicks = 0;
    while (s.phase === 'play') {
      const ev = sim.step([chaosBotless()]);
      playTicks++;
      for (const e of eventsOf(ev, 'heart_lost')) lost.push(playTicks);
    }
    expect(playTicks).toBe(3600);
    expect(lost.length).toBe(30);
    expect(lost[0]).toBe(120);
    expect(lost[29]).toBe(3600);
    expect(lost.every((t, i) => t === (i + 1) * 120)).toBe(true);
    expect(s.phase).toBe('timeup');
  });

  it('hearts grow on later ladder levels and bonus rounds are shorter', () => {
    const normal = LEVELS.filter((r) => !r.bonus).map((r) => r.hearts);
    expect(normal[0]).toBe(30);
    expect(Math.max(...normal)).toBeGreaterThan(normal[0]);
    for (const r of LEVELS.filter((q) => q.bonus)) expect(r.hearts).toBeLessThan(30);
    expect(levelNumbers(LEVELS[0], 1, 'easy').hearts).toBe(34);
    expect(levelNumbers(LEVELS[0], 1, 'hard').hearts).toBe(26);
    for (const r of LEVELS) expect(levelNumbers(r, 1, 'easy').hearts).toBeLessThanOrEqual(44);
  });

  it('heartsView reports whole hearts and how full the draining one is', () => {
    const sim = makeSim(1, { levels: 1, startLevel: 1 });
    runToPlay(sim);
    expect(heartsView(sim.state)).toMatchObject({ full: 30, total: 30, partial: 1 });
    stepN(sim, 60, neutrals(1));
    expect(heartsView(sim.state).partial).toBeCloseTo(0.5, 1);
  });

  it('the level-intro state shows the VIP and holds the clock', () => {
    const sim = makeSim(1, { levels: 3, startLevel: 1 });
    const ev = sim.step(neutrals(1));
    // The first step hands out the level-1 intro event.
    const intro = eventsOf(ev, 'level_intro')[0];
    expect(intro).toMatchObject({ level: 1, levelCount: 3, bonus: false, hearts: 30, quota: 3 });
    expect(intro.vip).toBe(sim.state.plan.vip);
    expect(sim.state.phase).toBe('intro');
  });
});

function chaosBotless() {
  return neutralInput();
}

describe('scoring', () => {
  it('counts every row of the card', () => {
    const types: GuestType[] = ['waiter', 'waiter', 'waiter', 'dog', 'dog', 'granny', 'granny', 'granny', 'dj'];
    const traits: GuestTrait[] = ['normal', 'normal', 'normal', 'speedy', 'dancing', 'normal', 'normal', 'speedy', 'normal'];
    const { rows, bestRun, total } = cardRows(line(types, traits), 'waiter');
    expect(rows.map((r) => [r.id, r.count, r.points])).toEqual([
      ['dancers', 9, 225],
      ['speedy', 2, 200],
      ['dancing', 1, 25],
      ['vip', 3, 75],
      ['runs', 6, 150], // waiter x3 and granny x3; the dog pair is too short
    ]);
    expect(bestRun).toBe(3);
    expect(total).toBe(675);
  });

  it('runs need 3 or more of the same type in a row', () => {
    expect(analyseRuns(line(['dog', 'dog', 'waiter', 'dog', 'dog'])).dancersInRuns).toBe(0);
    expect(analyseRuns(line(['dog', 'dog', 'dog', 'dog'])).dancersInRuns).toBe(4);
    expect(analyseRuns(line(['dog', 'dog', 'dog', 'dj', 'dj', 'dj', 'dj'])).dancersInRuns).toBe(7);
    expect(analyseRuns([]).bestRun).toBe(0);
  });

  it('tailRun measures the run at the end of the line', () => {
    expect(tailRun(line([]))).toBe(0);
    expect(tailRun(line(['dj', 'dog', 'dog']))).toBe(2);
    expect(tailRun(line(['dog', 'dog', 'dog', 'dog']))).toBe(4);
  });

  it('a card carries level total and running total, and a quota verdict', () => {
    const c = buildCard(0, 2, line(['dj', 'dog']), 'dj', 5, 1000);
    expect(c.levelTotal).toBe(2 * 25 + 25);
    expect(c.runningTotal).toBe(1075);
    expect(c.failed).toBe(true);
    expect(buildCard(0, 2, line(['dj', 'dog']), 'dj', 2, 0).failed).toBe(false);
    expect(buildCard(0, 2, line(['dj', 'dog']), 'dj', 0, 0).failed).toBe(false);
  });

  it('the sim builds the card at time-up for every player and adds up the running total over levels', () => {
    const sim = makeSim(2, { levels: 3, arena: 'wedding_hall' });
    runToPlay(sim);
    sim.state.plan.vip = 'waiter';
    sim.state.leaders[0].followers = line(['waiter', 'waiter', 'waiter', 'dog']);
    sim.state.leaders[1].followers = line(['dj']);
    const ev = endLevel(sim);
    expect(eventsOf(ev, 'time_up').length).toBe(1);
    const cards = sim.state.cards;
    expect(cards.map((c) => c.levelTotal)).toEqual([4 * 25 + 3 * 25 + 3 * 25, 25]);
    expect(sim.state.totals).toEqual([cards[0].levelTotal, 25]);
    const le = eventsOf(ev, 'level_end')[0];
    expect(le.cards).toEqual(cards);
    // Level 2, a second card: totals accumulate.
    skip(sim);
    skip(sim);
    runToPlay(sim);
    const before = [...sim.state.totals];
    endLevel(sim, line(['dj', 'dj']));
    expect(sim.state.cards[0].runningTotal).toBe(before[0] + sim.state.cards[0].levelTotal);
  });

  it('livePoints shows the running total plus what the line is worth now', () => {
    const sim = makeSim(1, { levels: 3 });
    runToPlay(sim);
    sim.state.plan.vip = 'dj';
    sim.state.leaders[0].followers = line(['dj']);
    expect(livePoints(sim.state, 0)).toBe(25 + 25);
  });
});

describe('quota (solo)', () => {
  it('ladder level 2 asks for 4; reaching it announces once and passes', () => {
    const sim = scenario(1, { levels: 3, arena: 'wedding_hall', startLevel: 2 });
    expect(sim.state.plan.quota).toBe(4);
    const l = sim.state.leaders[0];
    placeLeader(l, 700, 262, 0);
    giveFollowers(l, 3);
    const d = { x: 716, y: 262 };
    sim.state.dancers.push({
      id: 1, type: 'dog', trait: 'normal', x: d.x, y: d.y, heading: 0, speed: 0, mode: 'wander', life: 1e6, dazed: 0, vx: 0, vy: 0, tx: 0, ty: 0,
      steerTimer: 1e6, wantHeading: 0, anim: 0, stuckTicks: 0, stuckCount: 0, anchorX: 0, anchorY: 0, frozen: false, groove: 0,
    });
    const ev = stepN(sim, 4, [frame()]);
    expect(eventsOf(ev, 'quota_reached')).toMatchObject([{ player: 0, quota: 4, lineLength: 4 }]);
    const end = endLevel(sim);
    expect(eventsOf(end, 'level_end')[0].runFailed).toBe(false);
    expect(sim.state.cards[0].failed).toBe(false);
  });

  it('missing the quota at time-out ends the run after the card', () => {
    const sim = makeSim(1, { levels: 5, arena: 'wedding_hall' });
    runToPlay(sim);
    const ev = endLevel(sim, line(['dog', 'dog', 'dog'])); // quota is 5 on ladder level 4
    expect(sim.state.cards[0].failed).toBe(true);
    expect(sim.state.runFailed).toBe(true);
    expect(eventsOf(ev, 'level_end')[0].runFailed).toBe(true);
    const next = skip(sim);
    expect(eventsOf(next, 'match_end')).toMatchObject([{ runFailed: true }]);
    expect(sim.over).toBe(true);
    expect(sim.placements()).toHaveLength(1);
    expect(sim.placements()[0]).toMatchObject({ playerIndex: 0, rank: 1 });
  });

  it('quotas rise on later levels, scale with difficulty and vanish with more than one player', () => {
    const quotas = LEVELS.filter((r) => !r.bonus).map((r) => r.quota);
    for (let i = 1; i < quotas.length; i++) expect(quotas[i]).toBeGreaterThanOrEqual(quotas[i - 1]);
    expect(quotas[quotas.length - 1]).toBeGreaterThan(quotas[0]);
    expect(levelNumbers(LEVELS[1], 1, 'easy').quota).toBe(3);
    expect(levelNumbers(LEVELS[1], 1, 'hard').quota).toBe(5);
    expect(levelNumbers(LEVELS[1], 2, 'normal').quota).toBe(0);
    expect(levelNumbers(LEVELS.find((r) => r.bonus)!, 1, 'normal').quota).toBe(0);
  });

  it('two players: no quota, nobody can fail', () => {
    const sim = makeSim(2, { levels: 3, arena: 'wedding_hall' });
    runToPlay(sim);
    expect(sim.state.plan.quota).toBe(0);
    endLevel(sim);
    expect(sim.state.runFailed).toBe(false);
    expect(sim.state.cards.every((c) => !c.failed)).toBe(true);
  });
});

describe('bonus round', () => {
  it('a bonus level floods the floor with the VIP type, with no quota and a shorter clock', () => {
    // Ladder levels 4 then 5 (VIP Flood).
    const sim = makeSim(1, { levels: 5, arena: 'wedding_hall' }, 3);
    endLevel(sim, line(['dog', 'dog', 'dog', 'dog', 'dog'])); // passes the quota
    skip(sim);
    skip(sim);
    expect(sim.state.level).toBe(2);
    expect(sim.state.plan.ladderId).toBe('cc_05');
    expect(sim.state.plan.bonus).toBe(true);
    expect(sim.state.plan.quota).toBe(0);
    expect(sim.state.plan.hearts).toBe(24);
    const vip = sim.state.plan.vip;
    const dancers = sim.state.dancers;
    expect(dancers.length).toBeGreaterThan(populationTarget(1, false, 'normal') * 1.5);
    expect(dancers.filter((d) => d.type === vip).length / dancers.length).toBeGreaterThan(0.7);
    // An empty line cannot fail a bonus round.
    runToPlay(sim);
    endLevel(sim, []);
    expect(sim.state.runFailed).toBe(false);
  });
});

describe('match flow', () => {
  it('intro -> play -> time up -> card -> intermission -> next level -> ... -> over', () => {
    const sim = makeSim(2, { levels: 3, arena: 'random' }, 5);
    const phases: string[] = [];
    const evTypes: string[] = [];
    let last = '';
    for (let guard = 0; guard < 4000 && !sim.over; guard++) {
      if (sim.state.phase !== last) {
        last = sim.state.phase;
        phases.push(`${sim.state.level}:${last}`);
      }
      if (sim.state.phase === 'play') sim.state.ticksLeft = Math.min(sim.state.ticksLeft, 5);
      const press = sim.state.phase === 'card' || sim.state.phase === 'intermission';
      for (const e of sim.step([frame(0, 0, press), frame(0, 0, press)])) evTypes.push(e.type);
    }
    expect(sim.over).toBe(true);
    phases.push(`${sim.state.level}:${sim.state.phase}`);
    expect(phases).toEqual([
      '1:intro', '1:play', '1:timeup', '1:card', '1:intermission',
      '2:intro', '2:play', '2:timeup', '2:card', '2:intermission',
      '3:intro', '3:play', '3:timeup', '3:card', '3:over',
    ]);
    expect(evTypes.filter((t) => t === 'level_intro').length).toBe(3);
    expect(evTypes.filter((t) => t === 'level_end').length).toBe(3);
    expect(evTypes.filter((t) => t === 'intermission').length).toBe(2);
    expect(evTypes.filter((t) => t === 'match_end').length).toBe(1);
    expect(sim.state.history.length).toBe(3);
  });

  it('the card waits for everybody, or times out', () => {
    const sim = makeSim(2, { levels: 3 });
    runToPlay(sim);
    endLevel(sim);
    stepN(sim, TUNING.cardMinTicks + 30, [frame(0, 0, true), frame()]); // only P1 pressed
    expect(sim.state.phase).toBe('card');
    stepN(sim, 5, [frame(0, 0, true), frame(0, 0, true)]);
    expect(sim.state.phase).toBe('intermission');
    const sim2 = makeSim(1, { levels: 3 });
    runToPlay(sim2);
    endLevel(sim2, line(['dj', 'dj', 'dj', 'dj', 'dj', 'dj'])); // above the solo quota
    stepN(sim2, TUNING.cardMaxTicks + 2, neutrals(1));
    expect(sim2.state.phase).toBe('intermission');
  });

  it('placements are ranked by total; ties share a rank; slot indices are honoured', () => {
    const sim = createChaosSim({ players: 3, settings: { levels: 1 }, seed: 1, slotIndices: [2, 0, 3] });
    sim.state.totals = [300, 300, 100];
    const p = sim.placements();
    expect(p.map((x) => [x.playerIndex, x.rank, x.score])).toEqual([[2, 1, 300], [0, 1, 300], [3, 3, 100]]);
    sim.state.totals = [10, 400, 400];
    expect(sim.placements().map((x) => x.rank)).toEqual([1, 1, 3]);
  });

  it('the arena setting picks fixed or rotating arenas, never the same twice in a row when random', () => {
    const fixed = makeSim(1, { levels: 5, arena: 'rooftop_party' });
    expect(fixed.state.arenaOrder).toEqual(Array(5).fill('rooftop_party'));
    for (let seed = 1; seed < 30; seed++) {
      const r = makeSim(1, { levels: 5, arena: 'random' }, seed).state.arenaOrder;
      for (let i = 1; i < r.length; i++) expect(r[i]).not.toBe(r[i - 1]);
      expect(new Set(r.slice(0, 3)).size).toBe(3);
    }
  });

  it('the VIP differs from the previous level and is announced before play', () => {
    const sim = makeSim(1, { levels: 5 }, 7);
    const vips: string[] = [sim.state.plan.vip];
    for (let i = 1; i < 5; i++) {
      endLevel(sim, line(['dog', 'dog', 'dog', 'dog', 'dog', 'dog', 'dog', 'dog', 'dog']));
      skip(sim);
      skip(sim);
      vips.push(sim.state.plan.vip);
      expect(sim.state.phase).toBe('intro');
    }
    for (let i = 1; i < vips.length; i++) expect(vips[i]).not.toBe(vips[i - 1]);
  });

  it('the def advertises 1-4 players, bots and the three settings', () => {
    expect(chaosCrewDef).toMatchObject({ id: 'chaos-crew', minPlayers: 1, maxPlayers: 4, kind: 'versus', sceneKey: 'ChaosCrew', previewKey: 'preview_chaos_crew', musicKey: 'chaos', supportsBots: true });
    expect(chaosCrewDef.settings.map((s) => s.id)).toEqual(['levels', 'difficulty', 'arena']);
    expect(chaosCrewDef.settings[0].choices.map((c) => c.value)).toEqual([1, 3, 5]);
    expect(chaosCrewDef.settings[2].choices.map((c) => c.value)).toContain('random');
    // UPDATE_2: "By level" comes first and is the default.
    expect(chaosCrewDef.settings[2].choices[0].value).toBe('ladder');
    expect(chaosCrewDef.settings[2].default).toBe('ladder');
    expect(chaosCrewDef.ladder?.length).toBe(12);
    for (const s of chaosCrewDef.settings) expect(s.choices.some((c) => c.value === s.default)).toBe(true);
    expect(chaosCrewDef.rules.length).toBeGreaterThanOrEqual(3);
    expect(chaosCrewDef.rules.length).toBeLessThanOrEqual(5);
  });
});
