/**
 * Main Menu: six big buttons with icons on the left, a hero portrait (x2) on the right that
 * changes with the focused entry, the small logo and the version string.
 */
import type * as Phaser from 'phaser';
import { audio } from '@/core/audio';
import { t } from '@/core/i18n';
import { input } from '@/core/input';
import { flow } from '@/core/session';
import { settings } from '@/core/settings';
import { PAL, arrowTexture, drawPanel, strokeCutRect, ui } from '@/core/ui';
import { getCharacter } from '@/data/characters';
import { MENU_TEX, hasTexture } from './menu/assets';
import { menuIconKey, type MenuIconId } from './menu/emblems';
import { wrapIndex } from './menu/logic';
import { MenuScene } from './menu/MenuScene';
import { portraitKey, pulse, starburstKey } from './menu/widgets';
import { SceneKeys } from './sceneKeys';

interface Entry {
  id: MenuIconId;
  label: string;
  help: string;
  hero: string;
}

const ENTRIES: Entry[] = [
  { id: 'quickplay', label: 'menu.quickplay', help: 'menu.quickplay.help', hero: 'tuxinator' },
  { id: 'tournament', label: 'menu.tournament', help: 'menu.tournament.help', hero: 'governator' },
  { id: 'gallery', label: 'menu.gallery', help: 'menu.gallery.help', hero: 'bride' },
  { id: 'settings', label: 'menu.settings', help: 'menu.settings.help', hero: 'germinator' },
  { id: 'controls', label: 'menu.controls', help: 'menu.controls.help', hero: 'robochop' },
  { id: 'credits', label: 'menu.credits', help: 'menu.credits.help', hero: 'deadfool' },
];

const LIST_X = 50;
const LIST_Y = 116;
const ROW_W = 342;
const ROW_H = 52;
const ROW_GAP = 6;
const POP = 8;
const HERO_X = 675;
const HERO_Y = 259;
export const VERSION = '0.1.0';

/** Remembers the focused entry when coming back from a sub-screen. */
let lastIndex = 0;

export class MainMenuScene extends MenuScene {
  private rows: { c: Phaser.GameObjects.Container; bg: Phaser.GameObjects.Graphics; label: Phaser.GameObjects.BitmapText }[] = [];
  private focusGfx!: Phaser.GameObjects.Graphics;
  private marker!: Phaser.GameObjects.Image;
  private help!: Phaser.GameObjects.BitmapText;
  private portrait!: Phaser.GameObjects.Image;
  private burst!: Phaser.GameObjects.Image;
  private heroName!: Phaser.GameObjects.BitmapText;
  private heroTitle!: Phaser.GameObjects.BitmapText;
  private index = 0;
  private leaving = false;

  constructor() {
    super({ key: SceneKeys.MainMenu });
  }

  create(): void {
    this.rows = [];
    this.leaving = false;
    this.index = lastIndex;
    this.setupMenu({
      music: 'menu',
      hints: [
        { button: 'a', label: t('hint.select') },
        { button: 'b', label: t('hint.back') },
      ],
    });

    if (hasTexture(this, MENU_TEX.logoSmall)) {
      this.add.image(80, 10, MENU_TEX.logoSmall).setOrigin(0, 0).setDepth(20);
    } else {
      ui.text(this, 28, 30, t('title.game'), 'title', { outline: true, color: PAL.focus }).setDepth(20);
    }

    // hero stage on the right
    this.burst = this.add.image(HERO_X, HERO_Y, starburstKey(this, 444, 0x6b3e75, 0x484a77)).setDepth(10).setAlpha(0.9);
    this.portrait = this.add.image(HERO_X, HERO_Y, portraitKey(this, ENTRIES[0].hero)).setScale(2).setDepth(12);
    const nameY = HERO_Y + 168;
    const plate = this.add.graphics().setDepth(13);
    drawPanel(plate, HERO_X - 170, nameY - 4, 340, 50, { cut: 6, alpha: 0.9 });
    this.heroName = ui.text(this, HERO_X, nameY + 2, '', 'title', { align: 'center' }).setDepth(14);
    this.heroTitle = ui.text(this, HERO_X, nameY + 26, '', 'body', { align: 'center', color: PAL.textMuted }).setDepth(14);

    ENTRIES.forEach((e, i) => {
      const y = LIST_Y + i * (ROW_H + ROW_GAP);
      const c = this.add.container(LIST_X, y).setDepth(20);
      const bg = this.make.graphics({}, false);
      const icon = this.make.image({ x: 20, y: 10, key: menuIconKey(this, e.id) }, false).setOrigin(0, 0).setScale(2);
      const label = ui.text(this, 76, 14, t(e.label), 'title');
      c.add([bg, icon, label]);
      this.rows.push({ c, bg, label });
    });
    this.focusGfx = this.add.graphics().setDepth(21);
    this.marker = this.add.image(0, 0, arrowTexture(this, 'right')).setOrigin(0, 0).setDepth(21).setScale(2);
    this.help = ui.text(this, LIST_X + 4, LIST_Y + ENTRIES.length * (ROW_H + ROW_GAP) + 2, '', 'body', { color: PAL.textDim }).setDepth(20);
    ui.text(this, 12, 509, t('menu.version', { version: VERSION }), 'body', { color: PAL.textMuted }).setDepth(86);
    this.refresh(false);
  }

