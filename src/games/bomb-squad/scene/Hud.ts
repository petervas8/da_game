/**
 * Bomb Squad HUD: the round clock over the top wall and one tall badge per seat in the side
 * columns (portrait, P-tag + shape, name, round-win stars, power-up levels). Built from the core
 * UI pieces (panel, PlayerTag, text, hero portrait); the core PlayerBadge is a wide 56 px card and
 * does not fit the 120 px columns (reported to the lead).
 */
import * as Phaser from 'phaser';
import { PLAYER_COLORS, SIM_HZ, type PlayerSlot } from '@/core/contracts';
import { t } from '@/core/i18n';
import { settings } from '@/core/settings';
import { heroIconKey } from '@/core/ui/PlayerBadge';
import { PAL } from '@/core/ui/palette';
import { drawPanel } from '@/core/ui/panel';
import { PlayerTag } from '@/core/ui/PlayerTag';
import { measure, text } from '@/core/ui/text';
import { chooseHdPortrait, setPortraitCrop } from '@/core/characters';
import { getCharacter } from '@/data/characters';
import { HUD } from '../assets';
import type { BombPlayer, BombState } from '../sim';

export const BADGE_W = 108;
export const BADGE_H = 206;
const BADGE_X = [6, 846];
const BADGE_Y = [54, 286];
const PORTRAIT_W = 96;
const PORTRAIT_H = 80;
const DEPTH = 80;

interface Stat {
  icon: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.BitmapText;
  last: string;
}

class SeatBadge {
  readonly c: Phaser.GameObjects.Container;
  private readonly stars: Phaser.GameObjects.Image[] = [];
  private readonly stats: Record<'bomb' | 'range' | 'speed' | 'kick' | 'shield' | 'kos', Stat>;
  private readonly out: Phaser.GameObjects.Container;
  private readonly portrait: Phaser.GameObjects.Image;
  private wins = -1;
  private alive = true;

  constructor(private readonly scene: Phaser.Scene, slot: PlayerSlot, x: number, y: number, winsNeeded: number) {
    this.c = scene.add.container(x, y).setDepth(DEPTH);
    const def = getCharacter(slot.characterId);
    const color = PLAYER_COLORS[slot.index];
    const g = scene.add.graphics();
    drawPanel(g, 0, 0, BADGE_W, BADGE_H, { cut: 5 });
    // player colour rail on the top edge and both sides (with tag + shape: never colour alone)
    g.fillStyle(color, 1);
    g.fillRect(6, 3, BADGE_W - 12, 2);
    g.fillRect(3, 8, 2, BADGE_H - 16);
    g.fillRect(BADGE_W - 5, 8, 2, BADGE_H - 16);
    // portrait well
    g.fillStyle(PAL.ink, 1);
    g.fillRect(5, 13, PORTRAIT_W + 2, PORTRAIT_H + 2);
    g.fillStyle(PAL.panelBorder, 1);
    g.fillRect(6, 14, PORTRAIT_W, PORTRAIT_H);
    this.c.add(g);

    if (scene.textures.exists(def.portraitKey)) {
      // The portraits face right. Bias the crop towards the face, away from hair and props.
      const sx = 48;
      const sy = 38;
      this.portrait = setPortraitCrop(scene.add.image(6 - sx, 14 - sy, chooseHdPortrait(scene, def.portraitKey)).setOrigin(0, 0), sx, sy, PORTRAIT_W, PORTRAIT_H);
    } else {
      this.portrait = scene.add.image(BADGE_W / 2, 54, heroIconKey(scene, slot.characterId))
        .setScale(2).setCrop(0, 4, 48, 40);
    }
    this.c.add(this.portrait);

    const tag = new PlayerTag(scene, slot.index, { pointer: false });
    tag.setPosition(slot.isBot ? 18 : Math.round((BADGE_W - tag.tagWidth) / 2), -Math.round(tag.tagHeight / 2) - 1);
    this.c.add(tag);
    if (slot.isBot) {
      drawPanel(g, 55, -10, 36, 20, { cut: 3 });
      this.c.add(text(scene, 73, -6, t('common.cpu'), 'body', { align: 'center' }));
    }

    // Keep the full name on at most two lines, at a native bitmap size.
    const maxWidth = BADGE_W - 12;
    const words = def.name.split(' ');
    const large = words.length <= 2 && words.every(word => measure(scene, word, 'title') <= maxWidth);
    this.c.add(text(scene, BADGE_W / 2, 120, def.name, large ? 'title' : 'body', {
      align: 'center', valign: 'middle', maxWidth, outline: !large,
    }).setName('hero-name'));

    const starW = 17;
    const sx0 = Math.round(BADGE_W / 2 - (winsNeeded * starW) / 2);
    for (let i = 0; i < winsNeeded; i++) {
      const s = scene.add.image(sx0 + i * starW + 8, 149, HUD, 'hud_trophy_empty');
      this.stars.push(s);
      this.c.add(s);
    }

    const cell = (col: number, row: number, frame: string): Stat => {
      const x = 10 + col * 32;
      const y = 163 + row * 20;
      const icon = scene.add.image(x, y, HUD, frame).setOrigin(0, 0);
      const label = text(scene, x + 18, y + 3, '', 'body', { color: PAL.white });
      this.c.add([icon, label]);
      return { icon, label, last: '' };
    };
    this.stats = {
      bomb: cell(0, 0, 'hud_bomb'),
      range: cell(1, 0, 'hud_range'),
      speed: cell(2, 0, 'hud_speed'),
      kick: cell(0, 1, 'hud_kick'),
      shield: cell(1, 1, 'hud_shield'),
      kos: cell(2, 1, 'hud_skull'),
    };

    // "out this round" stamp over the portrait
    const stamp = scene.add.graphics();
    stamp.fillStyle(PAL.ink, 0.55);
    stamp.fillRect(6, 14, PORTRAIT_W, PORTRAIT_H);
    const outText = text(scene, BADGE_W / 2, 54, t('bomb.out'), 'title', { align: 'center', valign: 'middle', outline: true, color: PAL.danger });
    const x1 = scene.add.image(18, 30, HUD, 'hud_out');
    const x2 = scene.add.image(BADGE_W - 18, 30, HUD, 'hud_out');
    this.out = scene.add.container(0, 0, [stamp, outText, x1, x2]).setVisible(false);
    this.c.add(this.out);
  }

