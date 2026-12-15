import { settings } from '@/core/settings';
import { InputManagerCore } from './manager';

export type {
  InputDeviceInfo, MenuInput, InputManager, VirtualDevice, KeyboardScheme, DeviceEvent,
  GamepadSnapshot, GamepadSource, KeyEventTarget, KeyEventLike, Clock,
} from './types';
export { InputManagerCore, TOUCH_DEVICE_ID, MENU_REPEAT_DELAY_MS, MENU_REPEAT_INTERVAL_MS, SAMPLE_STALE_MS } from './manager';
export type { InputManagerOptions } from './manager';
export { defaultBindings } from './bindings';
export { radialDeadZone, STICK_DEAD_ZONE, DIGITAL_ON, DIGITAL_OFF } from './analog';
export { detectGlyphs } from './gamepad';

/** The shared input service. Browser sources are wired by `input.init(game)`. */
export const input: InputManagerCore = new InputManagerCore({ settings });
