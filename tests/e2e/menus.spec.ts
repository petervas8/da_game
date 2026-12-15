import { expect, test, type Page } from '@playwright/test';
import type { ButtonId, PlayerSlot } from '../../src/core/contracts';

const url = '/?fast=1&mute=1&seed=1';

async function frames(page: Page, count = 4) {
  await page.evaluate(async n => {
    const game = (window as any).__AA__.game;
    for (let i = 0; i < n; i++) await new Promise(resolve => game.events.once('poststep', resolve));
  }, count);
}

async function scene(page: Page, key: string) {
  await expect.poll(() => page.evaluate(() => (window as any).__AA__?.scene()), { timeout: 15000 }).toBe(key);
  await frames(page);
}

async function tap(page: Page, button: ButtonId, ...players: number[]) {
  await page.evaluate(({ button, players }) => {
    for (const i of players) (window as any).__pads[i].tap(button, 2);
  }, { button, players: players.length ? players : [0] });
  await frames(page, 3);
}

async function shot(page: Page, name: string) {
  await page.locator('canvas').screenshot({ path: `test-results/screens/menus_${name}.png` });
}

async function seats(page: Page): Promise<PlayerSlot[]> {
  return page.evaluate(() => (window as any).__AA__.session.snapshot());
}

async function boot(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', e => { errors.push(String(e)); console.error(e); });
  page.on('console', m => {
    if (m.location().url.endsWith('favicon.ico')) return;
    if (m.type() === 'error' || /Texture .* has no frame/.test(m.text())) errors.push(m.text());
  });
  // Keep unrelated hot reloads from restarting a four-seat match.
  await page.routeWebSocket(/\/\?token=/, () => {});
  await page.goto(url);
  await scene(page, 'Title');
  return errors;
}

async function connect(page: Page, n: number) {
  await page.evaluate(count => {
    const w = window as any;
    w.__pads = Array.from({ length: count }, (_, i) => w.__AA__.input.addVirtualDevice('virt' + i));
  }, n);
}

// Drive the real game through its fixed steps with bot moves on each virtual pad.
// Only the time between frames is removed. The match still produces its own result.
async function finishRange(page: Page) {
  await scene(page, 'TriggerFrenzy');
  await page.waitForFunction(() => (window as any).__AA__.game.scene.getScene('TriggerFrenzy').phase === 'playing');
  await page.evaluate(() => {
    const w = window as any;
    const sc = w.__AA__.game.scene.getScene('TriggerFrenzy');
    for (let i = 0; i < 18000 && sc.phase === 'playing'; i++) {
      w.__pads.forEach((pad: any, p: number) => {
        const f = sc.botInput(p, p === 2 ? 3 : 1);
        pad.setMove(f.moveX, f.moveY);
        pad.setButton('b', f.held.b);
        pad.setButton('a', f.pressed.a);
      });
      sc.sys.step(performance.now(), 1000 / 60);
    }
    w.__pads.forEach((pad: any) => pad.reset());
  });
  await scene(page, 'Results');
}

test('pad tour, keyboard conflicts and saved preferences', async ({ page }) => {
  const errors = await boot(page);
  await shot(page, 'title');
  await connect(page, 1);
  await tap(page, 'start');
  await scene(page, 'MainMenu');
  await page.waitForTimeout(500);
  await shot(page, 'main_menu');
  await tap(page, 'down');
  for (const key of ['Gallery', 'Settings', 'Controls', 'Credits']) {
    await tap(page, 'down');
    await tap(page, 'a');
    await scene(page, key);
    await shot(page, key.toLowerCase());
    if (key === 'Gallery') {
      await tap(page, 'left');
      await tap(page, 'x');
      await tap(page, 'y');
      await tap(page, 'a');
      expect(await page.evaluate(() => (window as any).__AA__.game.scene.getScene('Gallery').figure.sprite.texture.key)).toBe('slayclaus_v1'); // left from the first hero wraps to the last one
    } else if (key === 'Settings') {
      await tap(page, 'left');
      expect(await page.evaluate(() => (window as any).__AA__.settings.get('masterVolume'))).toBe(0.7);
      await tap(page, 'up');
      await tap(page, 'a');
      await tap(page, 'b');
      await scene(page, 'Settings');
    } else if (key === 'Controls') {
      await tap(page, 'a');
      await page.keyboard.press('k');
      await frames(page);
      expect(await page.evaluate(() => ['kb1','kb2'].map(k => (window as any).__AA__.input.getBindings(k).a[0]))).toEqual(['KeyK','KeyF']);
    } else {
      await tap(page, 'a');
      for (let i = 0; i < 9; i++) await tap(page, 'down');
      await shot(page, 'credits_end');
    }
    await tap(page, 'b');
    await scene(page, 'MainMenu');
  }
  await tap(page, 'down');
  await tap(page, 'down');
  await tap(page, 'a');
  await expect.poll(() => page.evaluate(() => (window as any).__AA__.flow.step)).toBe('tournamentSetup');
  await page.reload();
  await scene(page, 'Title');
  expect(await page.evaluate(() => (window as any).__AA__.settings.get('masterVolume'))).toBe(0.7);
  expect(await page.evaluate(() => (window as any).__AA__.input.getBindings('kb1').a)).toEqual(['KeyK']);
  expect(errors).toEqual([]);
});

