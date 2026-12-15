import { expect, test, type Page } from '@playwright/test';
import type { BombState } from '../../src/games/bomb-squad/sim/types';

const KEY = 'BombSquad';

async function shot(page: Page, name: string): Promise<void> {
  await page.locator('canvas').screenshot({ path: `test-results/screens/bomb_squad_${name}.png` });
}

async function start(page: Page, mode: 'cpu4' | 'pad' | 'longNames', settings: Record<string, unknown>): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => {
    if (m.location().url.endsWith('/favicon.ico') && m.text().includes('404')) return;
    if (m.type() === 'error' || /Texture .* has no frame|Frame .* not found/i.test(m.text())) errors.push(m.text());
  });
  // Other games may be edited during a match. Keep Vite hot reload out of the test.
  await page.routeWebSocket(/\/\?token=/, () => {});
  await page.goto('/?fast=1&mute=1&seed=1&dev=1');
  // A cold Vite server may re-optimise deps and ask for a reload over the (blocked) HMR socket.
  const ready = () => page.waitForFunction(() => (window as any).__AA__?.scene() === 'DevLauncher', undefined, { timeout: 45000 });
  await ready().catch(async () => {
    await page.reload();
    await ready();
  });
  await page.evaluate(({ mode, settings }) => {
    const aa = (window as any).__AA__;
    if (mode === 'pad') {
      (window as any).__pad = aa.input.addVirtualDevice('virt0');
      aa.session.join('virt0');
      aa.session.addBot(2);
    } else {
      for (const level of [3, 2, 3, 2]) aa.session.addBot(level);
    }
    if (mode === 'longNames') {
      ['ohno', 'governator', 'major', 'ian'].forEach((id, i) => aa.session.setCharacter(i, id));
      aa.settings.set('highContrastTags', true);
      aa.settings.set('flashes', false);
      aa.settings.set('reducedMotion', true);
    }
    aa.flow.launch('bomb-squad', settings);
  }, { mode, settings });
  await page.waitForFunction(key => (window as any).__AA__.game.scene.getScene(key)?.phase === 'playing', KEY);
  return errors;
}

type Moment = 'calm' | 'peak' | 'hurry' | 'round2' | 'round_end' | 'sd' | 'final' | 'ice' | 'pads' | 'lava_glow' | 'belts' | 'card';

/**
 * Advance the real MatchScene loop (one sim tick per step) until a moment is reached, then hold
 * the frame for the screenshot. Never writes the sim. With a pad, the pad mirrors the CPU brain.
 */
async function advance(page: Page, moment: Moment, max = 60000) {
  return page.evaluate(({ key, moment, max }) => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    const s: BombState = sc.sim.state;
    const pad = (window as any).__pad;
    const flames = () => s.flame.filter(f => f > 0).length;
    const reached = () => {
      switch (moment) {
        case 'calm': return s.phase === 'play' && s.roundTick >= 40;
        case 'peak': return s.phase === 'play' && flames() >= 10 && s.bombs.length >= 2 && s.powerups.some(p => p);
        case 'hurry': return s.hurry && s.timeLeft === 30 * 60 - 5;
        case 'round2': return s.round === 2 && s.phase === 'start' && s.phaseTicks <= 52;
        case 'round_end': return s.phase === 'end' && s.phaseTicks <= 110;
        case 'sd': return s.suddenDeath && s.sdNext >= 0 && s.sdTimer <= 6 && s.tiles.filter(t => t === 3).length >= 6;
        case 'ice': return s.arena === 'ice_station' && s.phase === 'play' && s.roundTick >= 200;
        case 'pads': return s.arena === 'server_farm' && s.phase === 'play' && s.roundTick >= 200;
        case 'lava_glow': return s.phase === 'play' && s.lava.some(t => t >= 0 && t <= 50 && t >= 30);
        case 'card': return s.phase === 'play' && s.roundTick >= 12;
        case 'belts': return s.phase === 'play' && s.roundTick >= 150;
        case 'final': return s.phase === 'over';
      }
    };
    sc.sys.resume();
    // Phaser tweens normally read wall time. During fast-forward, advance them with the scene.
    sc.tweens.getDelta = () => 1000 / 60;
    let lastPress = false;
    for (let i = 0; i < max && !reached() && sc.phase === 'playing'; i++) {
      if (pad) {
        const f = sc.botInput(0, 3);
        pad.setMove(f.moveX, f.moveY);
        const press = f.pressed.a || f.pressed.x;
        pad.setButton('a', press && !lastPress);
        lastPress = press && !lastPress;
      }
      sc.sys.step(performance.now(), 1000 / 60);
    }
    delete sc.tweens.getDelta;
    sc.sys.pause();
    if (!reached()) throw Error(`Missed ${moment}: round ${s.round}, ${s.phase}, tick ${s.tick}`);
    return { round: s.round, tick: s.tick, arena: s.arena, wins: s.players.map(p => p.wins) };
  }, { key: KEY, moment, max });
}

