/**
 * Training sub-panels shown over the paused match: the hero's move list (generated from kit data,
 * glyphs for the device in use) and the hero picker. Pad, keyboard and touch all close with Back.
 */
import * as Phaser from 'phaser';
import { GAME_H, GAME_W } from '@/core/contracts';
import { audio } from '@/core/audio';
import { t } from '@/core/i18n';
import { input } from '@/core/input';
import { ButtonHints } from '@/core/ui/ButtonHints';
import { arrowTexture, familyFor, glyphSpec, makeGlyph, type GlyphFamily } from '@/core/ui/glyphs';
import { MenuList } from '@/core/ui/MenuList';
import { PAL } from '@/core/ui/palette';
import { Panel } from '@/core/ui/panel';
import { fitText, text } from '@/core/ui/text';
import { CHARACTERS } from '@/data/characters';
import { MOVE_GROUPS, moveListColumns, separatorBefore, tokenArt, trainingMoveList, type TrainingMoveRow } from '../training';

const DEPTH = 100;
const ROW_H = 20;
const COL_W = 440;

/** Raw kit notes -> string keys (anything unknown is shown as written). */
const NOTE_KEYS: Record<string, string> = {
  overhead: 'training.note.overhead',
  low: 'training.note.low',
  launcher: 'training.note.launcher',
  sweep: 'training.note.sweep',
  'meter full': 'training.note.meter_full',
  'in the air, no jumps left': 'training.note.air_no_jumps',
};

function noteText(note: string | undefined): string {
  if (!note) return '';
  const ammo = /^ammo (\d+)$/.exec(note);
  if (ammo) return t('training.note.ammo', { n: ammo[1] });
  if (NOTE_KEYS[note]) return t(NOTE_KEYS[note]);
  // ability rows carry the ability type as their note
  return /^[a-zA-Z]+$/.test(note) && note !== 'overhead' ? t(`training.ability.${note}`) : note;
}

/** Closes on Back / Confirm / Start / a tap on the panel. Ignores the press that opened it. */
abstract class PanelBase {
  protected readonly objects: Phaser.GameObjects.GameObject[] = [];
  private armed: number;
  private done = false;

  constructor(protected readonly scene: Phaser.Scene, protected readonly deviceId: string, private readonly onClose: () => void) {
    this.armed = scene.game.loop.frame + 2;
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.poll, this);
  }

  protected closeOn(m: ReturnType<typeof input.menu>): boolean {
    return m.back || m.start;
  }

  private poll(): void {
    if (this.done || this.scene.game.loop.frame < this.armed) return;
    if (this.closeOn(input.menu(this.deviceId))) this.close();
  }

  protected close(): void {
    if (this.done) return;
    this.done = true;
    audio.sfx('ui_back');
    this.onClose();
  }

  destroy(): void {
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.poll, this);
    for (const o of this.objects) o.destroy();
    this.objects.length = 0;
  }
}

export class MoveListPanel extends PanelBase {
  constructor(scene: Phaser.Scene, kitId: string, heroName: string, deviceId: string, onClose: () => void) {
    super(scene, deviceId, onClose);
    const family = familyFor(deviceId);
    const W = GAME_W - 40;
    const H = GAME_H - 52;
    const x = 20;
    const y = 8;
    this.objects.push(scene.add.rectangle(0, 0, GAME_W, GAME_H, PAL.ink, 0.78).setOrigin(0, 0).setDepth(DEPTH - 1)
      .setInteractive().on('pointerdown', () => this.close()));
    const p = new Panel(scene, x, y, W, H, { cut: 8 }).setDepth(DEPTH);
    this.objects.push(p);
    p.add(text(scene, W / 2, 8, t('training.moves_title', { hero: heroName }), 'title', { align: 'center', outline: true, color: PAL.focus }));
    const cols = moveListColumns(trainingMoveList(kitId));
    cols.forEach((rows, ci) => {
      let cy = 40;
      const cx = 10 + ci * (COL_W + 10);
      let group = '';
      for (const r of rows) {
        if (r.group !== group) {
          group = r.group;
          const label = MOVE_GROUPS.find((g) => g.group === r.group) ? t(`training.group.${r.group}`) : r.group;
          cy += cy > 40 ? 4 : 0;
          p.add(text(scene, cx, cy, label, 'small', { color: PAL.orange }));
          cy += 12;
        }
        this.drawRow(p, scene, family, r, cx, cy);
        cy += ROW_H;
      }
    });
    this.objects.push(new ButtonHints(scene, [{ button: 'b', label: t('common.back') }], { device: deviceId, depth: DEPTH + 1 }));
  }

