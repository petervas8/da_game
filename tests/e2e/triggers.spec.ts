/**
 * L2 / R2 (ARENA_V2 section 1): the touch layer shows eight buttons only when a game lists them,
 * the Controls screen lists and remaps the new buttons, and nothing changes for the other games.
 * The eight-button game is a fixture: maze-mayhem's controls list is patched in the page before launch.
 */
import { expect, test, type Page } from '@playwright/test';

const SHOTS = 'art_src/review/arena_v2';
const URL = '/?fast=1&mute=1&seed=1&dev=1';
const EIGHT = ['a', 'b', 'x', 'y', 'l', 'r', 'l2', 'r2'];

async function frames(page: Page, count = 4) {
  await page.evaluate(async (n) => {
    const game = (window as any).__AA__.game;
    for (let i = 0; i < n; i++) await new Promise((resolve) => game.events.once('poststep', resolve));
  }, count);
}

async function boot(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.location().url.endsWith('favicon.ico')) return;
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.routeWebSocket(/\/\?token=/, () => {});
  await page.goto(URL);
  await page.waitForFunction(() => (window as any).__AA__?.scene() === 'DevLauncher');
  await frames(page);
  return errors;
}

/** Patch the page's control list for maze-mayhem, seat a bot next to the touch pad and launch it. */
async function launchMaze(page: Page, eightButtons: boolean) {
  await page.evaluate(async (eight) => {
    const aa = (window as any).__AA__;
    if (eight) {
      const path = '/src/core/game/catalog.ts'; // a variable, so TypeScript does not try to resolve a browser URL
      const catalog = await import(/* @vite-ignore */ path);
      catalog.getGameDef('maze-mayhem').controls.push(
        { button: 'l', label: 'Throw' }, { button: 'r', label: 'Weapon' },
        { button: 'l2', label: 'Super' }, { button: 'r2', label: 'Block' },
      );
    }
    if (aa.session.size === 0) aa.session.join('touch');
    aa.session.addBot(1);
    aa.flow.launch('maze-mayhem', {});
  }, eightButtons);
  await expect.poll(() => page.evaluate(() => (window as any).__AA__.flow.step)).toBe('match');
  await frames(page, 6);
}

async function boxes(page: Page, ids: string[]) {
  const out: Record<string, { x: number; y: number; width: number; height: number }> = {};
  for (const b of ids) {
    const box = await page.locator(`#aa-touch [data-b="${b}"]`).boundingBox();
    if (!box) throw new Error(`button ${b} is not visible`);
    out[b] = box;
  }
  return out;
}

test.describe('phone, eight buttons', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });

  test('a game that lists L1 R1 L2 R2 gets all eight, they do not overlap, and they work', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = await boot(page);
    // Menus: no optional buttons
    for (const b of ['l', 'r', 'l2', 'r2']) await expect(page.locator(`#aa-touch [data-b="${b}"]`)).toBeHidden();
    await launchMaze(page, true);

    for (const size of [{ width: 844, height: 390 }, { width: 667, height: 375 }, { width: 932, height: 430 }, { width: 740, height: 360 }]) {
      await page.setViewportSize(size);
      await frames(page, 3);
      const all = await boxes(page, [...EIGHT, 'start']);
      const names = Object.keys(all);
      for (const n of names) {
        const r = all[n];
        expect(r.x, `${n} left edge at ${size.width}`).toBeGreaterThanOrEqual(0);
        expect(r.y, `${n} top edge at ${size.width}`).toBeGreaterThanOrEqual(0);
        expect(r.x + r.width, `${n} right edge at ${size.width}`).toBeLessThanOrEqual(size.width);
        expect(r.y + r.height, `${n} bottom edge at ${size.width}`).toBeLessThanOrEqual(size.height);
        expect(Math.min(r.width, r.height), `${n} touch size`).toBeGreaterThanOrEqual(['a', 'b', 'x', 'y'].includes(n) ? 56 : 40);
      }
      // Face buttons are circles (their bounding boxes overlap at the corners of the diamond), pills are rectangles.
      const round = new Set(['a', 'b', 'x', 'y']);
      const nearest = (r: { x: number; y: number; width: number; height: number }, cx: number, cy: number) =>
        Math.hypot(Math.max(r.x, Math.min(cx, r.x + r.width)) - cx, Math.max(r.y, Math.min(cy, r.y + r.height)) - cy);
      for (let i = 0; i < names.length; i++) {
        for (let j = i + 1; j < names.length; j++) {
          const p = all[names[i]];
          const q = all[names[j]];
          let apart: boolean;
          if (round.has(names[i]) && round.has(names[j])) {
            apart = Math.hypot(p.x + p.width / 2 - q.x - q.width / 2, p.y + p.height / 2 - q.y - q.height / 2) >= p.width - 1;
          } else if (round.has(names[i]) || round.has(names[j])) {
            const [c, r] = round.has(names[i]) ? [p, q] : [q, p];
            apart = nearest(r, c.x + c.width / 2, c.y + c.height / 2) >= c.width / 2;
          } else {
            apart = p.x + p.width <= q.x || q.x + q.width <= p.x || p.y + p.height <= q.y || q.y + q.height <= p.y;
          }
          expect(apart, `${names[i]} overlaps ${names[j]} at ${size.width}x${size.height}`).toBe(true);
        }
      }
    }
    await page.setViewportSize({ width: 844, height: 390 });
    await frames(page, 3);
    await expect(page.locator('#aa-touch [data-b="l"]')).toHaveText('L1');
    await expect(page.locator('#aa-touch [data-b="r2"]')).toHaveText('R2');
    await page.screenshot({ path: `${SHOTS}/touch_8_buttons.png` });

    // Two fingers: R2 (block) held while a face button is tapped; L2 is its own button.
    const b = await boxes(page, ['r2', 'l2', 'x']);
    const mid = (r: { x: number; y: number; width: number; height: number }) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...mid(b.r2), id: 1 }, { ...mid(b.x), id: 2 }] });
    await frames(page, 3);
    const held = await page.evaluate(() => {
      const f = (window as any).__AA__.input.sample('touch');
      return { r2: f.held.r2, l2: f.held.l2, x: f.held.x, menuR: (window as any).__AA__.input.menu('touch').r };
    });
    expect(held).toEqual({ r2: true, l2: false, x: true, menuR: false });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...mid(b.l2), id: 3 }] });
    await frames(page, 3);
    expect(await page.evaluate(() => (window as any).__AA__.input.sample('touch').held.l2)).toBe(true);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await frames(page, 3);
    expect(await page.evaluate(() => (window as any).__AA__.input.sample('touch').held.l2)).toBe(false);
    expect(errors).toEqual([]);
  });

  test('a game without L2 / R2 shows none, and the extra buttons leave with the match', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = await boot(page);
    await launchMaze(page, false);
    for (const b of ['l2', 'r2']) await expect(page.locator(`#aa-touch [data-b="${b}"]`)).toBeHidden();
    // L and R keep their old plain names when there are no triggers
    expect(await page.evaluate(() => [...document.querySelectorAll('#aa-touch [data-b=l],#aa-touch [data-b=r]')].map((e) => e.textContent))).toEqual(['L', 'R']);
    await page.screenshot({ path: `${SHOTS}/touch_game_without_triggers.png` });
    expect(errors).toEqual([]);
  });
});

