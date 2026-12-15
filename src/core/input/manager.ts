import type * as Phaser from 'phaser';
import { BUTTON_IDS, emptyButtons, neutralInput, type ButtonId, type ButtonMap, type InputFrame } from '@/core/contracts';
import { t } from '@/core/i18n';
import type { Settings } from '@/core/settings';
import { clampLength, digitalVector, digitalWithHysteresis, type Vec } from './analog';
import { cloneTable, defaultBindings, mergeStored, storedCodes, type BindingTable } from './bindings';
import { padInfo, readPad, type GlyphFamily } from './gamepad';
import type {
  Clock, DeviceEvent, GamepadSnapshot, GamepadSource, InputDeviceInfo, InputManager, KeyboardScheme,
  KeyEventLike, KeyEventTarget, MenuInput, VirtualDevice,
} from './types';

export const MENU_REPEAT_DELAY_MS = 350;
export const MENU_REPEAT_INTERVAL_MS = 120;
/**
 * If a device was not sampled for this long (menus, pause, scene change), the next sample() drops
 * presses older than this window. Stops the A that started a match from also firing on tick 1.
 */
export const SAMPLE_STALE_MS = 250;
export const MAX_PADS = 4;
/** Id of the on-screen touch device. */
export const TOUCH_DEVICE_ID = 'touch';

/** Keys that also act as menu confirm/back for menu('any'), but only while no scheme binds them. */
export const MENU_EXTRA_CONFIRM = ['Enter', 'NumpadEnter', 'Space'];
export const MENU_EXTRA_BACK = ['Escape', 'Backspace'];
/** Keys whose browser default (scroll, focus change, history back) we always block. */
const ALWAYS_PREVENT = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab', 'Backspace'];

const DIRS = ['up', 'down', 'left', 'right'] as const;
type Dir = (typeof DIRS)[number];
const SCHEMES: KeyboardScheme[] = ['kb1', 'kb2'];

type SettingsLike = Pick<Settings, 'get' | 'set' | 'onChange'>;

export interface InputManagerOptions {
  settings: SettingsLike;
  clock?: Clock;
  gamepads?: GamepadSource;
  keys?: KeyEventTarget;
}

function emptyMenu(): MenuInput {
  return { up: false, down: false, left: false, right: false, confirm: false, back: false, x: false, y: false, start: false, l: false, r: false };
}

function isDir(b: ButtonId): b is Dir {
  return b === 'up' || b === 'down' || b === 'left' || b === 'right';
}

/** Edge bookkeeping for one consumer (sim samples, or rendered frames). */
class Channel {
  last = emptyButtons();
  down = emptyButtons(); // went down since last read
  up = emptyButtons(); // went up since last read
  downAt: Record<ButtonId, number> = Object.fromEntries(BUTTON_IDS.map((b) => [b, -Infinity])) as Record<ButtonId, number>;
  digTap = { up: false, down: false, left: false, right: false }; // digital direction pressed since last read
  lastTime = -Infinity;

  mark(b: ButtonId, down: boolean, now: number): void {
    if (down) {
      this.down[b] = true;
      this.downAt[b] = now;
    } else this.up[b] = true;
  }

  /** Resolves held/pressed/released for this read and clears the latches. */
  read(eff: ButtonMap, held: ButtonMap, pressed: ButtonMap, released: ButtonMap, now: number, staleMs: number): void {
    if (now - this.lastTime > staleMs) {
      // Long gap: forget presses that happened before the window; treat old holds as plain holds.
      const cutoff = now - staleMs;
      for (const b of BUTTON_IDS) {
        const recent = this.down[b] && this.downAt[b] >= cutoff;
        this.last[b] = eff[b] && !recent;
        if (!recent) {
          this.down[b] = false;
          if (isDir(b)) this.digTap[b] = false;
        }
        this.up[b] = false;
      }
    }
    for (const b of BUTTON_IDS) {
      const h = eff[b] || this.down[b];
      held[b] = h;
      pressed[b] = h && (!this.last[b] || (this.up[b] && this.down[b]));
      released[b] = this.last[b] && !h;
    }
    for (const b of BUTTON_IDS) {
      this.last[b] = held[b];
      this.down[b] = false;
      this.up[b] = false;
    }
    this.lastTime = now;
  }

