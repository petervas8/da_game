/**
 * Always-on-top scene for scene transitions (iris wipe in ink, ART_BIBLE 9) and toasts.
 * It survives every scene change, so a toast or a closing iris is never cut off.
 */
import * as Phaser from 'phaser';
import { GAME_H, GAME_W } from '@/core/contracts';
import { flags } from '@/core/game/flags';
import { settings } from '@/core/settings';
import { SceneKeys } from '@/scenes/sceneKeys';
import { FONT_LINE } from './fonts';
import { PAL } from './palette';
import { Panel } from './panel';
import { text } from './text';

type IrisState = 'idle' | 'closing' | 'opening';

interface ToastItem {
  panel: Panel;
  age: number;
  life: number;
}

const IRIS_CLOSE_MS = 125;
const IRIS_OPEN_MS = 125;
const MAX_R = Math.ceil(Math.hypot(GAME_W / 2, GAME_H / 2)) + 2;
const TOAST_FADE_MS = 150;

let current: OverlayScene | null = null;

export class OverlayScene extends Phaser.Scene {
  private iris!: Phaser.GameObjects.Graphics;
  private state: IrisState = 'idle';
  private t = 0;
  private closeMs = IRIS_CLOSE_MS;
  private openMs = IRIS_OPEN_MS;
  private fadeOnly = false;
  private pending: { key: string; data?: object } | null = null;
  private toasts: ToastItem[] = [];
  private lastRadius = -1;

  constructor() {
    super({ key: SceneKeys.Overlay });
  }