test.describe('controls screen', () => {
  test('lists L2 / R2 and remaps them', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = await boot(page);
    await page.evaluate(() => {
      const w = window as any;
      w.__pad = w.__AA__.input.addVirtualDevice('virt0');
    });
    const tap = async (b: string) => {
      await page.evaluate((x) => (window as any).__pad.tap(x, 2), b);
      await frames(page, 3);
    };
    // The scene is started directly (the menu walk is covered by menus.spec).
    await page.evaluate(() => (window as any).__AA__.game.scene.start('Controls'));
    await expect.poll(() => page.evaluate(() => (window as any).__AA__.scene())).toBe('Controls');
    await page.waitForTimeout(700);
    await page.locator('canvas').screenshot({ path: `${SHOTS}/controls_screen.png` });

    // Down from row 'a' (4): b x y l r l2 -> 6 presses
    for (let i = 0; i < 6; i++) await tap('down');
    await page.locator('canvas').screenshot({ path: `${SHOTS}/controls_screen_l2_row.png` });
    await tap('a');
    await page.keyboard.press('v');
    await frames(page, 3);
    expect(await page.evaluate(() => ['kb1', 'kb2'].map((k) => (window as any).__AA__.input.getBindings(k).l2))).toEqual([['KeyV'], ['Comma']]);
    await page.locator('canvas').screenshot({ path: `${SHOTS}/controls_screen_after_remap.png` });
    expect(errors).toEqual([]);
  });
});

test.describe('hint bar and rules card with nine hints', () => {
  test('the intro card still fits move + 4 face buttons + L1 R1 L2 R2', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = await boot(page);
    await page.evaluate(async () => {
      const aa = (window as any).__AA__;
      const path = '/src/core/game/catalog.ts'; // a variable, so TypeScript does not try to resolve a browser URL
      const catalog = await import(/* @vite-ignore */ path);
      catalog.getGameDef('maze-mayhem').controls.push(
        { button: 'l', label: 'Throw' }, { button: 'r', label: 'Weapon' },
        { button: 'l2', label: 'Super' }, { button: 'r2', label: 'Block' },
      );
      aa.input.addVirtualDevice('virt0');
      aa.session.join('virt0');
      aa.session.addBot(1);
      aa.flow.launch('maze-mayhem', {});
    });
    await expect.poll(() => page.evaluate(() => (window as any).__AA__.flow.step)).toMatch(/rules|match/);
    await page.waitForTimeout(500);
    await page.locator('canvas').screenshot({ path: `${SHOTS}/rules_card_nine_hints.png` });
    // Every ButtonHints bar in the running scene stays inside the 960 px screen.
    const widths = await page.evaluate(() => {
      const aa = (window as any).__AA__;
      const out: number[] = [];
      for (const sc of aa.game.scene.getScenes(true)) {
        for (const o of sc.children.list) {
          if (o.constructor?.name === 'ButtonHints') {
            const b = o.row.getBounds();
            out.push(b.x < 0 || b.right > 960 ? -1 : b.width);
          }
        }
      }
      return out;
    });
    expect(widths.every((w) => w !== -1)).toBe(true);
    expect(errors).toEqual([]);
  });
});
