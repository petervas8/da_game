import { expect, test, type Page } from '@playwright/test';
import type { BridgeState } from '../../src/games/bridge-brawl/sim/types';

const KEY = 'BridgeBrawl';

async function boot(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errors.push(m.text() + ' ' + m.location().url); });
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) errors.push(`${r.status()} ${r.url()}`); });
  await page.goto('/?fast=1&mute=1&seed=1&dev=1');
  await page.waitForFunction(() => (window as any).__AA__?.scene() === 'DevLauncher');
  return errors;
}

async function waitPhase(page: Page, phase: string): Promise<void> {
  await page.waitForFunction(([k, want]) => {
    const aa = (window as any).__AA__;
    return aa.scene() === k && aa.game.scene.getScene(k)?.phase === want;
  }, [KEY, phase]);
}

async function shot(page: Page, name: string): Promise<void> {
  await page.locator('canvas').screenshot({ path: `test-results/screens/bridge-brawl_${name}.png` });
}

// Drive the real MatchScene accumulator in 5-tick batches between rendered frames.
// No state writes, simulated goals, skipped levels or speed controls in the game.
async function advance(page: Page, until: 'rally' | 'levelEnd' | 'card' | 'level2' | 'finished'): Promise<void> {
  await page.evaluate(async ([key, target]) => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    const s: BridgeState = sc.sim.state;
    const reached = () => {
      switch (target) {
        case 'rally': return s.players[0].steps + s.players[1].steps >= 5;
        case 'level2': return s.level === 2;
        case 'finished': return sc.phase === 'finished';
        default: return s.phase === target;
      }
    };
    for (let frame = 0; frame < 2000; frame++) {
      for (let i = 0; i < 10; i++) {
        if (reached()) return;
        if (sc.phase !== 'playing') throw new Error(`Unexpected match phase ${sc.phase}`);
        sc.stepSim(5 * 1000 / 60);
      }
      await new Promise(requestAnimationFrame);
    }
    throw new Error(`Did not reach ${target} at tick ${s.tick}`);
  }, [KEY, until] as const);
}

async function results(page: Page, count: number) {
  await page.waitForFunction(() => {
    const aa = (window as any).__AA__;
    return aa.flow.step === 'results' && aa.scene() !== 'BridgeBrawl';
  });
  const result = await page.evaluate(() => (window as any).__AA__.flow.lastResult);
  expect(result.gameId).toBe('bridge-brawl');
  expect(result.placements.map((p: any) => p.playerIndex).sort()).toEqual(Array.from({ length: count }, (_, i) => i));
  expect(result.placements.some((p: any) => p.rank === 1)).toBe(true);
}

test('two CPUs play all three levels and hand scores to results', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = await boot(page);
  await page.evaluate(() => {
    const aa = (window as any).__AA__;
    aa.session.addBot(3);
    aa.session.addBot(2);
    aa.flow.launch('bridge-brawl', { levels: 3, steps: 8, arena: 'canyon' });
  });
  await waitPhase(page, 'intro');
  await shot(page, '01_intro');
  await waitPhase(page, 'playing');
  await page.waitForTimeout(500);
  await shot(page, '02_calm_start');
  await advance(page, 'rally');
  await page.waitForTimeout(800);
  await shot(page, '03_peak_rally');
  const times = await page.evaluate(async () => {
    const next = () => new Promise<number>(requestAnimationFrame);
    const samples: number[] = [];
    const start = await next();
    let last = start;
    while (last - start < 10000) {
      const now = await next();
      samples.push(now - last);
      last = now;
    }
    samples.sort((a, b) => a - b);
    return { frames: samples.length, avg: (last - start) / samples.length, p95: samples[Math.ceil(samples.length * 0.95) - 1], max: samples.at(-1) };
  });
  console.log('[bridge-brawl] rally frame times in ms (software rendering)', times);
  await advance(page, 'levelEnd');
  await page.waitForFunction((k) => (window as any).__AA__.game.scene.getScene(k).strip.celebrating, KEY);
  await shot(page, '04_level_end');
  const end = await page.evaluate((k) => {
    const sc = (window as any).__AA__.game.scene.getScene(k);
    const s: BridgeState = sc.sim.state;
    return {
      score: sc.hud.values, totals: s.players.map((p) => p.runningTotal),
      x: sc.strip.heroes[s.card!.winner!].x, winner: s.card!.winner, reason: s.card!.reason,
    };
  }, KEY);
  expect(end.score).toEqual(end.totals);
  expect(end.reason).toBe('trophy');
  expect(end.x).toBe(end.winner === 0 ? 438 : 522);
  await advance(page, 'card');
  await page.waitForFunction((k) => (window as any).__AA__.game.scene.getScene(k).card?.revealed === 7, KEY);
  await shot(page, '05_score_card');
  await advance(page, 'level2');
  await shot(page, '06_level2_intro');
  await advance(page, 'finished');
  await shot(page, '07_finished');
  await results(page, 2);
  expect(errors).toEqual([]);
});

