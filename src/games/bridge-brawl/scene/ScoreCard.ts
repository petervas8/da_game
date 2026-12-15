/**
 * The between-levels score card, laid out like the original: both players side by side, one row
 * per line the sim provides (trophy bonus, block points, multiplier, goal points, lost-ball
 * penalty, level total, running total). Rows appear one by one and their numbers count up.
 */
import * as Phaser from 'phaser';
import { PLAYER_COLORS, type PlayerSlot } from '@/core/contracts';
import { audio } from '@/core/audio';
import { t } from '@/core/i18n';
import { settings } from '@/core/settings';
import { familyFor, glyphSpec, makeGlyph } from '@/core/ui/glyphs';
import { PAL } from '@/core/ui/palette';
import { drawPanel } from '@/core/ui/panel';
import { PlayerBadge } from '@/core/ui/PlayerBadge';
import { text } from '@/core/ui/text';
import type { ScoreCard, ScoreColumn } from '../sim/types';
import type { Frames } from './frames';

const W = 648;
const H = 360;
const X = (960 - W) / 2;
const Y = 98;
const ROW_Y0 = Y + 80;
const ROW_H = 32;
const COL_X = [472, 688];
const COLUMN_W = 196;
const FIRST_ROW_MS = 260;
const ROW_MS = 200;
const COUNT_MS = 220;

interface RowDef {
  icon: string;
  label: string;
  value: (c: ScoreColumn) => number;
  fmt: (v: number, c: ScoreColumn) => string;
  strong?: boolean;
}

const ROWS: RowDef[] = [
  { icon: 'card_icon_trophy', label: 'bb.row_trophy', value: (c) => c.trophyBonus, fmt: (v) => String(v) },
  { icon: 'card_icon_block', label: 'bb.row_block', value: (c) => c.blockPoints, fmt: (v) => String(v) },
  { icon: 'card_icon_mult', label: 'bb.row_mult', value: (c) => c.blockTotal, fmt: (v, c) => t('bb.mult_total', { n: c.multiplier, total: v }) },
  { icon: 'card_icon_goal', label: 'bb.row_goal', value: (c) => c.goalPoints, fmt: (v) => String(v) },
  { icon: 'card_icon_lost', label: 'bb.row_lost', value: (c) => c.lostPenalty, fmt: (v) => (v > 0 ? `-${v}` : '0') },
  { icon: 'card_icon_total', label: 'bb.row_level', value: (c) => c.levelTotal, fmt: (v) => String(v), strong: true },
  { icon: 'card_icon_total', label: 'bb.row_total', value: (c) => c.runningTotal, fmt: (v) => String(v), strong: true },
];

export class ScoreCardView {
  private readonly root: Phaser.GameObjects.Container;
  private readonly cells: Phaser.GameObjects.BitmapText[][] = [];
  private readonly rowsUi: Phaser.GameObjects.Container[] = [];
  private readonly hint: Phaser.GameObjects.Container;
  private t = 0;
  private revealed = -1;
  private hintShown = false;

