import { expect, test, type Page } from '@playwright/test';
import type { MazeState } from '../../src/games/maze-mayhem/sim/types';

const KEY = 'MazeMayhem';

async function shot(page: Page, name: string): Promise<void> {
  await page.locator('canvas').screenshot({ path: `test-results/screens/maze_${name}.png` });
}

async function start(page: Page, human: boolean, levels = 1, theme = 'ladder', startLevel = 1, bots = [3, 2, 1, 2]): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => {
    if (m.location().url.endsWith('/favicon.ico') && m.text().includes('404')) return;
    if (m.type() === 'error' || /Texture .* has no frame/.test(m.text())) errors.push(m.text());
  });
  await page.routeWebSocket(/\/\?token=/, () => {});
  await page.goto('/?fast=1&mute=1&seed=1&dev=1');
  await page.waitForFunction(() => (window as any).__AA__?.scene() === 'DevLauncher');
  await page.evaluate(({ human, levels, theme, startLevel, bots }) => {
    const aa = (window as any).__AA__;
    if (human) {
      (window as any).__pad = aa.input.addVirtualDevice('virt0');
      aa.session.join('virt0');
    } else {
      for (const level of bots) aa.session.addBot(level);
    }
    aa.flow.launch('maze-mayhem', { levels, difficulty: 'normal', theme, startLevel });
  }, { human, levels, theme, startLevel, bots });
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
        // A guard walks to or eats at a cart while a hero wears the box.
        case 'tools': return s.phase === 'play' && s.chasers.some(c => c.mode === 'lured' || c.mode === 'eating')
          && s.heroes.some(h => h.disguiseTicks > 0);
        case 'drone': return s.phase === 'play' && s.chasers[2].mode === 'sweep';
        case 'peak': return s.phase === 'play' && s.chasers[2].mode === 'sweep'
          && (s.chasers.some(c => c.mode === 'eating') || s.heroes.some(h => h.hasHorn));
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
  test.setTimeout(300_000);
  // Level 16 (Attic) has all three chasers and every tool, and CPUs use them all there.
  // Three levels: the ten real-time seconds of the frame-time report may finish the first one.
  const errors = await start(page, false, 3, 'ladder', 16);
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
  expect(card.cards).toBeGreaterThanOrEqual(1);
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

test('one virtual pad walks, stamps and turns into a side path on the 32 px grid', async ({ page }) => {
  test.setTimeout(120_000);
  // Level 1 (Parking Garage): nobody chasing. P1 starts in its pen at (1,1); the first side path
  // down is at (3,1), 64 px to the right.
  const errors = await start(page, true, 1, 'ladder', 1);
  const moved = await page.evaluate(key => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    const pad = (window as any).__pad;
    const s: MazeState = sc.sim.state;
    const h = s.heroes[0];
    sc.sys.resume();
    const step = (ticks: number) => { for (let i = 0; i < ticks; i++) sc.sys.step(performance.now(), 1000 / 60); };
    while (s.phase !== 'play') step(1);
    const before = s.tilesTotal - s.tilesLeft;
    const x = h.x, y = h.y;
    pad.setMove(1, 0);
    step(27);
    // Ask to turn 10 px before the side path: the turn is remembered and taken there.
    pad.setMove(0, 1);
    step(24);
    pad.reset();
    step(6);
    sc.sys.pause();
    return {
      dx: h.x - x, dy: h.y - y, stamped: s.tilesTotal - s.tilesLeft - before, lives: s.lives, mode: s.mode,
      cols: s.maze.cols, rows: s.maze.rows, chasers: s.chasers.length, hud: sc.hud.levelText.text,
    };
  }, KEY);
  expect(moved).toMatchObject({ mode: 'solo', lives: 3, cols: 29, rows: 15, chasers: 0, dx: 64 });
  expect(moved.dy).toBeGreaterThan(30);
  expect(moved.stamped).toBeGreaterThan(2);
  expect(moved.hud).toContain('LEVEL 1/40');
  await shot(page, 'solo_walk');
  expect(errors).toEqual([]);
});