  private refresh(animate: boolean): void {
    this.rows.forEach((r, i) => {
      const focused = i === this.index;
      r.bg.clear();
      drawPanel(r.bg, 0, 0, ROW_W, ROW_H, {
        cut: 8,
        fill: focused ? 0x3e3546 : PAL.panel,
        border: focused ? PAL.focusDark : PAL.panelBorder,
        alpha: 0.94,
      });
      r.label.clearTint();
      r.label.setTint(focused ? PAL.focus : PAL.white);
      r.c.x = LIST_X + (focused ? POP : 0);
    });
    const row = this.rows[this.index];
    this.focusGfx.clear();
    strokeCutRect(this.focusGfx, row.c.x - 2, row.c.y - 2, ROW_W + 4, ROW_H + 4, 9, PAL.focus, 2);
    this.marker.setPosition(row.c.x - 18, row.c.y + 15);
    const e = ENTRIES[this.index];
    this.help.setText(t(e.help));
    const hero = getCharacter(e.hero);
    this.portrait.setTexture(portraitKey(this, hero.id));
    this.heroName.setText(hero.name);
    this.heroTitle.setText(hero.title);
    if (animate && !settings.get('reducedMotion')) {
      this.tweens.killTweensOf(this.portrait);
      this.portrait.setPosition(HERO_X + 24, HERO_Y).setAlpha(0);
      this.tweens.add({
        targets: this.portrait,
        x: HERO_X,
        alpha: 1,
        duration: 160,
        ease: 'Cubic.easeOut',
        onUpdate: () => this.portrait.setX(Math.round(this.portrait.x)),
      });
    } else {
      this.portrait.setPosition(HERO_X, HERO_Y).setAlpha(1);
    }
  }

  override update(): void {
    this.focusGfx.setAlpha(pulse(this, 1.2, 0.55));
    if (this.leaving || !this.canAct()) return;
    const m = input.menu('any');
    if (m.up || m.down) {
      this.index = wrapIndex(this.index + (m.down ? 1 : -1), ENTRIES.length);
      lastIndex = this.index;
      audio.sfx('ui_move');
      this.refresh(true);
    }
    if (m.confirm || m.start) {
      audio.sfx('ui_confirm');
      this.choose(ENTRIES[this.index].id);
    } else if (m.back) {
      audio.sfx('ui_back');
      this.leaving = true;
      lastIndex = 0;
      flow.toTitle();
    }
  }

  private choose(id: MenuIconId): void {
    this.leaving = true;
    switch (id) {
      case 'quickplay':
        flow.startQuickPlay();
        break;
      case 'tournament':
        flow.startTournament();
        break;
      case 'gallery':
        ui.transition(this, SceneKeys.Gallery);
        break;
      case 'settings':
        ui.transition(this, SceneKeys.Settings);
        break;
      case 'controls':
        ui.transition(this, SceneKeys.Controls);
        break;
      case 'credits':
        ui.transition(this, SceneKeys.Credits);
        break;
    }
  }
}
