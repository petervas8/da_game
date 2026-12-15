/**
 * Light HUD (GAME_DESIGN 3): one corner card per seat (P1 top-left, P2 top-right, P3 bottom-left,
 * P4 bottom-right) built on `ui.playerBadge`, with an ammo strip under it (paintball pips, hose
 * drain bar, EMPTY warning with the emergency drip timer). A small top-centre plate shows the level
 * and the raccoons still on the loose. Cards fade when a crosshair passes under them.
 */
import type * as Phaser from 'phaser';
import { GAME_W, PLAYER_COLORS, type PlayerSlot } from '@/core/contracts';
import { t } from '@/core/i18n';
import { settings } from '@/core/settings';
import { PAL } from '@/core/ui/palette';
import { drawPanel } from '@/core/ui/panel';
import { PlayerBadge } from '@/core/ui/PlayerBadge';
import { text } from '@/core/ui/text';
import { TUNING } from '../data/tuning';
import { triggerFrenzyDef } from '../def';
import type { TriggerState } from '../sim/types';
import { C } from './art/colors';
import { SHEET } from './textures';

const CARD_W = 200;
const BADGE_H = 36;
const STRIP_H = 15;
const MAX_PIPS = TUNING.ammo.max;

interface Card {
  badge: PlayerBadge;
  strip: Phaser.GameObjects.Graphics;
  pips: Phaser.GameObjects.Image[];
  label: Phaser.GameObjects.BitmapText;
  hose: Phaser.GameObjects.Image;
  x: number;
  y: number;
  score: number;
  ammo: number;
  hoseLeft: number;
  empty: number;
}

export function cardOrigin(index: number): { x: number; y: number } {
  const right = index % 2 === 1;
  const bottom = index >= 2;
  return { x: right ? GAME_W - CARD_W - 4 : 4, y: bottom ? 540 - BADGE_H - STRIP_H - 3 : 3 };
}

export class Hud {
  private readonly cards: Card[] = [];
  private readonly plate: Phaser.GameObjects.Graphics;
  private readonly levelText: Phaser.GameObjects.BitmapText;
  private readonly banditPaws: Phaser.GameObjects.Image[] = [];
  private readonly goalText: Phaser.GameObjects.BitmapText;
  private lastGoal = -1;
  private readonly timeText: Phaser.GameObjects.BitmapText;
  private lastLevel = -1;
  private lastChased = -1;
  private lastTotal = -1;
  private lastTime = -1;

  constructor(private readonly scene: Phaser.Scene, players: readonly PlayerSlot[]) {
    for (const slot of players) {
      const { x, y } = cardOrigin(slot.index);
      const badge = new PlayerBadge(scene, x, y, slot, { width: CARD_W, compact: true, value: '0', depth: 80 });
      const strip = scene.add.graphics().setDepth(80);
      const pips: Phaser.GameObjects.Image[] = [];
      for (let k = 0; k < MAX_PIPS; k++) pips.push(scene.add.image(0, 0, SHEET.hud, 'pip_empty').setOrigin(0, 0).setDepth(81));
      const label = text(scene, x + CARD_W - 6, y + BADGE_H - 2, '', 'body', { align: 'right', color: PAL.textDim }).setDepth(81);
      const hose = scene.add.image(x + 6, y + BADGE_H, SHEET.hud, 'icon_hose').setOrigin(0, 0).setDepth(81).setVisible(false);
      this.cards.push({ badge, strip, pips, label, hose, x, y, score: -1, ammo: -1, hoseLeft: -1, empty: -1 });
    }
    this.plate = scene.add.graphics().setDepth(80);
    this.levelText = text(scene, GAME_W / 2, 6, '', 'body', { align: 'center' }).setDepth(81);
    this.goalText = text(scene, GAME_W / 2, 24, '', 'small', { align: 'center', color: PAL.focus }).setDepth(82).setVisible(false);
    for (let k = 0; k < 8; k++) this.banditPaws.push(scene.add.image(0, 0, SHEET.hud, 'paw_full').setDepth(81).setVisible(false));
    this.timeText = text(scene, GAME_W / 2, 40, '', 'body', { align: 'center', color: PAL.danger }).setDepth(81).setVisible(false);
  }

  update(s: TriggerState, crosshairs: readonly { x: number; y: number }[], nowMs: number): void {
    s.players.forEach((p, i) => {
      const c = this.cards[i];
      if (!c) return;
      if (p.score !== c.score) {
        c.score = p.score;
        c.badge.setValue(String(p.score));
      }
      const blink = settings.get('flashes') && Math.floor(nowMs / 400) % 2 === 0;
      const emptyNow = p.ammo === 0 && p.hose === 0;
      if (p.ammo !== c.ammo || p.hose !== c.hoseLeft || (emptyNow && p.empty !== c.empty)) {
        c.ammo = p.ammo;
        c.hoseLeft = p.hose;
        c.empty = p.empty;
        this.drawStrip(c, i, s, emptyNow);
      }
      if (emptyNow) c.label.setTint(blink ? PAL.danger : PAL.hazard);
      // fade the card when a crosshair is under it, so nobody loses their aim in a corner
      const over = crosshairs.some((h) => h.x > c.x - 12 && h.x < c.x + CARD_W + 12 && h.y > c.y - 12 && h.y < c.y + BADGE_H + STRIP_H + 12);
      const a = over ? 0.35 : 1;
      c.badge.setAlpha(a);
      c.strip.setAlpha(a);
      c.label.setAlpha(a);
      c.hose.setAlpha(a);
      for (const pip of c.pips) pip.setAlpha(a);
    });
    this.updatePlate(s);
  }

