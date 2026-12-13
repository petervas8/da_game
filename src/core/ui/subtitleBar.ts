/**
 * Subtitles for voice lines and the announcer (audio.onSubtitle). Shown only while
 * settings.subtitles is on. One bar per scene; cleaned up on scene shutdown.
 */
import * as Phaser from 'phaser';
import { GAME_H, GAME_W, PLAYER_COLORS, PLAYER_LABELS } from '@/core/contracts';
import { audio, type SubtitleLine } from '@/core/audio';
import { t } from '@/core/i18n';
import { settings } from '@/core/settings';
import { getCharacter, isCharacterId } from '@/data/characters';
import { FONT_LINE } from './fonts';
import { PAL } from './palette';
import { drawPanel } from './panel';
import { text } from './text';

export interface SubtitleBarOptions {
  /** Baseline of the bar's bottom edge. Default: just above the hints bar. */
  bottom?: number;
  /**
   * In-match style: one slim, see-through line ("P3 Tuxinator: line") flush with the bottom edge,
   * so it covers as little of the playfield as possible.
   */
  compact?: boolean;
}

const MAX_W = 640;

export class SubtitleBar {
  private readonly c: Phaser.GameObjects.Container;
  private readonly gfx: Phaser.GameObjects.Graphics;
  private readonly speaker: Phaser.GameObjects.BitmapText;
  private readonly line: Phaser.GameObjects.BitmapText;
  private readonly off: () => void;
  private hideAt = 0;
  private readonly bottom: number;
  private readonly compact: boolean;

  constructor(private readonly scene: Phaser.Scene, opts: SubtitleBarOptions = {}) {
    this.compact = opts.compact ?? false;
    this.bottom = opts.bottom ?? (this.compact ? GAME_H - 2 : GAME_H - 30);
    this.c = scene.add.container(0, 0).setDepth(92).setVisible(false);
    this.gfx = scene.make.graphics({}, false);
    this.speaker = text(scene, 0, 0, '', 'body');
    this.line = text(scene, 0, 0, '', 'body', { maxWidth: MAX_W - 24, color: PAL.white });
    this.c.add([this.gfx, this.speaker, this.line]);
    this.off = audio.onSubtitle((l) => this.show(l));
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.tick, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
  }

  private speakerName(l: SubtitleLine): string {
    if (l.speaker === 'announcer') return t('ui.announcer');
    return isCharacterId(l.speaker) ? getCharacter(l.speaker).name : l.speaker;
  }

  show(l: SubtitleLine | null): void {
    if (!l || !settings.get('subtitles')) {
      this.c.setVisible(false);
      return;
    }
    const who = l.playerIndex !== undefined && PLAYER_LABELS[l.playerIndex]
      ? `${PLAYER_LABELS[l.playerIndex]} ${this.speakerName(l)}:`
      : `${this.speakerName(l)}:`;
    this.speaker.setText(who);
    this.speaker.clearTint();
    this.speaker.setTint(l.playerIndex !== undefined ? PLAYER_COLORS[l.playerIndex] ?? PAL.focus : PAL.focus);
    this.line.setText(l.text);
    if (this.compact) {
      this.layoutCompact();
      this.hideAt = this.scene.game.loop.time + l.ms;
      return;
    }
    const lines = Math.max(1, Math.round(this.line.height / FONT_LINE.body));
    const contentW = Math.max(Math.ceil(this.speaker.width), Math.ceil(this.line.width));
    const w = Math.min(MAX_W, contentW + 24);
    const h = 10 + FONT_LINE.body * (lines + 1);
    const x = Math.round((GAME_W - w) / 2);
    const y = this.bottom - h;
    this.gfx.clear();
    drawPanel(this.gfx, x, y, w, h, { cut: 4, alpha: 0.92 });
    this.speaker.setPosition(x + 12, y + 5);
    this.line.setPosition(x + 12, y + 5 + FONT_LINE.body);
    this.c.setVisible(true);
    this.hideAt = this.scene.game.loop.time + l.ms;
  }

  private layoutCompact(): void {
    const sw = Math.ceil(this.speaker.width);
    const lw = Math.ceil(this.line.width);
    const w = Math.min(MAX_W + 160, sw + 6 + lw + 16);
    const h = FONT_LINE.body + 6;
    const x = Math.round((GAME_W - w) / 2);
    const y = this.bottom - h;
    this.gfx.clear();
    this.gfx.fillStyle(PAL.ink, 0.72);
    this.gfx.fillRect(x, y, w, h);
    this.speaker.setPosition(x + 8, y + 3);
    this.line.setPosition(x + 8 + sw + 6, y + 3);
    this.c.setVisible(true);
  }

  private tick(): void {
    if (this.c.visible && this.scene.game.loop.time >= this.hideAt) this.c.setVisible(false);
  }

  destroy(): void {
    this.off();
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.tick, this);
    this.c.destroy();
  }
}

export function subtitleBar(scene: Phaser.Scene, opts?: SubtitleBarOptions): SubtitleBar {
  return new SubtitleBar(scene, opts);
}