test('four pads, shared hero, two complete matches and a return to the game grid', async ({ page }) => {
  test.setTimeout(150000);
  const errors = await boot(page);
  await connect(page, 4);
  await tap(page, 'a');
  await scene(page, 'MainMenu');
  await tap(page, 'a');
  await scene(page, 'GameSelect');
  await page.waitForTimeout(500);
  await shot(page, 'game_select');
  await tap(page, 'left');
  await shot(page, 'game_select_range');
  await tap(page, 'a');
  await scene(page, 'Lobby');
  await tap(page, 'a', 0, 1, 2, 3);
  expect((await seats(page)).map(s => s.deviceId)).toEqual(['virt0', 'virt1', 'virt2', 'virt3']);
  await tap(page, 'b', 3);
  await tap(page, 'b', 2);
  await shot(page, 'lobby_left_toast');
  await tap(page, 'x');
  await tap(page, 'y');
  expect((await seats(page))[2]).toMatchObject({ isBot: true, botLevel: 3 });
  await tap(page, 'a');
  await page.waitForTimeout(600);
  await shot(page, 'lobby');
  await tap(page, 'r');
  await tap(page, 'a', 2, 3);
  expect((await seats(page)).map(s => s.deviceId)).toEqual(['virt0', 'virt1', 'virt2', 'virt3']);
  await page.evaluate(() => (window as any).__AA__.input.removeVirtualDevice('virt2'));
  expect((await seats(page))[2].connected).toBe(false);
  await page.evaluate(() => {
    const w = window as any;
    w.__pads[2] = w.__AA__.input.addVirtualDevice('virt2');
  });
  expect((await seats(page))[2].connected).toBe(true);
  await tap(page, 'start');
  await scene(page, 'CharacterSelect');
  await tap(page, 'right', 0, 1, 2, 3);
  // The grid has 6 columns: tuxinator (col 4) needs a second step to wrap to the first hero.
  await tap(page, 'right', 1);
  await tap(page, 'left', 0);
  await tap(page, 'a', 0, 1);
  const picks = await seats(page);
  expect(picks.slice(0, 2).map(s => s.characterId)).toEqual(['mcpain', 'mcpain']);
  expect(picks.slice(0, 2).map(s => s.variant)).toEqual([0, 1]);
  expect(await page.evaluate(() => (window as any).__AA__.game.scene.getScene('CharacterSelect').panels[1].hero.sprite.texture.key)).toBe('mcpain_v1');
  await tap(page, 'b', 1);
  await page.waitForTimeout(650);
  await shot(page, 'character_select');
  await tap(page, 'a', 2, 3);
  await scene(page, 'CharacterSelect');
  await tap(page, 'a', 1);
  await tap(page, 'start');
  await scene(page, 'MatchSettings');
  await tap(page, 'down');
  await tap(page, 'down'); // row 1 is "Start at level" since Update 2
  await tap(page, 'right');
  await shot(page, 'match_settings');
  await tap(page, 'start');
  await finishRange(page);
  const first = await page.evaluate(() => (window as any).__AA__.flow.currentConfig);
  expect(first.settings.difficulty).toBe('hard');
  await shot(page, 'results');
  await tap(page, 'a');
  await finishRange(page);
  const second = await page.evaluate(() => (window as any).__AA__.flow.currentConfig);
  expect(second).toEqual({ ...first, seed: expect.any(Number) });
  expect(first.seed).not.toBe(second.seed);
  expect(await page.evaluate(() => (window as any).__AA__.flow.lastResult.placements)).toHaveLength(4);
  await tap(page, 'b');
  await scene(page, 'GameSelect');
  expect(errors).toEqual([]);
});

test('keyboard, reduced motion at 2x, automatic rival and CPU hero selection', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const errors = await boot(page);
  await page.evaluate(() => (window as any).__AA__.settings.set('reducedMotion', true));
  const key = async (code: string) => { await page.keyboard.press(code); await frames(page); };
  await key('Space');
  await scene(page, 'MainMenu');
  await expect(page.locator('canvas')).toHaveCSS('width', '1920px');
  await shot(page, 'main_2x');
  await key('f');
  await scene(page, 'GameSelect');
  await key('s');
  await key('a');
  await key('f');
  await scene(page, 'Lobby');
  await key('f');
  await key('f');
  await scene(page, 'CharacterSelect');
  const bot = (await seats(page))[1];
  expect(bot.isBot).toBe(true);
  await key('e');
  expect((await seats(page))[1].characterId).not.toBe(bot.characterId);
  await key('h');
  await page.waitForTimeout(550);
  await shot(page, 'arena_2x');
  await key('f');
  await scene(page, 'MatchSettings');
  await key('r');
  await scene(page, 'CharacterSelect');
  await key('r');
  await scene(page, 'Lobby');
  await key('r');
  await key('r');
  await scene(page, 'GameSelect');
  await key('r');
  await scene(page, 'MainMenu');
  expect(errors).toEqual([]);
});