  clearDigTaps(): void {
    for (const d of DIRS) this.digTap[d] = false;
  }

  reset(eff: ButtonMap): void {
    for (const b of BUTTON_IDS) {
      this.last[b] = eff[b];
      this.down[b] = false;
      this.up[b] = false;
    }
    this.clearDigTaps();
    this.lastTime = -Infinity;
  }
}

class Device {
  digital = emptyButtons(); // keys, d-pad, face buttons
  stickDir = { up: false, down: false, left: false, right: false };
  stick: Vec = { x: 0, y: 0 };
  aim: Vec = { x: 0, y: 0 };
  eff = emptyButtons(); // digital OR stick directions
  sampleCh = new Channel();
  frameCh = new Channel();
  frameHeld = emptyButtons();
  framePressed = emptyButtons();
  frameReleased = emptyButtons();
  menu = emptyMenu();
  repeatAt: Record<Dir, number> = { up: 0, down: 0, left: 0, right: 0 };
  taps = new Map<ButtonId, number>();
  pad: GamepadSnapshot | null = null;

  constructor(public info: InputDeviceInfo, private clock: Clock) {}

  setDigital(b: ButtonId, down: boolean): void {
    if (this.digital[b] === down) return;
    this.digital[b] = down;
    if (down && isDir(b)) {
      this.sampleCh.digTap[b] = true;
      this.frameCh.digTap[b] = true;
    }
    this.refresh();
  }

  /** `v` is already dead-zoned / clamped. Directions use hysteresis. */
  setStick(v: Vec): void {
    this.stick = v;
    this.stickDir.right = digitalWithHysteresis(v.x, this.stickDir.right);
    this.stickDir.left = digitalWithHysteresis(-v.x, this.stickDir.left);
    this.stickDir.down = digitalWithHysteresis(v.y, this.stickDir.down);
    this.stickDir.up = digitalWithHysteresis(-v.y, this.stickDir.up);
    this.refresh();
  }

  releaseAll(): void {
    for (const b of BUTTON_IDS) this.digital[b] = false;
    this.taps.clear();
    this.aim = { x: 0, y: 0 };
    this.setStick({ x: 0, y: 0 });
  }

  private refresh(): void {
    const now = this.clock();
    for (const b of BUTTON_IDS) {
      const h = this.digital[b] || (isDir(b) && this.stickDir[b]);
      if (h !== this.eff[b]) {
        this.eff[b] = h;
        this.sampleCh.mark(b, h, now);
        this.frameCh.mark(b, h, now);
      }
    }
  }

  /** Movement: digital vector vs stick, larger magnitude wins (ties go to digital). */
  move(ch: Channel): Vec {
    const d = (k: Dir) => this.digital[k] || ch.digTap[k];
    const dv = digitalVector(d('up'), d('down'), d('left'), d('right'));
    const dm = Math.hypot(dv.x, dv.y);
    const sm = Math.hypot(this.stick.x, this.stick.y);
    return dm >= sm ? dv : { x: this.stick.x, y: this.stick.y };
  }
}

export class InputManagerCore implements InputManager {
  private readonly settings: SettingsLike;
  private clock: Clock;
  private gamepadSource: GamepadSource | null;
  private keyTarget: KeyEventTarget | null = null;
  private readonly devs = new Map<string, Device>();
  private readonly listeners: Record<DeviceEvent, Set<(id: string) => void>> = { connected: new Set(), disconnected: new Set() };
  private bindings: Record<KeyboardScheme, BindingTable>;
  private readonly keysDown = new Set<string>();
  private extraConfirm = false;
  private extraBack = false;
  private anyMenu = emptyMenu();
  private joins: string[] = [];
  private lastActive: string | null = null;
  private virtCounter = 0;
  private initialised = false;
  private savingBindings = false;

