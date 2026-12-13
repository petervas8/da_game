/**
 * Level score card (GAME_DESIGN 3): the rows exactly as the sim's `LevelCard` holds them, one column
 * per seat. Rows reveal one by one with a tick (all at once with reduced motion). The footer shows
 * the next-level countdown and, once skipping is allowed, the Y glyph.
 */
import type * as Phaser from 'phaser';
import { GAME_W, PLAYER_COLORS, type PlayerSlot } from '@/core/contracts';
import { audio } from '@/core/audio';
import { t } from '@/core/i18n';
import { input } from '@/core/input';
import { settings } from '@/core/settings';
import { familyFor, glyphSpec, makeGlyph } from '@/core/ui/glyphs';
import { PAL } from '@/core/ui/palette';
import { drawPanel } from '@/core/ui/panel';
import { PlayerTag } from '@/core/ui/PlayerTag';
import { text } from '@/core/ui/text';
import type { LevelCard } from '../sim/types';

/** Small gold "LEAD" chip under the leading seat's tag (replaces the old stray asterisk). */
function leadChip(scene: Phaser.Scene, cx: number, y: number): Phaser.GameObjects.Container {
  const label = text(scene, 0, 1, t('trigger.card_lead'), 'small', { color: PAL.ink, shadow: false });
  const w = label.width + 6;
  const box = scene.add.graphics();
  box.fillStyle(PAL.ink, 1).fillRect(0, 0, w + 2, 11);
  box.fillStyle(PAL.focus, 1).fillRect(1, 1, w, 9);
  label.setPosition(4, 1);
  return scene.add.container(Math.round(cx - (w + 2) / 2), y, [box, label]);
}

const WIDTH = [0, 388, 492, 598, 704];
const ROW_H = 21;
const REVEAL_MS = 150;

type RowDef = { key: string; value: (c: LevelCard) => string; strong?: boolean; color?: (c: LevelCard) => number | undefined };

const ROWS: RowDef[] = [
  { key: 'trigger.card_critters', value: (c) => String(c.critterPoints) },
  { key: 'trigger.card_targets', value: (c) => String(c.targetPoints) },
  {
    key: 'trigger.card_friendly',
    value: (c) => (c.friendlyHits > 0 ? `${c.friendlyPenalty}` : '0'),
    color: (c) => (c.friendlyHits > 0 ? PAL.danger : undefined),
  },
  { key: 'trigger.card_accuracy', value: (c) => `${Math.round(c.accuracy * 100)}%  (${c.hits}/${c.shots})` },
  { key: 'trigger.card_bonus', value: (c) => `+${c.accuracyBonus}` },
  { key: 'trigger.card_level', value: (c) => String(c.levelTotal), strong: true },
  { key: 'trigger.card_total', value: (c) => String(c.runningTotal), strong: true },
];

export class ScoreCard {
  private readonly c: Phaser.GameObjects.Container;
  private readonly rows: Phaser.GameObjects.BitmapText[][] = [];
  private readonly footer: Phaser.GameObjects.BitmapText;
  private skipGlyph: Phaser.GameObjects.Container | null = null;
  private readonly skipText: Phaser.GameObjects.BitmapText;
  private shownMs = 0;
  private revealed = 0;
  private readonly rowCount: number;
  private readonly top: number;
  private readonly h: number;

