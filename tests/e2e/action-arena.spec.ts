import { expect, test, type Page } from '@playwright/test';
import type { ArenaState } from '../../src/games/action-arena/sim/types';

const KEY = 'ActionArena';

async function shot(page: Page, name: string): Promise<void> {
  await page.locator('canvas').screenshot({ path: `test-results/screens/action-arena_${name}.png` });
}

async function start(page: Page, human: boolean, settings: Record<string, unknown>): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.location().url.endsWith('/favicon.ico') && m.text().includes('404')) return;
    if (m.type() === 'error' || /Texture .* has no frame|Frame missing/.test(m.text())) errors.push(m.text());
  });
  // Other games may be edited during a match. Keep Vite hot reload out of the test.
  await page.routeWebSocket(/\/\?token=/, () => {});
  await page.goto('/?fast=1&mute=1&seed=1&dev=1');
  await page.waitForFunction(() => (window as any).__AA__?.scene() === 'DevLauncher');
  await page.evaluate(({ human, settings }) => {
    const aa = (window as any).__AA__;
    if (human) {
      (window as any).__pad = aa.input.addVirtualDevice('virt0');
      aa.session.join('virt0');
      aa.session.addBot(2);
    } else {
      for (const level of [3, 2, 3, 2]) aa.session.addBot(level);
    }
    aa.flow.launch('action-arena', settings);
  }, { human, settings });
  await page.waitForFunction((key) => (window as any).__AA__.game.scene.getScene(key)?.phase === 'playing', KEY);
  return errors;
}

type Moment = 'calm' | 'peak' | 'shield' | 'warn' | 'hazard' | 'item' | 'ko' | 'offscreen' | 'final';

/**
 * Advance the real MatchScene loop. One frame per call (16.7 ms = one tick) so brief poses are caught;
 * `fast` uses 100 ms frames (5 ticks each) to get through long stretches. Never writes the sim.
 * Returns whether the moment was reached; mandatory moments throw when missed.
 */
async function advance(page: Page, moment: Moment, opts: { max?: number; fast?: boolean; must?: boolean } = {}) {
  return page.evaluate(({ key, moment, max, fast, must }) => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    const s: ArenaState = sc.sim.state;
    const pad = (window as any).__pad;
    const alive = () => s.fighters.filter((f) => f.act !== 'ko' && f.act !== 'out' && !f.eliminated);
    const reached = () => {
      switch (moment) {
        case 'calm': return s.phase === 'playing' && s.tick >= 50;
        case 'peak': return alive().length >= 4 && sc.fxAnims.some((a: any) => a.used && /spark_[mh]/.test(a.base) && a.age < 60)
          && s.fighters.some((f) => f.hitstop > 0);
        case 'shield': return s.fighters.some((f) => f.act === 'shield' && f.actT > 6);
        case 'warn': return s.hazard?.phase === 'warn' && s.hazard.t > 40;
        case 'hazard': return s.hazard?.phase === 'active' && s.hazard.t > 90;
        case 'item': return s.items.some((i) => !i.dead && i.grounded) && s.crane.active;
        case 'ko': return sc.fxAnims.some((a: any) => a.used && a.base === 'arena_fx_ko' && a.age > 40);
        case 'offscreen': return s.fighters.some((f) => f.act !== 'ko' && f.act !== 'out' && (f.y < 0 || f.x < 0 || f.x > 960));
        case 'final': return s.phase === 'over';
      }
    };
    sc.sys.sceneUpdate = sc.update;
    const dt = fast ? 100 : 1000 / 60;
    for (let i = 0; i < max && !reached() && sc.phase === 'playing'; i++) {
      if (pad) {
        const f = sc.botInput(0, 3);
        pad.setMove(f.moveX, f.moveY);
        for (const b of ['a', 'b', 'x', 'y']) pad.setButton(b, f.held[b]);
      }
      sc.sys.step(performance.now(), dt);
    }
    // Hold this frame while Playwright takes the screenshot.
    sc.sys.sceneUpdate = () => {};
    const ok = !!reached();
    if (must && !ok) throw Error(`Missed ${moment} at tick ${s.tick}, phase ${s.phase}`);
    return { ok, tick: s.tick, arena: s.arenaId };
  }, { key: KEY, moment, max: opts.max ?? 6000, fast: opts.fast ?? false, must: opts.must ?? false });
}

async function resume(page: Page): Promise<void> {
  await page.evaluate((key) => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    sc.sys.sceneUpdate = sc.update;
  }, KEY);
}

async function finish(page: Page, count: number) {
  await advance(page, 'final', { max: 20000, fast: true, must: true });
  await shot(page, `final_${count}p`);
  await resume(page);
  await page.waitForFunction((key) => {
    const aa = (window as any).__AA__;
    return aa.flow.step === 'results' && aa.scene() !== key && aa.scene() !== '';
  }, KEY, { timeout: 30_000 });
  const result = await page.evaluate(() => (window as any).__AA__.flow.lastResult);
  expect(result.gameId).toBe('action-arena');
  expect(result.aborted).toBeFalsy();
  expect(result.placements).toHaveLength(count);
  expect(result.placements.filter((p: any) => p.rank === 1).length).toBeGreaterThanOrEqual(1);
  for (const p of result.placements) expect(p.detail).toMatch(/KO/);
  return result;
}

