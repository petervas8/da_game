/**
 * Maze Mayhem HUD. The 29 x 15 floor fills the screen between two thin bands: compact badges on the top
 * band (they lap onto the outer wall row), progress and level info in the bottom band. The centre stays clear
 * for a top exit. Nothing here covers a walkable tile.
 */
import * as Phaser from 'phaser';
import { PLAYER_COLORS, type PlayerSlot } from '@/core/contracts';
import { t } from '@/core/i18n';
import { PAL } from '@/core/ui/palette';
import { PlayerBadge } from '@/core/ui/PlayerBadge';
import { text } from '@/core/ui/text';
import type { MazeState } from '../sim/types';

const FIELD_X = 16;
const FIELD_Y = 30;
const BAR_W = 232;
const BAR_H = 14;
const BAR_X = 48;
const BAR_Y = 518;

export class MazeHud {
  private readonly badges: PlayerBadge[] = [];
  private readonly boxIcons: Phaser.GameObjects.Image[] = [];
  private readonly hornIcons: Phaser.GameObjects.Image[] = [];
  private readonly bar: Phaser.GameObjects.Graphics;
  private readonly barText: Phaser.GameObjects.BitmapText;
  private readonly levelText: Phaser.GameObjects.BitmapText;
  private readonly clock: Phaser.GameObjects.Image;
  private readonly clockText: Phaser.GameObjects.BitmapText;
  private readonly lives: Phaser.GameObjects.Image[] = [];
  private lastTotal = -1;
  private lastLives: number | null = null;
  private lastSeconds = -1;
  private readonly lastVals: number[] = [];

  private readonly slotIdx: number[];

  constructor(private readonly scene: Phaser.Scene, slots: readonly PlayerSlot[], solo: boolean) {
    const n = slots.length;
    this.slotIdx = slots.map((s) => s.index);
    const leftCount = Math.ceil(n / 2);
    slots.forEach((slot, i) => {
      const left = i < leftCount;
      const col = left ? i : i - leftCount;
      const x = left ? 28 + col * 204 : 528 + col * 204;
      const badge = new PlayerBadge(scene, x, 2, slot, { compact: true, width: 200, value: '0', depth: 80 });
      this.badges.push(badge);
      this.boxIcons.push(scene.add.image(x + 43, 20, 'mm_icon_box').setOrigin(0, 0).setDepth(81).setVisible(false));
      this.hornIcons.push(scene.add.image(x + 61, 20, 'mm_icon_horn').setOrigin(0, 0).setDepth(81).setVisible(false));
    });
    this.bar = scene.add.graphics().setDepth(80);
    this.barText = text(scene, BAR_X + BAR_W + 10, BAR_Y + 7, '', 'body', { valign: 'middle', outline: true }).setDepth(82);
    this.levelText = text(scene, 548, BAR_Y + 7, '', 'body', { valign: 'middle', color: PAL.textDim, outline: true }).setDepth(82);
    this.clock = scene.add.image(806, BAR_Y - 1, 'mm_clock').setOrigin(0, 0).setDepth(82).setVisible(false);
    this.clockText = text(scene, 826, BAR_Y + 7, '', 'body', { valign: 'middle', color: PAL.focus, outline: true }).setDepth(82).setVisible(false);
    if (solo) {
      for (let i = 0; i < 3; i++) this.lives.push(scene.add.image(830 + i * 20, BAR_Y - 1, 'mm_life').setOrigin(0, 0).setDepth(82));
    }
  }

  setLevel(level: number, total: number, name: string): void {
    this.levelText.setText(t('maze.hud_level', { n: level + 1, total, name }));
  }

  /** Called every frame with the sim state; only redraws what changed. */
  update(s: MazeState): void {
    let changed = s.tilesTotal !== this.lastTotal;
    s.heroes.forEach((h, i) => {
      const v = h.tracks;
      if (this.lastVals[i] !== v) {
        this.badges[i]?.setValue(v);
        this.lastVals[i] = v;
        changed = true;
      }
      this.boxIcons[i]?.setVisible(h.disguiseTicks > 0);
      this.hornIcons[i]?.setVisible(h.hasHorn);
    });
    if (changed) {
      this.lastTotal = s.tilesTotal;
      this.drawBar(s, s.tilesTotal - s.tilesLeft);
    }
    const lives = s.lives;
    if (lives !== null && lives !== this.lastLives) {
      this.lastLives = lives;
      this.lives.forEach((img, i) => img.setTexture(i < lives ? 'mm_life' : 'mm_life_lost'));
    }
    const seconds = s.gateOpen && s.mode === 'versus' && s.phase === 'play' ? Math.ceil(s.gateTicks / 60) : 0;
    if (seconds !== this.lastSeconds) {
      this.lastSeconds = seconds;
      this.clock.setVisible(seconds > 0);
      this.clockText.setVisible(seconds > 0);
      if (seconds > 0) this.clockText.setText(t('maze.exit_in', { s: seconds }));
    }
  }

  private drawBar(s: MazeState, done: number): void {
    const g = this.bar;
    g.clear();
    g.fillStyle(PAL.ink, 1).fillRect(BAR_X - 1, BAR_Y - 1, BAR_W + 2, BAR_H + 2);
    g.fillStyle(0x3e3546, 1).fillRect(BAR_X, BAR_Y, BAR_W, BAR_H);
    const inner = BAR_W - 2;
    let x = BAR_X + 1;
    let stamped = 0;
    const total = Math.max(1, s.tilesTotal);
    s.heroes.forEach((h, i) => {
      stamped += h.tracks;
      const w = BAR_X + 1 + Math.round((stamped / total) * inner) - x;
      if (w <= 0) return;
      g.fillStyle(PLAYER_COLORS[this.slotIdx[i]], 1).fillRect(x, BAR_Y + 1, w, BAR_H - 2);
      g.fillStyle(0xffffff, 0.35).fillRect(x, BAR_Y + 1, w, 2);
      // a thin ink divider keeps the shares apart without colour
      g.fillStyle(PAL.ink, 1).fillRect(x + w - 1, BAR_Y + 1, 1, BAR_H - 2);
      x += w;
    });
    for (let i = 1; i < 20; i++) {
      g.fillStyle(PAL.ink, 0.55).fillRect(BAR_X + Math.round(i * BAR_W / 20), BAR_Y, 1, BAR_H);
    }
    this.barText.setText(t('maze.stamped', { n: done, total: s.tilesTotal, pct: Math.floor(done * 100 / total) }));
  }

  destroy(): void {
    for (const o of [...this.badges, ...this.boxIcons, ...this.hornIcons, ...this.lives, this.bar, this.barText, this.levelText, this.clock, this.clockText]) o.destroy();
  }
}

export const FIELD_OFFSET = { x: FIELD_X, y: FIELD_Y } as const;
