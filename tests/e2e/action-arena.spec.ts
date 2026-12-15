import { expect, test, type Page } from '@playwright/test';
import type { ArenaState } from '../../src/games/action-arena/sim/types';

const KEY = 'ActionArena';

async function shot(page: Page, name: string): Promise<void> {
  await page.locator('canvas').screenshot({ path: `test-results/screens/action-arena_${name}.png` });
}

async function start(page: Page, human: boolean, settings: Record<string, unknown>, bots: number[] = [3, 2, 3, 2], heroes: string[] = []): Promise<string[]> {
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
  await page.evaluate(({ human, settings, bots, heroes }) => {
    const aa = (window as any).__AA__;
    if (human) {
      (window as any).__pad = aa.input.addVirtualDevice('virt0');
      aa.session.join('virt0');
      aa.session.addBot(2);
    } else {
      bots.forEach((level, i) => {
        const slot = aa.session.addBot(level);
        if (slot && heroes[i]) aa.session.setCharacter(slot.index, heroes[i]);
      });
    }
    aa.flow.launch('action-arena', settings);
  }, { human, settings, bots, heroes });
  await page.waitForFunction((key) => (window as any).__AA__.game.scene.getScene(key)?.phase === 'playing', KEY);
  return errors;
}

type Moment = 'calm' | 'peak' | 'peak2' | 'shield' | 'warn' | 'hazard' | 'item' | 'ko' | 'offscreen' | 'super' | 'finishWindow' | 'gag' | 'final';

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
        case 'peak2': return sc.fxAnims.some((a: any) => a.used && /spark_[mh]/.test(a.base) && a.age < 60) && s.fighters.some((f) => f.hitstop > 0)
          && s.fighters.every((f) => f.hp > f.maxHp * 0.3);
        case 'shield': return s.fighters.some((f) => f.act === 'shield' && f.actT > 6);
        case 'super': return s.freezeT > 0 && s.freezeT < 26 && !!sc.cutIn;
        case 'finishWindow': return s.phase === 'finish' && s.finish.phase === 'window' && s.finish.t < 176;
        case 'gag': return s.phase === 'finish' && s.finish.phase === 'gag' && s.finish.stepT > 8
          && s.finish.step >= Math.min(2, sc.sim.kits[s.finish.winner].finisher.steps.length - 1);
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
        for (const b of ['a', 'b', 'x', 'y', 'l', 'r', 'l2', 'r2']) pad.setButton(b, f.held[b]);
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

test('a virtual pad moves, jumps, crouches, attacks and blocks in a temple Health match', async ({ page }) => {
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
    // v2: Up jumps, Up again in the air double-jumps
    const y0 = f.y;
    let minY = f.y;
    pad.setMove(0, -1);
    for (let i = 0; i < 12; i++) { step(1); minY = Math.min(minY, f.y); }
    pad.setMove(0, 0);
    step(2);
    const single = y0 - minY;
    pad.setMove(0, -1);
    for (let i = 0; i < 30; i++) { step(1); minY = Math.min(minY, f.y); }
    pad.reset();
    const double = y0 - minY;
    idle();
    pad.setMove(0, 1);
    step(6);
    const crouched = f.act === 'crouch';
    pad.reset();
    idle();
    pad.setButton('x', true);
    step(1);
    pad.setButton('x', false);
    const attacked = f.act === 'attack';
    step(40);
    idle();
    pad.setButton('r2', true);
    step(8);
    const shielded = f.act === 'shield';
    pad.reset();
    step(20);
    sc.sys.sceneUpdate = () => {};
    return { dx, single, double, crouched, attacked, shielded };
  }, KEY);
  console.log('[pad]', JSON.stringify(moved));
  expect(moved.dx).toBeGreaterThan(30);
  expect(moved.single).toBeGreaterThan(30);
  expect(moved.double).toBeGreaterThan(moved.single + 20);
  expect(moved.crouched).toBe(true);
  expect(moved.attacked).toBe(true);
  expect(moved.shielded).toBe(true);
  await shot(page, 'pad_temple');
  if ((await advance(page, 'warn', { max: 2500 })).ok) await shot(page, 'temple_warning');
  if ((await advance(page, 'hazard', { max: 400 })).ok) await shot(page, 'temple_boulder');
  await finish(page, 2);
  expect(errors).toEqual([]);
});

// ---- Arena v2: Health mode, super and finisher -------------------------------------------------------

async function v2Shot(page: Page, name: string): Promise<void> {
  await page.locator('canvas').screenshot({ path: `art_src/review/arena_v2/fight_${name}.png` });
}

test('Health mode 1v1: two CPUs fight, super, and the winner plays the finisher gag', async ({ page }) => {
  test.setTimeout(300_000);
  // no mode setting: Health mode is the default
  const errors = await start(page, false, { arena: 'rooftop', items: 'off', hazards: false }, [3, 3]);
  const mode = await page.evaluate((k) => (window as any).__AA__.game.scene.getScene(k).sim.state.settings.mode, KEY);
  expect(mode).toBe('deathmatch');
  await advance(page, 'calm', { must: true });
  await advance(page, 'peak2', { must: true, max: 4000 });
  await v2Shot(page, '2p_hit');
  if ((await advance(page, 'super', { max: 6000 })).ok) await v2Shot(page, '2p_super');
  await advance(page, 'finishWindow', { must: true, max: 20000 });
  await v2Shot(page, '2p_finish_em');
  await advance(page, 'gag', { must: true, max: 600 });
  await v2Shot(page, '2p_finisher_gag');
  const end = await advance(page, 'final', { must: true, max: 600 });
  expect(end.ok).toBe(true);
  const reason = await page.evaluate((k) => (window as any).__AA__.game.scene.getScene(k).sim.state.endReason, KEY);
  expect(reason).toBe('finisher');
  await v2Shot(page, '2p_final');
  await finish(page, 2);
  expect(errors).toEqual([]);
});

