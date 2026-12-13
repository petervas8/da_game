/**
 * Smoke journey: boot -> DevLauncher -> two virtual players join -> stub match (intro, countdown,
 * play, pause, resume, finish) -> whatever flow.matchFinished leads to (Results, or the DevLauncher
 * fallback while Results is not built). Screenshots: test-results/screens/.
 */
import { expect, test, type Page } from '@playwright/test';

const SHOTS = 'test-results/screens';
const GAME_SCENE = 'MazeMayhem';
const BOMB_SCENE = 'BombSquad';

/** Ends the running match from outside, through the real MatchScene hand-over (all games are real now). */
async function forceFinish(page: Page, key: string, scores: number[]): Promise<void> {
  await page.evaluate(([k, sc]) => {
    const placements = (sc as number[]).map((score, i) => ({ playerIndex: i, rank: i + 1, score }));
    (window as any).__AA__.game.scene.getScene(k).finishMatch(placements);
  }, [key, scores] as const);
}

type Btn = 'a' | 'b' | 'x' | 'y' | 'l' | 'r' | 'start' | 'select' | 'up' | 'down' | 'left' | 'right';

async function scene(page: Page): Promise<string> {
  return page.evaluate(() => (window as any).__AA__.scene());
}

async function waitScene(page: Page, key: string): Promise<void> {
  await page.waitForFunction((k) => (window as any).__AA__?.scene() === k, key, { timeout: 20_000 });
}

async function phase(page: Page): Promise<string> {
  return page.evaluate((k) => (window as any).__AA__.game.scene.getScene(k)?.phase ?? '', GAME_SCENE);
}

async function waitPhase(page: Page, p: string): Promise<void> {
  await page.waitForFunction(
    ([k, want]) => (window as any).__AA__.game.scene.getScene(k)?.phase === want,
    [GAME_SCENE, p],
    { timeout: 20_000 },
  );
}

async function tap(page: Page, pad: string, b: Btn, frames = 3): Promise<void> {
  await page.evaluate(([id, btn, f]) => (window as any).__pads[id].tap(btn, f), [pad, b, frames] as const);
  // let the press be seen and released before the next one
  await page.waitForTimeout(120);
}

async function shot(page: Page, name: string): Promise<void> {
  await page.locator('canvas').screenshot({ path: `${SHOTS}/${name}.png` });
}

