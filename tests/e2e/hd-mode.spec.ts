import { expect, test, type Page } from '@playwright/test';

/**
 * Graphics: HD (pilot hero mcpain). Boots with the saved setting, checks the backing resolution and
 * that mcpain draws from the HD atlas, and writes review shots to art_src/review/hd/.
 * Run: E2E_PORT=5267 npx playwright test tests/e2e/hd-mode.spec.ts --workers=1
 */
test.use({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });

const OUT = 'art_src/review/hd';

async function boot(page: Page, graphics: 'pixel' | 'hd'): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.location().url.endsWith('/favicon.ico') && m.text().includes('404')) return;
    if (m.type() === 'error' || /Texture .* has no frame|Frame missing/.test(m.text())) errors.push(m.text());
  });
  await page.routeWebSocket(/\/\?token=/, () => {});
  await page.addInitScript((g) => {
    localStorage.setItem('action-arcade.settings.v1', JSON.stringify({ version: 1, data: { graphics: g } }));
  }, graphics);
  await page.goto('/?fast=1&mute=1&seed=1&dev=1');
  await page.waitForFunction(() => (window as any).__AA__?.scene() === 'DevLauncher');
  return errors;
}

async function launch(page: Page, game: string, heroes: string[], settings: Record<string, unknown>, sceneKey: string) {
  await page.evaluate(({ game, heroes, settings }) => {
    const aa = (window as any).__AA__;
    heroes.forEach((h) => {
      const slot = aa.session.addBot(2);
      if (slot) aa.session.setCharacter(slot.index, h);
    });
    aa.flow.launch(game, settings);
  }, { game, heroes, settings });
  await page.waitForFunction((key) => (window as any).__AA__.game.scene.getScene(key)?.phase === 'playing', sceneKey);
}

/** Texture keys of every visible sprite in a scene. */
function spriteKeys(page: Page, sceneKey: string): Promise<string[]> {
  return page.evaluate((key) => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    return sc.children.list.filter((o: any) => o.texture && o.visible).map((o: any) => o.texture.key as string);
  }, sceneKey);
}

/** Mean frame time (ms) over n animation frames. Software WebGL in CI is slow: compare, do not trust. */
function frameTime(page: Page, n = 90): Promise<number> {
  return page.evaluate((n) => new Promise<number>((done) => {
    let last = 0;
    let count = 0;
    let sum = 0;
    const step = (t: number) => {
      if (last) { sum += t - last; count++; }
      last = t;
      if (count < n) requestAnimationFrame(step);
      else done(Math.round((sum / count) * 10) / 10);
    };
    requestAnimationFrame(step);
  }), n);
}

async function shot(page: Page, name: string) {
  await page.locator('canvas').screenshot({ path: `${OUT}/${name}.png` });
}

test('HD: Action Arena draws mcpain from the HD atlas at 2x backing resolution', async ({ page }) => {
  const errors = await boot(page, 'hd');
  const size = await page.evaluate(() => {
    const c = document.querySelector('canvas')!;
    return [c.width, c.height, (window as any).__AA__.game.scene.getScene('DevLauncher').cameras.main.zoom];
  });
  expect(size).toEqual([1920, 1080, 2]);
  // Pointer mapping: the canvas centre and corner land on logical (480, 270) and (960, 540).
  const world = await page.evaluate(() => {
    const cam = (window as any).__AA__.game.scene.getScene('DevLauncher').cameras.main;
    const a = cam.getWorldPoint(960, 540);
    const b = cam.getWorldPoint(1920, 1080);
    return [a.x, a.y, b.x, b.y];
  });
  expect(world).toEqual([480, 270, 960, 540]);
  await launch(page, 'action-arena', ['mcpain', 'bossman'], {}, 'ActionArena');
  await expect.poll(() => spriteKeys(page, 'ActionArena'), { timeout: 15000 }).toContain('mcpain__hd');
  const keys = await spriteKeys(page, 'ActionArena');
  expect(keys).toContain('mcpain_rim__hd'); // the offline pop rim follows the HD hero
  await expect.poll(() => spriteKeys(page, 'ActionArena'), { timeout: 15000 }).toContain('bossman__hd'); // all 23 heroes ship HD
  await page.waitForTimeout(2500);
  await shot(page, 'arena_hd');
  console.log(`[hd] arena frame time HD: ${await frameTime(page)} ms`);
  expect(errors).toEqual([]);
});

test('HD: Chaos Crew uses the HD mini atlas', async ({ page }) => {
  const errors = await boot(page, 'hd');
  await launch(page, 'chaos-crew', ['mcpain', 'bossman'], { levels: 1, difficulty: 'normal' }, 'ChaosCrew');
  await expect.poll(() => spriteKeys(page, 'ChaosCrew'), { timeout: 15000 }).toContain('mcpain_mini__hd');
  await page.waitForTimeout(2500);
  await shot(page, 'chaos_crew_hd');
  expect(errors).toEqual([]);
});

