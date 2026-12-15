import * as Phaser from 'phaser';
import { audio } from '@/core/audio';
import { BUTTON_IDS, type ButtonId } from '@/core/contracts';
import { t } from '@/core/i18n';
import { input, type KeyboardScheme } from '@/core/input';
import { flow } from '@/core/session';
import { arrowTexture, familyFor, glyphSpec, keyLabel, makeGlyph, PAL, strokeCutRect, ui } from '@/core/ui';
import { MenuScene } from './menu/MenuScene';
import { wrapIndex } from './menu/logic';
import { header, pulse } from './menu/widgets';
import { SceneKeys } from './sceneKeys';

const SCHEMES: KeyboardScheme[] = ['kb1', 'kb2'];
const ROWS: ButtonId[] = ['up', 'down', 'left', 'right', 'a', 'b', 'x', 'y', 'l', 'r', 'l2', 'r2', 'start', 'select'];
const COLS = [468, 634, 800];
// 14 rows must fit the 374 px panel, so the stride is 23 (it was 27 for 12 rows). Glyphs are 17 px tall.
const ROW_Y = 110;
const STRIDE = 23;

export class ControlsScene extends MenuScene {
  private row = 4;
  private col = 0;
  private mode: 'browse' | 'capture' | 'reset' = 'browse';
  private frame!: Phaser.GameObjects.Graphics;
  private marker!: Phaser.GameObjects.Image;
  private table!: Phaser.GameObjects.Container;
  private prompt!: Phaser.GameObjects.BitmapText;
  private pad = '';

  constructor() {
    super({ key: SceneKeys.Controls });
  }

  create(): void {
    this.setupMenu({ music: 'menu' });
    this.mode = 'browse';
    this.row = 4;
    this.col = input.lastActiveDevice() === 'kb2' ? 1 : 0;
    header(this, t('controls.title'));
    ui.panel(this, 62, 65, 836, 374, { cut: 10 }).setDepth(10);
    this.table = this.add.container(0, 0).setDepth(12);
    this.frame = this.add.graphics().setDepth(13);
    this.marker = this.add.image(0, 0, arrowTexture(this)).setDepth(14).setScale(2);
    this.prompt = ui.text(this, 480, 454, '', 'title', { align: 'center', outline: true }).setDepth(15);
    this.drawTable();
    this.refresh();
    // Intercept the next key before the normal input service sees it as a menu command.
    window.addEventListener('keydown', this.capture, true);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('keydown', this.capture, true));
  }

  private drawTable(): void {
    const table = this.table;
    table.removeAll(true);
    const family = familyFor(input.lastActiveDevice());
    this.pad = family;
    const pad = family === 'kb1' || family === 'kb2' ? 'generic' : family;
    const columns = ['gamepad', 'keyboard1', 'keyboard2'];
    columns.forEach((key, i) => table.add(ui.text(this, COLS[i], 77, t(`controls.${key}`), 'title',
      { align: 'center', color: PAL.focus })));
    table.add(ui.text(this, 100, 77, t('controls.actions'), 'title', { color: PAL.focus }));
    const keys = SCHEMES.map(s => input.getBindings(s));
    ROWS.forEach((button, i) => {
      const y = ROW_Y + i * STRIDE;
      if (i % 2 === 0) table.add(this.add.rectangle(480, y + 9, 810, STRIDE - 1, PAL.ink, 0.54));
      table.add(ui.text(this, 100, y - 3, t(`controls.action.${button}`), 'title'));
      const glyph = makeGlyph(this, 0, y, glyphSpec(pad, button));
      glyph.x = COLS[0] - Math.round(glyph.width / 2);
      table.add(glyph);
      keys.forEach((map, j) => {
        const codes = map[button];
        const caps = codes.map(code => makeGlyph(this, 0, y, { kind: 'cap', label: keyLabel(code) }));
        let x = COLS[j + 1] - Math.round((caps.reduce((w, cap) => w + cap.width + 8, 0) - 8) / 2);
        for (const cap of caps) {
          cap.x = x;
          table.add(cap);
          x += cap.width + 8;
        }
        if (!caps.length) table.add(ui.text(this, COLS[j + 1], y, t('controls.unbound'), 'body', { align: 'center' }));
      });
    });
  }

  private refresh(): void {
    const x = COLS[this.col + 1];
    const y = ROW_Y - 3 + this.row * STRIDE;
    this.frame.clear();
    strokeCutRect(this.frame, x - 70, y, 140, STRIDE - 2, 4, PAL.focus, 2);
    this.marker.setPosition(x - 80, y + 10);
    const button = t(`button.${ROWS[this.row]}`);
    const capture = this.mode === 'capture';
    this.prompt.setText(capture ? t('controls.press_key', { button }) :
      this.mode === 'reset' ? t('controls.reset_confirm') : t('controls.key_help'));
    if (capture) {
      this.setHints([{ button: 'b', label: t('controls.press_key_cancel') }]);
    } else {
      this.setHints(this.mode === 'reset' ? [
        { button: 'a', label: t('hint.confirm') }, { button: 'b', label: t('hint.cancel') },
      ] : [
        { button: 'move', label: t('hint.navigate') }, { button: 'a', label: t('hint.remap') },
        { button: 'x', label: t('controls.reset') }, { button: 'b', label: t('hint.back') },
      ]);
    }
  }

  private capture = (e: KeyboardEvent): void => {
    if (this.mode !== 'capture') return;
    e.stopImmediatePropagation();
    e.preventDefault();
    if (e.repeat || !e.code) return;
    if (e.code !== 'Escape') {
      const scheme = SCHEMES[this.col];
      const button = ROWS[this.row];
      const old = input.getBindings(scheme)[button];
      // Swap primary keys so a conflict cannot strand a keyboard without Back or Confirm.
      for (const other of SCHEMES) {
        const bindings = input.getBindings(other);
        const conflict = BUTTON_IDS.find(b => bindings[b].includes(e.code));
        if (conflict && (other !== scheme || conflict !== button)) {
          input.setBinding(other, conflict, bindings[conflict].flatMap(k => k === e.code ? old.slice(0, 1) : [k]));
        }
      }
      input.setBinding(scheme, button, [e.code, ...old.slice(1)]);
      ui.toast(this, t('controls.saved', { button: t(`button.${button}`), key: keyLabel(e.code) }));
      this.drawTable();
    }
    audio.sfx(e.code === 'Escape' ? 'ui_back' : 'ui_confirm');
    this.mode = 'browse';
    this.rearm();
    this.refresh();
  };

  override update(): void {
    this.frame.setAlpha(pulse(this, 1, 0.7));
    if (this.pad !== familyFor(input.lastActiveDevice())) this.drawTable();
    if (!this.canAct()) return;
    const m = input.menu('any');
    if (m.back) {
      audio.sfx('ui_back');
      if (this.mode === 'browse') return flow.toMainMenu();
      this.mode = 'browse';
    } else if (this.mode === 'reset' && m.confirm) {
      input.resetBindings();
      this.mode = 'browse';
      this.drawTable();
      audio.sfx('ui_confirm');
      ui.toast(this, t('controls.reset_done'));
    } else if (this.mode !== 'browse') return;
    else if (m.confirm || m.x) {
      this.mode = m.confirm ? 'capture' : 'reset';
      audio.sfx('ui_confirm');
    } else if (m.up || m.down || m.left || m.right) {
      if (m.left || m.right) this.col = 1 - this.col;
      else this.row = wrapIndex(this.row + (m.up ? -1 : 1), ROWS.length);
      audio.sfx('ui_move');
    } else return;
    this.refresh();
  }
}
