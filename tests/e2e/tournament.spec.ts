import { expect, test, type Page } from '@playwright/test';
import type { ButtonId } from '../../src/core/contracts';

const url = '/?fast=1&mute=1&seed=1';

async function frames(page: Page, count = 4) {
  await page.evaluate(async n => {
    const game = (window as any).__AA__.game;
    for (let i = 0; i < n; i++) await new Promise(resolve => game.events.once('poststep', resolve));
  }, count);
}

async function scene(page: Page, key: string) {
  await expect.poll(() => page.evaluate(() => (window as any).__AA__?.scene()), { timeout: 20000 }).toBe(key);
  await frames(page);
}

async function tap(page: Page, button: ButtonId, ...players: number[]) {
  await page.evaluate(({ button, players }) => {
    for (const i of players) (window as any).__pads[i].tap(button, 2);
  }, { button, players: players.length ? players : [0] });
  await frames(page, 3);
}

async function shot(page: Page, name: string) {
  await page.locator('canvas').screenshot({ path: `test-results/screens/tournament_${name}.png` });
}

async function boot(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', e => { errors.push(String(e)); console.error(e); });
  page.on('console', m => {
    if (m.location().url.endsWith('favicon.ico')) return;
    if (m.type() === 'error' || /Texture .* has no frame/.test(m.text())) errors.push(m.text());
  });
  await page.routeWebSocket(/\/\?token=/, () => {});
  await page.goto(url);
  await scene(page, 'Title');
  await page.evaluate(() => {
    const w = window as any;
    w.__pads = [w.__AA__.input.addVirtualDevice('virt0')];
  });
  return errors;
}

async function flowStep(page: Page): Promise<string> {
  return page.evaluate(() => (window as any).__AA__.flow.step);
}

/** Play out whatever match (or heat series) is running by handing the flow a result, best seat last. */
async function finishMatch(page: Page, reverse: boolean) {
  for (let guard = 0; guard < 8; guard++) {
    const cfg = await page.evaluate(() => (window as any).__AA__.flow.currentConfig);
    await scene(page, await page.evaluate(() => (window as any).__AA__.game.scene.getScenes(true)
      .map((s: any) => s.sys.settings.key).filter((k: string) => k !== 'Overlay').pop()));
    await page.waitForTimeout(250);
    await page.evaluate(({ cfg, reverse }) => {
      const order = cfg.players.map((p: any) => p.index);
      if (reverse) order.reverse();
      (window as any).__AA__.flow.matchFinished({
        gameId: cfg.gameId,
        durationMs: 30000,
        placements: order.map((playerIndex: number, i: number) => ({ playerIndex, rank: i + 1, score: 10 - i })),
      });
    }, { cfg, reverse });
    await page.waitForTimeout(150);
    if ((await flowStep(page)) !== 'match') return;
  }
}

async function standingsSettled(page: Page) {
  await expect.poll(() => page.evaluate(() => (window as any).__AA__.game.scene.getScene('TournamentStandings').animating), { timeout: 15000 }).toBe(false);
}

async function playTournament(page: Page, games: number, shots: boolean) {
  for (let g = 0; g < games; g++) {
    await scene(page, 'NextUp');
    await page.waitForTimeout(300);
    if (shots && g < 2) await shot(page, `next_up_${g + 1}`);
    await tap(page, 'a');
    await expect.poll(() => flowStep(page), { timeout: 15000 }).toBe('match');
    await finishMatch(page, g % 2 === 1);
    await scene(page, 'Results');
    expect(await page.evaluate(() => (window as any).__AA__.flow.tournament.played)).toBe(g + 1);
    if (shots && g === 0) { await page.waitForTimeout(500); await shot(page, 'results'); }
    await tap(page, 'a');
    await scene(page, 'TournamentStandings');
    if (shots) {
      await page.waitForTimeout(500);
      await shot(page, `standings_${g + 1}_mid`);
    }
    await standingsSettled(page);
    await page.waitForTimeout(150);
    if (shots) await shot(page, `standings_${g + 1}`);
    await tap(page, 'a');
  }
}