async function resume(page: Page): Promise<void> {
  await page.evaluate(key => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    sc.sys.resume();
  }, KEY);
}

async function toResults(page: Page, count: number): Promise<void> {
  await advance(page, 'final', 200000);
  await resume(page);
  await page.waitForFunction(key => {
    const aa = (window as any).__AA__;
    return aa.flow.step === 'results' && aa.scene() !== key && aa.scene() !== '';
  }, KEY, { timeout: 30000 });
  const result = await page.evaluate(() => (window as any).__AA__.flow.lastResult);
  expect(result.gameId).toBe('bomb-squad');
  expect(result.aborted).toBeFalsy();
  expect(result.placements).toHaveLength(count);
  expect(result.placements.filter((p: any) => p.rank === 1).length).toBeGreaterThanOrEqual(1);
}

test('four CPU seats play a full match to results and rematch', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await start(page, 'cpu4', { wins: 2, roundTime: 60, arena: 'random', powerups: 'high', suddenDeath: true });
  await advance(page, 'calm');
  await shot(page, 'calm');
  await advance(page, 'peak');
  await shot(page, 'peak_4p');

  // Measure ten seconds of normal play, no fast-forward or screenshots.
  await resume(page);
  const perf = await page.evaluate(async key => {
    // time the sim + CPU brains separately from rendering
    const sc = (window as any).__AA__.game.scene.getScene(key);
    const proto = Object.getPrototypeOf(sc);
    let simMs = 0;
    let ticks = 0;
    sc.fixedUpdate = (inputs: unknown) => {
      const t0 = performance.now();
      proto.fixedUpdate.call(sc, inputs);
      simMs += performance.now() - t0;
      ticks++;
    };
    const origGather = proto.gatherInputs;
    let botMs = 0;
    sc.gatherInputs = () => {
      const t0 = performance.now();
      origGather.call(sc);
      botMs += performance.now() - t0;
    };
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
    delete sc.fixedUpdate;
    delete sc.gatherInputs;
    return {
      frames: n, mean: +((last - start) / n).toFixed(2), p95: +intervals[Math.floor(n * 0.95)].toFixed(2), max: +intervals[n - 1].toFixed(2),
      ticks, simMsPerTick: +(simMs / Math.max(1, ticks)).toFixed(2), botMsPerTick: +(botMs / Math.max(1, ticks)).toFixed(2),
    };
  }, KEY);
  console.log('[bomb] four CPU players, ms per frame (SwiftShader software GL)', perf);

  await advance(page, 'round_end');
  await shot(page, 'round_end');
  await advance(page, 'round2');
  await shot(page, 'round2_intro');
  await toResults(page, 4);
  await shot(page, 'after_match');
  await page.evaluate(() => (window as any).__AA__.flow.rematch());
  await page.waitForFunction(key => {
    const aa = (window as any).__AA__;
    const sc = aa.game.scene.getScene(key);
    return aa.scene() === key && sc.phase === 'playing' && sc.sim.state.round === 1 && sc.sim.state.players.every((p: any) => p.wins === 0);
  }, KEY);
  expect(errors).toEqual([]);
});

test('a virtual pad walks, drops a bomb, and plays through sudden death to results', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await start(page, 'pad', { wins: 1, roundTime: 60, arena: 'ice_station', powerups: 'normal', suddenDeath: true });
  const moved = await page.evaluate(key => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    const pad = (window as any).__pad;
    const s = sc.sim.state;
    const p = s.players[0];
    const x0 = p.x, y0 = p.y;
    sc.sys.resume();
    const step = (n: number) => { for (let i = 0; i < n; i++) sc.sys.step(performance.now(), 1000 / 60); };
    // spawn corner: walk along the open lane, drop a bomb, walk back out of the blast line
    const dx = p.corner === 1 || p.corner === 2 ? -1 : 1;
    const dy = p.corner >= 2 ? -1 : 1;
    pad.setMove(dx, 0);
    step(20);
    const x1 = p.x;
    pad.setMove(0, 0);
    pad.setButton('a', true);
    step(1);
    pad.setButton('a', false);
    step(1);
    const bombs = s.bombs.filter((b: any) => b.owner === 0).length;
    pad.setMove(-dx, 0);
    step(20);
    pad.setMove(0, dy);
    step(24);
    pad.reset();
    sc.sys.pause();
    return { walked: Math.abs(x1 - x0), back: Math.abs(p.y - y0), bombs, alive: p.alive };
  }, KEY);
  expect(moved.walked).toBeGreaterThan(30);
  expect(moved.bombs).toBe(1);
  expect(moved.back).toBeGreaterThan(30);
  expect(moved.alive).toBe(true);
  await shot(page, 'pad_bomb');
  await advance(page, 'ice');
  await shot(page, 'ice_station');
  await advance(page, 'hurry');
  await shot(page, 'hurry_up');
  await advance(page, 'sd', 20000);
  await shot(page, 'sudden_death');
  await toResults(page, 2);
  expect(errors).toEqual([]);
});