test('boot, join two virtual pads, play a match to the end', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto('/?fast=1&mute=1&seed=1&dev=1');
  await waitScene(page, 'DevLauncher');
  await page.waitForTimeout(300);
  await shot(page, '01_launcher_empty');

  await page.evaluate(() => {
    const aa = (window as any).__AA__;
    (window as any).__pads = { p1: aa.input.addVirtualDevice('virt0'), p2: aa.input.addVirtualDevice('virt1') };
  });
  await tap(page, 'p1', 'a');
  await tap(page, 'p2', 'a');
  await expect.poll(() => page.evaluate(() => (window as any).__AA__.session.size)).toBe(2);
  // P2 picks the same hero as P1 to show the variant rule, then one step away and back
  const p1Hero = await page.evaluate(() => (window as any).__AA__.session.seats[0].characterId);
  await page.evaluate((id) => (window as any).__AA__.session.setCharacter(1, id), p1Hero);
  const variants = await page.evaluate(() => (window as any).__AA__.session.seats.map((s: any) => s.variant));
  expect(new Set(variants).size).toBe(2);
  await tap(page, 'p2', 'right');
  await page.waitForTimeout(200);
  await shot(page, '02_launcher_two_seats');

  // Start the focused game (Maze Mayhem) with P1's A.
  await tap(page, 'p1', 'a');
  await waitScene(page, GAME_SCENE);
  await shot(page, '03_match_intro');
  await waitPhase(page, 'playing');

  // Run, hop and attack.
  await page.evaluate(() => (window as any).__pads.p1.setMove(1, 0));
  await page.evaluate(() => (window as any).__pads.p2.setMove(-1, 0));
  await page.waitForTimeout(400);
  await tap(page, 'p1', 'a');
  await tap(page, 'p2', 'x');
  await page.evaluate(() => {
    (window as any).__pads.p1.setMove(0, 0);
    (window as any).__pads.p2.setMove(0, 0);
  });
  await tap(page, 'p2', 'y');
  await page.waitForTimeout(60);
  await shot(page, '04_match_playing');

  // Pause by P2, check the overlay, resume with B.
  await tap(page, 'p2', 'start');
  await waitPhase(page, 'paused');
  await page.waitForTimeout(150);
  await shot(page, '05_match_paused');
  await tap(page, 'p2', 'b');
  await waitPhase(page, 'playing');

  // End the match from outside: P1 wins with 5.
  await forceFinish(page, GAME_SCENE, [5, 0]);
  await waitPhase(page, 'finished');
  await page.waitForTimeout(150);
  await shot(page, '06_match_finished');

  // Hand-over: Results if it exists, otherwise the DevLauncher fallback.
  await page.waitForFunction(
    (k) => (window as any).__AA__.scene() !== k,
    GAME_SCENE,
    { timeout: 20_000 },
  );
  const after = await scene(page);
  expect(['Results', 'DevLauncher']).toContain(after);
  const result = await page.evaluate(() => (window as any).__AA__.flow.lastResult);
  expect(result.gameId).toBe('maze-mayhem');
  expect(result.placements[0]).toMatchObject({ playerIndex: 0, rank: 1, score: 5 });
  await page.waitForTimeout(400);
  await shot(page, '07_after_match');

  // Kit pages, for visual review.
  for (const [i, name] of ['08_kit', '09_fx', '10_heroes', '11_audio'].entries()) {
    if ((await scene(page)) !== 'DevLauncher') break;
    await tap(page, 'p1', 'r');
    await page.waitForTimeout(250);
    if (i === 1) {
      // fire an explosion and a float text on the FX page
      await tap(page, 'p1', 'down');
      await tap(page, 'p1', 'down');
      await tap(page, 'p1', 'a');
      await page.waitForTimeout(60);
    }
    await shot(page, name);
  }

  expect(errors).toEqual([]);
});

test('rematch restarts the same game with a new seed', async ({ page }) => {
  await page.goto('/?fast=1&mute=1&seed=1&dev=1');
  await waitScene(page, 'DevLauncher');
  await page.evaluate(() => {
    const aa = (window as any).__AA__;
    (window as any).__pads = { p1: aa.input.addVirtualDevice('virt0') };
    aa.session.join('virt0');
    aa.session.addBot(1);
    aa.flow.launch('bomb-squad');
  });
  await page.waitForFunction((k) => (window as any).__AA__.scene() === k, BOMB_SCENE, { timeout: 20_000 });
  const seed1 = await page.evaluate(() => (window as any).__AA__.flow.currentConfig.seed);
  // finish quickly from the outside: P1 presses Y until done
  await page.waitForFunction((k) => (window as any).__AA__.game.scene.getScene(k).phase === 'playing', BOMB_SCENE);
  await forceFinish(page, BOMB_SCENE, [1, 0]);
  await page.waitForFunction(() => (window as any).__AA__.flow.step === 'results', null, { timeout: 20_000 });
  await page.evaluate(() => (window as any).__AA__.flow.rematch());
  await page.waitForFunction((k) => (window as any).__AA__.scene() === k, BOMB_SCENE, { timeout: 20_000 });
  const seed2 = await page.evaluate(() => (window as any).__AA__.flow.currentConfig.seed);
  expect(seed2).not.toBe(seed1);
  await page.waitForFunction((k) => (window as any).__AA__.game.scene.getScene(k).phase === 'playing', BOMB_SCENE);
  // the restarted scene has exactly one set of input listeners (no leaks on restart)
  const counts = await page.evaluate(() => {
    const inp = (window as any).__AA__.input;
    return { d: inp.listeners.disconnected.size, c: inp.listeners.connected.size };
  });
  // session/index adds one of each; the match adds one of each
  expect(counts).toEqual({ d: 2, c: 2 });
});
