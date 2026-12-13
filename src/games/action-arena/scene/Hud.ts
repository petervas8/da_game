/**
 * Bottom HUD (mock-up: four 224 px cards along the bottom edge) and the top-centre timer.
 * Knockout: big damage % that heats white -> yellow -> orange -> red and shakes on hit, plus stock
 * shapes. Deathmatch: HP number and bar. Both: KO count. Built on the shared PlayerBadge.
 */
import * as Phaser from 'phaser';
import { GAME_W, PLAYER_COLORS, PLAYER_SHAPES, type PlayerSlot } from '@/core/contracts';
import { t } from '@/core/i18n';
import { settings } from '@/core/settings';
import { shapeTexture } from '@/core/ui/glyphs';
import { drawPanel } from '@/core/ui/panel';
import { PAL } from '@/core/ui/palette';
import { PlayerBadge } from '@/core/ui/PlayerBadge';
import { text } from '@/core/ui/text';
import type { ArenaState, FighterState } from '../sim/types';

const CARD_W = 224;
const CARD_Y = 478;
const GAP = 13;
const HP_W = 80;

/** Damage colour ramp (ART_NEEDS 3): white 0%, yellow, orange, red at 150%+. */
export function damageColor(pct: number): number {
  if (pct < 35) return 0xffffff;
  if (pct < 70) return 0xfbff86;
  if (pct < 110) return 0xf9c22b;
  if (pct < 150) return 0xf79617;
  return 0xe83b3b;
}

interface Card {
  badge: PlayerBadge;
  value: Phaser.GameObjects.BitmapText;
  kos: Phaser.GameObjects.BitmapText;
  stocks: Phaser.GameObjects.Image[];
  lost: Phaser.GameObjects.Image[];
  hp: Phaser.GameObjects.Graphics;
  out: Phaser.GameObjects.BitmapText;
  shakeMs: number;
  lastVal: number;
  lastKos: number;
  lastLives: number;
  baseX: number;
}

export class Hud {
  private readonly cards: Card[];
  private readonly timerBox: Phaser.GameObjects.Container;
  private readonly timerText: Phaser.GameObjects.BitmapText;
  private readonly deathmatch: boolean;

  constructor(private readonly scene: Phaser.Scene, players: readonly PlayerSlot[], state: ArenaState) {
    this.deathmatch = state.settings.mode === 'deathmatch';
    const n = players.length;
    const total = n * CARD_W + (n - 1) * GAP;
    const x0 = Math.round((GAME_W - total) / 2);
    this.cards = players.map((slot, i) => {
      const x = x0 + i * (CARD_W + GAP);
      const badge = new PlayerBadge(scene, x, CARD_Y, slot, { width: CARD_W, value: '', depth: 82 });
      const value = text(scene, CARD_W - 10, 20, '', 'title', { align: 'right', outline: true });
      const kos = text(scene, 60, 40, '', 'small', { color: PAL.textDim });
      const hp = scene.make.graphics({}, false);
      const out = text(scene, CARD_W - 10, 22, t('arena.out'), 'title', { align: 'right', outline: true, color: PAL.danger }).setVisible(false);
      const color = PLAYER_COLORS[slot.index];
      const shape = PLAYER_SHAPES[slot.index];
      const lives = state.fighters[i]?.lives ?? 0;
      const stocks: Phaser.GameObjects.Image[] = [];
      const lost: Phaser.GameObjects.Image[] = [];
      if (!this.deathmatch) {
        for (let k = 0; k < lives; k++) {
          const sx = 60 + k * 11;
          lost.push(scene.make.image({ x: sx, y: 30, key: shapeTexture(scene, shape, PAL.panelLight) }, false).setOrigin(0, 0));
          stocks.push(scene.make.image({ x: sx, y: 30, key: shapeTexture(scene, shape, color) }, false).setOrigin(0, 0));
        }
        kos.setPosition(60, 43);
      } else {
        kos.setPosition(60 + HP_W + 6, 40);
      }
      badge.add([hp, ...lost, ...stocks, value, kos, out]);
      return { badge, value, kos, stocks, lost, hp, out, shakeMs: 0, lastVal: -1, lastKos: -1, lastLives: lives, baseX: x };
    });

    this.timerBox = scene.add.container(GAME_W / 2, 6).setDepth(82);
    const g = scene.make.graphics({}, false);
    drawPanel(g, -36, 0, 72, 26, { cut: 4 });
    this.timerText = text(scene, 0, 5, '', 'body', { align: 'center' });
    this.timerBox.add([g, this.timerText]);
    this.timerBox.setVisible(state.timeLeft >= 0);
  }

