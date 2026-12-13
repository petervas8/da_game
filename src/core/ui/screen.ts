/**
 * Canvas scaling and fullscreen. Phaser's FIT mode letterboxes the 960x540 canvas with CSS; with
 * settings.integerScaling the display size snaps to whole multiples (when the window is at least
 * 960x540, otherwise it falls back to plain FIT so the game never overflows).
 */
import type * as Phaser from 'phaser';
import { GAME_H, GAME_W } from '@/core/contracts';
import { settings } from '@/core/settings';

let gameRef: Phaser.Game | null = null;

function applySnap(): void {
  const game = gameRef;
  if (!game) return;
  const parent = game.scale.parent as HTMLElement | null;
  const pw = parent?.clientWidth ?? window.innerWidth;
  const ph = parent?.clientHeight ?? window.innerHeight;
  const fits = pw >= GAME_W && ph >= GAME_H;
  const on = settings.get('integerScaling') && fits;
  const want = on ? GAME_W : 0;
  const cur = (game.scale.displaySize as unknown as { snapTo?: { x: number } }).snapTo?.x ?? -1;
  if (cur !== want) game.scale.setSnap(on ? GAME_W : 0, on ? GAME_H : 0);
}

/** Wire scaling to the window and the integerScaling setting. Call once after the game exists. */
export function setupScreen(game: Phaser.Game): void {
  gameRef = game;
  applySnap();
  window.addEventListener('resize', applySnap);
  settings.onChange((k) => {
    if (k === 'integerScaling') applySnap();
  });
  // Alt+Enter toggles fullscreen. F11 is left to the browser; F is a gameplay key (kb1 'a').
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Enter' && e.altKey && !e.repeat) {
      e.preventDefault();
      toggleFullscreen();
    }
  });
}

/** Menu hook (Settings screen) and Alt+Enter. Must run inside a user gesture (key/button event). */
export function toggleFullscreen(): void {
  const game = gameRef;
  if (!game || !game.scale.fullscreen.available) return;
  game.scale.toggleFullscreen();
}

export function isFullscreen(): boolean {
  return gameRef?.scale.isFullscreen ?? false;
}