  private drawRow(p: Panel, scene: Phaser.Scene, family: GlyphFamily, r: TrainingMoveRow, cx: number, cy: number): void {
    const name = text(scene, cx + 4, cy + 4, r.name, 'body', { color: PAL.text });
    fitText(name, 150);
    p.add(name);
    let x = cx + 160;
    x = this.drawTokens(p, scene, family, r.input, x, cy);
    if (r.easy) {
      p.add(text(scene, x + 6, cy + 4, t('training.easy'), 'small', { color: PAL.textMuted }));
      x = this.drawTokens(p, scene, family, r.easy, x + 24, cy);
    }
    const note = noteText(r.note);
    if (note) {
      const n = text(scene, x + 8, cy + 5, note, 'small', { color: PAL.textMuted });
      fitText(n, Math.max(30, cx + COL_W - x - 12));
      p.add(n);
    }
  }

  private drawTokens(p: Panel, scene: Phaser.Scene, family: GlyphFamily, tokens: readonly string[], x0: number, cy: number): number {
    let x = x0;
    tokens.forEach((tk, i) => {
      const sep = separatorBefore(tokens, i);
      if (sep) {
        p.add(text(scene, x + 1, cy + 4, sep, 'small', { color: PAL.textMuted }));
        x += 9;
      }
      const art = tokenArt(tk);
      if (art.kind === 'arrow') {
        const key = arrowTexture(scene, art.dir === 'up' ? 'down' : art.dir);
        p.add(scene.make.image({ x: x + 6, y: cy + 8, key }, false).setOrigin(0.5, 0.5).setFlipY(art.dir === 'up'));
        x += 13;
      } else if (art.kind === 'word') {
        const w = text(scene, x, cy + 4, t(art.key), 'small', { color: PAL.textDim });
        p.add(w);
        x += Math.ceil(w.width) + 4;
      } else {
        const buttons = art.kind === 'button' ? [art.button] : art.buttons;
        buttons.forEach((b, bi) => {
          if (bi > 0) {
            p.add(text(scene, x, cy + 4, '/', 'small', { color: PAL.textMuted }));
            x += 6;
          }
          const g = makeGlyph(scene, x, cy, glyphSpec(family, b));
          p.add(g);
          x += (g.getData('w') as number) + 2;
        });
      }
    });
    return x;
  }
}

export class HeroPicker extends PanelBase {
  constructor(scene: Phaser.Scene, current: string, deviceId: string, onPick: (id: string) => void, onClose: () => void) {
    super(scene, deviceId, onClose);
    const W = 640;
    const H = 380;
    const x = Math.round((GAME_W - W) / 2);
    const y = 40;
    this.objects.push(scene.add.rectangle(0, 0, GAME_W, GAME_H, PAL.ink, 0.78).setOrigin(0, 0).setDepth(DEPTH - 1));
    const p = new Panel(scene, x, y, W, H, { cut: 8 }).setDepth(DEPTH);
    this.objects.push(p);
    p.add(text(scene, W / 2, 8, t('training.pick_hero'), 'title', { align: 'center', outline: true, color: PAL.focus }));
    const items = CHARACTERS.map((c) => ({ id: c.id, label: c.name }));
    const menu = new MenuList(scene, x + 10, y + 42, items, {
      layout: 'grid', columns: 4, width: 150, itemHeight: 22, gap: 4, device: deviceId, rowFill: true,
      startIndex: Math.max(0, items.findIndex((i) => i.id === current)),
      onSelect: (item) => onPick(item.id),
      onBack: () => this.close(),
    });
    menu.setDepth(DEPTH + 1);
    this.objects.push(menu);
    this.objects.push(new ButtonHints(scene, [{ button: 'a', label: t('hint.select') }, { button: 'b', label: t('common.back') }], { device: deviceId, depth: DEPTH + 1 }));
  }

  // the menu owns Back / Start here
  protected override closeOn(): boolean {
    return false;
  }
}
