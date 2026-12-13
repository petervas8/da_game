/**
 * Base class for every menu scene. It owns what all menus share: optional menu art in preload,
 * the studio backdrop, the subtitle bar, the context-sensitive hint bar, menu music, and the
 * pause-free "controller disconnected / connected" toasts (menus never pause).
 */
import * as Phaser from 'phaser';
import type { ControlHint } from '@/core/contracts';
import { PLAYER_LABELS } from '@/core/contracts';
import { audio } from '@/core/audio';
import { t } from '@/core/i18n';
import { input } from '@/core/input';
import { session } from '@/core/session';
import { ButtonHints, isTransitioning, PAL, ui } from '@/core/ui';
import { queueMenuAssets } from './assets';
import { MenuBackdrop, type BackdropOptions } from './MenuBackdrop';

export interface MenuSetup {
  /** Track id, or null to leave the current music alone. */
  music?: string | null;
  backdrop?: BackdropOptions | false;
  hints?: ControlHint[];
}

export abstract class MenuScene extends Phaser.Scene {
  protected backdrop: MenuBackdrop | null = null;
  protected hintsBar!: ButtonHints;
  /** Game frame on which the scene became interactive: the press that opened it is not ours. */
  private armedFrame = 0;

  preload(): void {
    queueMenuAssets(this);
  }

  /** Call first in create(). */
  protected setupMenu(opts: MenuSetup = {}): void {
    this.armedFrame = this.game.loop.frame + 1;
    this.backdrop = opts.backdrop === false ? null : new MenuBackdrop(this, opts.backdrop ?? {});
    ui.subtitleBar(this, { bottom: 490 });
    this.add.rectangle(0, 494, 960, 46, PAL.ink, 0.96).setOrigin(0).setDepth(84);
    this.hintsBar = ui.hints(this, opts.hints ?? [], { bar: false });
    this.fitHints();
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, this.checkDevice, this);
    if (opts.music) audio.music(opts.music, { fadeMs: 500 });
    input.on('disconnected', this.onDisconnected);
    input.on('connected', this.onConnected);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.POST_UPDATE, this.checkDevice, this);
      input.off('disconnected', this.onDisconnected);
      input.off('connected', this.onConnected);
    });
  }

  protected setHints(hints: ControlHint[]): void {
    this.hintsBar.setHints(hints);
    this.fitHints();
  }

  private lastDevice: string | null = null;

  private checkDevice(): void {
    if (this.lastDevice !== input.lastActiveDevice()) this.fitHints();
  }

  // Keep the shared glyph kit at native size for long rows and double it for shorter prompts.
  private fitHints(): void {
    this.lastDevice = input.lastActiveDevice();
    const bar = this.hintsBar.setScale(1);
    const scale = bar.getBounds().width <= 460 ? 2 : 1;
    bar.setScale(scale).setPosition(480 * (1 - scale), 517 - 12 * scale);
  }

  /** False during a scene change and on the first frame (so one press never acts twice). */
  protected canAct(): boolean {
    return !isTransitioning() && this.game.loop.frame > this.armedFrame;
  }

  /** Make the scene ignore input for the current frame (after a sub-mode closes). */
  protected rearm(): void {
    this.armedFrame = this.game.loop.frame;
  }

  private onDisconnected = (id: string): void => {
    const slot = session.slotOfDevice(id);
    const msg = slot
      ? t('input.player_disconnected', { player: PLAYER_LABELS[slot.index] })
      : t('input.disconnected', { device: input.device(id)?.label ?? id });
    audio.sfx('ui_error');
    ui.toast(this, msg, 2500);
    this.onDeviceChange();
  };

  private onConnected = (id: string): void => {
    const slot = session.slotOfDevice(id);
    const msg = slot
      ? t('input.reconnected', { player: PLAYER_LABELS[slot.index] })
      : t('input.connected', { device: input.device(id)?.label ?? id });
    ui.toast(this, msg, 1800);
    this.onDeviceChange();
  };

  /** Hook for scenes that show devices (lobby, character select). */
  protected onDeviceChange(): void {
    /* default: nothing */
  }
}
