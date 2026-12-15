import { expect, test, type Page } from '@playwright/test';
import type { ChaosState } from '../../src/games/chaos-crew/sim/types';

const KEY = 'ChaosCrew';

async function shot(page: Page, name: string): Promise<void> {
  await page.locator('canvas').screenshot({ path: `test-results/screens/chaos-crew_${name}.png` });
}

async function start(page: Page, solo: boolean, levels: number, arena = 'random', extra: Record<string, number> = {}): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => {
    if (m.location().url.endsWith('/favicon.ico') && m.text().includes('404')) return;
    if (m.type() === 'error' || /Texture .* has no frame/.test(m.text())) errors.push(m.text());
  });
  // Other agents edit files during a run. Keep Vite hot reload out of the test.
  await page.routeWebSocket(/\/\?token=/, () => {});
  await page.goto('/?fast=1&mute=1&seed=1&dev=1');
  await page.waitForFunction(() => (window as any).__AA__?.scene() === 'DevLauncher');
  await page.evaluate(({ solo, levels, arena, extra }) => {
    const aa = (window as any).__AA__;
    if (solo) {
      (window as any).__pad = aa.input.addVirtualDevice('virt0');
      aa.session.join('virt0');
    } else {
      for (const level of [3, 2, 1, 2]) aa.session.addBot(level);
    }
    aa.flow.launch('chaos-crew', { levels, difficulty: 'normal', arena, ...extra });
  }, { solo, levels, arena, extra });
  await page.waitForFunction(key => (window as any).__AA__.game.scene.getScene(key)?.phase === 'playing', KEY);
  return errors;
}

type Moment = 'calm' | 'play' | 'line' | 'crash' | 'peak' | 'timeup' | 'card' | 'skip' | 'final' | 'dark' | 'busy';

/** Step the real MatchScene loop to a moment, then hold the frame for the screenshot. */
async function advance(page: Page, moment: Moment, drive = true) {
  return page.evaluate(({ key, moment, drive }) => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    const s: ChaosState = sc.sim.state;
    const pad = (window as any).__pad;
    const total = () => s.leaders.reduce((n, l) => n + l.followers.length, 0);
    const reached = () => {
      switch (moment) {
        case 'calm': return s.phase === 'intro' && s.phaseTick >= 40;
        case 'play': return s.phase === 'play' && s.playTick >= 5;
        case 'line': return s.phase === 'play' && s.leaders.some(l => l.followers.length >= 4);
        case 'crash': return s.phase === 'play' && s.leaders.some(l => l.invulnTicks > 0 && l.stats.crashes > 0 && l.invulnTicks >= 70);
        case 'peak': return s.phase === 'play' && total() >= 14 && s.pickups.length > 0;
        case 'timeup': return s.phase === 'timeup' && s.phaseTick >= 30;
        case 'card': return s.phase === 'card' && s.phaseTick >= (pad ? 150 : 85);
        case 'skip': return s.phase === 'intro' || s.phase === 'intermission';
        case 'final': return s.phase === 'over';
        case 'dark': return s.phase === 'play' && s.light === 0 && s.playTick % 60 === 50;
        // a lively moment for a review shot: lines on the floor, nobody blinking
        case 'busy': return s.phase === 'play' && s.playTick > 900 && total() >= 10 && s.leaders.every(l => l.invulnTicks === 0);
      }
    };
    sc.sys.sceneUpdate = sc.update;
    for (let i = 0; i < 40000 && !reached() && sc.phase === 'playing'; i++) {
      if (pad && drive) {
        const f = sc.botInput(0, 3);
        pad.setMove(f.moveX, f.moveY);
        pad.setButton('a', moment === 'skip' || s.phase === 'card' ? true : false);
      }
      sc.sys.step(performance.now(), 1000 / 60);
    }
    sc.sys.sceneUpdate = () => {};
    if (!reached()) throw Error(`Missed ${moment} at level ${s.level}, ${s.phase}, tick ${s.tick}`);
    return { level: s.level, tick: s.tick, totals: s.totals.slice(), phase: s.phase };
  }, { key: KEY, moment, drive });
}

