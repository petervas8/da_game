import type * as Phaser from 'phaser';
import type { ButtonId, InputFrame } from '@/core/contracts';

export interface InputDeviceInfo {
  id: string; // 'kb1', 'kb2', 'pad0'..'pad3', 'virt0'...
  kind: 'keyboard' | 'gamepad' | 'virtual' | 'touch';
  label: string; // "Keyboard (WASD)", "Xbox Controller 1"
  glyphs: 'kb1' | 'kb2' | 'xbox' | 'playstation' | 'generic';
  connected: boolean;
}

/** True only on the frame it fires; directions auto-repeat. */
export interface MenuInput {
  up: boolean; down: boolean; left: boolean; right: boolean;
  confirm: boolean; back: boolean; x: boolean; y: boolean; start: boolean; l: boolean; r: boolean;
}

export type KeyboardScheme = 'kb1' | 'kb2';
export type DeviceEvent = 'connected' | 'disconnected';

export interface VirtualDevice {
  id: string;
  setButton(b: ButtonId, down: boolean): void;
  /** Press now, auto release after n update() frames (default 2). */
  tap(b: ButtonId, frames?: number): void;
  setMove(x: number, y: number): void;
  setAim(x: number, y: number): void;
  reset(): void;
}

export interface InputManager {
  init(game: Phaser.Game): void;
  update(): void;
  devices(): InputDeviceInfo[];
  device(id: string): InputDeviceInfo | undefined;
  sample(deviceId: string): InputFrame;
  menu(deviceId: string | 'any'): MenuInput;
  lastActiveDevice(): string | null;
  joinPresses(): string[];
  on(event: DeviceEvent, cb: (deviceId: string) => void): void;
  off(event: DeviceEvent, cb: (deviceId: string) => void): void;
  addVirtualDevice(id?: string): VirtualDevice;
  removeVirtualDevice(id: string): void;
  /** The on-screen touch pad as an input device (id 'touch'). Same handle as a virtual device. */
  addTouchDevice(): VirtualDevice;
  removeTouchDevice(): void;
  getBindings(scheme: KeyboardScheme): Record<ButtonId, string[]>;
  setBinding(scheme: KeyboardScheme, button: ButtonId, codes: string[]): void;
  resetBindings(): void;
  rumble(deviceId: string, strength: number, ms: number): void;
}

// ---------------------------------------------------------------------------
// Injected sources (so the core runs in node without a DOM)
// ---------------------------------------------------------------------------

export interface KeyEventLike {
  code: string;
  repeat?: boolean;
  preventDefault?(): void;
  target?: unknown;
}

/** Minimal event target: window in the browser, a fake in tests. */
export interface KeyEventTarget {
  addEventListener(type: 'keydown' | 'keyup' | 'blur', cb: (e: KeyEventLike) => void): void;
  removeEventListener(type: 'keydown' | 'keyup' | 'blur', cb: (e: KeyEventLike) => void): void;
}

export interface GamepadButtonSnapshot {
  pressed: boolean;
  value: number;
}

export interface HapticActuatorLike {
  playEffect?(type: string, params: Record<string, number>): Promise<unknown> | unknown;
}

/** Structural subset of the browser Gamepad. */
export interface GamepadSnapshot {
  index: number;
  id: string;
  mapping: string;
  connected: boolean;
  axes: readonly number[];
  buttons: readonly GamepadButtonSnapshot[];
  vibrationActuator?: HapticActuatorLike | null;
}

export type GamepadSource = () => readonly (GamepadSnapshot | null | undefined)[];
export type Clock = () => number; // milliseconds