  constructor(
    private readonly scene: Phaser.Scene,
    frames: Frames,
    private readonly card: ScoreCard,
    slots: readonly PlayerSlot[],
    levels: number,
    finalCard: boolean,
    /** Header text. Default: "Level n of total" of this match; ladder matches pass the ladder level. */
    title?: string,
  ) {
    const still = settings.get('reducedMotion');
    this.root = scene.add.container(0, 0).setDepth(92);
    const dim = scene.make.graphics({}, false);
    dim.fillStyle(PAL.ink, 0.6).fillRect(0, 0, 960, 540);
    const g = scene.make.graphics({}, false);
    drawPanel(g, X, Y, W, H, { cut: 8 });
    // header band
    g.fillStyle(PAL.panelBorder, 1).fillRect(X + 4, Y + 4, W - 8, 24);
    this.root.add([dim, g]);
    this.root.add(text(scene, X + 16, Y + 8, title ?? t('bb.card_title', { n: card.level, total: levels }), 'body', { color: PAL.textDim }));
    const resultKey = card.reason === 'trophy' ? 'bb.trophy' : card.reason === 'timeout' ? 'bb.time_up' : 'bb.tie';
    this.root.add(text(scene, X + W - 16, Y + 8, t(resultKey), 'body', { align: 'right', color: PAL.focus }));

    // column heads: icon, tag, name, crown on the level winner
    slots.forEach((slot, side) => {
      const cx = COL_X[side];
      const top = Y + 36;
      const x = cx - COLUMN_W / 2;
      const colG = scene.make.graphics({}, false);
      colG.fillStyle(PAL.panelBorder, 0.6).fillRect(x, ROW_Y0, COLUMN_W, ROWS.length * ROW_H);
      colG.fillStyle(PLAYER_COLORS[slot.index], 1).fillRect(x, ROW_Y0 - 2, COLUMN_W, 2);
      const badge = new PlayerBadge(scene, x, top, slot, { compact: true, width: COLUMN_W });
      this.root.add([colG, badge]);
      if (card.winner === side) {
        const r = frames.get('card_crown');
        this.root.add(scene.make.image({ x: cx - 12, y: top + 16, key: r.key, frame: r.frame }, false).setOrigin(0, 0));
      }
    });

    ROWS.forEach((row, i) => {
      const y = ROW_Y0 + 6 + i * ROW_H;
      const c = scene.make.container({ x: 0, y: 0 }, false);
      if (row.strong) {
        const sep = scene.make.graphics({}, false);
        sep.fillStyle(PAL.panelLight, 1).fillRect(X + 16, y - 6, W - 32, 1);
        c.add(sep);
      }
      const r = frames.get(row.icon);
      c.add(scene.make.image({ x: X + 18, y: y + 1, key: r.key, frame: r.frame }, false).setOrigin(0, 0));
      c.add(text(scene, X + 42, y + 2, t(row.label), 'body', { color: row.strong ? PAL.white : PAL.textDim }));
      const cells = [0, 1].map((side) => {
        const v = text(scene, COL_X[side], y, '', 'title', { align: 'center', color: row.strong ? PAL.focus : PAL.white });
        c.add(v);
        return v;
      });
      this.cells.push(cells);
      c.setVisible(still);
      this.rowsUi.push(c);
      this.root.add(c);
      if (still) cells.forEach((cell, side) => cell.setText(row.fmt(row.value(card.columns[side]), card.columns[side])));
    });
    if (still) this.revealed = ROWS.length;

    // continue hint (shown after the card can be closed)
    this.hint = scene.make.container({ x: 0, y: 0 }, false);
    const glyph = makeGlyph(scene, 0, 0, glyphSpec(familyFor(slots.find((s) => !s.isBot)?.deviceId ?? null), 'a'));
    scene.children.remove(glyph);
    const label = text(scene, 0, 2, t(finalCard ? 'bb.finish' : 'bb.next_level'), 'body');
    scene.children.remove(label);
    const gw = (glyph.getData('w') as number) ?? 17;
    const total = gw + 6 + label.width;
    glyph.setPosition(Math.round(480 - total / 2), Y + H - 30);
    label.setPosition(Math.round(480 - total / 2 + gw + 6), Y + H - 28);
    if (slots.some((slot) => !slot.isBot)) this.hint.add([glyph, label]);
    else {
      glyph.destroy();
      label.destroy();
      this.hint.add(text(scene, 480, Y + H - 28, t('bb.auto_next'), 'body', { align: 'center', color: PAL.textDim }));
    }
    this.hint.setVisible(false);
    this.root.add(this.hint);
  }

  /** `canClose`: the sim accepts A now. */
  update(dtMs: number, canClose: boolean): void {
    this.t += dtMs;
    if (this.revealed < ROWS.length) {
      const now = Math.floor((this.t - FIRST_ROW_MS) / ROW_MS);
      while (this.revealed < Math.min(ROWS.length - 1, now)) {
        this.revealed++;
        this.rowsUi[this.revealed].setVisible(true);
        audio.sfx('bb_tally', { rate: 1 + this.revealed * 0.06 });
      }
      for (let i = 0; i <= this.revealed && i < ROWS.length; i++) {
        const k = Math.min(1, (this.t - FIRST_ROW_MS - i * ROW_MS) / COUNT_MS);
        const row = ROWS[i];
        for (let side = 0; side < 2; side++) {
          const col = this.card.columns[side];
          const v = Math.round(row.value(col) * Math.max(0, k));
          this.cells[i][side].setText(row.fmt(v, col));
        }
      }
      if (this.revealed === ROWS.length - 1 && this.t > FIRST_ROW_MS + ROWS.length * ROW_MS + COUNT_MS) {
        this.revealed = ROWS.length;
        audio.sfx('coin');
      }
    }
    if (canClose && !this.hintShown) {
      this.hintShown = true;
      this.hint.setVisible(true);
    }
    if (this.hintShown && settings.get('flashes') && !settings.get('reducedMotion')) this.hint.setAlpha(Math.floor(this.t / 500) % 2 ? 0.75 : 1);
  }

  destroy(): void {
    this.root.destroy();
  }
}