async function resume(page: Page): Promise<void> {
  await page.evaluate(key => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    sc.sys.sceneUpdate = sc.update;
  }, KEY);
}

async function finish(page: Page, count: number) {
  await advance(page, 'final');
  await resume(page);
  await page.waitForFunction(key => {
    const aa = (window as any).__AA__;
    return aa.flow.step === 'results' && aa.scene() !== key && aa.scene() !== '';
  }, KEY);
  const result = await page.evaluate(() => (window as any).__AA__.flow.lastResult);
  expect(result.gameId).toBe('chaos-crew');
  expect(result.aborted).toBeFalsy();
  expect(result.placements).toHaveLength(count);
  expect(result.placements[0].score).toBeGreaterThan(0);
}

test('four CPU seats play a full match to results and rematch', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await start(page, false, 3);
  await advance(page, 'calm');
  await shot(page, 'intro_4p');
  await advance(page, 'line');
  await shot(page, 'calm_4p');
  await advance(page, 'crash');
  await shot(page, 'crash_4p');
  await advance(page, 'peak');
  await shot(page, 'peak_4p');

  // Ten seconds of normal play with no fast-forward. SwiftShader is software rendering.
  await resume(page);
  const perf = await page.evaluate(async () => {
    const frame = () => new Promise<number>(resolve => requestAnimationFrame(resolve));
    const intervals: number[] = [];
    const t0 = await frame();
    let last = t0;
    while (last - t0 < 10000) {
      const now = await frame();
      intervals.push(now - last);
      last = now;
    }
    intervals.sort((a, b) => a - b);
    const n = intervals.length;
    return { frames: n, mean: (last - t0) / n, p95: intervals[Math.floor(n * 0.95)], max: intervals[n - 1] };
  });
  console.log('[chaos-crew] Four players, ms per frame (SwiftShader software render)', perf);
  expect(perf.frames).toBeGreaterThan(0);

  await advance(page, 'timeup');
  await shot(page, 'timeup');
  await advance(page, 'card');
  await shot(page, 'score_card_4p');
  await finish(page, 4);
  await page.evaluate(() => (window as any).__AA__.flow.rematch());
  await page.waitForFunction(key => {
    const aa = (window as any).__AA__;
    const sc = aa.game.scene.getScene(key);
    return aa.scene() === key && sc.phase === 'playing' && sc.sim.state.level === 1;
  }, KEY);
  expect(errors).toEqual([]);
});

test('one virtual pad steers, catches guests, skips a card and finishes solo', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await start(page, true, 3, 'rooftop_party');
  await advance(page, 'calm', false);
  await shot(page, 'intro_solo');
  await advance(page, 'play', false);
  const moved = await page.evaluate(key => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    const pad = (window as any).__pad;
    const l = sc.sim.state.leaders[0];
    sc.sys.sceneUpdate = sc.update;
    const step = (n: number) => { for (let i = 0; i < n; i++) sc.sys.step(performance.now(), 1000 / 60); };
    pad.setMove(1, 0);
    step(6);
    const h1 = l.heading;
    pad.setMove(0, 1);
    step(30);
    const h2 = l.heading;
    pad.reset();
    sc.sys.sceneUpdate = () => {};
    return { h1, h2 };
  }, KEY);
  // A real pad input changed the heading: the stick sets the heading.
  expect(Math.abs(moved.h2 - moved.h1)).toBeGreaterThan(0.3);
  await advance(page, 'line');
  await shot(page, 'solo_play');
  await advance(page, 'timeup');
  const card = await advance(page, 'card');
  expect(card.phase).toBe('card');
  await shot(page, 'solo_card');
  const next = await advance(page, 'skip');
  expect(next.level >= card.level).toBe(true);
  await page.evaluate(() => (window as any).__pad.reset());
  await shot(page, 'solo_after_card');
  await page.evaluate(() => (window as any).__pad.reset());
  await finish(page, 1);
  expect(errors).toEqual([]);
});

