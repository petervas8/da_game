/**
 * Full-width banner for big moments: "FINISH!", "SUDDEN DEATH", "TIME UP!".
 * An ink band wipes in from the left, holds, and wipes out. Reduced motion: it just appears.
 * Driven by scene UPDATE with real frame time; removes itself when done.
 */
import * as Phaser from 'phaser';
import { GAME_H, GAME_W } from '@/core/contracts';
import { audio } from '@/core/audio';
import { fastMs } from '@/core/game/flags';
import { settings } from '@/core/settings';
import { PAL } from './palette';
import { text } from './text';

export interface BannerOptions {
  /** Total time on screen in ms. Default 1400. */
  ms?: number;
  color?: number;
  /** Band centre y. Default screen centre. */
  y?: number;
  sfx?: string | null;
  /** Stay until `hide()` is called. */
  hold?: boolean;
  subtitle?: string;
  depth?: number;
  onDone?(): void;
}

const WIPE_MS = 140;
const BAND_H = 64;

export class Banner {
  private readonly c: Phaser.GameObjects.Container;
  private readonly band: Phaser.GameObjects.Graphics;
  private t = 0;
  private readonly total: number;
  private hiding = false;
  private done = false;
  private readonly still: boolean;

  constructor(private readonly scene: Phaser.Scene, label: string, private readonly opts: BannerOptions = {}) {
    this.total = fastMs(opts.ms ?? 1400);
    this.still = settings.get('reducedMotion');
    const cy = Math.round(opts.y ?? GAME_H / 2);
    this.c = scene.add.container(0, 0).setDepth(opts.depth ?? 90);
    this.band = scene.make.graphics({}, false);
    this.band.fillStyle(PAL.ink, 0.9);
    this.band.fillRect(0, cy - BAND_H / 2, GAME_W, BAND_H);
    this.band.fillStyle(opts.color ?? PAL.focus, 1);
    this.band.fillRect(0, cy - BAND_H / 2, GAME_W, 2);
    this.band.fillRect(0, cy + BAND_H / 2 - 2, GAME_W, 2);
    const title = text(scene, GAME_W / 2, cy - 22 - (opts.subtitle ? 6 : 0), label, 'display', {
      align: 'center',
      outline: true,
      color: opts.color ?? PAL.focus,
    });
    this.c.add([this.band, title]);
    if (opts.subtitle) this.c.add(text(scene, GAME_W / 2, cy + 14, opts.subtitle, 'body', { align: 'center' }));
    if (opts.sfx !== null) audio.sfx(opts.sfx ?? 'whoosh');
    this.c.x = this.still ? 0 : -GAME_W;
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.tick, this);
    this.c.once(Phaser.GameObjects.Events.DESTROY, () => scene.events.off(Phaser.Scenes.Events.UPDATE, this.tick, this));
  }

  hide(): void {
    if (this.hiding || this.done) return;
    this.hiding = true;
    this.t = 0;
  }

  private tick(_time: number, delta: number): void {
    if (this.done) return;
    this.t += delta;
    const wipe = fastMs(WIPE_MS);
    if (this.hiding) {
      const k = Math.min(1, this.t / wipe);
      this.c.x = this.still ? 0 : Math.round(k * GAME_W);
      if (this.still) this.c.setAlpha(1 - k);
      if (k >= 1) this.finish();
      return;
    }
    if (!this.still) {
      const k = Math.min(1, this.t / wipe);
      this.c.x = Math.round(-GAME_W * (1 - k) * (1 - k));
    }
    if (!this.opts.hold && this.t >= this.total - wipe) this.hide();
  }

  private finish(): void {
    this.done = true;
    this.c.destroy();
    this.opts.onDone?.();
  }

  destroy(): void {
    if (!this.done) {
      this.done = true;
      this.c.destroy();
    }
  }
}

export function banner(scene: Phaser.Scene, label: string, opts?: BannerOptions): Banner {
  return new Banner(scene, label, opts);
}