  constructor(opts: InputManagerOptions) {
    this.settings = opts.settings;
    this.clock = opts.clock ?? (() => (typeof performance !== 'undefined' ? performance.now() : 0));
    this.gamepadSource = opts.gamepads ?? null;
    this.bindings = this.loadBindings();
    for (const s of SCHEMES) {
      this.devs.set(s, new Device({ id: s, kind: 'keyboard', label: t(`device.${s}`), glyphs: s, connected: true }, () => this.clock()));
    }
    if (opts.keys) this.attachKeys(opts.keys);
    this.settings.onChange((key) => {
      if (key === 'bindings' && !this.savingBindings) {
        this.bindings = this.loadBindings();
        this.recomputeKeyboards();
      }
    });
  }

  // ------------------------------------------------------------------ wiring

  init(game: Phaser.Game): void {
    if (this.initialised) return;
    this.initialised = true;
    const g = globalThis as { window?: unknown; navigator?: { getGamepads?: () => (GamepadSnapshot | null)[] } };
    if (!this.keyTarget && g.window) this.attachKeys(g.window as KeyEventTarget);
    if (!this.gamepadSource && g.navigator?.getGamepads) {
      const nav = g.navigator;
      this.gamepadSource = () => {
        try {
          return nav.getGamepads?.() ?? [];
        } catch {
          return []; // blocked by permissions policy
        }
      };
    }
    // Phaser 4 Core Events: 'prestep' fires once per game step before scenes update.
    game.events.on('prestep', this.update, this);
    game.events.on('blur', this.releaseKeyboards, this);
    game.events.on('hidden', this.releaseKeyboards, this);
  }

  /** Attach a key event source (window in the browser, a fake in tests). */
  attachKeys(target: KeyEventTarget): void {
    if (this.keyTarget) this.detachKeys();
    this.keyTarget = target;
    target.addEventListener('keydown', this.onKeyDown);
    target.addEventListener('keyup', this.onKeyUp);
    target.addEventListener('blur', this.onBlur);
  }

  detachKeys(): void {
    if (!this.keyTarget) return;
    this.keyTarget.removeEventListener('keydown', this.onKeyDown);
    this.keyTarget.removeEventListener('keyup', this.onKeyUp);
    this.keyTarget.removeEventListener('blur', this.onBlur);
    this.keyTarget = null;
  }

  setGamepadSource(src: GamepadSource | null): void {
    this.gamepadSource = src;
  }

  // ------------------------------------------------------------------ frame

  update(): void {
    const now = this.clock();
    this.tickTaps();
    this.pollGamepads();

    this.joins = [];
    const any = emptyMenu();
    for (const dev of this.devs.values()) {
      const m = this.updateMenu(dev, now);
      if (!dev.info.connected) continue;
      let active = false;
      for (const k of Object.keys(m) as (keyof MenuInput)[]) {
        if (m[k]) {
          any[k] = true;
          active = true;
        }
      }
      if (active) this.lastActive = dev.info.id;
      if (dev.framePressed.a || dev.framePressed.start) this.joins.push(dev.info.id);
    }
    if (this.extraConfirm || this.extraBack) {
      any.confirm ||= this.extraConfirm;
      any.back ||= this.extraBack;
      this.lastActive = 'kb1';
    }
    this.extraConfirm = false;
    this.extraBack = false;
    this.anyMenu = any;
  }

