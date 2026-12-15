import { expect, test, type Page } from '@playwright/test';

const KEY = 'ActionArena';
const SHOTS = 'art_src/review/arena_v2';

async function shot(page: Page, name: string): Promise<void> {
  await page.locator('canvas').screenshot({ path: `${SHOTS}/${name}.png` });
}

/** Tap a pad button (held for a few real frames) and let the game loop run a little. */
async function tapPad(page: Page, button: string, waitMs = 160): Promise<void> {
  await page.evaluate((b) => (window as any).__pad.tap(b, 3), button);
  await page.waitForTimeout(waitMs);
}

/** Move the pause-menu focus down until it sits on row `id`. */
async function focusRow(page: Page, id: string): Promise<void> {
  for (let i = 0; i < 12; i++) {
    if ((await page.evaluate((key) => (window as any).__AA__.game.scene.getScene(key).pauseUi.menu.focused.id, KEY)) === id) return;
    await tapPad(page, 'down');
  }
  throw Error(`row ${id} not reachable`);
}

const scene = <T>(page: Page, fn: (sc: any) => T) =>
  page.evaluate(({ key, src }) => {
    const sc = (window as any).__AA__.game.scene.getScene(key);
    // eslint-disable-next-line no-new-func
    return new Function('sc', `return (${src})(sc)`)(sc);
  }, { key: KEY, src: fn.toString() });

async function startTraining(page: Page, hero: string): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.location().url.endsWith('/favicon.ico') && m.text().includes('404')) return;
    if (m.type() === 'error' || /Texture .* has no frame|Frame missing/.test(m.text())) errors.push(m.text());
  });
  await page.routeWebSocket(/\/\?token=/, () => {});
  await page.goto('/?fast=1&mute=1&seed=1&dev=1');
  await page.waitForFunction(() => (window as any).__AA__?.scene() === 'DevLauncher');
  await page.evaluate(({ hero }) => {
    const aa = (window as any).__AA__;
    (window as any).__pad = aa.input.addVirtualDevice('virt0');
    const slot = aa.session.join('virt0');
    aa.session.addBot(2);
    if (hero && slot) aa.session.setCharacter(slot.index, hero);
    aa.flow.launch('action-arena', { mode: 'training', arena: 'rooftop' });
  }, { hero });
  await page.waitForFunction((key) => (window as any).__AA__.game.scene.getScene(key)?.phase === 'playing', KEY);
  return errors;
}

test('training: dummy, input display, combo, move list, reset, hero switch', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await startTraining(page, 'mcpain');

  // it is a training session with a human and a dummy
  const info = await scene(page, (sc) => ({ training: !!sc.training, mode: sc.sim.state.settings.mode, n: sc.sim.state.fighters.length, dummy: sc.training.set.dummy }));
  expect(info).toEqual({ training: true, mode: 'deathmatch', n: 2, dummy: 'stand' });

  // punch the standing dummy: input display fills, combo counter sees the hit
  await scene(page, (sc) => { sc.sim.state.fighters[0].x = 400; sc.sim.state.fighters[1].x = 440; });
  const pad = () => page.evaluate(() => (window as any).__pad);
  void pad;
  for (let i = 0; i < 4; i++) {
    await tapPad(page, 'x');
  }
  await tapPad(page, 'right');
  const seen = await scene(page, (sc) => ({
    rows: sc.training.logs[0].entries.length,
    hits: sc.training.combo.hits,
    dmg: sc.training.combo.damage,
  }));
  expect(seen.rows).toBeGreaterThan(0);
  expect(seen.dmg).toBeGreaterThan(0);
  await shot(page, 'training_input_display_mcpain');

  // pause: the pause menu lists the training rows
  await tapPad(page, 'start');
  await page.waitForFunction((key) => (window as any).__AA__.game.scene.getScene(key).phase === 'paused', KEY);
  const rows = await scene(page, (sc) => sc.pauseUi.menu.items.map((i: any) => i.id));
  expect(rows).toEqual(['resume', 'moves', 'dummy', 'refill', 'meter', 'ammo', 'hitboxes', 'hero', 'reset', 'quit']);
  await shot(page, 'training_pause_menu');

  // change the dummy: right = next mode (crouch), left twice = back to stand then wraps to CPU hard
  await focusRow(page, 'dummy');
  await tapPad(page, 'right');
  expect(await scene(page, (sc) => sc.training.set.dummy)).toBe('crouch');
  await tapPad(page, 'left');
  expect(await scene(page, (sc) => sc.training.set.dummy)).toBe('stand');
  await tapPad(page, 'left');
  expect(await scene(page, (sc) => sc.training.set.dummy)).toBe('cpu3');
  await tapPad(page, 'right');
  // hitbox overlay on: confirm on a value row toggles it
  await focusRow(page, 'hitboxes');
  await tapPad(page, 'a');
  expect(await scene(page, (sc) => sc.training.set.hitboxes)).toBe(true);

  // open the move list (up to "moves")
  await focusRow(page, 'moves');
  await tapPad(page, 'a');
  await page.waitForFunction((key) => !!(window as any).__AA__.game.scene.getScene(key).subPanel, KEY);
  await page.waitForTimeout(100);
  await shot(page, 'training_move_list_mcpain');
  // Back returns to the pause menu
  await tapPad(page, 'b');
  await page.waitForFunction((key) => !!(window as any).__AA__.game.scene.getScene(key).pauseUi && !(window as any).__AA__.game.scene.getScene(key).subPanel, KEY);

  // reset positions: move a fighter, choose Reset, they are back at the start
  await scene(page, (sc) => { sc.sim.state.fighters[0].x = 123; });
  // reset row: from "moves" go down to the "reset" row (7 downs)
  await focusRow(page, 'reset');
  await tapPad(page, 'a');
  await page.waitForFunction((key) => (window as any).__AA__.game.scene.getScene(key).phase === 'playing', KEY);
  const after = await scene(page, (sc) => sc.sim.state.fighters.map((f: any) => Math.round(f.x)));
  // back at the stage's start positions: apart, not where we moved them
  expect(after[0]).not.toBe(123);
  expect(after[1]).not.toBe(443);
  expect(Math.abs(after[1] - after[0])).toBeGreaterThan(300);
  expect(await scene(page, (sc) => sc.training.set.hitboxes)).toBe(true);
  await shot(page, 'training_hitboxes');

  expect(errors).toEqual([]);
});

