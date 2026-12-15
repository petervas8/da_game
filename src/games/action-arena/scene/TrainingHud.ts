/**
 * Training on-screen extras: input display (last inputs as arrows and button glyphs), combo counter
 * with damage, a status line and the hitbox overlay. Draws only; the data comes from `../training`.
 */
import * as Phaser from 'phaser';
import { GAME_W } from '@/core/contracts';
import { t } from '@/core/i18n';
import { arrowTexture, familyFor, glyphSpec, makeGlyph, type GlyphFamily } from '@/core/ui/glyphs';
import { PAL } from '@/core/ui/palette';
import { text } from '@/core/ui/text';
import { PLAYER_COLORS } from '@/core/contracts';
import { overlayBoxes, type ComboTracker, type InputLog, type OverlayBox, type TrainingSettings } from '../training';
import type { ArenaState, KitDef } from '../sim/types';

const ROW_H = 18;
const PANEL_W = 112;
const DEPTH = 72;

interface Display {
  seat: number;
  slot: number;
  deviceId: string | null;
  family: GlyphFamily;
  x: number;
  bg: Phaser.GameObjects.Rectangle;
  rows: Phaser.GameObjects.GameObject[];
  version: number;
}

export class TrainingHud {
  private readonly displays: Display[] = [];
  private readonly status: Phaser.GameObjects.BitmapText;
  private readonly comboText: Phaser.GameObjects.BitmapText;
  private readonly damageText: Phaser.GameObjects.BitmapText;
  private readonly gfx: Phaser.GameObjects.Graphics;
  private readonly boxes: OverlayBox[] = [];
  private lastCombo = -1;
  private lastDmg = -1;
  private lastStatus = '';

  /** `humans`: seat index + device for each person (first two get an input display). */
  constructor(private readonly scene: Phaser.Scene, humans: { seat: number; deviceId: string | null; slot: number }[]) {
    humans.slice(0, 2).forEach((h, n) => {
      const x = n === 0 ? 6 : GAME_W - PANEL_W - 6;
      const bg = scene.add.rectangle(x, 116, PANEL_W, 8 + 9 * ROW_H, PAL.ink, 0.55).setOrigin(0, 0).setDepth(DEPTH - 1);
      this.displays.push({ seat: h.seat, slot: h.slot, deviceId: h.deviceId, family: familyFor(h.deviceId), x, bg, rows: [], version: -1 });
    });
    this.status = text(scene, GAME_W / 2, 52, '', 'body', { align: 'center', outline: true, color: PAL.orange }).setDepth(DEPTH);
    this.comboText = text(scene, GAME_W / 2, 76, '', 'title', { align: 'center', outline: true, color: PAL.focus }).setDepth(DEPTH).setVisible(false);
    this.damageText = text(scene, GAME_W / 2, 100, '', 'body', { align: 'center', outline: true, color: PAL.text }).setDepth(DEPTH);
    this.gfx = scene.add.graphics().setDepth(DEPTH - 2);
  }

  update(s: ArenaState, kits: readonly KitDef[], logs: readonly InputLog[], combo: ComboTracker, set: TrainingSettings): void {
    const status = `${t('training.title')}  -  ${t('training.dummy')}: ${t(`training.dummy.${set.dummy}`)}`;
    if (status !== this.lastStatus) {
      this.lastStatus = status;
      this.status.setText(status);
    }
    this.drawCombo(combo);
    for (const d of this.displays) {
      const log = logs[d.seat];
      if (log && log.version !== d.version) this.rebuild(d, log);
    }
    this.gfx.clear();
    if (!set.hitboxes) return;
    for (const b of overlayBoxes(s, kits, this.boxes)) {
      const x = Math.round(b.x);
      const y = Math.round(b.y);
      const w = Math.round(b.w);
      const h = Math.round(b.h);
      if (b.kind === 'hurt') this.gfx.lineStyle(1, PAL.good, 1).strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      else {
        this.gfx.fillStyle(PAL.danger, 0.35).fillRect(x, y, w, h);
        this.gfx.lineStyle(1, b.kind === 'hit' ? PAL.danger : PAL.orange, 1).strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      }
    }
  }

  private drawCombo(c: ComboTracker): void {
    const showHits = c.hits >= 2 && c.quiet < 90;
    const n = showHits ? c.hits : 0;
    if (n !== this.lastCombo) {
      this.lastCombo = n;
      this.comboText.setVisible(n > 0);
      if (n > 0) this.comboText.setText(t('training.combo', { n }));
    }
    const dmg = c.lastComboHits > 0 ? c.lastComboDamage * 1000 + c.lastComboHits : 0;
    if (dmg !== this.lastDmg || showHits) {
      this.lastDmg = dmg;
      if (c.lastComboHits === 0) this.damageText.setText('');
      else if (showHits) this.damageText.setText(t('training.damage', { n: Math.round(c.damage) }));
      else this.damageText.setText(t('training.last_combo', { hits: c.lastComboHits, n: Math.round(c.lastComboDamage) }));
    }
  }

  private rebuild(d: Display, log: InputLog): void {
    d.version = log.version;
    for (const o of d.rows) o.destroy();
    d.rows.length = 0;
    // newest on top
    for (let i = 0; i < log.entries.length; i++) {
      const e = log.entries[log.entries.length - 1 - i];
      const y = 120 + i * ROW_H;
      let x = d.x + 6;
      const arrows: ('left' | 'right' | 'up' | 'down')[] = [];
      if (e.dy < 0) arrows.push('up');
      if (e.dy > 0) arrows.push('down');
      if (e.dx < 0) arrows.push('left');
      if (e.dx > 0) arrows.push('right');
      for (const a of arrows) {
        d.rows.push(this.arrow(x + 5, y + 8, a));
        x += 11;
      }
      x = d.x + 6 + 24;
      for (const b of e.buttons) {
        const g = makeGlyph(this.scene, x, y, glyphSpec(d.family, b)).setDepth(DEPTH);
        d.rows.push(g);
        x += (g.getData('w') as number) + 1;
      }
      d.rows.push(text(this.scene, d.x + PANEL_W - 5, y + 3, String(e.frames), 'small', { align: 'right', color: PAL.textDim }).setDepth(DEPTH));
    }
    // a thin colour tick so the display says whose it is without relying on colour alone: the P label
    d.rows.push(text(this.scene, d.x + 4, 106, `P${d.slot + 1}`, 'small', { color: PLAYER_COLORS[d.slot] ?? PAL.text, outline: true }).setDepth(DEPTH));
  }

  private arrow(cx: number, cy: number, dir: 'left' | 'right' | 'up' | 'down'): Phaser.GameObjects.Image {
    const key = arrowTexture(this.scene, dir === 'up' ? 'down' : dir);
    return this.scene.add.image(cx, cy, key).setOrigin(0.5, 0.5).setFlipY(dir === 'up').setDepth(DEPTH);
  }

  destroy(): void {
    for (const d of this.displays) {
      for (const o of d.rows) o.destroy();
      d.bg.destroy();
    }
    this.status.destroy();
    this.comboText.destroy();
    this.damageText.destroy();
    this.gfx.destroy();
  }
}