  private updateMenu(dev: Device, now: number): MenuInput {
    dev.frameCh.read(dev.eff, dev.frameHeld, dev.framePressed, dev.frameReleased, now, Infinity);
    dev.frameCh.clearDigTaps();
    const m = dev.menu;
    const p = dev.framePressed;
    m.confirm = p.a; m.back = p.b; m.x = p.x; m.y = p.y; m.start = p.start; m.l = p.l; m.r = p.r;
    for (const d of DIRS) {
      m[d] = false;
      if (p[d]) {
        m[d] = true;
        dev.repeatAt[d] = now + MENU_REPEAT_DELAY_MS;
      } else if (dev.frameHeld[d] && dev.repeatAt[d] > 0) {
        if (now >= dev.repeatAt[d]) {
          m[d] = true;
          dev.repeatAt[d] += MENU_REPEAT_INTERVAL_MS;
          if (dev.repeatAt[d] <= now) dev.repeatAt[d] = now + MENU_REPEAT_INTERVAL_MS; // no burst after a hitch
        }
      }
      if (!dev.frameHeld[d]) dev.repeatAt[d] = 0;
    }
    return m;
  }

  private tickTaps(): void {
    for (const dev of this.devs.values()) {
      for (const [b, n] of dev.taps) {
        if (n <= 1) {
          dev.taps.delete(b);
          dev.setDigital(b, false);
        } else dev.taps.set(b, n - 1);
      }
    }
  }

  private pollGamepads(): void {
    if (!this.gamepadSource) return;
    let pads: readonly (GamepadSnapshot | null | undefined)[];
    try {
      pads = this.gamepadSource() ?? [];
    } catch {
      pads = [];
    }
    const events: [DeviceEvent, string][] = [];
    const seen = new Set<string>();
    for (const p of pads) {
      if (!p || !p.connected || p.index < 0 || p.index >= MAX_PADS) continue;
      const fresh = padInfo(p.index, p.id, this.padLabel);
      let dev = this.devs.get(fresh.id);
      if (!dev) {
        dev = new Device(fresh, () => this.clock());
        this.devs.set(fresh.id, dev);
        events.push(['connected', fresh.id]);
      } else if (!dev.info.connected) {
        // Same index -> same id, so the seat that owned it is restored by the session.
        dev.info = fresh;
        events.push(['connected', fresh.id]);
      }
      seen.add(fresh.id);
      dev.pad = p;
      const r = readPad(p);
      for (const b of BUTTON_IDS) dev.setDigital(b, r.buttons[b]);
      dev.aim = r.aim;
      dev.setStick(r.stick);
    }
    for (const dev of this.devs.values()) {
      if (dev.info.kind !== 'gamepad' || !dev.info.connected || seen.has(dev.info.id)) continue;
      dev.info = { ...dev.info, connected: false };
      dev.pad = null;
      dev.releaseAll();
      events.push(['disconnected', dev.info.id]);
    }
    for (const [e, id] of events) this.emit(e, id);
  }

  private padLabel = (glyphs: GlyphFamily, n: number): string => t(`device.${glyphs}`, { n });

  // ------------------------------------------------------------------ queries

  devices(): InputDeviceInfo[] {
    const order = (d: InputDeviceInfo) => (d.kind === 'keyboard' ? 0 : d.kind === 'gamepad' ? 1 : d.kind === 'touch' ? 2 : 3);
    return [...this.devs.values()].map((d) => ({ ...d.info })).sort((a, b) => order(a) - order(b));
  }

  device(id: string): InputDeviceInfo | undefined {
    const d = this.devs.get(id);
    return d ? { ...d.info } : undefined;
  }

  sample(deviceId: string): InputFrame {
    const dev = this.devs.get(deviceId);
    if (!dev || !dev.info.connected) return neutralInput();
    const f = neutralInput();
    const now = this.clock();
    // Movement must read the tap latches before read() clears them.
    const mv = dev.move(dev.sampleCh);
    dev.sampleCh.read(dev.eff, f.held, f.pressed, f.released, now, SAMPLE_STALE_MS);
    dev.sampleCh.clearDigTaps();
    f.moveX = mv.x;
    f.moveY = mv.y;
    f.aimX = dev.aim.x;
    f.aimY = dev.aim.y;
    return f;
  }

  menu(deviceId: string | 'any'): MenuInput {
    if (deviceId === 'any') return { ...this.anyMenu };
    const dev = this.devs.get(deviceId);
    return dev && dev.info.connected ? { ...dev.menu } : emptyMenu();
  }