test('pilot heroes: Slay Claus and Master Wu-Hoo fight, the winner plays their own gag', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await start(page, false, { arena: 'temple', items: 'off', hazards: false }, [3, 3], ['slayclaus', 'wuhoo']);
  const kits = await page.evaluate((k) => (window as any).__AA__.game.scene.getScene(k).sim.kits.map((x: any) => x.id), KEY);
  expect(kits).toEqual(['slayclaus', 'wuhoo']);
  await advance(page, 'calm', { must: true });
  await advance(page, 'peak2', { must: true, max: 4000 });
  await v2Shot(page, 'pilots_hit');
  await advance(page, 'finishWindow', { must: true, max: 20000 });
  await advance(page, 'gag', { must: true, max: 600 });
  const caption = await page.evaluate((k) => {
    const sc = (window as any).__AA__.game.scene.getScene(k);
    return sc.sim.kits[sc.sim.state.finish.winner].finisher.caption;
  }, KEY);
  expect(['arena.gag.slayclaus', 'arena.gag.wuhoo']).toContain(caption);
  await v2Shot(page, 'pilots_finisher_gag');
  await advance(page, 'final', { must: true, max: 600 });
  await finish(page, 2);
  expect(errors).toEqual([]);
});

test('Health mode four-way: HUD with health, meter and ammo', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await start(page, false, { arena: 'wedding', items: 'low', hazards: true });
  await advance(page, 'calm', { must: true });
  await advance(page, 'peak', { must: true, max: 4000 });
  await v2Shot(page, '4p_fight');
  if ((await advance(page, 'shield', { max: 3000 })).ok) await v2Shot(page, '4p_block');
  await finish(page, 4);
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

// ---- Update 2: the ladder ---------------------------------------------------------------------------

async function reviewShot(page: Page, name: string): Promise<void> {
  await page.locator('canvas').screenshot({ path: `art_src/review/u2/action-arena/${name}.png` });
}

async function startLadder(page: Page, startLevel: number, human = false): Promise<string[]> {
  return start(page, human, { arena: 'by_level', items: 'by_level', hazards: 'by_level', startLevel, lives: 1, mode: 'knockout' });
}

const LADDER_SHOTS: { level: number; id: string; arena: string; hazard: boolean }[] = [
  { level: 1, id: 'arena_01', arena: 'rooftop', hazard: false },
  { level: 3, id: 'arena_03', arena: 'temple', hazard: false },
  { level: 5, id: 'arena_05', arena: 'doomas_manor', hazard: true },
  { level: 7, id: 'arena_07', arena: 'nostromop', hazard: true },
  { level: 8, id: 'arena_08', arena: 'incontinental', hazard: true },
  { level: 9, id: 'arena_09', arena: 'thunderdump', hazard: true },
  { level: 10, id: 'arena_10', arena: 'server', hazard: true },
];

for (const row of LADDER_SHOTS) {
  test(`ladder level ${row.level} (${row.arena}) starts from the start level and renders`, async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await startLadder(page, row.level);
    const info = await page.evaluate((k) => {
      const s: ArenaState = (window as any).__AA__.game.scene.getScene(k).sim.state;
      return { id: s.settings.ladderId, level: s.settings.ladderLevel, arena: s.arenaId, hazard: !!s.hazard };
    }, KEY);
    expect(info).toMatchObject({ id: row.id, level: row.level, arena: row.arena, hazard: row.hazard });
    const n = String(row.level).padStart(2, '0');
    await advance(page, 'calm', { must: true });
    // the level card (name and what is new) is up for a few seconds after GO
    await reviewShot(page, `L${n}_${row.arena}_calm`);
    if (row.hazard) {
      if ((await advance(page, 'warn', { max: 4000 })).ok) await reviewShot(page, `L${n}_${row.arena}_warning`);
      if ((await advance(page, 'hazard', { max: 600 })).ok) await reviewShot(page, `L${n}_${row.arena}_hazard`);
    }
    await finish(page, 4);
    expect(errors).toEqual([]);
  });
}

test('a human plays level 2 and the finished level is saved (next start = level 3)', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await startLadder(page, 2, true);
  await advance(page, 'calm', { must: true });
  await finish(page, 2);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('action-arcade.progress.v1') ?? '{}'));
  expect(saved.games['action-arena'].last).toBe('arena_02');
  expect(saved.games['action-arena'].finished).toContain('arena_02');
  expect(errors).toEqual([]);
});

test('level 1 is gentle: no hazard, no items, ever', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await startLadder(page, 1);
  const seen = await page.evaluate((key) => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    let hazard = false;
    let items = 0;
    sc.sys.sceneUpdate = sc.update;
    for (let i = 0; i < 4000 && sc.sim.state.phase !== 'over'; i++) {
      sc.sys.step(performance.now(), 100);
      hazard ||= !!sc.sim.state.hazard;
      items = Math.max(items, sc.sim.state.items.length);
    }
    return { hazard, items, tick: sc.sim.state.tick };
  }, KEY);
  expect(seen.hazard).toBe(false);
  expect(seen.items).toBe(0);
  expect(seen.tick).toBeGreaterThan(300);
  expect(errors).toEqual([]);
});
