import type * as Phaser from 'phaser';
import { audio } from '@/core/audio';
import type { VoiceEvent } from '@/core/contracts';
import { t } from '@/core/i18n';
import { input } from '@/core/input';
import { flow, VARIANT_COUNT } from '@/core/session';
import { settings } from '@/core/settings';
import { arrowTexture, heroIconKey, PAL, strokeCutRect, ui } from '@/core/ui';
import { CHARACTERS } from '@/data/characters';
import { SceneKeys } from './sceneKeys';
import { ARENA_MOVES, ARENA_MOVE_SLOTS } from './menu/arenaMoves';
import { wrapIndex } from './menu/logic';
import { MenuScene } from './menu/MenuScene';
import { header, HeroFigure, portraitKey, pulse } from './menu/widgets';

const POSES = ['idle', 'run', 'jump', 'guard', 'attack', 'special', 'action', 'victory'];
const SAMPLES: VoiceEvent[] = ['select', 'intro', 'taunt', 'special', 'victory', 'pickup'];

export class GalleryScene extends MenuScene {
  private index = 0;
  private variant = 0;
  private pose = 0;
  private nextPose = 0;
  private figure!: HeroFigure;
  private profile!: Phaser.GameObjects.Container;
  private focus!: Phaser.GameObjects.Graphics;

  constructor() {
    super({ key: SceneKeys.Gallery });
  }

  create(): void {
    this.setupMenu({ music: 'menu', hints: [
      { button: 'move', label: t('hint.browse') },
      { button: 'a', label: t('hint.voice') },
      { button: 'x', label: t('hint.palette') },
      { button: 'y', label: t('hint.animation') },
      { button: 'b', label: t('hint.back') },
    ] });
    header(this, t('gallery.title'));
    this.profile = this.add.container(0, 0).setDepth(10);
    this.figure = new HeroFigure(this, 366, 292, CHARACTERS[this.index].id, this.variant, { scale: 3, facing: -1 });
    this.focus = this.add.graphics().setDepth(15);
    this.refresh();
  }

  private refresh(): void {
    const c = this.profile;
    c.removeAll(true);
    const hero = CHARACTERS[this.index];
    this.figure.setHero(hero.id, this.variant);
    this.animate(0);
    c.add(ui.panel(this, 42, 74, 448, 320, { cut: 10 }));
    c.add(ui.panel(this, 504, 74, 414, 320, { cut: 10 }));
    c.add(this.add.image(150, 214, portraitKey(this, hero.id)));
    c.add(ui.text(this, 266, 90, hero.name.toUpperCase(), 'title', { align: 'center', color: PAL.focus }));
    c.add(ui.text(this, 266, 115, hero.title, 'body', { align: 'center', color: PAL.textDim }));
    c.add(ui.text(this, 266, 309, hero.bio, 'title', { align: 'center', maxWidth: 414 }));
    c.add(ui.text(this, 266, 367, t('gallery.palette', { n: this.variant + 1, m: VARIANT_COUNT }), 'body',
      { align: 'center', color: PAL.focus }));
    c.add(ui.text(this, 711, 93, t('gallery.moves').toUpperCase(), 'title', { align: 'center', color: PAL.focus }));
    ARENA_MOVE_SLOTS.forEach((move, i) => {
      const y = 136 + i * 48;
      c.add(this.add.rectangle(710, y + 15, 384, 44, PAL.ink, 0.62));
      c.add(ui.text(this, 534, y + 7, t(`gallery.move.${move}`), 'body', { color: PAL.textDim }));
      c.add(ui.text(this, 888, y + 3, ARENA_MOVES[hero.id][move], 'title', { align: 'right' }));
    });
    this.focus.clear();
    for (let i = -7; i <= 7; i++) {
      const other = CHARACTERS[wrapIndex(this.index + i, CHARACTERS.length)];
      const x = 480 + i * 56;
      c.add(ui.panel(this, x - 27, 419, 54, 54, { cut: 5 }));
      c.add(this.add.image(x, 446, heroIconKey(this, other.id)).setAlpha(i === 0 ? 1 : 0.8));
    }
    strokeCutRect(this.focus, 452, 418, 56, 56, 6, PAL.focus, 2);
    c.add(this.add.image(480, 409, arrowTexture(this, 'down')).setScale(2));
    audio.preloadVoices([hero.id]);
  }

  private animate(index: number): void {
    this.pose = wrapIndex(index, POSES.length);
    this.figure.play(POSES[this.pose], true);
    this.nextPose = this.time.now + 1800;
  }

  override update(time: number): void {
    this.focus.setAlpha(pulse(this, 1, 0.7));
    if (time >= this.nextPose && !settings.get('reducedMotion')) this.animate(this.pose + 1);
    if (!this.canAct()) return;
    const m = input.menu('any');
    if (m.back) {
      audio.sfx('ui_back');
      flow.toMainMenu();
    } else if (m.left || m.right || m.up || m.down || m.l || m.r) {
      this.index = wrapIndex(this.index + (m.left || m.up || m.l ? -1 : 1), CHARACTERS.length);
      this.variant = 0;
      audio.sfx('ui_move');
      this.refresh();
    } else if (m.x) {
      this.variant = wrapIndex(this.variant + 1, VARIANT_COUNT);
      audio.sfx('ui_move');
      this.refresh();
    } else if (m.y) {
      audio.sfx('ui_move');
      this.animate(this.pose + 1);
    } else if (m.confirm) {
      audio.voice(CHARACTERS[this.index].id, SAMPLES[Math.floor(Math.random() * SAMPLES.length)], { force: true });
    }
  }
}