test('a solo run goes on up the ladder until the lives run out or level 40 is done', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await start(page, true, 1, 'ladder', 39);
  await advance(page, 'card', 90000);
  await shot(page, 'solo_card');
  const final = await advance(page, 'final', 120000);
  const run = await page.evaluate(key => {
    const s: MazeState = (window as any).__AA__.game.scene.getScene(key).sim.state;
    return { lives: s.lives, reason: s.lastReason, cards: s.history.length };
  }, KEY);
  // Level 39 cleared with lives left means level 40 was played too.
  if (run.reason !== 'outOfLives') expect(final.cards).toBe(2);
  else expect(run.lives).toBe(0);
  await resume(page);
  await page.waitForFunction(key => {
    const aa = (window as any).__AA__;
    return aa.flow.step === 'results' && aa.scene() !== key;
  }, KEY, { timeout: 30000 });
  const result = await page.evaluate(() => (window as any).__AA__.flow.lastResult);
  expect(result.placements).toHaveLength(1);
  expect(errors).toEqual([]);
});

const REVIEW = 'art_src/review/u3/maze-mayhem';

test('starts at a late level: level 40 shows 40/40, plays to its score card and saves progress', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await start(page, false, 1, 'ladder', 40, [3, 3]);
  const info = await page.evaluate(key => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    const s: MazeState = sc.sim.state;
    return { id: s.levelId, no: s.ladderNo, total: s.ladderTotal, theme: s.maze.theme, cols: s.maze.cols, rows: s.maze.rows, hud: sc.hud.levelText.text };
  }, KEY);
  expect(info).toMatchObject({ id: 'maze_40', no: 40, total: 40, theme: 'tropic_blunder', cols: 29, rows: 15 });
  expect(info.hud).toContain('LEVEL 40/40');
  await advance(page, 'hunt');
  await page.locator('canvas').screenshot({ path: `${REVIEW}/level_40_wrap_party.png` });
  await advance(page, 'card', 90000);
  const saved = await page.evaluate(() => localStorage.getItem('action-arcade.progress.v1') ?? '');
  expect(saved).toContain('maze_40');
  expect(errors).toEqual([]);
});

// Floor 1 of each building, with its trick in place.
for (const [level, name, theme] of [
  [1, 'floor_01_nakatomato_parking_garage', 'nakatomato'],
  [9, 'floor_09_doomas_manor_wine_cellar', 'doomas_manor'],
  [17, 'floor_17_nostromop_cargo_bay', 'nostromop'],
  [25, 'floor_25_incontinental_marble_lobby', 'incontinental'],
  [33, 'floor_33_tropic_blunder_base_camp', 'tropic_blunder'],
] as const) {
  test(`level ${level} builds its own floor plan and looks right (${name})`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = await start(page, false, 1, 'ladder', level, [3, 2]);
    const s = await page.evaluate(key => {
      const sim: MazeState = (window as any).__AA__.game.scene.getScene(key).sim.state;
      const g = sim.maze;
      return {
        no: sim.ladderNo, theme: g.theme, cols: g.cols, rows: g.rows, chasers: sim.chasers.length,
        secrets: g.secrets.length, slime: g.slow.filter(Boolean).length, coins: g.safe.filter(Boolean).length,
        smokers: g.smokers.length,
      };
    }, KEY);
    expect(s).toMatchObject({ no: level, theme, cols: 29, rows: 15 });
    if (level === 1) expect(s.chasers).toBe(0);
    if (level === 9) expect(s.secrets).toBeGreaterThan(0);
    if (level === 17) expect(s.slime).toBeGreaterThan(0);
    if (level === 25) expect(s.coins).toBeGreaterThan(0);
    if (level === 33) expect(s.smokers).toBeGreaterThan(0);
    await advance(page, 'calm');
    const missing = await page.evaluate(key => {
      const sc = (window as any).__AA__.game.scene.getScene(key);
      return sc.children.list.filter((o: any) => o.visible && o.texture?.key === '__MISSING').map((o: any) => `${o.x},${o.y}`);
    }, KEY);
    expect(missing).toEqual([]);
    await page.locator('canvas').screenshot({ path: `${REVIEW}/${name}.png` });
    expect(errors).toEqual([]);
  });
}
