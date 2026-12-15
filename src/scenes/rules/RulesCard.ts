/**
 * The rules card widget: goal line, a green DO column and a red DON'T column (picture + few words per
 * line) and the controls row. Pure drawing; the scene owns the ready ticks and the input.
 */
import * as Phaser from 'phaser';
import type { HowToItem, MinigameDef } from '@/core/contracts';
import { t } from '@/core/i18n';
import { PAL, familyFor, fitText, ui } from '@/core/ui';
import { hasTexture } from '@/scenes/menu/assets';
import { paintTexture } from '@/scenes/menu/paint';
import { glyphRow } from '@/scenes/menu/widgets';
import { iconScale } from './logic';
import { pictogramKey } from './pictograms';

export const CARD = {
  goal: { x: 40, y: 78, w: 880, h: 42 },
  colY: 128,
  colH: 262,
  colW: 432,
  colX: [40, 488],
  rowH: 57,
  iconBox: { w: 56, h: 52 },
  controls: { x: 40, y: 396, w: 880, h: 46 },
} as const;

export interface ResolvedIcon {
  key: string;
  frame?: string | number;
}

/** Real sprite when its texture is loaded, else the drawn pictogram, else a question mark. */
export function resolveIcon(scene: Phaser.Scene, item: HowToItem): ResolvedIcon {
  if (item.icon.startsWith('pg:')) return { key: pictogramKey(scene, item.icon.slice(3)) };
  if (hasTexture(scene, item.icon)) {
    const tex = scene.textures.get(item.icon);
    if (item.frame === undefined || tex.has(String(item.frame))) return { key: item.icon, frame: item.frame };
  }
  const fb = item.fallback?.startsWith('pg:') ? item.fallback.slice(3) : 'question';
  return { key: pictogramKey(scene, fb) };
}

/** A small badge drawn on the corner of an icon: a green tick or a red cross. */
export function badgeKey(scene: Phaser.Scene, kind: 'yes' | 'no'): string {
  return paintTexture(scene, `rc_badge_${kind}`, 20, 20, (p) => {
    p.disc(10, 10, 10, 0x18141f);
    p.disc(10, 10, 8, kind === 'yes' ? PAL.good : PAL.danger);
    const mark = kind === 'yes'
      ? ['......#', '.....##', '#...##.', '##.##..', '.###...', '..#....']
      : ['##...##', '###.###', '.#####.', '..###..', '.#####.', '###.###', '##...##'];
    const w = mark[0].length;
    p.ascii(mark, { '#': 0xffffff }, Math.round(10 - (w * 2) / 2), Math.round(10 - (mark.length * 2) / 2), 2);
  });
}

function drawRow(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, item: HowToItem, y: number, good: boolean): void {
  const accent = good ? PAL.good : PAL.danger;
  const bg = scene.make.graphics({}, false);
  bg.fillStyle(PAL.ink, 0.35).fillRect(8, y, CARD.colW - 16, CARD.rowH - 5);
  bg.fillStyle(accent, 1).fillRect(8, y, 4, CARD.rowH - 5);
  parent.add(bg);
  const { w: bw, h: bh } = CARD.iconBox;
  const cx = 20 + bw / 2;
  const cy = y + (CARD.rowH - 5) / 2;
  const icon = resolveIcon(scene, item);
  const img = scene.make.image({ key: icon.key, frame: icon.frame, x: cx, y: cy }, false);
  const scale = iconScale(img.width, img.height, bw, bh);
  img.setScale(scale);
  // whole-pixel position: odd sizes would sit on a half pixel
  img.setPosition(Math.round(cx - (img.width * scale) / 2) + (img.width * scale) / 2, Math.round(cy - (img.height * scale) / 2) + (img.height * scale) / 2);
  parent.add(img);
  parent.add(scene.make.image({ key: badgeKey(scene, good ? 'yes' : 'no'), x: 20 + bw - 6, y: y + (CARD.rowH - 5) - 8 }, false));
  const label = ui.text(scene, 20 + bw + 14, cy, item.text, 'body', { valign: 'middle', maxWidth: CARD.colW - bw - 52 });
  if (label.height > 34) label.setMaxWidth(CARD.colW - bw - 52); // wraps to two lines at most; longer text is a data bug
  parent.add(label);
}

function drawColumn(scene: Phaser.Scene, x: number, title: string, items: HowToItem[], good: boolean): Phaser.GameObjects.Container {
  const col = ui.panel(scene, x, CARD.colY, CARD.colW, CARD.colH, { cut: 8 }).setDepth(20);
  const strip = scene.make.graphics({}, false);
  const accent = good ? PAL.good : PAL.danger;
  strip.fillStyle(PAL.ink, 1).fillRect(6, 6, CARD.colW - 12, 24);
  strip.fillStyle(accent, 1).fillRect(8, 8, CARD.colW - 16, 20);
  col.add(strip);
  col.add(ui.text(scene, CARD.colW / 2, 18, title, 'title', { align: 'center', valign: 'middle', outline: true }));
  items.slice(0, 4).forEach((item, i) => drawRow(scene, col, item, 36 + i * CARD.rowH, good));
  return col;
}

export interface RulesCardView {
  /** Re-lays the controls row for another glyph family (keyboard, pad, touch). */
  refreshControls(): void;
  destroy(): void;
}

export function buildRulesCard(scene: Phaser.Scene, def: MinigameDef): RulesCardView {
  const card = def.howTo!;
  // goal strip
  const g = CARD.goal;
  const goalPanel = ui.panel(scene, g.x, g.y, g.w, g.h, { cut: 6 }).setDepth(20);
  goalPanel.add(ui.text(scene, 14, 8, t('rules.goal').toUpperCase(), 'body', { color: PAL.focusDark }));
  const goal = ui.text(scene, 86, g.h / 2, card.goal, 'title', { valign: 'middle', color: PAL.white });
  fitText(goal, g.w - 100);
  goalPanel.add(goal);

  const doCol = drawColumn(scene, CARD.colX[0], t('rules.do'), card.do, true);
  const dontCol = drawColumn(scene, CARD.colX[1], t('rules.dont'), card.dont, false);

  // controls
  const c = CARD.controls;
  const controlsPanel = ui.panel(scene, c.x, c.y, c.w, c.h, { cut: 6 }).setDepth(20);
  controlsPanel.add(ui.text(scene, 14, c.h / 2, t('rules.controls').toUpperCase(), 'body', { valign: 'middle', color: PAL.textMuted }));
  const rows = scene.add.container(c.x + 120, c.y).setDepth(21);

  const refreshControls = () => {
    rows.removeAll(true);
    const family = familyFor(null);
    let x = 0;
    let y = 0;
    let lines = 1;
    for (const hint of def.controls) {
      const row = glyphRow(scene, 0, 0, [hint], family);
      const w = row.getData('w') as number;
      if (x > 0 && x + w > c.w - 140) {
        x = 0;
        y += 22;
        lines++;
      }
      row.setPosition(x, y);
      rows.add(row);
      x += w + 22;
    }
    // centre the block in the panel
    rows.setY(c.y + Math.round((c.h - (lines * 22 - 4)) / 2));
  };
  refreshControls();

  return {
    refreshControls,
    destroy() {
      for (const o of [goalPanel, doCol, dontCol, controlsPanel, rows]) o.destroy();
    },
  };
}
