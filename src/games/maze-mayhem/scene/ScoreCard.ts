/**
 * Between-level score card. Rows count up one after another from the sim's `lastCards`.
 * Pure view: it never writes sim state.
 */
import * as Phaser from 'phaser';
import { GAME_W, GAME_H, type PlayerSlot } from '@/core/contracts';
import { audio } from '@/core/audio';
import { t } from '@/core/i18n';
import { PAL } from '@/core/ui/palette';
import { panel } from '@/core/ui/panel';
import { PlayerTag } from '@/core/ui/PlayerTag';
import { text } from '@/core/ui/text';
import type { LevelEndReason, ScoreCard as Card } from '../sim/types';

interface Row {
  label: string;
  /** Per seat: count text and points. */
  count: (c: Card) => string;
  points: (c: Card) => number;
  strong?: boolean;
}

const ROWS: Row[] = [
  { label: 'tracks', count: (c) => `${c.tracks}`, points: (c) => c.trackPoints },
  { label: 'fooled', count: (c) => `${c.fooled}`, points: (c) => c.fooledPoints },
  { label: 'lured', count: (c) => `${c.lured}`, points: (c) => c.luredPoints },
  { label: 'scared', count: (c) => `${c.scared}`, points: (c) => c.scaredPoints },
  { label: 'cant', count: (c) => `${c.captures}x`, points: (c) => c.cantCatchBonus },
  { label: 'exit', count: () => '', points: (c) => c.exitBonus },
  { label: 'level', count: () => '', points: (c) => c.levelTotal, strong: true },
  { label: 'total', count: () => '', points: (c) => c.total, strong: true },
];

const ROW_TICKS = 24;
const FIRST_TICKS = 24;
const COUNT_TICKS = 16;

export class ScoreCardView {
  private readonly root: Phaser.GameObjects.Container;
  private readonly cells: { row: number; seat: number; txt: Phaser.GameObjects.BitmapText; cnt: Phaser.GameObjects.BitmapText; target: number }[] = [];
  private readonly rowObjs: Phaser.GameObjects.GameObject[][] = [];
  private readonly shown: boolean[] = [];
  private readonly hint: Phaser.GameObjects.BitmapText;
  private readonly cantRows: number[] = [];
  private bonusFired = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly cards: readonly Card[],
    private readonly slots: readonly PlayerSlot[],
    reason: LevelEndReason,
    levelNo: number,
    lastLevel: boolean,
    mostTracks: readonly number[],
    private readonly onBonus: (seats: number[]) => void,
  ) {
    const n = cards.length;
    const w = n === 1 ? 444 : 720;
    const h = 400;
    const x0 = Math.round((GAME_W - w) / 2);
    const y0 = Math.round((GAME_H - h) / 2);
    this.root = scene.add.container(0, 0).setDepth(92);
    const dim = scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x18141f, 0.6).setOrigin(0, 0);
    this.root.add(dim);
    this.root.add(panel(scene, x0, y0, w, h, { alpha: 0.97, cut: 8 }));
    const title = text(scene, GAME_W / 2, y0 + 12, lastLevel ? t('maze.card_final') : t('maze.card_title', { n: levelNo }), 'title', { align: 'center' });
    this.root.add(title);
    const stampCol = reason === 'exit' ? PAL.good : reason === 'gateTimer' ? PAL.hazard : PAL.danger;
    const stamp = text(scene, GAME_W / 2, y0 + 40, t(`maze.reason_${reason}`), 'title', { align: 'center', color: stampCol });
    this.root.add(stamp);

    const labelX = x0 + 24;
    const colW = Math.floor((w - 220) / Math.max(n, 1));
    const colX = (i: number): number => x0 + 200 + Math.round(colW * (i + 0.5)) + 8;
    const headY = y0 + 76;
    cards.forEach((c, i) => {
      const tag = new PlayerTag(scene, this.slots[i].index, { pointer: false, depth: 93 });
      tag.setPosition(colX(i) - Math.floor(tag.tagWidth / 2), headY);
      this.root.add(tag);
      if (mostTracks.includes(c.player) && n > 1) {
        this.root.add(text(scene, colX(i), headY + 16, t('maze.card_most'), 'small', { align: 'center', color: PAL.focus }));
      }
    });
    const rowH = 28;
    const top = y0 + 112;
    ROWS.forEach((row, r) => {
      const y = top + r * rowH + (r >= 6 ? 10 : 0);
      const objs: Phaser.GameObjects.GameObject[] = [];
      const lbl = text(scene, labelX, y + 4, t(`maze.card_${row.label}`), 'body', { color: row.strong ? PAL.white : PAL.textDim });
      objs.push(lbl);
      if (row.strong) objs.push(scene.add.rectangle(labelX, y - 3, w - 48, 2, 0x625565).setOrigin(0, 0));
      cards.forEach((c, i) => {
        const cnt = text(scene, colX(i) - 44, y + 4, row.count(c), 'body', { align: 'left', color: PAL.textMuted });
        const pts = text(scene, colX(i) + 43, y + 3, '0', row.strong ? 'title' : 'body', { align: 'right', color: row.strong ? PAL.focus : PAL.white });
        objs.push(cnt, pts);
        this.cells.push({ row: r, seat: i, txt: pts, cnt, target: row.points(c) });
        if (row.label === 'cant' && c.cantCatchBonus > 0) this.cantRows.push(i);
      });
      objs.forEach((o) => (o as Phaser.GameObjects.Components.Visible & Phaser.GameObjects.GameObject).setVisible?.(false));
      this.rowObjs.push(objs);
      this.root.add(objs);
      this.shown.push(false);
    });
    this.hint = text(scene, GAME_W / 2, y0 + h - 26, '', 'body', { align: 'center', color: PAL.textMuted });
    this.root.add(this.hint);
  }

  /** `age` = ticks the card has been up. `canSkip` shows the hint. */
  update(age: number, canSkip: boolean, ticksLeft: number): void {
    ROWS.forEach((_, r) => {
      const start = FIRST_TICKS + r * ROW_TICKS;
      if (age < start) return;
      if (!this.shown[r]) {
        this.shown[r] = true;
        for (const o of this.rowObjs[r]) (o as Phaser.GameObjects.Components.Visible & Phaser.GameObjects.GameObject).setVisible(true);
        audio.sfx('mm_card', { volume: 0.7 });
        if (ROWS[r].label === 'cant' && !this.bonusFired) {
          this.bonusFired = true;
          if (this.cantRows.length) this.onBonus(this.cantRows);
        }
      }
    });
    for (const c of this.cells) {
      const start = FIRST_TICKS + c.row * ROW_TICKS;
      if (age < start || age > start + COUNT_TICKS + 5) continue;
      const k = Math.min(1, (age - start) / COUNT_TICKS);
      c.txt.setText(`${c.row > 0 && c.target > 0 && c.row < 6 ? '+' : ''}${Math.round(c.target * k)}`);
    }
    this.hint.setText(t(canSkip ? 'maze.card_skip' : 'maze.card_next', { s: Math.max(0, Math.ceil(ticksLeft / 60)) }));
  }

  destroy(): void {
    this.root.destroy();
  }
}