  /** Card centre for float texts. */
  anchor(i: number): { x: number; y: number } {
    const c = this.cards[i];
    return { x: c.baseX + CARD_W - 40, y: CARD_Y - 4 };
  }

  /** A hit landed on seat i: shake its number. */
  bump(i: number): void {
    const c = this.cards[i];
    if (c && !settings.get('reducedMotion')) c.shakeMs = 220;
  }

  update(s: ArenaState, dtMs: number, nowMs: number): void {
    s.fighters.forEach((f, i) => this.updateCard(this.cards[i], f, dtMs));
    if (s.timeLeft >= 0) {
      const sec = Math.ceil(s.timeLeft / 60);
      const label = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
      if (this.timerText.text !== label) this.timerText.setText(label);
      const hurry = sec <= 10 && s.phase !== 'over';
      this.timerText.setTint(hurry && Math.floor(nowMs / 330) % 2 ? PAL.danger : PAL.white);
    }
    this.timerBox.setVisible(s.timeLeft >= 0 && s.phase !== 'suddenDeath' && s.phase !== 'suddenDeathIntro');
  }

  private updateCard(c: Card | undefined, f: FighterState, dtMs: number): void {
    if (!c) return;
    const val = this.deathmatch ? Math.max(0, Math.ceil(f.hp)) : Math.floor(f.damage);
    if (val !== c.lastVal) {
      c.lastVal = val;
      c.value.setText(this.deathmatch ? t('arena.hp', { n: val }) : t('arena.dmg', { n: val }));
      c.value.setTint(this.deathmatch ? (f.hp / Math.max(1, f.maxHp) < 0.3 ? PAL.danger : PAL.white) : damageColor(val));
      if (this.deathmatch) {
        const k = Math.max(0, Math.min(1, f.hp / Math.max(1, f.maxHp)));
        c.hp.clear();
        c.hp.fillStyle(PAL.ink, 1).fillRect(59, 31, HP_W + 2, 8);
        c.hp.fillStyle(PAL.panelBorder, 1).fillRect(60, 32, HP_W, 6);
        c.hp.fillStyle(k < 0.3 ? PAL.danger : k < 0.6 ? PAL.hazard : PAL.good, 1).fillRect(60, 32, Math.round(HP_W * k), 6);
        c.hp.fillStyle(0xffffff, 0.35).fillRect(60, 32, Math.round(HP_W * k), 1);
      }
    }
    const kos = f.stats.kos;
    if (kos !== c.lastKos) {
      c.lastKos = kos;
      c.kos.setText(kos > 0 ? t('arena.ko_count', { n: kos }) : '');
      if (kos > 0 && !settings.get('reducedMotion')) {
        c.kos.setScale(2);
        this.scene.tweens.add({ targets: c.kos, scale: 1, duration: 220, ease: 'Back.easeOut' });
      }
    }
    if (f.lives !== c.lastLives) {
      c.lastLives = f.lives;
      c.stocks.forEach((s, k) => s.setVisible(k < f.lives));
    }
    const out = f.eliminated;
    c.out.setVisible(out);
    c.value.setVisible(!out);
    c.badge.setDim(out);
    if (c.shakeMs > 0) {
      c.shakeMs -= dtMs;
      const off = c.shakeMs > 0 ? (Math.floor(c.shakeMs / 40) % 2 ? 2 : -2) : 0;
      c.value.setX(CARD_W - 10 + off);
    }
  }

  destroy(): void {
    for (const c of this.cards) c.badge.destroy();
    this.timerBox.destroy();
  }
}
