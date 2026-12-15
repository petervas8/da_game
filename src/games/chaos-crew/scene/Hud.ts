import type * as Phaser from 'phaser';
import type { PlayerSlot } from '@/core/contracts';
import { t } from '@/core/i18n';
import { settings } from '@/core/settings';
import { PAL, ui } from '@/core/ui';
import { POWER_UPS } from '../data/guests';
import { LEVELS, MAX_HEARTS } from '../data/levels';
import { TUNING } from '../data/tuning';
import { heartsView, livePoints, type ChaosState, type PowerUpKind } from '../sim';

const HUD = 'hud_chaos';
const LOCAL = 'chaos_accents';

function makeBadge(scene: Phaser.Scene, x: number, w: number, slot: PlayerSlot) {
  const badge = ui.playerBadge(scene, x, 4, slot, { width: w, compact: true, depth: 81 });
  const badgeLine = scene.add.image(x + w - 39, 33, HUD, 'icon_line').setDepth(82);
  const score = ui.text(scene, x + 43, 24, '', 'body', { color: PAL.textDim }).setDepth(82);
  const quota = ui.text(scene, x + w - 9, 21, '', 'title', { align: 'right' }).setDepth(82);
  const icons = [0, 1].map(() => scene.add.image(x + 43, 32, 'powerups', 'icon_syrup').setDepth(83));
  const bars = scene.add.graphics().setDepth(83);
  let length = -1, level = -1, previousPoints = 0, lastPhase = '';
  let effects = 0;
  function effect(kind: PowerUpKind, fraction: number) {
    const color = POWER_UPS[kind].color;
    const px = x + w - 65 - 20 * effects;
    icons[effects].setPosition(px, 33).setFrame('icon_' + kind).setVisible(true);
    bars.fillStyle(PAL.ink).fillRect(x + 6, 42 + effects * 3, w - 12, 3);
    bars.fillStyle(color).fillRect(x + 6, 42 + effects * 3, Math.round((w - 12) * fraction), 2);
    effects++;
  }
  return (s: ChaosState, i: number) => {
    const l = s.leaders[i], q = s.plan.quota;
    if (level !== s.level || length !== l.followers.length || lastPhase !== s.phase ||
        previousPoints !== l.stats.catches) {
      level = s.level;
      length = l.followers.length;
      previousPoints = l.stats.catches;
      lastPhase = s.phase;
      badge.setValue(q ? '' : length);
      if (q) quota.setText(t('chaos.line', { n: length, quota: q })).setTint(length < q ? 0xf68181 : 0x91db69);
      quota.setVisible(q > 0);
      badgeLine.setFrame(q ? 'icon_quota' : 'icon_line').setX(x + w - (q ? Math.ceil(quota.width) + 22 : length > 9 ? 45 : 34));
      score.setText(String(s.cards[i]?.runningTotal ?? livePoints(s, i)));
    }
    bars.clear();
    effects = 0;
    if (l.effect !== 'none') effect(l.effect, l.effectTicks / TUNING.effectTicks);
    if (s.freezeOwner === i) effect('freeze_frame', s.freezeTicks / TUNING.freezeTicks);
    for (let j = effects; j < icons.length; j++) icons[j].setVisible(false);
    score.setVisible(!effects || score.x + score.width < icons[effects - 1].x - 9);
  };
}

export class Hud {
  private readonly hearts: Phaser.GameObjects.Image[];
  private readonly drain: Phaser.GameObjects.Image;
  private readonly pop: Phaser.GameObjects.Image;
  private readonly vip: Phaser.GameObjects.Image;
  private readonly ice: Phaser.GameObjects.Image;
  private readonly badges: ReturnType<typeof makeBadge>[];
  private readonly level: Phaser.GameObjects.BitmapText;
  private readonly available: number;
  private popTick = -100;

  constructor(scene: Phaser.Scene, slots: PlayerSlot[]) {
    scene.add.rectangle(0, 0, 960, 48, PAL.ink).setOrigin(0).setDepth(80);
    const width = Math.min(228, Math.floor(662 / slots.length));
    const start = 958 - slots.length * width;
    this.available = Math.min(400, start - 51);
    this.hearts = Array.from({ length: MAX_HEARTS }, () => scene.add.image(0, 0, HUD, 'heart_empty').setDepth(81));
    this.drain = scene.add.image(0, 0, HUD, 'heart_full').setDepth(82);
    this.pop = scene.add.image(0, 0, HUD, 'heart_pop_0').setDepth(83);
    this.vip = scene.add.image(this.available + 28, 32, LOCAL, 'head_dog').setDepth(81);
    scene.add.image(this.available + 12, 31, HUD, 'icon_vip_small').setDepth(81);
    ui.text(scene, this.available + 21, 6, t('chaos.vip'), 'body', { align: 'center', color: PAL.focus }).setDepth(81);
    this.level = ui.text(scene, (start + this.available + 45) / 2, 14, '', 'title', { align: 'center' }).setDepth(81);
    this.level.setVisible(start - this.available > 200);
    this.badges = slots.map((slot, i) => makeBadge(scene, start + i * width, width - 3, slot));
    this.ice = scene.add.image(480, 270, 'freeze_border').setDepth(79);
  }

  lost(tick: number): void { this.popTick = tick; }

  draw(s: ChaosState): void {
    const { full, partial, total } = heartsView(s);
    const columns = Math.ceil(total / 2), pitch = Math.min(18, Math.floor((this.available - 6) / columns));
    const animate = settings.get('flashes') && !settings.get('reducedMotion');
    const warn = animate && full <= 5 && s.playTick % 60 < 19;
    const name = warn ? 'heart_warn' : 'heart_full';
    const key = warn ? LOCAL : HUD;
    this.level.setText(t('chaos.level', { n: s.plan.ladderLevel, total: LEVELS.length }));
    this.vip.setFrame('head_' + s.plan.vip);
    this.ice.setVisible(s.freezeTicks > 0);
    for (let i = 0; i < this.hearts.length; i++) {
      const heart = this.hearts[i].setVisible(i < total);
      if (i >= total) continue;
      heart.setPosition(12 + (i % columns) * pitch, i < columns ? 14 : 33);
      const filled = i < full - 1;
      const desired = filled ? name : 'heart_empty';
      if (heart.frame.name !== desired) heart.setTexture(filled ? key : HUD, desired);
    }
    this.drain.setVisible(full > 0);
    if (full > 0) {
      const last = this.hearts[full - 1];
      const h = Math.ceil(12 * partial);
      this.drain.setPosition(last.x, last.y).setTexture(key, name).setCrop(0, 15 - h, 16, h);
    }
    const age = s.tick - this.popTick;
    this.pop.setVisible(animate && age < 16 && full < total);
    if (this.pop.visible) this.pop.setPosition(this.hearts[full].x, this.hearts[full].y).setFrame('heart_pop_' + Math.floor(age / 4));
    for (let i = 0; i < this.badges.length; i++) this.badges[i](s, i);
  }
}