  constructor(
    private readonly scene: Phaser.Scene,
    cards: readonly LevelCard[],
    players: readonly PlayerSlot[],
    opts: { last: boolean; solo: boolean },
  ) {
    const W = WIDTH[players.length];
    const rows = opts.solo ? [...ROWS, { key: 'trigger.card_medal', value: (c: LevelCard) => t(`trigger.medal_${c.medal}`) } as RowDef] : ROWS;
    this.rowCount = rows.length;
    this.h = 92 + rows.length * ROW_H + 40;
    this.top = Math.round(270 - this.h / 2) - 6;
    const left = Math.round(GAME_W / 2 - W / 2);
    this.c = scene.add.container(0, 0).setDepth(89);
    const g = scene.make.graphics({}, false);
    // dim the play field a little so the card reads
    g.fillStyle(PAL.ink, 0.45).fillRect(0, 0, GAME_W, 540);
    drawPanel(g, left, this.top, W, this.h, { cut: 8 });
    g.fillStyle(PAL.focus, 1).fillRect(left + 8, this.top + 36, W - 16, 2);
    this.c.add(g);
    const level = cards[0]?.level ?? 1;
    this.c.add(text(scene, GAME_W / 2, this.top + 8, opts.last ? t('trigger.card_final') : t('trigger.card_title', { n: level }), 'title', {
      align: 'center', color: PAL.focus, outline: true,
    }));
    // columns
    const labelX = left + 20;
    const colW = Math.floor((W - 204) / players.length);
    const colX = (i: number) => left + 184 + colW * i + Math.floor(colW / 2);
    const headY = this.top + 48;
    const best = Math.max(...cards.map((c) => c.levelTotal));
    players.forEach((slot, i) => {
      const tag = new PlayerTag(scene, slot.index, { pointer: false });
      tag.setPos(colX(i) - tag.tagWidth / 2, headY);
      this.c.add(tag);
      const lead = cards.length > 1 && cards[i].levelTotal === best;
      if (lead) this.c.add(leadChip(scene, colX(i), headY + 16));
    });
    rows.forEach((row, r) => {
      const y = this.top + 84 + r * ROW_H;
      const items: Phaser.GameObjects.BitmapText[] = [];
      if (row.strong) g.fillStyle(PAL.panelBorder, 1).fillRect(left + 10, y - 3, W - 20, ROW_H - 2);
      items.push(text(scene, labelX, y, t(row.key), 'body', { color: row.strong ? PAL.white : PAL.textDim }));
      cards.forEach((card, i) => {
        const col = row.color?.(card) ?? (row.strong && cards.length > 1 && r === rows.length - 2 && card.levelTotal === best ? PAL.focus : PAL.white);
        items.push(text(scene, colX(i), y, row.value(card), 'body', { align: 'center', color: col }));
      });
      // seat-colour underline under each column head (the tag already names it without colour)
      if (r === 0) players.forEach((slot, i) => g.fillStyle(PLAYER_COLORS[slot.index], 1).fillRect(colX(i) - 14, headY + 30, 28, 2));
      for (const it of items) it.setVisible(false);
      this.c.add(items);
      this.rows.push(items);
    });
    this.footer = text(scene, left + 20, this.top + this.h - 28, '', 'body', { color: PAL.textMuted });
    this.skipText = text(scene, left + W - 20, this.top + this.h - 28, t('trigger.card_skip'), 'body', { align: 'right' }).setVisible(false);
    this.c.add([this.footer, this.skipText]);
    if (opts.last || settings.get('reducedMotion')) this.revealAll();
  }

  private revealAll(): void {
    for (const r of this.rows) for (const it of r) it.setVisible(true);
    this.revealed = this.rowCount;
  }

  update(dtMs: number, secondsLeft: number | null, canSkip: boolean, skipDevice: string | null): void {
    this.shownMs += dtMs;
    const want = Math.min(this.rowCount, Math.floor(this.shownMs / REVEAL_MS));
    while (this.revealed < want) {
      for (const it of this.rows[this.revealed]) it.setVisible(true);
      this.revealed++;
      audio.sfx(this.revealed >= this.rowCount - 1 ? 'tf_ding_mid' : 'tf_tick', { volume: 0.6 });
    }
    this.footer.setText(secondsLeft === null ? t('trigger.card_final_sub') : t('trigger.card_next', { s: secondsLeft }));
    this.skipText.setVisible(canSkip);
    if (canSkip && !this.skipGlyph) {
      const fam = familyFor(skipDevice ?? input.lastActiveDevice());
      const gx = this.skipText.x - this.skipText.width - 22;
      this.skipGlyph = makeGlyph(this.scene, gx, this.skipText.y - 1, glyphSpec(fam, 'y'));
      this.c.add(this.skipGlyph);
    }
  }

  destroy(): void {
    this.c.destroy();
  }
}