test('three games with a CPU table and Bridge Brawl heats, through the podium to the main menu', async ({ page }) => {
  test.setTimeout(150000);
  const errors = await boot(page);
  await tap(page, 'a');
  await scene(page, 'MainMenu');
  await tap(page, 'down');
  await tap(page, 'a');
  await scene(page, 'TournamentSetup');
  await page.waitForTimeout(400);
  await shot(page, 'setup');
  // Manual order + 3 games: Maze Mayhem, Bridge Brawl, Trigger Frenzy in card order.
  await tap(page, 'down'); // grid row 2
  await tap(page, 'down'); // options
  await tap(page, 'a'); // order -> manual
  await tap(page, 'down');
  await tap(page, 'a');
  await tap(page, 'a'); // length 6 -> 9 -> 3
  await page.waitForTimeout(300);
  await shot(page, 'setup_options');
  expect(await page.evaluate(() => {
    const s = (window as any).game?.scene;
    return (window as any).__AA__.game.scene.getScene('TournamentSetup').setup;
  })).toMatchObject({ order: 'manual', length: 3 });
  await tap(page, 'start');
  await scene(page, 'Lobby');
  await tap(page, 'a');
  await tap(page, 'x');
  await tap(page, 'x');
  await tap(page, 'x');
  expect(await page.evaluate(() => (window as any).__AA__.session.seats.length)).toBe(4);
  await page.waitForTimeout(500);
  await shot(page, 'lobby');
  await tap(page, 'start');
  await scene(page, 'CharacterSelect');
  await tap(page, 'a');
  await scene(page, 'NextUp');
  expect(await page.evaluate(() => (window as any).__AA__.flow.tournament.games)).toEqual(['maze-mayhem', 'bridge-brawl', 'trigger-frenzy']);
  await playTournament(page, 3, true);
  await scene(page, 'TournamentPodium');
  await page.waitForTimeout(1200);
  await shot(page, 'podium_reveal');
  await expect.poll(() => page.evaluate(() => (window as any).__AA__.game.scene.getScene('TournamentPodium').done), { timeout: 15000 }).toBe(true);
  await page.waitForTimeout(600);
  await shot(page, 'podium');
  await tap(page, 'right');
  await tap(page, 'right');
  await tap(page, 'a');
  await scene(page, 'MainMenu');
  expect(await page.evaluate(() => (window as any).__AA__.flow.tournament)).toBeNull();
  expect(errors).toEqual([]);
});

test('one pad and an automatic CPU rival: rematch, then quit from Next Up', async ({ page }) => {
  test.setTimeout(150000);
  const errors = await boot(page);
  await tap(page, 'a');
  await scene(page, 'MainMenu');
  await tap(page, 'down');
  await tap(page, 'a');
  await scene(page, 'TournamentSetup');
  await tap(page, 'down');
  await tap(page, 'down');
  await tap(page, 'down');
  await tap(page, 'a');
  await tap(page, 'a'); // length 3
  await tap(page, 'start');
  await scene(page, 'Lobby');
  await tap(page, 'a');
  await tap(page, 'start');
  await scene(page, 'CharacterSelect');
  await tap(page, 'a');
  await scene(page, 'NextUp');
  expect(await page.evaluate(() => (window as any).__AA__.session.seats.length)).toBe(2);
  await playTournament(page, 3, false);
  await scene(page, 'TournamentPodium');
  await shot(page, 'podium_two');
  await expect.poll(() => page.evaluate(() => (window as any).__AA__.game.scene.getScene('TournamentPodium').done), { timeout: 15000 }).toBe(true);
  await tap(page, 'a'); // Rematch tournament
  await scene(page, 'NextUp');
  expect(await page.evaluate(() => (window as any).__AA__.flow.tournament.played)).toBe(0);
  await tap(page, 'b');
  await page.waitForTimeout(400);
  await shot(page, 'quit_dialog');
  await tap(page, 'down');
  await tap(page, 'a');
  await scene(page, 'MainMenu');
  expect(errors).toEqual([]);
});