  lastActiveDevice(): string | null {
    return this.lastActive;
  }

  joinPresses(): string[] {
    return [...this.joins];
  }

  /** Drops pending latches so the next sample/menu starts clean (e.g. after a scene change). */
  clearLatches(deviceId?: string): void {
    for (const dev of this.devs.values()) {
      if (deviceId && dev.info.id !== deviceId) continue;
      dev.sampleCh.reset(dev.eff);
    }
  }

  // ------------------------------------------------------------------ events

  on(event: DeviceEvent, cb: (deviceId: string) => void): void {
    this.listeners[event].add(cb);
  }

  off(event: DeviceEvent, cb: (deviceId: string) => void): void {
    this.listeners[event].delete(cb);
  }

  private emit(event: DeviceEvent, id: string): void {
    for (const cb of [...this.listeners[event]]) {
      try {
        cb(id);
      } catch (err) {
        console.error(`[input] ${event} listener failed`, err);
      }
    }
  }

  // ------------------------------------------------------------------ virtual devices

  addVirtualDevice(id?: string): VirtualDevice {
    let vid = id;
    if (!vid) {
      do vid = `virt${this.virtCounter++}`;
      while (this.devs.has(vid));
    }
    return this.makeHandle(vid, 'virtual');
  }

  removeVirtualDevice(id: string): void {
    this.removeHandle(id, 'virtual');
  }

  /** The touch layer drives this device. Calling it twice returns a handle to the same device. */
  addTouchDevice(): VirtualDevice {
    return this.makeHandle(TOUCH_DEVICE_ID, 'touch');
  }

  removeTouchDevice(): void {
    this.removeHandle(TOUCH_DEVICE_ID, 'touch');
  }

  private makeHandle(vid: string, kind: 'virtual' | 'touch'): VirtualDevice {
    let dev = this.devs.get(vid);
    if (dev && dev.info.kind !== kind) throw new Error(`[input] device id '${vid}' is taken by a real device`);
    if (!dev) {
      const label = kind === 'touch' ? t('device.touch') : t('device.virtual', { id: vid });
      dev = new Device({ id: vid, kind, label, glyphs: 'generic', connected: true }, () => this.clock());
      this.devs.set(vid, dev);
      this.emit('connected', vid);
    }
    const d = dev;
    return {
      id: vid,
      setButton: (b, down) => {
        d.taps.delete(b);
        d.setDigital(b, down);
      },
      tap: (b, frames = 2) => {
        d.setDigital(b, true);
        d.taps.set(b, Math.max(1, Math.floor(frames)));
      },
      setMove: (x, y) => d.setStick(clampLength(x, y)),
      setAim: (x, y) => {
        d.aim = clampLength(x, y);
      },
      reset: () => d.releaseAll(),
    };
  }

  private removeHandle(id: string, kind: 'virtual' | 'touch'): void {
    const dev = this.devs.get(id);
    if (!dev || dev.info.kind !== kind) return;
    this.devs.delete(id);
    if (this.lastActive === id) this.lastActive = null;
    this.emit('disconnected', id);
  }

  // ------------------------------------------------------------------ keyboard

  private onKeyDown = (e: KeyEventLike): void => {
    if (isEditable(e.target)) return;
    const bound = this.isBound(e.code);
    if (bound || ALWAYS_PREVENT.includes(e.code)) e.preventDefault?.();
    if (e.repeat) return; // OS auto-repeat: menus have their own repeat timing
    if (!bound) {
      if (MENU_EXTRA_CONFIRM.includes(e.code)) this.extraConfirm = true;
      if (MENU_EXTRA_BACK.includes(e.code)) this.extraBack = true;
    }
    if (this.keysDown.has(e.code)) return;
    this.keysDown.add(e.code);
    if (bound) this.recomputeKeyboards();
  };

