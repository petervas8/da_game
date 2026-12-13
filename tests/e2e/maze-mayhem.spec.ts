import { expect, test, type Page } from '@playwright/test';
import type { MazeState } from '../../src/games/maze-mayhem/sim/types';

const KEY = 'MazeMayhem';

async function shot(page: Page, name: string): Promise<void> {
  await page.locator('canvas').screenshot({ path: `test-results/screens/maze_${name}.png` });
}

async function start(page: Page, human: boolean, levels = 1, theme = 'jungle'): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => {
    if (m.location().url.endsWith('/favicon.ico') && m.text().includes('404')) return;
    if (m.type() === 'error' || /Texture .* has no frame/.test(m.text())) errors.push(m.text());
  });
  await page.routeWebSocket(/\/\?token=/, () => {});
  await page.goto('/?fast=1&mute=1&seed=1&dev=1');
  await page.waitForFunction(() => (window as any).__AA__?.scene() === 'DevLauncher');
  await page.evaluate(({ human, levels, theme }) => {
    const aa = (window as any).__AA__;
    if (human) {
      (window as any).__pad = aa.input.addVirtualDevice('virt0');
      aa.session.join('virt0');
    } else {
      for (const level of [3, 2, 1, 2]) aa.session.addBot(level);
    }
    aa.flow.launch('maze-mayhem', { levels, difficulty: 'normal', theme });
  }, { human, levels, theme });
  await page.waitForFunction(key => (window as any).__AA__.game.scene.getScene(key)?.phase === 'playing', KEY);
  return errors;
}

type Moment = 'calm' | 'peak' | 'hunt' | 'tools' | 'gate' | 'card' | 'final' | 'drone';

/** Advance the real scene loop until a moment is reached, then freeze the frame for the screenshot. */
async function advance(page: Page, moment: Moment, maxTicks = 40000) {
  return page.evaluate(({ key, moment, maxTicks }) => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    const s: MazeState = sc.sim.state;
    const pad = (window as any).__pad;
    const reached = () => {
      switch (moment) {
        case 'calm': return s.phase === 'play' && s.levelTick >= 98;
        case 'hunt': return s.phase === 'play' && s.levelTick >= 120
          && s.chasers.some(c => c.mode === 'chase' && c.targetPlayer >= 0);
        case 'tools': return s.phase === 'play' && s.chasers.some(c => c.mode === 'lured')
          && s.heroes.some(h => h.disguiseTicks > 0) && !s.carts[0].full;
        case 'drone': return s.phase === 'play' && s.chasers[2].mode === 'sweep';
        case 'peak': return s.phase === 'play' && s.chasers[2].mode === 'sweep'
          && s.chasers.some(c => c.mode === 'eating') && s.heroes.some(h => h.hasHorn);
        case 'gate': return s.phase === 'play' && s.gateOpen && s.gateTicks <= 570 && sc.lvl.arrow.visible;
        case 'card': return s.phase === 'intermission' && s.phaseTicks < 120;
        case 'final': return s.phase === 'over';
      }
    };
    sc.sys.resume();
    // Phaser tweens normally read wall time. While stepping, advance them at the same rate as the sim.
    const delta = sc.tweens.getDelta;
    sc.tweens.getDelta = () => 1000 / 60;
    for (let i = 0; i < maxTicks && !reached() && sc.phase === 'playing'; i++) {
      if (pad) {
        const f = sc.botInput(0, 3);
        pad.setMove(f.moveX, f.moveY);
      }
      sc.sys.step(performance.now(), 1000 / 60);
    }
    sc.tweens.getDelta = delta;
    sc.sys.pause();
    if (s.phase === 'play') {
      const tags = sc.heroes.map((h: any) => h.sprite.tag);
      for (const tag of tags) {
        if (!tag.visible || tag.alpha < 1 || tag.y - tag.tagHeight < 39) throw Error(`Hidden tag during ${moment}`);
        for (const other of tags) {
          if (other !== tag && Math.abs(other.x - tag.x) < tag.tagWidth && Math.abs(other.y - tag.y) < tag.tagHeight) {
            throw Error(`Overlapping tags during ${moment}`);
          }
        }
      }
    }
    if (!reached()) throw Error(`Missed ${moment}: level ${s.level}, ${s.phase}, tick ${s.tick}`);
    return { level: s.level, tick: s.tick, cards: s.history.length };
  }, { key: KEY, moment, maxTicks });
}