test('heroes with no art yet (smirk, bossman, slayclaus) play as stand-ins without errors', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => {
    if (m.location().url.endsWith('/favicon.ico') && m.text().includes('404')) return;
    if (m.type() === 'error' || /Texture .* has no frame/.test(m.text())) errors.push(m.text());
  });
  await page.routeWebSocket(/\/\?token=/, () => {});
  await page.goto('/?fast=1&mute=1&seed=1&dev=1');
  await page.waitForFunction(() => (window as any).__AA__?.scene() === 'DevLauncher');
  await page.evaluate(() => {
    const aa = (window as any).__AA__;
    for (const level of [3, 2, 1]) aa.session.addBot(level);
    ['smirk', 'bossman', 'slayclaus'].forEach((id, i) => aa.session.setCharacter(i, id));
    aa.flow.launch('chaos-crew', { levels: 1, difficulty: 'normal', arena: 'ladder', startLevel: 3 });
  });
  await page.waitForFunction(key => (window as any).__AA__.game.scene.getScene(key)?.phase === 'playing', KEY);
  const heroes = await page.evaluate(key => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    return sc.players.map((p: any) => p.characterId);
  }, KEY);
  expect(heroes).toEqual(['smirk', 'bossman', 'slayclaus']);
  await advance(page, 'busy');
  await shot(page, 'no_art_heroes');
  expect(errors).toEqual([]);
});

const REVIEW = 'art_src/review/u3/chaos-crew';
/** Review shots are named `<TAG>_<shot>.png`, so before/after pairs sit side by side. */
const TAG = 'after';
async function review(page: Page, name: string): Promise<void> {
  await page.locator('canvas').screenshot({ path: `${REVIEW}/${TAG}_${name}.png` });
}

test('starts at the last ladder level (two bouncers, lasers) and records it as finished', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await start(page, false, 3, 'ladder', { startLevel: 12 });
  await advance(page, 'calm');
  const plan = await page.evaluate(key => {
    const s: ChaosState = (window as any).__AA__.game.scene.getScene(key).sim.state;
    return { ...s.plan, levelCount: s.levelCount, bouncers: s.bouncers.length, lasers: s.obstacles.filter(o => o.sprite === 'laser').length };
  }, KEY);
  // "Levels 3" from level 12 is clamped at the end of the ladder.
  expect(plan).toMatchObject({ ladderLevel: 12, ladderId: 'cc_12', arena: 'volcano_lair', levelCount: 1, bouncers: 2, lasers: 2 });
  await review(page, 'l12_last_dance_intro');
  await advance(page, 'busy');
  await review(page, 'l12_last_dance_play');
  await advance(page, 'card');
  await review(page, 'l12_last_dance_card');
  await finish(page, 4);
  const saved = await page.evaluate(() => localStorage.getItem('action-arcade.progress.v1') ?? '');
  expect(saved).toContain('cc_12');
  expect(errors).toEqual([]);
});

test('review shots: level 1 and every story map', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  const maps: [level: number, name: string, extra?: Moment][] = [
    [1, 'l01_first_dance'],
    [4, 'l04_nakatomato'],
    [6, 'l06_doomas_manor', 'dark'],
    [8, 'l08_incontinental'],
    [9, 'l09_volcano_lair'],
  ];
  for (const [level, name, extra] of maps) {
    errors.push(...(await start(page, false, 1, 'ladder', { startLevel: level })));
    const ladder = await page.evaluate(key => (window as any).__AA__.game.scene.getScene(key).sim.state.plan.ladderLevel, KEY);
    expect(ladder).toBe(level);
    await advance(page, 'calm');
    if (level === 1) await review(page, name + '_intro');
    await advance(page, 'busy');
    await review(page, name + '_play');
    if (extra) {
      await advance(page, extra);
      await review(page, name + '_' + extra);
    }
  }
  expect(errors).toEqual([]);
});