  private onKeyUp = (e: KeyEventLike): void => {
    if (!this.keysDown.has(e.code)) return;
    this.keysDown.delete(e.code);
    if (this.isBound(e.code)) {
      e.preventDefault?.();
      this.recomputeKeyboards();
    }
  };

  private onBlur = (): void => this.releaseKeyboards();

  /** Window lost focus: we will never see the keyups, so release everything held. */
  releaseKeyboards(): void {
    this.keysDown.clear();
    this.extraConfirm = false;
    this.extraBack = false;
    this.recomputeKeyboards();
  }

  private isBound(code: string): boolean {
    for (const s of SCHEMES) for (const b of BUTTON_IDS) if (this.bindings[s][b].includes(code)) return true;
    return false;
  }

  private recomputeKeyboards(): void {
    for (const s of SCHEMES) {
      const dev = this.devs.get(s)!;
      for (const b of BUTTON_IDS) dev.setDigital(b, this.bindings[s][b].some((c) => this.keysDown.has(c)));
    }
  }

  getBindings(scheme: KeyboardScheme): Record<ButtonId, string[]> {
    return cloneTable(this.bindings[scheme]);
  }

  /**
   * Sets the keys for one button. A key means one thing only: the codes are removed from every other
   * button in BOTH schemes, so one physical key can never drive two seats.
   */
  setBinding(scheme: KeyboardScheme, button: ButtonId, codes: string[]): void {
    const unique = [...new Set(codes.filter((c) => typeof c === 'string' && c.length > 0))];
    for (const s of SCHEMES) {
      for (const b of BUTTON_IDS) {
        if (s === scheme && b === button) continue;
        this.bindings[s][b] = this.bindings[s][b].filter((c) => !unique.includes(c));
      }
    }
    this.bindings[scheme][button] = unique;
    this.saveBindings({ kb1: cloneTable(this.bindings.kb1), kb2: cloneTable(this.bindings.kb2) });
    this.recomputeKeyboards();
  }

  resetBindings(): void {
    this.bindings = { kb1: defaultBindings('kb1'), kb2: defaultBindings('kb2') };
    this.saveBindings(null);
    this.recomputeKeyboards();
  }

  private saveBindings(v: { kb1: BindingTable; kb2: BindingTable } | null): void {
    this.savingBindings = true;
    try {
      this.settings.set('bindings', v);
    } finally {
      this.savingBindings = false;
    }
  }

  private loadBindings(): Record<KeyboardScheme, BindingTable> {
    const stored = this.settings.get('bindings');
    const taken = new Set([...storedCodes(stored?.kb1), ...storedCodes(stored?.kb2)]);
    return { kb1: mergeStored('kb1', stored?.kb1, taken), kb2: mergeStored('kb2', stored?.kb2, taken) };
  }

  // ------------------------------------------------------------------ rumble

  rumble(deviceId: string, strength: number, ms: number): void {
    const dev = this.devs.get(deviceId);
    if (!dev || dev.info.kind !== 'gamepad' || !dev.info.connected || !dev.pad) return;
    if (!this.settings.get('rumble')) return;
    const act = dev.pad.vibrationActuator;
    if (!act?.playEffect) return;
    const s = Math.max(0, Math.min(1, Number.isFinite(strength) ? strength : 0));
    const duration = Math.max(0, Math.min(5000, Number.isFinite(ms) ? ms : 0));
    if (s === 0 || duration === 0) return;
    try {
      const r = act.playEffect('dual-rumble', { startDelay: 0, duration, weakMagnitude: s, strongMagnitude: s });
      if (r && typeof (r as Promise<unknown>).catch === 'function') (r as Promise<unknown>).catch(() => {});
    } catch {
      // Unsupported effect or no permission: rumble is optional.
    }
  }
}

function isEditable(target: unknown): boolean {
  const el = target as { tagName?: string; isContentEditable?: boolean } | null | undefined;
  if (!el || typeof el !== 'object') return false;
  return el.isContentEditable === true || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT';
}