  private drawStrip(c: Card, i: number, s: TriggerState, emptyNow: boolean): void {
    const p = s.players[i];
    const color = PLAYER_COLORS[this.cardSlot(i)];
    const g = c.strip;
    const x = c.x;
    const y = c.y + BADGE_H - 2;
    g.clear();
    drawPanel(g, x, y, CARD_W, STRIP_H + 2, { cut: 3 });
    g.fillStyle(color, 1).fillRect(x + 3, y + 3, 2, STRIP_H - 4);
    for (const pip of c.pips) pip.setVisible(false);
    c.hose.setVisible(false);
    if (p.hose > 0) {
      // hose: drain bar instead of pips
      c.hose.setVisible(true).setPosition(x + 8, y + 1);
      const w = 120;
      const k = p.hose / TUNING.fire.hoseTicks;
      g.fillStyle(C.ink, 1).fillRect(x + 27, y + 5, w + 2, 7);
      g.fillStyle(C.g1, 1).fillRect(x + 28, y + 6, w, 5);
      g.fillStyle(C.te3, 1).fillRect(x + 28, y + 6, Math.round(w * k), 5);
      g.fillStyle(C.te4, 1).fillRect(x + 28, y + 6, Math.round(w * k), 1);
      c.label.setText(t('trigger.hose')).setTint(C.te3);
      return;
    }
    if (emptyNow) {
      // EMPTY: drip timer bar shows when the emergency paint arrives
      const w = 110;
      const k = Math.min(1, p.empty / TUNING.ammo.dripAfter);
      g.fillStyle(C.ink, 1).fillRect(x + 9, y + 5, w + 2, 7);
      g.fillStyle(C.g1, 1).fillRect(x + 10, y + 6, w, 5);
      g.fillStyle(C.g6, 1).fillRect(x + 10, y + 6, Math.round(w * k), 5);
      c.label.setText(t('trigger.empty'));
      return;
    }
    const slots = Math.max(20, p.ammo);
    const step = slots > 26 ? 5 : 6;
    for (let k = 0; k < slots && k < c.pips.length; k++) {
      const pip = c.pips[k];
      pip.setVisible(true).setFrame(k < p.ammo ? `pip_p${this.cardSlot(i) + 1}` : 'pip_empty');
      pip.setPosition(x + 9 + k * step, y + 5);
    }
    c.label.setText(String(p.ammo)).setTint(p.ammo <= 5 ? PAL.hazard : PAL.textDim);
  }

  private cardSlot(i: number): number {
    return this.cards[i].badge.slot.index;
  }

  private updatePlate(s: TriggerState): void {
    const level = s.ladderLevel;
    const left = s.timeLeft;
    const secs = Math.ceil(left / 60);
    const showTime = s.phase === 'play' && secs <= 15;
    if (level === this.lastLevel && s.banditsChased === this.lastChased && s.banditsTotal === this.lastTotal && s.goalDone === this.lastGoal && (showTime ? secs : -1) === this.lastTime) return;
    this.lastLevel = level;
    this.lastChased = s.banditsChased;
    this.lastTotal = s.banditsTotal;
    this.lastGoal = s.goalDone;
    this.lastTime = showTime ? secs : -1;
    this.levelText.setText(t('trigger.level_hud', { n: level, total: triggerFrenzyDef.ladder?.length ?? s.levelCount }));
    const n = Math.min(this.banditPaws.length, s.banditsTotal);
    const pw = 14;
    const goalOn = s.goal > 0;
    this.goalText.setVisible(goalOn).setText(goalOn ? t('trigger.goal_hud', { done: Math.min(s.goalDone, s.goal), goal: s.goal }) : '');
    const w = Math.max(this.levelText.width + 16, n * pw + 16, goalOn ? this.goalText.width + 16 : 0);
    const g = this.plate;
    g.clear();
    drawPanel(g, Math.round(GAME_W / 2 - w / 2), 2, Math.round(w), 38, { cut: 4, alpha: 0.85 });
    this.banditPaws.forEach((img, k) => {
      if (k >= n) {
        img.setVisible(false);
        return;
      }
      // chased raccoons turn into empty paws
      img.setVisible(true).setFrame(k < s.banditsTotal - s.banditsChased ? 'paw_full' : 'paw_empty');
      img.setPosition(Math.round(GAME_W / 2 - ((n - 1) * pw) / 2 + k * pw), 29);
    });
    this.timeText.setVisible(showTime).setText(t('trigger.time_left', { s: secs }));
  }

  /** Where to pop "+10 AMMO" / "-4" for a seat. */
  cardAnchor(i: number): { x: number; y: number; bottom: boolean } {
    const c = this.cards[i];
    const bottom = c.y > 270;
    return { x: c.x + CARD_W / 2, y: bottom ? c.y - 4 : c.y + BADGE_H + STRIP_H + 22, bottom };
  }
}