test('solo pad moves, dashes, launches and confirms against an automatic CPU', async ({ page }) => {
  const errors = await boot(page);
  await page.evaluate(() => {
    const aa = (window as any).__AA__;
    (window as any).__pad = aa.input.addVirtualDevice('virt0');
    aa.session.join('virt0');
    aa.flow.launch('bridge-brawl', { levels: 1, steps: 6, arena: 'rooftop' });
  });
  await waitPhase(page, 'playing');
  await page.waitForTimeout(300);
  await shot(page, '10_pad_launch_hint');
  const padState = () => page.evaluate((k) => {
    const sc = (window as any).__AA__.game.scene.getScene(k);
    const state: BridgeState = sc.sim.state;
    return { ...state.players[0].paddle, mode: state.balls[0].mode, tick: state.tick, phase: state.phase };
  }, KEY);
  const y = (await padState()).y;
  await page.evaluate(() => (window as any).__pad.setMove(0, 0.8));
  await expect.poll(async () => (await padState()).y).toBeGreaterThan(y + 50);
  await page.evaluate(() => {
    const pad = (window as any).__pad;
    pad.setMove(0, 0);
    pad.setButton('up', true);
    pad.tap('x', 3);
    pad.tap('a', 3);
  });
  await page.waitForFunction((k) => (window as any).__AA__.game.scene.getScene(k).sim.state.players[0].paddle.dashCooldown > 0, KEY);
  const dash = await padState();
  expect(dash.mode).toBe('live');
  expect(dash.tick).toBeLessThan(120);
  expect(dash.dashDir).toBe(-1);
  await shot(page, '11_pad_dash');
  await expect.poll(async () => (await padState()).y).toBeLessThan(y - 20);
  await page.evaluate(() => (window as any).__pad.reset());
  await page.waitForTimeout(700);
  await shot(page, '12_pad_rally');
  await advance(page, 'card');
  await page.waitForTimeout(2200);
  expect((await padState()).phase).toBe('card');
  await shot(page, '13_pad_card');
  await page.evaluate(() => (window as any).__pad.tap('a', 3));
  await waitPhase(page, 'finished');
  await results(page, 2);
  expect(errors).toEqual([]);
});

test('three heats restart cleanly and retain seat numbers in high contrast', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = await boot(page);
  await page.evaluate(() => {
    const aa = (window as any).__AA__;
    aa.settings.set('highContrastTags', true);
    aa.settings.set('flashes', false);
    aa.settings.set('reducedMotion', true);
    for (let i = 0; i < 3; i++) aa.session.addBot(3);
    aa.flow.launch('bridge-brawl', { levels: 1, steps: 10, arena: 'mansion' });
  });
  for (let heat = 0; heat < 3; heat++) {
    await waitPhase(page, 'playing');
    await page.waitForTimeout(450);
    await shot(page, `2${heat}_heat_${heat + 1}`);
    const match = await page.evaluate((k) => {
      const aa = (window as any).__AA__;
      const sc = aa.game.scene.getScene(k);
      return {
        tags: sc.strip.heroes.map((h: any) => h.tag.playerIndex),
        seats: aa.flow.currentConfig.players.map((p: any) => p.index),
        top: sc.strip.heroes.map((h: any) => h.tag.y - h.tag.tagHeight),
      };
    }, KEY);
    expect(match.tags).toEqual(match.seats);
    expect(Math.min(...match.top)).toBeGreaterThanOrEqual(0);
    await advance(page, 'finished');
  }
  await results(page, 3);
  const count = await page.evaluate(() => (window as any).__AA__.input.listeners.disconnected.size);
  expect(count).toBeLessThanOrEqual(2);
  expect(errors).toEqual([]);
});