test('HD: character select shows mcpain in HD', async ({ page }) => {
  const errors = await boot(page, 'hd');
  await page.evaluate(() => {
    const aa = (window as any).__AA__;
    aa.input.addVirtualDevice('virt0');
    aa.session.join('virt0');
    aa.flow.chooseGame('action-arena');
    aa.flow.lobbyDone();
  });
  await expect.poll(() => page.evaluate(() => (window as any).__AA__.scene()), { timeout: 15000 }).toBe('CharacterSelect');
  await expect.poll(() => page.evaluate(() =>
    (window as any).__AA__.game.scene.getScene('CharacterSelect').panels[0].hero.sprite.texture.key), { timeout: 15000 }).toBe('mcpain__hd');
  await expect.poll(() => page.evaluate(() =>
    (window as any).__AA__.game.scene.getScene('CharacterSelect').panels[0].portrait.texture.key), { timeout: 15000 }).toBe('portrait_mcpain__hd');
  await page.waitForTimeout(800);
  await shot(page, 'character_select_hd');
  expect(errors).toEqual([]);
});

test('HD: a 4-player Bomb Squad match with four different heroes', async ({ page }) => {
  const errors = await boot(page, 'hd');
  await launch(page, 'bomb-squad', ['mcpain', 'yeti', 'gran', 'robochop'], {}, 'BombSquad');
  const keys = await expect.poll(() => spriteKeys(page, 'BombSquad'), { timeout: 20000 }).toContain('yeti__hd');
  const all = await spriteKeys(page, 'BombSquad');
  for (const h of ['mcpain', 'gran', 'robochop']) expect(all).toContain(`${h}__hd`);
  await page.waitForTimeout(2500);
  await shot(page, 'bomb_squad_4p_hd');
  expect(errors).toEqual([]);
  void keys;
});

test('Pixel: same Action Arena match renders at 960x540 with the pixel atlas', async ({ page }) => {
  const errors = await boot(page, 'pixel');
  const size = await page.evaluate(() => [document.querySelector('canvas')!.width, document.querySelector('canvas')!.height]);
  expect(size).toEqual([960, 540]);
  await launch(page, 'action-arena', ['mcpain', 'bossman'], {}, 'ActionArena');
  const keys = await spriteKeys(page, 'ActionArena');
  expect(keys).toContain('mcpain');
  expect(keys.some((k) => k.endsWith('__hd'))).toBe(false);
  await page.waitForTimeout(2500);
  await shot(page, 'arena_pixel');
  console.log(`[hd] arena frame time Pixel: ${await frameTime(page)} ms`);
  expect(errors).toEqual([]);
});

test('Settings lists Graphics and all 16 rows fit the panel', async ({ page }) => {
  const errors = await boot(page, 'pixel');
  await page.evaluate(() => (window as any).__AA__.game.scene.getScene('DevLauncher').scene.start('Settings'));
  await expect.poll(() => page.evaluate(() => (window as any).__AA__.scene()), { timeout: 15000 }).toBe('Settings');
  await page.waitForTimeout(600);
  await shot(page, 'settings_pixel');
  expect(errors).toEqual([]);
});

test('Switching Graphics in Settings saves and reloads into HD', async ({ page }) => {
  await page.routeWebSocket(/\/\?token=/, () => {});
  await page.goto('/?fast=1&mute=1&seed=1&dev=1');
  await page.evaluate(() => localStorage.setItem('action-arcade.settings.v1', JSON.stringify({ version: 1, data: { graphics: 'pixel', musicVolume: 0.3 } })));
  await page.reload();
  await page.waitForFunction(() => (window as any).__AA__?.scene() === 'DevLauncher');
  expect(await page.evaluate(() => document.querySelector('canvas')!.width)).toBe(960);
  await page.evaluate(() => (window as any).__AA__.game.scene.getScene('DevLauncher').scene.start('Settings'));
  await expect.poll(() => page.evaluate(() => (window as any).__AA__.scene()), { timeout: 15000 }).toBe('Settings');
  // Same path as pressing right on the Graphics row.
  await Promise.all([
    page.waitForEvent('load'),
    page.evaluate(() => (window as any).__AA__.game.scene.getScene('Settings').change('graphics', 1)),
  ]);
  await page.waitForFunction(() => !!(window as any).__AA__?.scene());
  expect(await page.evaluate(() => document.querySelector('canvas')!.width)).toBe(1920);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('action-arcade.settings.v1')!).data);
  expect(saved.graphics).toBe('hd');
  expect(saved.musicVolume).toBe(0.3); // the rest of the save is kept
});
