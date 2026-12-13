/**
 * "3-2-1-GO!" in big display text with a squash pop, announcer and sfx hooks.
 * Driven by `update(dtMs)` rather than tweens or timers, so pausing the owner pauses it exactly.
 */
import * as Phaser from 'phaser';
import { GAME_H, GAME_W } from '@/core/contracts';
import { audio } from '@/core/audio';
import { fastMs } from '@/core/game/flags';
import { t } from '@/core/i18n';
import { settings } from '@/core/settings';
import { PAL } from './palette';
import { text } from './text';

export interface CountdownOptions {
  x?: number;
  y?: number;
  /** ms per number. Default 700 (shortened by ?fast=1). */
  stepMs?: number;
  /** How long "GO!" stays after the start. Default 600. */
  goMs?: number;
  announcer?: boolean;
  sfx?: boolean;
  depth?: number;
  /** Called on every step: 3, 2, 1, then 0 for GO. */
  onStep?(n: number): void;
  /** Called when GO shows (the match starts here). */
  onGo?(): void;
  /** Called when GO has faded. */
  onDone?(): void;
}

const ANNOUNCE = ['go', 'one', 'two', 'three'];

export class Countdown {
  private readonly label: Phaser.GameObjects.BitmapText;
  private readonly opts: CountdownOptions;
  private step = -1; // 3..0 while running; -1 idle; -2 done
  private t = 0;
  private readonly stepMs: number;
  private readonly goMs: number;

  constructor(private readonly scene: Phaser.Scene, opts: CountdownOptions = {}) {
    this.opts = opts;
    this.stepMs = fastMs(opts.stepMs ?? 700);
    this.goMs = fastMs(opts.goMs ?? 600);
    this.label = text(scene, opts.x ?? GAME_W / 2, opts.y ?? Math.round(GAME_H / 2 - 22), '', 'display', {
      align: 'center',
      outline: true,
    });
    this.label.setDepth(opts.depth ?? 91).setVisible(false);
  }

  get running(): boolean {
    return this.step >= 0;
  }

  start(): void {
    this.t = 0;
    this.enter(3);
  }

  update(dtMs: number): void {
    if (this.step < 0) return;
    this.t += dtMs;
    const dur = this.step === 0 ? this.goMs : this.stepMs;
    // squash pop: wide and flat on entry, back to 1 within 160 ms
    if (!settings.get('reducedMotion')) {
      const k = Math.min(1, this.t / 160);
      const e = 1 - (1 - k) * (1 - k);
      this.label.setScale(1.4 - 0.4 * e, 0.6 + 0.4 * e);
    }
    if (this.step === 0 && this.t > dur - 150) this.label.setAlpha(Math.max(0, (dur - this.t) / 150));
    if (this.t >= dur) {
      this.t -= dur;
      if (this.step === 0) {
        this.step = -2;
        this.label.setVisible(false);
        this.opts.onDone?.();
      } else {
        this.enter(this.step - 1);
      }
    }
  }

  private enter(n: number): void {
    this.step = n;
    this.label.setText(n === 0 ? t('match.go') : String(n));
    this.label.clearTint();
    this.label.setTint(n === 0 ? PAL.focus : PAL.white);
    this.label.setAlpha(1).setVisible(true).setScale(1);
    if (this.opts.announcer ?? true) audio.announce(ANNOUNCE[n], { priority: 2 });
    if (this.opts.sfx ?? true) audio.sfx(n === 0 ? 'go' : 'countdown');
    this.opts.onStep?.(n);
    if (n === 0) this.opts.onGo?.();
  }

  destroy(): void {
    this.label.destroy();
  }
}
