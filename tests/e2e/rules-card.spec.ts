/**
 * Rules card journeys: it shows before a match for every game, humans tick ready with A, CPUs are
 * ready at once, and the "Rules card: Off" setting skips it. No `?fast=1` here: that flag hides the card.
 */
import { expect, test, type Page } from '@playwright/test';

const SHOTS = 'art_src/review/u2';
const GAMES: [id: string, scene: string][] = [
  ['trigger-frenzy', 'TriggerFrenzy'],
  ['maze-mayhem', 'MazeMayhem'],
  ['bomb-squad', 'BombSquad'],
  ['bridge-brawl', 'BridgeBrawl'],
  ['chaos-crew', 'ChaosCrew'],
  ['action-arena', 'ActionArena'],
];

async function frames(page: Page, count = 4) {
  await page.evaluate(async (n) => {
    const game = (window as any).__AA__.game;
    for (let i = 0; i < n; i++) await new Promise((resolve) => game.events.once('poststep', resolve));
  }, count);
}

async function waitScene(page: Page, key: string) {
  await expect.poll(() => page.evaluate(() => (window as any).__AA__?.scene()), { timeout: 25_000 }).toBe(key);
  await frames(page);
}

async function boot(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.location().url.endsWith('favicon.ico')) return;
    // Only real errors, and missing-frame warnings for the card's own textures (other warnings come from game art in flux).
    if (m.type() === 'error' || /has no frame.*\brc_/.test(m.text())) errors.push(m.text());
  });
  await page.routeWebSocket(/\/\?token=/, () => {});
  await page.goto('/?mute=1&seed=1');
  await waitScene(page, 'Title');
  await page.evaluate(() => {
    const w = window as any;
    w.__pads = [w.__AA__.input.addVirtualDevice('virt0')];
    w.__AA__.session.join('virt0');
    w.__AA__.session.addBot(2);
  });
  return errors;
}

async function launch(page: Page, id: string) {
  await page.evaluate((g) => (window as any).__AA__.flow.launch(g), id);
}

test.describe('rules card', () => {
  test('shows for all six games, A ticks ready, then the match starts', async ({ page }) => {
    const errors = await boot(page);
    for (const [id, sceneKey] of GAMES) {
      await launch(page, id);
      await waitScene(page, 'Rules');
      await page.waitForTimeout(2300); // let the device toast fade before the screenshot
      await page.locator('canvas').screenshot({ path: `${SHOTS}/rules_${id.replace(/-/g, '_')}.png` });
      // the CPU is ready at once, the human is not
      const ready = await page.evaluate(() => (window as any).__AA__.game.scene.getScene('Rules').ready);
      expect(ready[0]).toBe(false);
      expect(ready[1]).toBe(true);
      await page.evaluate(() => (window as any).__pads[0].tap('a', 3));
      await expect.poll(() => page.evaluate(() => (window as any).__AA__.game.scene.getScene('Rules').ready[0]), { timeout: 5000 }).toBe(true);
      await waitScene(page, sceneKey);
      // back to the menus for the next game
      await page.evaluate(() => (window as any).__AA__.flow.toMainMenu());
      await waitScene(page, 'MainMenu');
    }
    expect(errors).toEqual([]);
  });

  test('Start skips the wait for a second human', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => {
      const w = window as any;
      w.__pads.push(w.__AA__.input.addVirtualDevice('virt1'));
      w.__AA__.session.join('virt1');
    });
    await launch(page, 'bomb-squad');
    await waitScene(page, 'Rules');
    await page.evaluate(() => (window as any).__pads[0].tap('a', 3));
    await page.waitForTimeout(500);
    // P2 has not pressed A, so the card is still up
    expect(await page.evaluate(() => (window as any).__AA__.scene())).toBe('Rules');
    await page.evaluate(() => (window as any).__pads[0].tap('start', 3));
    await waitScene(page, 'BombSquad');
  });

  test('setting Off skips the card; First time shows it once', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => (window as any).__AA__.settings.set('rulesCard', 'off'));
    await launch(page, 'trigger-frenzy');
    await waitScene(page, 'TriggerFrenzy');
    await page.evaluate(() => (window as any).__AA__.flow.toMainMenu());
    await waitScene(page, 'MainMenu');

    await page.evaluate(() => (window as any).__AA__.settings.set('rulesCard', 'first'));
    await launch(page, 'trigger-frenzy');
    await waitScene(page, 'Rules');
    await page.evaluate(() => (window as any).__pads[0].tap('a', 3));
    await waitScene(page, 'TriggerFrenzy');
    await page.evaluate(() => (window as any).__AA__.flow.toMainMenu());
    await waitScene(page, 'MainMenu');
    await launch(page, 'trigger-frenzy');
    await waitScene(page, 'TriggerFrenzy'); // seen once: no card the second time
  });

  test('B on the card goes back to match settings', async ({ page }) => {
    await boot(page);
    await launch(page, 'maze-mayhem');
    await waitScene(page, 'Rules');
    await page.evaluate(() => (window as any).__pads[0].tap('b', 3));
    await waitScene(page, 'MatchSettings');
  });

  test('tournament: Next Up, then the card, then the game; B on the card returns to Next Up', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => (window as any).__AA__.flow.beginTournament());
    await waitScene(page, 'NextUp');
    await page.waitForTimeout(600);
    await page.evaluate(() => (window as any).__pads[0].tap('a', 3));
    await waitScene(page, 'Rules');
    await page.waitForTimeout(600);
    await page.evaluate(() => (window as any).__pads[0].tap('b', 3));
    await waitScene(page, 'NextUp');
    await page.waitForTimeout(600);
    await page.evaluate(() => (window as any).__pads[0].tap('a', 3));
    await waitScene(page, 'Rules');
    await page.waitForTimeout(600);
    await page.evaluate(() => (window as any).__pads[0].tap('a', 3));
    const game = await page.evaluate(() => (window as any).__AA__.flow.tournament.currentGame);
    const key = GAMES.find(([id]) => id === game)![1];
    await waitScene(page, key);
  });
});
