/**
 * Canvas scaling and fullscreen. Phaser's FIT mode letterboxes the 960x540 canvas with CSS; with
 * settings.integerScaling the display size snaps to whole multiples (when the window is at least
 * 960x540, otherwise it falls back to plain FIT so the game never overflows).
 */
import * as Phaser from 'phaser';
import { GAME_H, GAME_W } from '@/core/contracts';
import { settings } from '@/core/settings';
import { pickRenderZoom } from './renderZoom';

export { pickRenderZoom } from './renderZoom';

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

// ---------------------------------------------------------------------------------------------------
// Render zoom (Graphics: HD)
// ---------------------------------------------------------------------------------------------------

/** Zoom read at boot from the saved setting and the screen. */
export function bootRenderZoom(): number {
  if (typeof window === 'undefined') return 1;
  const s = window.screen;
  return pickRenderZoom(settings.get('graphics'), s?.width ?? GAME_W, s?.height ?? GAME_H, window.devicePixelRatio || 1);
}

let zoomRef = 1;

/** Current render zoom (1 in Pixel mode). */
export function renderZoom(): number {
  return zoomRef;
}

function zoomCamera(scene: Phaser.Scene): void {
  const cam = scene.cameras?.main;
  // Origin 0: the zoom grows from the top-left, so world 0..960 fills the 960*z canvas.
  if (cam && cam.zoom !== zoomRef) cam.setOrigin(0, 0).setZoom(zoomRef);
}

/**
 * One shared place for the HD render scale: the canvas is GAME_W*z x GAME_H*z and every scene's
 * main camera zooms by z, so all game code keeps 960x540 logical coordinates. The camera manager
 * makes a fresh main camera on each scene start; this listener runs after it (added later).
 */
export function applyRenderZoom(game: Phaser.Game, zoom: number): void {
  zoomRef = zoom;
  if (zoom === 1) return;
  const hook = () => {
    for (const scene of game.scene.scenes) {
      scene.sys.events.on(Phaser.Scenes.Events.START, () => zoomCamera(scene));
      scene.sys.events.on(Phaser.Scenes.Events.CREATE, () => zoomCamera(scene));
      zoomCamera(scene);
    }
  };
  // The scene list fills on READY (after the default textures load), which may come after boot.
  if (game.scene.scenes.length > 0) hook();
  else game.events.once(Phaser.Core.Events.READY, hook);
}
