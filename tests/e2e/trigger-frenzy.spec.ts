import { expect, test, type Page } from '@playwright/test';
import type { TriggerState } from '../../src/games/trigger-frenzy/sim/types';

const KEY = 'TriggerFrenzy';

async function shot(page: Page, name: string): Promise<void> {
  await page.locator('canvas').screenshot({ path: `test-results/screens/trigger_${name}.png` });
}

async function start(page: Page, solo: boolean): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => {
    // The shell has no favicon. Chromium requests it even when the game never does.
    if (m.location().url.endsWith('/favicon.ico') && m.text().includes('404')) return;
    if (m.type() === 'error' || /Texture .* has no frame/.test(m.text())) errors.push(m.text());
  });
  // Other games may be edited during a match. Keep Vite hot reload out of the test.
  await page.routeWebSocket(/\/\?token=/, () => {});
  await page.goto('/?fast=1&mute=1&seed=1&dev=1');
  await page.waitForFunction(() => (window as any).__AA__?.scene() === 'DevLauncher');
  await page.evaluate(human => {
    const aa = (window as any).__AA__;
    if (human) {
      (window as any).__pad = aa.input.addVirtualDevice('virt0');
      aa.session.join('virt0');
    } else {
      for (const level of [2, 1, 2, 1]) aa.session.addBot(level);
    }
    aa.flow.launch('trigger-frenzy', { levels: 3, difficulty: 'normal', theme: human ? 'random' : 'studio' });
  }, solo);
  await page.waitForFunction(key => (window as any).__AA__.game.scene.getScene(key)?.phase === 'playing', KEY);
  return errors;
}

type Moment = 'calm' | 'crew' | 'bandit' | 'peak' | 'card' | 'final' | 'play' | 'solo' | 'skip';

/**
 * Advance the real MatchScene loop between screenshots. Stop at the first matching tick so that
 * even a slow software renderer captures brief poses. Never write the sim or skip its events.
 */
async function advance(page: Page, moment: Moment) {
  return page.evaluate(({ key, moment }) => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    const s: TriggerState = sc.sim.state;
    const pad = (window as any).__pad;
    const reached = () => {
      switch (moment) {
        case 'calm': return s.phase === 'intro' && s.phaseTick >= 35;
        case 'play': return s.phase === 'play';
        case 'crew': return s.things.some(t => t.kind === 'friendly' && t.x > 150 && t.x < 810)
          && s.things.some(t => t.kind === 'disc' && t.hittable);
        case 'bandit': return s.bandits.some(b => b.stage === 'grab' && b.t >= 8);
        case 'peak': return s.things.length >= 5 && s.players.some(p => p.cooldown >= 11)
          && s.things.some(t => t.kind === 'disc' && t.hittable);
        case 'solo': return s.phase === 'play' && s.players[0].hits >= 6;
        case 'card': return s.phase === 'card' && s.phaseTick >= 170;
        case 'skip': return s.phase === 'intro' && s.levelIndex === 1;
        case 'final': return s.phase === 'over';
      }
    };
    sc.sys.sceneUpdate = sc.update;
    for (let i = 0; i < 18000 && !reached() && sc.phase === 'playing'; i++) {
      if (pad && moment !== 'play' && moment !== 'skip') {
        const f = sc.botInput(0, 3);
        pad.setMove(f.moveX, f.moveY);
        pad.setButton('b', f.held.b);
        pad.setButton('a', f.pressed.a);
      }
      sc.sys.step(performance.now(), 1000 / 60);
    }
    // Hold this frame while Playwright takes the screenshot.
    sc.sys.sceneUpdate = () => {};
    if (!reached()) throw Error(`Missed ${moment} at level ${s.levelIndex + 1}, ${s.phase}, tick ${s.tick}`);
    return { level: s.levelIndex, cards: s.cards, tick: s.tick };
  }, { key: KEY, moment });
}

async function resume(page: Page): Promise<void> {
  await page.evaluate(key => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    sc.sys.sceneUpdate = sc.update;
  }, KEY);
}