test('Server Farm fits long names and high-contrast tags with reduced effects', async ({ page }) => {
  const errors = await start(page, 'longNames', { arena: 'server_farm', wins: 5 });
  await advance(page, 'pads');
  await shot(page, 'server_farm');
  const labels = await page.evaluate(key => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    return sc.hud.badges.map((badge: any) => {
      const label = badge.c.getByName('hero-name');
      return { width: label.width, height: label.height, size: label.fontSize };
    });
  }, KEY);
  expect(labels).toHaveLength(4);
  for (const label of labels) {
    expect(label.size).toBeGreaterThanOrEqual(16);
    expect(label.width).toBeLessThanOrEqual(96);
    expect(label.height).toBeLessThanOrEqual(48);
  }
  expect(errors).toEqual([]);
});


const REVIEW = 'art_src/review/u2/bomb-squad';
const L_NAME = ['', 'open_floor', 'mud_trail', 'server_room', 'nakatomato_lifts', 'cold_storage', 'airlock_run', 'scrapyard_kegs', 'belt_line', 'lava_run', 'doomsday_lair'];

test('the ladder: every level starts on its own arena, with its level card, and the last one plays to results', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await start(page, 'cpu4', { arena: 'by_level', startLevel: 1, wins: 1, roundTime: 60 });
  for (const level of [1, 4, 6, 7, 8, 9, 10]) {
    if (level !== 1) {
      await page.evaluate(({ key, level }) => {
        const aa = (window as any).__AA__;
        aa.game.scene.getScene(key).sys.resume();
        aa.flow.launch('bomb-squad', { arena: 'by_level', startLevel: level, wins: 1, roundTime: 60, powerups: 'high', suddenDeath: true });
      }, { key: KEY, level });
      await page.waitForFunction(({ key, level }) => (window as any).__AA__.game.scene.getScene(key)?.sim?.state.level === level && (window as any).__AA__.game.scene.getScene(key).phase === 'playing', { key: KEY, level });
    }
    // the level card is up in the first second; shoot it, then the board a moment later
    await advance(page, 'card');
    await page.locator('canvas').screenshot({ path: `${REVIEW}/level_${String(level).padStart(2, '0')}_${L_NAME[level]}_card.png` });
    await advance(page, level === 9 ? 'lava_glow' : level === 8 ? 'belts' : 'calm');
    await page.locator('canvas').screenshot({ path: `${REVIEW}/level_${String(level).padStart(2, '0')}_${L_NAME[level]}.png` });
    const st = await page.evaluate(key => {
      const s = (window as any).__AA__.game.scene.getScene(key).sim.state;
      return { level: s.level, id: s.levelId, arena: s.arena, lava: s.lava.filter((t: number) => t >= 0).length, belts: s.ground.filter((g: number) => g === 4).length, vents: s.ground.filter((g: number) => g === 6).length };
    }, KEY);
    expect(st.level).toBe(level);
    expect(st.id).toBe(`bs_${String(level).padStart(2, '0')}`);
    await resume(page);
  }
  // the last level (3 CPU-vs-CPU rounds worth of lava, belts and crates) runs to the results screen
  await toResults(page, 4);
  expect(errors).toEqual([]);
});

test('a player who finishes a ladder round gets the level saved, and a late start level is honoured', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await start(page, 'pad', { arena: 'by_level', startLevel: 9, wins: 1, roundTime: 60, suddenDeath: true });
  const lvl = await page.evaluate(key => (window as any).__AA__.game.scene.getScene(key).sim.state.level, KEY);
  expect(lvl).toBe(9);
  await toResults(page, 2);
  const saved = await page.evaluate(() => Object.entries(localStorage).map(([k, v]) => `${k}=${v}`).join('\n'));
  expect(saved).toContain('bs_09');
  expect(errors).toEqual([]);
});
