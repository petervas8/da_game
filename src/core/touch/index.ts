/**
 * Touch controls: decides when they are on (setting + detection), builds the HTML layer, registers
 * the touch input device, seats it as P1 when nobody has joined, and asks for fullscreen on the
 * first tap where the browser allows it.
 */
import type * as Phaser from 'phaser';
import { getGameDef } from '@/core/game/catalog';
import { input, TOUCH_DEVICE_ID } from '@/core/input';
import { flow, session } from '@/core/session';
import { settings } from '@/core/settings';
import { NO_OPTIONAL_TOUCH_BUTTONS, touchButtonsFor, type TouchButtonSet } from './buttons';
import { TouchController } from './controller';
import { detectTouchDevice, readTouchEnv, resolveTouchControls } from './detect';
import { createTouchLayer, type TouchLayer } from './layer';

export { detectTouchDevice, resolveTouchControls, readTouchEnv } from './detect';
export type { TouchEnv } from './detect';
export { TouchController } from './controller';
export { touchButtonsFor } from './buttons';
export type { TouchButtonSet } from './buttons';
export { FloatingStick, STICK_RADIUS, STICK_DEAD } from './stick';

let layer: TouchLayer | null = null;
let controller: TouchController | null = null;
let gameRef: Phaser.Game | null = null;
let gestureArmed = false;

export function touchEnabled(): boolean {
  return layer !== null;
}

/** Should the controls be on right now? (setting + detection) */
export function wantTouch(): boolean {
  return resolveTouchControls(settings.get('touchControls'), detectTouchDevice(readTouchEnv()));
}

function currentGameButtons(): TouchButtonSet {
  const id = flow.step === 'match' ? flow.gameId : null;
  if (!id) return NO_OPTIONAL_TOUCH_BUTTONS;
  try {
    return touchButtonsFor(getGameDef(id).controls);
  } catch {
    return NO_OPTIONAL_TOUCH_BUTTONS;
  }
}

function syncOptionalButtons(): void {
  const b = currentGameButtons();
  layer?.setShoulders(b.shoulders);
  layer?.setTriggers(b.triggers);
}

function firstTapFullscreen(): void {
  if (gestureArmed || !gameRef) return;
  gestureArmed = true;
  const go = () => {
    window.removeEventListener('pointerup', go, true);
    const g = gameRef;
    if (!g || !layer || !g.scale.fullscreen.available || g.scale.isFullscreen) return;
    try {
      g.scale.startFullscreen();
      // Landscape lock only works in fullscreen on most browsers; both may be refused, which is fine.
      const lock = (screen.orientation as { lock?: (o: string) => Promise<void> } | undefined)?.lock;
      lock?.call(screen.orientation, 'landscape')?.catch?.(() => {});
    } catch {
      // Fullscreen refused: play on in the window.
    }
  };
  window.addEventListener('pointerup', go, true);
}

function enable(): void {
  if (layer || !gameRef) return;
  const parent = (gameRef.scale.parent as HTMLElement | null) ?? document.body;
  controller = new TouchController(input.addTouchDevice());
  layer = createTouchLayer(parent, controller);
  syncOptionalButtons();
  // One phone = one human: seat the touch pad as P1 when nobody has joined yet.
  if (session.size === 0) session.join(TOUCH_DEVICE_ID);
  firstTapFullscreen();
}

function disable(): void {
  if (!layer) return;
  layer.destroy();
  layer = null;
  controller = null;
  const seat = session.slotOfDevice(TOUCH_DEVICE_ID);
  input.removeTouchDevice();
  if (seat) session.leave(seat.index);
}

export function applyTouchSetting(): void {
  if (wantTouch()) enable();
  else disable();
}

/** Call once after the Phaser game exists. */
export function initTouch(game: Phaser.Game): void {
  gameRef = game;
  applyTouchSetting();
  settings.onChange((k) => {
    if (k === 'touchControls') applyTouchSetting();
  });
  flow.onChange(syncOptionalButtons);
}
