import type * as Phaser from 'phaser';
import { audio } from '@/core/audio';
import type { PlayerSlot } from '@/core/contracts';
import { t } from '@/core/i18n';
import { settings } from '@/core/settings';
import { PAL, ui, type Banner, type ButtonHints } from '@/core/ui';
import { arenaNameKey } from '../data/arenas';
import { LEVELS } from '../data/levels';
import { GUESTS } from '../data/guests';
import { TUNING } from '../data/tuning';
import type { ChaosPhase, ChaosState } from '../sim';

const rates = {
  dancers: TUNING.pointsPerDancer, speedy: TUNING.pointsSpeedy, dancing: TUNING.pointsDancing,
  vip: TUNING.pointsVip, runs: TUNING.pointsPerRunDancer,
};

export class Cards {
  private phase?: ChaosPhase;
  private root?: Phaser.GameObjects.Container;
  private banner?: Banner;
  private hints?: ButtonHints;
  private sparkle?: Phaser.GameObjects.Image;
  private readonly ticks: Phaser.GameObjects.Image[] = [];
  private readonly rows: { label: Phaser.GameObjects.BitmapText; points: number; row: number }[] = [];
  private lastRow = -1;

  constructor(private readonly scene: Phaser.Scene, private readonly slots: PlayerSlot[]) {}

  draw(s: ChaosState): void {
    if (this.phase !== s.phase) {
      this.phase = s.phase;
      this.root?.destroy();
      this.hints?.destroy();
      this.banner?.destroy();
      this.root = this.banner = this.hints = this.sparkle = undefined;
      this.ticks.length = this.rows.length = 0;
      this.lastRow = -1;
      if (s.phase === 'intro') this.intro(s);
      if (s.phase === 'timeup') this.banner = ui.banner(this.scene, t('chaos.time_up'), { hold: true, sfx: null });
      if (s.phase === 'card' || s.phase === 'intermission') this.scores(s);
    }
    const still = settings.get('reducedMotion');
    if (this.sparkle && !still) this.sparkle.setFrame(Math.floor(s.phaseTick / 12) % 4);
    if (!this.hints) return;
    this.hints.setVisible(s.phaseTick >= (s.phase === 'card' ? TUNING.cardMinTicks : 30));
    this.ticks.forEach((img, i) => img.setVisible(s.ready[i]));
    // Complete the count before even four bots can skip the card.
    const time = still ? 7 : s.phaseTick / 11;
    if (this.rows.length && Math.floor(time) !== this.lastRow && time < 7) {
      this.lastRow = Math.floor(time);
      audio.sfx('ui_tick', { rate: 1 + this.lastRow * 0.1 });
    }
    for (const cell of this.rows) {
      const n = Math.round(cell.points * Math.max(0, Math.min(1, time - cell.row)));
      if (cell.label.text !== String(n)) cell.label.setText(String(n));
    }
  }

  private intro(s: ChaosState): void {
    const scene = this.scene, plan = s.plan;
    const p = this.root = ui.panel(scene, 236, 134, 488, 268, { cut: 9 }).setDepth(90);
    const guest = t('chaos.' + GUESTS[plan.vip].nameKey);
    const row = LEVELS[plan.ladderLevel - 1];
    const level = t('chaos.level', { n: plan.ladderLevel, total: LEVELS.length }) + '  •  ' + row.name;
    p.add(ui.text(scene, 244, 13, level, 'title', { align: 'center', color: PAL.textDim }));
    p.add(ui.text(scene, 244, 40, t('chaos.' + arenaNameKey(plan.arena)), 'display', { align: 'center', color: PAL.focus, outline: true }));
    // What is new on this level (UPDATE_2: the level card says what is new).
    p.add(ui.text(scene, 244, 84, row.intro, 'body', { align: 'center', color: 0x8ff8e2 }));
    p.add(scene.add.image(105, 166, 'vip_' + plan.vip));
    this.sparkle = scene.add.image(105, 166, 'vip_sparkle', 0);
    p.add(this.sparkle);
    p.add(ui.text(scene, 157, 140, t('chaos.vip_is', { guest }), 'title', { color: PAL.focus }));
    p.add(ui.text(scene, 157, 172, t('chaos.vip_hint', { guest }), 'body'));
    const rule = plan.quota ? t('chaos.quota', { n: plan.quota }) : t('chaos.row_vip') + '  +' + TUNING.pointsVip;
    p.add(ui.text(scene, 244, 222, plan.bonus ? t('chaos.level_bonus') : rule, 'title', { align: 'center', color: 0x8ff8e2 }));
  }