async function resume(page: Page): Promise<void> {
  await page.evaluate(key => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    sc.sys.resume();
  }, KEY);
}

test('four CPU seats play a level, reach results and rematch', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await start(page, false);
  await advance(page, 'calm');
  await shot(page, 'calm_4p');
  for (const moment of ['hunt', 'tools', 'drone', 'peak'] as const) {
    await advance(page, moment);
    await shot(page, `${moment}_4p`);
  }

  // ten seconds of normal play, nothing skipped, for the frame-time report
  const perf = await page.evaluate(async key => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    sc.sys.resume();
    const frame = () => new Promise<number>(resolve => requestAnimationFrame(resolve));
    const intervals: number[] = [];
    const start = await frame();
    let last = start;
    while (last - start < 10000) {
      const now = await frame();
      intervals.push(now - last);
      last = now;
    }
    sc.sys.pause();
    intervals.sort((a, b) => a - b);
    const n = intervals.length;
    return { frames: n, mean: (last - start) / n, p95: intervals[Math.floor(n * 0.95)], max: intervals[n - 1] };
  }, KEY);
  console.log('[maze] four players, ms per frame (SwiftShader software GL)', JSON.stringify(perf));

  await advance(page, 'gate');
  await shot(page, 'gate_open');
  const card = await advance(page, 'card');
  expect(card.cards).toBe(1);
  await shot(page, 'score_card');
  await advance(page, 'final');
  await resume(page);
  await page.waitForFunction(key => {
    const aa = (window as any).__AA__;
    return aa.flow.step === 'results' && aa.scene() !== key && aa.scene() !== '';
  }, KEY);
  const result = await page.evaluate(() => (window as any).__AA__.flow.lastResult);
  expect(result.gameId).toBe('maze-mayhem');
  expect(result.aborted).toBeFalsy();
  expect(result.placements).toHaveLength(4);
  await page.evaluate(() => (window as any).__AA__.flow.rematch());
  await page.waitForFunction(key => {
    const aa = (window as any).__AA__;
    const sc = aa.game.scene.getScene(key);
    return aa.scene() === key && sc.phase === 'playing' && sc.sim.state.history.length === 0;
  }, KEY);
  expect(errors).toEqual([]);
});

test('one virtual pad walks, stamps, turns into side paths and finishes a solo match', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await start(page, true, 3, 'ruins');
  const moved = await page.evaluate(key => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    const pad = (window as any).__pad;
    const s: MazeState = sc.sim.state;
    const h = s.heroes[0];
    sc.sys.resume();
    const step = (ticks: number) => { for (let i = 0; i < ticks; i++) sc.sys.step(performance.now(), 1000 / 60); };
    const before = s.tilesTotal - s.tilesLeft;
    const x = h.x, y = h.y;
    // Temple Steps starts at (1,1). Ask to turn 16px before the first side path at (3,1).
    pad.setMove(1, 0);
    step(32);
    pad.setMove(0, 1);
    step(24);
    pad.reset();
    step(6);
    sc.sys.pause();
    return { dx: h.x - x, dy: h.y - y, stamped: s.tilesTotal - s.tilesLeft - before, lives: s.lives, mode: s.mode };
  }, KEY);
  expect(moved.mode).toBe('solo');
  expect(moved.dx).toBe(96);
  expect(moved.dy).toBeGreaterThan(40);
  expect(moved.stamped).toBeGreaterThan(0);
  expect(moved.lives).toBe(3);
  await shot(page, 'solo_walk');
  await advance(page, 'card', 90000);
  await shot(page, 'solo_card');
  const final = await advance(page, 'final', 120000);
  expect(final.cards).toBeGreaterThan(1);
  await resume(page);
  await page.waitForFunction(key => {
    const aa = (window as any).__AA__;
    return aa.flow.step === 'results' && aa.scene() !== key;
  }, KEY, { timeout: 30000 });
  const result = await page.evaluate(() => (window as any).__AA__.flow.lastResult);
  expect(result.placements).toHaveLength(1);
  expect(errors).toEqual([]);
});