  create(): void {
    current = this;
    this.state = 'idle';
    this.pending = null;
    this.toasts = [];
    this.lastRadius = -1;
    this.iris = this.add.graphics().setDepth(1000);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (current === this) current = null;
    });
  }

  get busy(): boolean {
    return this.state === 'closing' || this.pending !== null;
  }

  /** Close the iris, swap every running scene for `key`, open again. */
  go(key: string, data?: object): void {
    this.pending = { key, data };
    const reduced = settings.get('reducedMotion');
    this.fadeOnly = reduced;
    this.closeMs = flags.fast ? 1 : reduced ? 60 : IRIS_CLOSE_MS;
    this.openMs = flags.fast ? 1 : reduced ? 60 : IRIS_OPEN_MS;
    if (this.state === 'closing') return;
    if (this.state === 'opening') {
      // reverse from the current openness so the wipe never jumps
      this.t = this.closeMs * (1 - Math.min(1, this.t / this.openMs));
    } else {
      this.t = 0;
    }
    this.state = 'closing';
  }

  /** `corner` pins the toast to the top-left instead of the top centre (for screens with a big title). */
  toast(message: string, ms = 2000, corner = false): void {
    const label = text(this, 0, 0, message, 'body', { color: PAL.text });
    const w = Math.max(80, Math.ceil(label.width) + 24);
    const h = FONT_LINE.body + 12;
    const p = new Panel(this, corner ? 12 : Math.round((GAME_W - w) / 2), 0, w, h, { cut: 4 });
    label.setPosition(12, 6);
    p.add(label);
    p.setDepth(900).setAlpha(0);
    this.toasts.push({ panel: p, age: 0, life: flags.fast ? Math.min(ms, 400) : ms });
    while (this.toasts.length > 3) this.toasts.shift()!.panel.destroy();
    this.layoutToasts();
  }

  override update(_time: number, delta: number): void {
    this.updateIris(Math.min(delta, 100));
    this.updateToasts(delta);
  }

  private updateIris(dt: number): void {
    if (this.state === 'idle') return;
    this.t += dt;
    if (this.state === 'closing') {
      const k = Math.min(1, this.t / this.closeMs);
      this.drawIris(1 - k);
      if (k >= 1 && this.pending) {
        const { key, data } = this.pending;
        this.pending = null;
        this.swapTo(key, data);
        this.state = 'opening';
        this.t = 0;
      }
    } else {
      const k = Math.min(1, this.t / this.openMs);
      this.drawIris(k);
      if (k >= 1) {
        this.state = 'idle';
        this.iris.clear();
        this.lastRadius = -1;
      }
    }
  }

  /** open = 0 fully covered, 1 fully open. */
  private drawIris(open: number): void {
    const g = this.iris;
    if (this.fadeOnly) {
      g.clear();
      if (open < 1) {
        g.fillStyle(PAL.ink, 1 - open);
        g.fillRect(0, 0, GAME_W, GAME_H);
      }
      return;
    }
    // ease so the circle moves fast at the start, and snap the radius to 2 px steps (chunky pixels)
    const e = open * open;
    const r = Math.round((e * MAX_R) / 2) * 2;
    if (r === this.lastRadius) return;
    this.lastRadius = r;
    g.clear();
    g.fillStyle(PAL.ink, 1);
    if (r <= 0) {
      g.fillRect(0, 0, GAME_W, GAME_H);
      return;
    }
    const cx = GAME_W / 2;
    const cy = GAME_H / 2;
    for (let y = 0; y < GAME_H; y += 2) {
      const dy = y + 1 - cy;
      if (Math.abs(dy) >= r) {
        g.fillRect(0, y, GAME_W, 2);
        continue;
      }
      const half = Math.round(Math.sqrt(r * r - dy * dy) / 2) * 2;
      const left = cx - half;
      if (left > 0) {
        g.fillRect(0, y, left, 2);
        g.fillRect(cx + half, y, GAME_W - (cx + half), 2);
      }
    }
  }

  private swapTo(key: string, data?: object): void {
    const mgr = this.game.scene;
    for (const s of mgr.getScenes(false)) {
      const k = s.sys.settings.key;
      if (k === SceneKeys.Overlay || k === key) continue;
      if (s.sys.isActive() || s.sys.isPaused() || s.sys.isSleeping()) mgr.stop(k);
    }
    // launch on a running scene restarts it with the new data (rematch, next heat)
    const target = mgr.getScene(key);
    if (target && (target.sys.isActive() || target.sys.isPaused())) mgr.stop(key);
    mgr.start(key, data ?? {});
    mgr.bringToTop(SceneKeys.Overlay);
  }

  private updateToasts(dt: number): void {
    if (this.toasts.length === 0) return;
    let changed = false;
    for (const it of this.toasts) {
      it.age += dt;
      const a = it.age < TOAST_FADE_MS ? it.age / TOAST_FADE_MS
        : it.age > it.life - TOAST_FADE_MS ? Math.max(0, (it.life - it.age) / TOAST_FADE_MS) : 1;
      it.panel.setAlpha(a);
    }
    while (this.toasts.length && this.toasts[0].age >= this.toasts[0].life) {
      this.toasts.shift()!.panel.destroy();
      changed = true;
    }
    if (changed) this.layoutToasts();
  }

  private layoutToasts(): void {
    let y = 10;
    for (const it of this.toasts) {
      it.panel.y = y;
      y += it.panel.panelHeight + 4;
    }
  }
}

export function overlay(): OverlayScene | null {
  return current;
}

/** True while the screen is closing for a scene change; menus ignore input then. */
export function isTransitioning(): boolean {
  return current?.busy ?? false;
}

/** Iris to another scene. Without the overlay (tests, early boot) it cuts directly. */
export function transition(scene: Phaser.Scene, toKey: string, data?: object): void {
  if (current) {
    current.go(toKey, data);
    return;
  }
  scene.scene.start(toKey, data ?? {});
}

/** Scene change without a source scene (used by the flow binding). */
export function goToScene(game: Phaser.Game, toKey: string, data?: object): void {
  if (current) {
    current.go(toKey, data);
    return;
  }
  for (const s of game.scene.getScenes(true)) game.scene.stop(s.sys.settings.key);
  game.scene.start(toKey, data ?? {});
}

export function toast(scene: Phaser.Scene, message: string, ms?: number, corner = false): void {
  if (current) {
    current.toast(message, ms, corner);
    return;
  }
  // No overlay: a plain timed label in the calling scene.
  const t = text(scene, corner ? 12 : GAME_W / 2, 12, message, 'body', { align: corner ? 'left' : 'center' }).setDepth(95);
  scene.time.delayedCall(ms ?? 2000, () => t.destroy());
}