  private scores(s: ChaosState): void {
    const scene = this.scene, card = s.phase === 'card';
    const col = Math.min(204, Math.floor(710 / s.playerCount));
    const left = card ? 210 : 16, w = left + col * s.playerCount + 16;
    const width = Math.max(w, 500), h = card ? 382 : 198;
    const y = card ? 70 : 164;
    const p = this.root = ui.panel(scene, 480 - width / 2, y, width, h, { cut: 10 }).setDepth(90);
    const next = s.arenaOrder[s.level];
    const title = card ? t('chaos.level_n', { n: s.plan.ladderLevel }) + '   /   ' + t('chaos.' + arenaNameKey(s.plan.arena))
      : t('chaos.next', { arena: t('chaos.' + arenaNameKey(next)) });
    p.add(ui.text(scene, width / 2, 12, title, 'title', { align: 'center', color: PAL.focus }));
    const inset = Math.round((width - w) / 2);
    const rows = s.cards[0].rows;
    if (card) {
      for (let i = 0; i < rows.length + 2; i++) {
        const cy = 105 + i * 31, row = rows[i];
        if (i % 2 === 0) p.gfx.fillStyle(PAL.panelBorder).fillRect(8, cy - 5, width - 16, 29);
        if (row) {
          p.add(scene.add.image(inset + 23, cy + 8, 'hud_chaos', 'card_row_icon_' + row.id));
          p.add(ui.text(scene, inset + 39, cy, t('chaos.row_' + row.id), 'body'));
          p.add(ui.text(scene, inset + left - 12, cy, t('chaos.rate', { n: rates[row.id] }), 'body', { color: PAL.textMuted, align: 'right' }));
        } else {
          const last = i > rows.length;
          p.add(ui.text(scene, inset + 16, cy - 4, t(last ? 'chaos.row_total' : 'chaos.row_level'), 'title', { color: last ? PAL.focus : PAL.white }));
        }
      }
      if (s.plan.quota) p.add(ui.text(scene, width / 2, 321, t(s.runFailed ? 'chaos.quota_fail' : 'chaos.quota_pass'), 'body',
        { align: 'center', color: s.runFailed ? 0xf68181 : 0x91db69 }));
    }
    this.slots.forEach((slot, i) => {
      const x = inset + left + i * col, c = s.cards[i];
      p.add(ui.playerBadge(scene, x, 49, slot, { width: col - 6, compact: true, value: card ? '' : String(s.totals[i]) }));
      const tick = scene.add.image(x + col - 20, 77, 'chaos_accents', 'tick');
      if (!card) tick.setX(x + 52);
      p.add(tick);
      this.ticks.push(tick);
      if (!card) return;
      const points = [...c.rows.map(r => r.points), c.levelTotal, c.runningTotal];
      points.forEach((target, j) => {
        const cy = 105 + j * 31;
        if (c.rows[j]) p.add(ui.text(scene, x + 13, cy, String(c.rows[j].count), 'body', { color: PAL.textDim }));
        const label = ui.text(scene, x + col - 19, cy - 4, '0', 'title', { align: 'right', color: j === points.length - 1 ? PAL.focus : PAL.white });
        p.add(label);
        this.rows.push({ label, points: target, row: j });
      });
    });
    this.hints = ui.hints(scene, [{ button: 'a', label: t('chaos.skip') }], { y: y + h - 33, bar: false, depth: 91 });
  }
}