  update(p: BombPlayer, now: number): void {
    if (p.wins !== this.wins) {
      const gained = this.wins >= 0 && p.wins > this.wins;
      this.wins = p.wins;
      this.stars.forEach((s, i) => s.setFrame(i < p.wins ? 'hud_trophy' : 'hud_trophy_empty'));
      const s = this.stars[p.wins - 1];
      if (gained && s && !settings.get('reducedMotion')) {
        s.setScale(2);
        this.scene.tweens.add({ targets: s, scale: 1, duration: 320, ease: 'Back.easeOut' });
      }
    }
    if (p.alive !== this.alive) {
      this.alive = p.alive;
      this.out.setVisible(!p.alive);
      this.portrait.setAlpha(p.alive ? 1 : 0.6);
    }
    this.stat('bomb', String(p.maxBombs), true);
    this.stat('range', String(p.range), true);
    this.stat('speed', String(p.speedSteps), p.speedSteps > 0);
    this.stat('kick', p.kick ? '+' : '-', p.kick);
    const shieldLow = settings.get('flashes') && !settings.get('reducedMotion') && p.shield > 0 && p.shield < 3 * SIM_HZ && Math.floor(now / 200) % 2 === 0;
    this.stat('shield', p.shield > 0 ? String(Math.ceil(p.shield / SIM_HZ)) : '-', p.shield > 0 && !shieldLow);
    this.stat('kos', String(p.kos), true);
  }

  private stat(id: keyof SeatBadge['stats'], value: string, on: boolean): void {
    const s = this.stats[id];
    const key = `${value}|${on}`;
    if (s.last === key) return;
    const bumped = s.last !== '' && s.last.split('|')[0] !== value && on;
    s.last = key;
    s.label.setText(value);
    s.icon.setAlpha(on ? 1 : 0.35);
    s.label.setAlpha(on ? 1 : 0.45);
    if (bumped && !settings.get('reducedMotion')) {
      s.icon.setScale(1.5);
      this.scene.tweens.add({ targets: s.icon, scale: 1, duration: 220, ease: 'Back.easeOut' });
    }
  }
}

export class Hud {
  private readonly badges: SeatBadge[];
  private readonly timer: Phaser.GameObjects.BitmapText;
  private readonly roundLabel: Phaser.GameObjects.BitmapText;
  private readonly hurry: Phaser.GameObjects.BitmapText;
  private readonly sudden: Phaser.GameObjects.BitmapText;
  private lastTime = '';
  private lastRound = -1;

  constructor(private readonly scene: Phaser.Scene, players: readonly PlayerSlot[], winsNeeded: number, heatLabel?: string) {
    this.badges = players.map((slot, i) => new SeatBadge(scene, slot, BADGE_X[i % 2], BADGE_Y[Math.floor(i / 2)], winsNeeded));
    const g = scene.add.graphics().setDepth(DEPTH);
    drawPanel(g, 416, 4, 128, 46, { cut: 6 });
    scene.add.image(430, 20, HUD, 'hud_clock').setDepth(DEPTH);
    this.timer = text(scene, 490, 9, '', 'title', { align: 'center', color: PAL.white }).setDepth(DEPTH);
    this.roundLabel = text(scene, 480, 32, '', 'body', { align: 'center', color: PAL.textDim }).setDepth(DEPTH);
    // During live play the bottom wall is clear of players and above the subtitle strip.
    this.hurry = text(scene, 480, 490, t('bomb.hurry'), 'title', {
      align: 'center', outline: true, color: PAL.hazard,
    }).setDepth(DEPTH);
    this.sudden = text(scene, 480, 490, t('bomb.sudden_death'), 'title', {
      align: 'center', outline: true, color: PAL.hazard,
    }).setDepth(DEPTH);
    if (heatLabel) text(scene, 480, 520, heatLabel, 'small', { align: 'center', color: PAL.orange }).setDepth(DEPTH);
  }

  update(s: BombState, now: number): void {
    s.players.forEach((p, i) => this.badges[i]?.update(p, now));
    const secs = Math.ceil(s.timeLeft / SIM_HZ);
    const label = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    if (label !== this.lastTime) {
      this.lastTime = label;
      this.timer.setText(label);
    }
    this.hurry.setVisible(s.phase === 'play' && s.hurry && !s.suddenDeath);
    this.sudden.setVisible(s.phase === 'play' && s.suddenDeath);
    const urgent = s.hurry || s.suddenDeath || s.timeLeft === 0;
    const blink = settings.get('flashes') && !settings.get('reducedMotion') && Math.floor(now / 250) % 2 === 0;
    this.timer.setTint(urgent && !blink ? PAL.danger : PAL.white);
    if (s.round !== this.lastRound) {
      this.lastRound = s.round;
      this.roundLabel.setText(t('bomb.round', { n: s.round }));
    }
  }
}