test('four CPU heroes brawl on the rooftop to the results, then rematch', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await start(page, false, { arena: 'rooftop', items: 'high', hazards: true, lives: 3, mode: 'knockout' });
  await advance(page, 'calm', { must: true });
  await shot(page, 'calm');
  if ((await advance(page, 'item', { max: 1500 })).ok) await shot(page, 'item_crane');
  await advance(page, 'peak', { must: true, max: 4000 });
  await shot(page, 'peak_4p');

  // Measure ten seconds of normal play (software renderer) at a busy moment.
  await resume(page);
  const perf = await page.evaluate(async (key) => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
    const intervals: number[] = [];
    const work: number[] = [];
    const orig = sc.update.bind(sc);
    sc.sys.sceneUpdate = (t: number, d: number) => {
      const a = performance.now();
      orig(t, d);
      work.push(performance.now() - a);
    };
    const start = await frame();
    let last = start;
    while (last - start < 10000) {
      const now = await frame();
      intervals.push(now - last);
      last = now;
    }
    sc.sys.sceneUpdate = sc.update;
    intervals.sort((a, b) => a - b);
    work.sort((a, b) => a - b);
    const n = intervals.length;
    const s = sc.sim.state;
    return {
      frames: n, mean: (last - start) / n, p95: intervals[Math.floor(n * 0.95)], max: intervals[n - 1],
      updateMeanMs: work.reduce((a, b) => a + b, 0) / work.length, updateP95Ms: work[Math.floor(work.length * 0.95)],
      entities: s.entities.length, items: s.items.length, objects: sc.children.list.length,
    };
  }, KEY);
  console.log('[arena] four players, frame ms (SwiftShader software renderer)', perf);
  expect(perf.frames).toBeGreaterThan(0);

  if ((await advance(page, 'shield', { max: 3000 })).ok) await shot(page, 'shield');
  if ((await advance(page, 'warn', { max: 2500 })).ok) await shot(page, 'hazard_warning');
  if ((await advance(page, 'hazard', { max: 600 })).ok) await shot(page, 'hazard_blimp');
  if ((await advance(page, 'offscreen', { max: 3000 })).ok) await shot(page, 'offscreen_arrow');
  await advance(page, 'ko', { must: true, max: 12000 });
  await shot(page, 'ko');
  await finish(page, 4);
  await page.evaluate(() => (window as any).__AA__.flow.rematch());
  await page.waitForFunction((key) => {
    const aa = (window as any).__AA__;
    const sc = aa.game.scene.getScene(key);
    return aa.scene() === key && sc.phase === 'playing' && sc.sim.state.tick < 30 && sc.overAt === -1;
  }, KEY);
  expect(errors).toEqual([]);
});

test('a virtual pad moves, jumps, attacks and shields in a temple deathmatch', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await start(page, true, { arena: 'temple', mode: 'deathmatch', health: 100, items: 'low', hazards: true });
  await advance(page, 'calm', { must: true });
  const moved = await page.evaluate((key) => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    const pad = (window as any).__pad;
    const f = sc.sim.state.fighters[0];
    sc.sys.sceneUpdate = sc.update;
    const step = (n: number) => { for (let i = 0; i < n; i++) sc.sys.step(performance.now(), 1000 / 60); };
    pad.reset();
    const idle = () => { for (let i = 0; i < 180 && !(f.act === 'idle' && f.grounded); i++) step(1); };
    idle();
    const x0 = f.x;
    pad.setMove(-1, 0);
    step(14);
    const dx = x0 - f.x;
    pad.reset();
    idle();
    // short hop: tap A for one tick; full jump: hold A
    const hop = (hold: number) => {
      const y0 = f.y;
      let minY = f.y;
      pad.setButton('a', true);
      for (let i = 0; i < 40; i++) {
        if (i === hold) pad.setButton('a', false);
        step(1);
        minY = Math.min(minY, f.y);
      }
      pad.setButton('a', false);
      idle();
      return y0 - minY;
    };
    const short = hop(1);
    const full = hop(20);
    pad.setButton('x', true);
    step(1);
    pad.setButton('x', false);
    const attacked = f.act === 'attack';
    step(40);
    idle();
    pad.setButton('b', true);
    step(8);
    const shielded = f.act === 'shield';
    pad.reset();
    step(20);
    sc.sys.sceneUpdate = () => {};
    return { dx, short, full, attacked, shielded };
  }, KEY);
  console.log('[pad]', JSON.stringify(moved));
  expect(moved.dx).toBeGreaterThan(30);
  expect(moved.short).toBeGreaterThan(20);
  expect(moved.full).toBeGreaterThan(moved.short + 20);
  expect(moved.attacked).toBe(true);
  expect(moved.shielded).toBe(true);
  await shot(page, 'pad_temple');
  if ((await advance(page, 'warn', { max: 2500 })).ok) await shot(page, 'temple_warning');
  if ((await advance(page, 'hazard', { max: 400 })).ok) await shot(page, 'temple_boulder');
  await finish(page, 2);
  expect(errors).toEqual([]);
});

for (const arena of ['jungle', 'server', 'wedding']) {
  test(`four CPU heroes fight on ${arena} with its hazard`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = await start(page, false, { arena, items: 'high', hazards: true, lives: 1, mode: 'knockout' });
    const r = await advance(page, 'calm', { must: true });
    expect(r.arena).toBe(arena);
    await shot(page, `${arena}_calm`);
    if ((await advance(page, 'warn', { max: 2500 })).ok) await shot(page, `${arena}_warning`);
    if ((await advance(page, 'hazard', { max: 400 })).ok) await shot(page, `${arena}_hazard`);
    await finish(page, 4);
    expect(errors).toEqual([]);
  });
}
