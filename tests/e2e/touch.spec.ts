/**
 * Phone journeys with mobile emulation (landscape 844x390, touch only): the controls appear by
 * themselves, taps drive the menus into a match, the Touch controls setting hides them, and a
 * desktop browser never shows them in Auto.
 */
import { expect, test, type Page } from '@playwright/test';

const SHOTS = 'art_src/review/u2';
const URL = '/?fast=1&mute=1&seed=1';

async function frames(page: Page, count = 4) {
  await page.evaluate(async (n) => {
    const game = (window as any).__AA__.game;
    for (let i = 0; i < n; i++) await new Promise((resolve) => game.events.once('poststep', resolve));
  }, count);
}

async function waitScene(page: Page, key: string) {
  await expect.poll(() => page.evaluate(() => (window as any).__AA__?.scene()), { timeout: 25_000 }).toBe(key);
  await frames(page);
  await page.waitForTimeout(500); // the iris wipe ignores input until it is done
}

async function boot(page: Page, url = URL) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.location().url.endsWith('favicon.ico')) return;
    // Only real errors, and missing-frame warnings for the card's own textures (other warnings come from game art in flux).
    if (m.type() === 'error' || /has no frame.*\brc_/.test(m.text())) errors.push(m.text());
  });
  await page.routeWebSocket(/\/\?token=/, () => {});
  await page.goto(url);
  await waitScene(page, 'Title');
  return errors;
}

/** One finger tap on an on-screen button (a real touch event, not a script shortcut). */
async function press(page: Page, b: string, holdMs = 60) {
  const box = await page.locator(`#aa-touch [data-b="${b}"]`).boundingBox();
  if (!box) throw new Error(`no touch button ${b}`);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.touchscreen.tap(x, y);
  await page.waitForTimeout(holdMs);
  await frames(page, 3);
}

async function seats(page: Page): Promise<{ index: number; deviceId: string | null }[]> {
  return page.evaluate(() => (window as any).__AA__.session.snapshot());
}

test.describe('phone', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });

  test('controls appear on their own and P1 is the touch pad', async ({ page }) => {
    const errors = await boot(page);
    await expect(page.locator('#aa-touch')).toBeVisible();
    for (const b of ['a', 'b', 'x', 'y', 'start']) await expect(page.locator(`#aa-touch [data-b="${b}"]`)).toBeVisible();
    // A / B / X / Y are at least 56 CSS px
    for (const b of ['a', 'b', 'x', 'y']) {
      const box = (await page.locator(`#aa-touch [data-b="${b}"]`).boundingBox())!;
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(56);
    }
    expect(await seats(page)).toMatchObject([{ index: 0, deviceId: 'touch' }]);
    // no scroll, no zoom
    expect(await page.evaluate(() => [document.documentElement.scrollHeight <= innerHeight, visualViewport?.scale])).toEqual([true, 1]);
    expect(errors).toEqual([]);
  });

  test('taps drive the menus into a match, then the stick moves the hero', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = await boot(page);
    await press(page, 'a'); // Title -> Main menu
    await waitScene(page, 'MainMenu');
    await press(page, 'a'); // Quick Play
    await waitScene(page, 'GameSelect');
    await press(page, 'a'); // first game
    await waitScene(page, 'Lobby');
    await page.screenshot({ path: `${SHOTS}/touch_lobby.png` });
    // P1 (touch) is already seated: A = ready, then A locks the hero, Start moves on
    for (let i = 0; i < 14; i++) {
      const s = await page.evaluate(() => (window as any).__AA__.scene());
      if (!['Lobby', 'CharacterSelect', 'MatchSettings'].includes(s)) break;
      if (s === 'Lobby') await press(page, 'a', 200);
      else if (s === 'CharacterSelect') {
        await press(page, 'a', 200);
        await press(page, 'start', 200);
      } else await press(page, 'start', 200);
      await page.waitForTimeout(700);
    }
    const sceneKey = await page.evaluate(() => (window as any).__AA__.scene());
    expect(['MazeMayhem', 'TriggerFrenzy', 'BombSquad', 'BridgeBrawl', 'ChaosCrew', 'ActionArena']).toContain(sceneKey);
    await expect.poll(() => page.evaluate((k) => (window as any).__AA__.game.scene.getScene(k).phase, sceneKey), { timeout: 30_000 }).toBe('playing');

    // stick: a finger on the left half, dragged right, shows up as touch-device movement
    const vp = page.viewportSize()!;
    const cdp = await page.context().newCDPSession(page);
    const x0 = vp.width * 0.18;
    const y0 = vp.height * 0.6;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + 60, y: y0, id: 1 }] });
    await frames(page, 3);
    const moved = await page.evaluate(() => (window as any).__AA__.input.sample('touch').moveX);
    expect(moved).toBeGreaterThan(0.5);
    await page.screenshot({ path: `${SHOTS}/touch_in_game.png` });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await frames(page, 3);
    expect((await page.evaluate(() => (window as any).__AA__.input.sample('touch').moveX))).toBe(0);
    expect(errors).toEqual([]);
  });

  test('two fingers at once: stick and a button together', async ({ page }) => {
    await boot(page);
    const vp = page.viewportSize()!;
    const a = (await page.locator('#aa-touch [data-b="a"]').boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: vp.width * 0.2, y: vp.height * 0.6, id: 1 }, { x: a.x + a.width / 2, y: a.y + a.height / 2, id: 2 }],
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: vp.width * 0.2, y: vp.height * 0.6 - 60, id: 1 }, { x: a.x + a.width / 2, y: a.y + a.height / 2, id: 2 }],
    });
    await frames(page, 2);
    const f = await page.evaluate(() => {
      const i = (window as any).__AA__.input;
      const fr = i.sample('touch');
      return { moveY: fr.moveY, aHeld: fr.held.a };
    });
    expect(f.moveY).toBeLessThan(-0.5);
    expect(f.aHeld).toBe(true);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  });

  test('setting Off hides the controls and frees the seat; On brings them back', async ({ page }) => {
    await boot(page);
    await expect(page.locator('#aa-touch')).toBeVisible();
    await page.evaluate(() => (window as any).__AA__.settings.set('touchControls', 'off'));
    await expect(page.locator('#aa-touch')).toHaveCount(0);
    expect(await seats(page)).toEqual([]);
    await page.evaluate(() => (window as any).__AA__.settings.set('touchControls', 'on'));
    await expect(page.locator('#aa-touch')).toBeVisible();
    expect(await seats(page)).toMatchObject([{ index: 0, deviceId: 'touch' }]);
  });

  test('Off from the start (saved setting): no controls on a phone', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('action-arcade.settings.v1', JSON.stringify({ version: 1, data: { touchControls: 'off' } }));
    });
    await boot(page);
    await expect(page.locator('#aa-touch')).toHaveCount(0);
    expect(await seats(page)).toEqual([]);
  });

  test('portrait shows the turn-your-phone hint', async ({ page }) => {
    await boot(page);
    await expect(page.locator('#aa-rotate')).toBeHidden();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('#aa-rotate')).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/touch_portrait.png` });
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator('#aa-rotate')).toBeHidden();
  });
});

test.describe('desktop', () => {
  test('Auto shows no touch controls with a mouse and keyboard', async ({ page }) => {
    await boot(page);
    await expect(page.locator('#aa-touch')).toHaveCount(0);
    expect(await seats(page)).toEqual([]);
    // but the setting can force them on
    await page.evaluate(() => (window as any).__AA__.settings.set('touchControls', 'on'));
    await expect(page.locator('#aa-touch')).toBeVisible();
  });
});