async function finish(page: Page, count: number) {
  const last = await advance(page, 'final');
  expect(last.cards).toHaveLength(3);
  if (count === 4) await shot(page, 'final_card');
  await resume(page);
  await page.waitForFunction(key => {
    const aa = (window as any).__AA__;
    return aa.flow.step === 'results' && aa.scene() !== key && aa.scene() !== '';
  }, KEY);
  const result = await page.evaluate(() => (window as any).__AA__.flow.lastResult);
  expect(result.gameId).toBe('trigger-frenzy');
  expect(result.aborted).toBeFalsy();
  expect(result.placements).toHaveLength(count);
  for (const card of last.cards[2]) {
    expect(result.placements).toContainEqual(expect.objectContaining({ playerIndex: card.player, score: card.runningTotal }));
  }
  expect(result.placements[0].score).toBeGreaterThan(0);
}

test('four CPU seats play three levels, reach results and rematch', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = await start(page, false);
  await advance(page, 'calm');
  await shot(page, 'calm');
  await advance(page, 'crew');
  await shot(page, 'friendlies');
  await advance(page, 'bandit');
  await shot(page, 'bandit_counter');
  await advance(page, 'peak');
  await shot(page, 'peak_4p');

  // Measure ten seconds of normal play with no fast-forward or screenshots.
  await resume(page);
  const perf = await page.evaluate(async () => {
    const frame = () => new Promise<number>(resolve => requestAnimationFrame(resolve));
    const intervals: number[] = [];
    const start = await frame();
    let last = start;
    while (last - start < 10000) {
      const now = await frame();
      intervals.push(now - last);
      last = now;
    }
    intervals.sort((a, b) => a - b);
    const n = intervals.length;
    return { frames: n, mean: (last - start) / n, p95: intervals[Math.floor(n * 0.95)], max: intervals[n - 1] };
  });
  console.log('[trigger] Four players, ms per frame (SwiftShader)', perf);
  expect(perf.frames).toBeGreaterThan(0);
  await advance(page, 'card');
  await shot(page, 'score_card');
  await finish(page, 4);
  await shot(page, 'after_match');
  await page.evaluate(() => (window as any).__AA__.flow.rematch());
  await page.waitForFunction(key => {
    const aa = (window as any).__AA__;
    const sc = aa.game.scene.getScene(key);
    return aa.scene() === key && sc.phase === 'playing' && sc.sim.state.cards.length === 0;
  }, KEY);
  expect(errors).toEqual([]);
});

test('one virtual pad aims, fires, skips a card and finishes a solo match', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = await start(page, true);
  await advance(page, 'play');
  const moved = await page.evaluate(key => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    const pad = (window as any).__pad;
    const p = sc.sim.state.players[0];
    const x = p.x, y = p.y;
    sc.sys.sceneUpdate = sc.update;
    const step = (ticks: number) => {
      for (let i = 0; i < ticks; i++) sc.sys.step(performance.now(), 1000 / 60);
    };
    pad.setMove(1, 0);
    step(24);
    pad.setMove(0, -1);
    step(18);
    pad.reset();
    step(8);
    const ammo = p.ammo;
    for (const btn of ['a', 'x', 'a']) {
      pad.setButton(btn, true);
      step(1);
      pad.setButton(btn, false);
      step(16);
    }
    sc.sys.sceneUpdate = () => {};
    return { dx: p.x - x, dy: p.y - y, shots: p.shots, used: ammo - p.ammo };
  }, KEY);
  expect(moved.dx).toBeGreaterThan(40);
  expect(moved.dy).toBeLessThan(-20);
  expect(moved.shots).toBe(3);
  expect(moved.used).toBe(3);
  await shot(page, 'solo_shots');
  await advance(page, 'solo');
  await shot(page, 'solo_play');
  const first = await advance(page, 'card');
  expect(first.level).toBe(0);
  await shot(page, 'solo_card');
  await page.evaluate(() => (window as any).__pad.setButton('y', true));
  const next = await advance(page, 'skip');
  expect(next.tick - first.tick).toBe(1);
  await page.evaluate(() => (window as any).__pad.reset());
  await finish(page, 1);
  expect(errors).toEqual([]);
});
