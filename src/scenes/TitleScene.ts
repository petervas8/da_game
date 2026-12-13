/**
 * Title: logo, a cast of heroes on the studio lot, a pulsing PRESS START. Any button on any device
 * continues (keyboard, pad, keyboard halves). Attract feel: slow parallax and the odd hero hop.
 */
import type * as Phaser from 'phaser';
import { GAME_W } from '@/core/contracts';
import { audio } from '@/core/audio';
import { settings } from '@/core/settings';
import { t } from '@/core/i18n';
import { input } from '@/core/input';
import { flow } from '@/core/session';
import { PAL, Panel, arrowTexture, ui } from '@/core/ui';
import { MENU_TEX, hasTexture } from './menu/assets';
import { MenuScene } from './menu/MenuScene';
import { HeroFigure, pulse } from './menu/widgets';
import { SceneKeys } from './sceneKeys';

const CAST: { id: string; x: number; facing: 1 | -1 }[] = [
  { id: 'deadfool', x: 150, facing: 1 },
  { id: 'mcpain', x: 315, facing: 1 },
  { id: 'tuxinator', x: 480, facing: 1 },
  { id: 'bride', x: 645, facing: -1 },
  { id: 'governator', x: 810, facing: -1 },
];
const FEET_Y = 416;
const HOP_EVERY_MS = 2600;

export class TitleScene extends MenuScene {
  private heroes: HeroFigure[] = [];
  private press!: Phaser.GameObjects.Container;
  private soundHint!: Phaser.GameObjects.BitmapText;
  private nextHop = 0;
  private hopIndex = 0;
  private leaving = false;

  constructor() {
    super({ key: SceneKeys.Title });
  }

  create(): void {
    this.heroes = [];
    this.leaving = false;
    this.hopIndex = 0;
    this.setupMenu({ music: 'menu', hints: [{ button: 'a', label: t('hint.start') }] });

    if (hasTexture(this, MENU_TEX.logoSmall)) {
      this.add.image(480, 12, MENU_TEX.logoSmall).setOrigin(0.5, 0).setScale(2).setDepth(20);
    } else if (hasTexture(this, MENU_TEX.logo)) {
      this.add.image(GAME_W / 2, 4, MENU_TEX.logo).setOrigin(0.5, 0).setDepth(20);
    } else {
      ui.text(this, GAME_W / 2, 90, t('title.game'), 'display', { align: 'center', outline: true, color: PAL.focus }).setDepth(20);
    }

    // a soft floor band so the cast stands on something
    const floor = this.add.graphics().setDepth(9);
    floor.fillStyle(PAL.ink, 0.35).fillRect(0, FEET_Y - 4, GAME_W, 14);
    floor.fillStyle(PAL.ink, 0.2).fillRect(0, FEET_Y + 10, GAME_W, 8);

    for (const c of CAST) {
      const distance = Math.abs(this.heroes.length - 2);
      const h = new HeroFigure(this, c.x, FEET_Y - distance * 10, c.id, 0, {
        scale: distance === 0 ? 4 : 3, depth: 34 - distance * 2, facing: c.facing,
      });
      this.heroes.push(h);
    }

    const pw = 490;
    this.press = this.add.container(0, 0).setDepth(50);
    const panel = new Panel(this, (GAME_W - pw) / 2, 434, pw, 60, { cut: 12, border: PAL.focus, alpha: 0.92 });
    const label = ui.text(this, GAME_W / 2 + 14, 441, t('title.press_start_big'), 'display', { align: 'center', color: PAL.focus });
    const arrow = this.add.image(GAME_W / 2 - Math.ceil(label.width / 2) - 20, 451, arrowTexture(this, 'right')).setOrigin(0, 0).setScale(3);
    this.press.add([panel, label, arrow]);

    this.soundHint = ui.text(this, GAME_W / 2, 189, t('title.enable_sound'), 'body', { align: 'center', outline: true }).setDepth(50);
    this.soundHint.setVisible(!audio.unlocked);
    this.nextHop = this.time.now + 900;
    const onKey = (event: KeyboardEvent) => {
      if (!event.repeat && this.canAct()) this.continue();
    };
    window.addEventListener('keydown', onKey);
    this.events.once('shutdown', () => window.removeEventListener('keydown', onKey));
    input.clearLatches();
  }

  override update(time: number): void {
    this.press.setAlpha(pulse(this, 0.8, 0.78));
    if (this.soundHint.visible && audio.unlocked) this.soundHint.setVisible(false);
    if (!settings.get('reducedMotion') && time >= this.nextHop) {
      this.nextHop = time + HOP_EVERY_MS;
      // walk through the cast in a shuffled-looking order, never the same hero twice in a row
      this.hopIndex = (this.hopIndex + 3) % this.heroes.length;
      const h = this.heroes[this.hopIndex];
      h.hop(6, 420, 'victory');
      this.time.delayedCall(1400, () => h.play('idle'));
    }
    if (this.leaving || !this.canAct()) return;
    if (Object.values(input.menu('any')).some(Boolean) ||
        input.devices().some(d => d.connected && input.sample(d.id).pressed.select)) this.continue();
  }

  private continue(): void {
    if (this.leaving) return;
    this.leaving = true;
    audio.unlock();
    audio.sfx('ui_confirm');
    flow.toMainMenu();
  }
}