test('training: move list of a second hero, and a normal match pause has the move list too', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await startTraining(page, 'wuhoo');
  await tapPad(page, 'start');
  await page.waitForFunction((key) => (window as any).__AA__.game.scene.getScene(key).phase === 'paused', KEY);
  await tapPad(page, 'down');
  await tapPad(page, 'a');
  await page.waitForFunction((key) => !!(window as any).__AA__.game.scene.getScene(key).subPanel, KEY);
  await page.waitForTimeout(100);
  await shot(page, 'training_move_list_wuhoo');
  await tapPad(page, 'b');
  await page.waitForFunction((key) => !(window as any).__AA__.game.scene.getScene(key).subPanel && !!(window as any).__AA__.game.scene.getScene(key).pauseUi, KEY);
  // switch hero: pick the next one in the grid; the match restarts with that hero and play resumes
  await focusRow(page, 'hero');
  await tapPad(page, 'a');
  await page.waitForFunction((key) => !!(window as any).__AA__.game.scene.getScene(key).subPanel, KEY);
  await tapPad(page, 'right');
  await tapPad(page, 'a');
  await page.waitForFunction((key) => (window as any).__AA__.game.scene.getScene(key).phase === 'playing', KEY);
  const kit = await scene(page, (sc) => sc.sim.kits[0].id);
  expect(kit).not.toBe('wuhoo');
  expect(errors).toEqual([]);
});

test('normal match: pause menu offers the move list', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/\/\?token=/, () => {});
  await page.goto('/?fast=1&mute=1&seed=1&dev=1');
  await page.waitForFunction(() => (window as any).__AA__?.scene() === 'DevLauncher');
  await page.evaluate(() => {
    const aa = (window as any).__AA__;
    (window as any).__pad = aa.input.addVirtualDevice('virt0');
    aa.session.join('virt0');
    aa.session.addBot(2);
    aa.flow.launch('action-arena', { arena: 'rooftop' });
  });
  await page.waitForFunction((key) => (window as any).__AA__.game.scene.getScene(key)?.phase === 'playing', KEY);
  await tapPad(page, 'start');
  await page.waitForFunction((key) => (window as any).__AA__.game.scene.getScene(key).phase === 'paused', KEY);
  expect(await scene(page, (sc) => sc.pauseUi.menu.items.map((i: any) => i.id))).toEqual(['resume', 'moves', 'restart', 'quit']);
  await tapPad(page, 'down');
  await tapPad(page, 'a');
  await page.waitForFunction((key) => !!(window as any).__AA__.game.scene.getScene(key).subPanel, KEY);
  await tapPad(page, 'b');
  await page.waitForFunction((key) => !(window as any).__AA__.game.scene.getScene(key).subPanel && !!(window as any).__AA__.game.scene.getScene(key).pauseUi, KEY);
  expect(errors).toEqual([]);
});
