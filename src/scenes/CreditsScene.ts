import type * as Phaser from 'phaser';
import { audio } from '@/core/audio';
import { t } from '@/core/i18n';
import { input } from '@/core/input';
import { flow } from '@/core/session';
import { settings } from '@/core/settings';
import { PAL, ui } from '@/core/ui';
import { MenuScene } from './menu/MenuScene';
import { header, HeroFigure } from './menu/widgets';
import { SceneKeys } from './sceneKeys';

const CREDITS = [
  ['design', 'design_body'], ['fonts', 'fonts_body', 'fonts_licence'],
  ['palette', 'palette_body'], ['engine', 'engine_body'], ['tools', 'tools_body'],
  ['ai', 'ai_body1', 'ai_body2', 'ai_body3'],
  ['parody', 'parody_body1', 'parody_body2', 'parody_body3'], ['thanks'],
];

export class CreditsScene extends MenuScene {
  private lines: { y: number; text: Phaser.GameObjects.BitmapText }[] = [];
  private offset = 0;
  private limit = 0;
  private playing = false;

  constructor() {
    super({ key: SceneKeys.Credits });
  }

  create(): void {
    this.setupMenu({ music: 'menu' });
    this.offset = 0;
    this.lines = [];
    this.playing = !settings.get('reducedMotion');
    header(this, t('credits.title'));
    ui.panel(this, 145, 78, 670, 394, { cut: 12 }).setDepth(10);
    new HeroFigure(this, 92, 448, 'bones', 0, { scale: 2 });
    new HeroFigure(this, 873, 448, 'shhnobi', 0, { scale: 2, facing: -1 });
    let y = 104;
    for (const group of CREDITS) {
      group.forEach((id, i) => {
        const text = ui.text(this, 480, y, t(`credits.${id}`), 'title', {
          align: 'center', maxWidth: 608, color: i ? PAL.white : PAL.focus,
        }).setDepth(11);
        this.lines.push({ text, y });
        y += text.height + 5;
      });
      y += 24;
    }
    this.limit = y - 470;
    this.hints();
    this.draw();
  }

  private hints(): void {
    this.setHints([
      { button: 'move', label: t('hint.scroll') },
      { button: 'a', label: t(this.playing ? 'hint.pause' : 'hint.scroll_auto') },
      { button: 'b', label: t('hint.back') },
    ]);
  }

  private draw(): void {
    for (const line of this.lines) {
      const y = line.y - Math.round(this.offset);
      line.text.setPosition(480, y).setVisible(y >= 87 && y + line.text.height < 462);
    }
  }

  override update(_time: number, delta: number): void {
    if (!this.canAct()) return;
    const m = input.menu('any');
    if (m.back) {
      audio.sfx('ui_back');
      flow.toMainMenu();
      return;
    }
    if (m.confirm) {
      audio.sfx('ui_confirm');
      if (this.offset >= this.limit) this.offset = 0;
      this.playing = !this.playing;
      this.hints();
    } else if (m.up || m.down) {
      audio.sfx('ui_move');
      this.playing = false;
      this.offset = Math.max(0, Math.min(this.limit, this.offset + (m.up ? -68 : 68)));
      this.hints();
    } else if (!this.playing) return;
    if (this.playing) {
      this.offset = Math.min(this.limit, this.offset + delta * 0.022);
      if (this.offset >= this.limit) {
        this.playing = false;
        this.hints();
      }
    }
    this.draw();
  }
}
