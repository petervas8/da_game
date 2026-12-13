/**
 * Standings after each tournament game: one row per player (rank, hero, tag, name, total, points
 * won in this game) with seat-colour point bars that grow. Rows slide to their new rank. A skips
 * the animation first, then continues (Next Up, or the Podium after the last game).
 */
import * as Phaser from 'phaser';
import { PLAYER_COLORS } from '@/core/contracts';
import { audio } from '@/core/audio';
import { fastMs } from '@/core/game/flags';
import { getGameDef } from '@/core/game/catalog';
import { t } from '@/core/i18n';
import { input } from '@/core/input';
import { flow, session } from '@/core/session';
import type { StandingRow } from '@/core/tournament/tournament';
import { settings } from '@/core/settings';
import { PAL, drawPanel, fitText, ui } from '@/core/ui';
import { MenuScene } from './menu/MenuScene';
import { menuIconKey } from './menu/emblems';
import { HeroFigure, header } from './menu/widgets';
import { SceneKeys } from './sceneKeys';
import { heroName, previewImage } from './TournamentWidgets';

const ROW_X = 36;
const ROW_W = 604;
const ROW_H = 76;
const ROW_GAP = 8;
const ROW_Y = 92;
const BAR_X = 172;
const BAR_W = 372;
const BAR_H = 12;

interface RowView {
  playerIndex: number;
  panel: Phaser.GameObjects.Container;
  hero: HeroFigure;
  rank: Phaser.GameObjects.BitmapText;
  trophy: Phaser.GameObjects.Image;
  total: Phaser.GameObjects.BitmapText;
  gained: Phaser.GameObjects.BitmapText;
  fill: Phaser.GameObjects.Rectangle;
  frame: Phaser.GameObjects.Graphics;
  /** Current slot position (0..n-1), fractional while sliding. */
  slot: number;
  shown: number;
}

export class StandingsScene extends MenuScene {
  private views: RowView[] = [];
  private before: StandingRow[] = [];
  private after: StandingRow[] = [];
  private maxPoints = 10;
  private animating = false;
  private finish: (() => void) | null = null;
  private leaving = false;
  private last = false;

  constructor() {
    super({ key: SceneKeys.TournamentStandings });
  }

  create(): void {
    this.views = [];
    this.leaving = false;
    this.animating = false;
    const run = flow.tournament;
    if (!run) {
      flow.toMainMenu();
      return;
    }
    this.last = run.done;
    this.after = run.standings();
    this.before = run.previousStandings();
    this.maxPoints = Math.max(10, 10 * run.played);
    this.setupMenu({
      music: 'results',
      backdrop: { dim: 0.15 },
      hints: [{ button: 'a', label: this.last ? t('tournament.to_podium') : t('hint.continue') }],
    });
    header(this, this.last ? t('tournament.final_standings') : t('tournament.standings_title'));
    ui.text(this, 480, 59, t('tournament.games_played', { n: run.played, m: run.total }).toUpperCase(), 'title',
      { align: 'center', outline: true, color: PAL.textDim }).setDepth(40);

    this.buildSide();
    this.before.forEach((row, i) => this.buildRow(row, i));
    this.play();
  }

  // ---- layout --------------------------------------------------------------

  private rowY(slot: number): number {
    return Math.round(ROW_Y + slot * (ROW_H + ROW_GAP));
  }

  private buildRow(prev: StandingRow, slot: number): void {
    const seat = session.slot(prev.playerIndex)!;
    const final = this.after.find((r) => r.playerIndex === prev.playerIndex)!;
    const y = this.rowY(slot);
    const panel = ui.panel(this, ROW_X, y, ROW_W, ROW_H, { cut: 10 }).setDepth(20);
    const frame = this.add.graphics().setDepth(19);
    const hero = new HeroFigure(this, ROW_X + 92, y + 70, seat.characterId, seat.variant, { depth: 22, shadow: false });
    const rank = ui.text(this, 34, ROW_H / 2, '', 'display', { align: 'center', valign: 'middle', outline: true });
    const trophy = this.add.image(34, ROW_H / 2, menuIconKey(this, 'tournament')).setScale(2).setVisible(false);
    panel.add([rank, trophy]);
    panel.add(ui.playerTag(this, seat.index, { pointer: false }).setPos(132, 14));
    const name = ui.text(this, BAR_X, 12, heroName(seat), 'title');
    fitText(name, 300);
    panel.add(name);
    // bar track and fill
    const track = this.make.graphics({}, false);
    drawPanel(track, BAR_X - 2, 44, BAR_W + 4, BAR_H + 4, { cut: 2, fill: PAL.ink, border: PAL.panelBorder });
    panel.add(track);
    const color = PLAYER_COLORS[seat.index] ?? PAL.white;
    const fill = this.add.rectangle(ROW_X + BAR_X, y + 46, 0, BAR_H, color).setOrigin(0);
    fill.setDepth(21);
    const total = ui.text(this, ROW_W - 16, 8, '0', 'display', { align: 'right' });
    const gained = ui.text(this, ROW_W - 16, 46, '', 'title', { align: 'right', color: PAL.focus });
    panel.add([total, gained]);
    const view: RowView = { playerIndex: prev.playerIndex, panel, hero, rank, trophy, total, gained, fill, frame, slot, shown: prev.total };
    this.views.push(view);
    this.paintRow(view, prev.total, prev.rank, false, 0);
    gained.setText(final.gained > 0 ? `+${final.gained}` : '+0').setAlpha(0);
  }

  private paintRow(v: RowView, total: number, rank: number, showRank: boolean, slot: number): void {
    v.slot = slot;
    v.shown = total;
    const y = this.rowY(slot);
    v.panel.setPosition(ROW_X, y);
    v.hero.setPos(ROW_X + 92, y + 70);
    v.fill.setPosition(ROW_X + BAR_X, y + 46).setSize(Math.round((BAR_W * total) / this.maxPoints), BAR_H);
    v.total.setText(String(total));
    const lead = showRank && rank === 1 && total > 0;
    v.trophy.setVisible(lead);
    v.rank.setText(lead || !showRank || total === 0 ? '' : String(rank));
    v.hero.play(lead ? 'victory' : 'idle');
    v.frame.clear();
    if (lead) {
      drawPanel(v.frame, ROW_X - 3, y - 3, ROW_W + 6, ROW_H + 6, { cut: 12, fill: PAL.focusDark, border: PAL.focus });
    }
  }

  private buildSide(): void {
    const run = flow.tournament!;
    const c = ui.panel(this, 650, ROW_Y, 276, 4 * ROW_H + 3 * ROW_GAP, { cut: 10 }).setDepth(20);
    const nextId = run.currentGame;
    if (!nextId) {
      c.add(this.add.image(138, 130, menuIconKey(this, 'tournament')).setScale(8));
      c.add(ui.text(this, 138, 220, t('tournament.final_next'), 'title', { align: 'center', color: PAL.focus, maxWidth: 240 }));
      return;
    }
    const def = getGameDef(nextId);
    c.add(ui.text(this, 138, 12, t('tournament.next_up').toUpperCase() + ':', 'title', { align: 'center', color: PAL.focus }));
    const title = ui.text(this, 138, 40, def.title.toUpperCase(), 'title', { align: 'center' });
    fitText(title, 252);
    c.add(title);
    const frame = this.make.graphics({}, false);
    drawPanel(frame, 12, 72, 252, 147, { cut: 4, fill: PAL.ink, border: PAL.panelLight });
    c.add(frame);
    const img = previewImage(this, def, 0, 0, false);
    c.add(img);
    img.setPosition(18, 78);
    c.add(ui.text(this, 138, 232, def.tagline, 'body', { align: 'center', color: PAL.textDim, maxWidth: 252 }));
    c.add(ui.text(this, 138, 290, t('tournament.game_n_of_m', { n: run.played + 1, m: run.total }).toUpperCase(), 'body',
      { align: 'center', color: PAL.textMuted }));
  }

  // ---- animation -------------------------------------------------------------

  private play(): void {
    const snap = (): void => {
      this.animating = false;
      this.tweens.killAll();
      const order = this.after.map((r) => r.playerIndex);
      for (const v of this.views) {
        const row = this.after.find((r) => r.playerIndex === v.playerIndex)!;
        this.paintRow(v, row.total, row.rank, true, order.indexOf(v.playerIndex));
        v.gained.setAlpha(row.gained > 0 || this.after.some((r) => r.gained > 0) ? 1 : 0);
        v.panel.setDepth(20);
      }
    };
    this.finish = snap;
    if (settings.get('reducedMotion')) {
      snap();
      return;
    }
    this.animating = true;
    // 1. points won pop in, 2. bars grow, 3. rows slide to their new rank
    const k = { v: 0 };
    const grow = fastMs(900);
    this.time.delayedCall(fastMs(350), () => {
      if (!this.animating) return;
      audio.sfx('coin');
      for (const v of this.views) this.tweens.add({ targets: v.gained, alpha: 1, duration: fastMs(200) });
    });
    this.tweens.add({
      targets: k, v: 1, delay: fastMs(700), duration: grow, ease: 'Cubic.easeOut',
      onStart: () => audio.sfx('ui_tick'),
      onUpdate: () => {
        for (const v of this.views) {
          const a = this.before.find((r) => r.playerIndex === v.playerIndex)!;
          const b = this.after.find((r) => r.playerIndex === v.playerIndex)!;
          const total = Math.round(Phaser.Math.Linear(a.total, b.total, k.v));
          this.paintRow(v, total, 0, false, v.slot);
        }
      },
      onComplete: () => this.slide(),
    });
  }

  private slide(): void {
    if (!this.animating) return;
    const order = this.after.map((r) => r.playerIndex);
    const moved = this.views.some((v, i) => order.indexOf(v.playerIndex) !== i);
    if (moved) audio.sfx('whoosh');
    const k = { v: 0 };
    const from = this.views.map((v) => v.slot);
    this.views.forEach((v) => v.panel.setDepth(order.indexOf(v.playerIndex) < from[this.views.indexOf(v)] ? 23 : 20));
    this.tweens.add({
      targets: k, v: 1, duration: moved ? fastMs(550) : 1, ease: 'Back.easeOut',
      onUpdate: () => {
        this.views.forEach((v, i) => {
          const to = order.indexOf(v.playerIndex);
          const slot = Phaser.Math.Linear(from[i], to, k.v);
          const y = Math.round(ROW_Y + slot * (ROW_H + ROW_GAP));
          v.panel.setY(y);
          v.hero.setPos(ROW_X + 92, y + 70);
          v.fill.setY(y + 46);
        });
      },
      onComplete: () => this.finish?.(),
    });
    if (this.after.some((r) => r.rank === 1 && r.total > 0)) this.time.delayedCall(fastMs(450), () => audio.sfx('cheer'));
  }

  override update(): void {
    if (this.leaving || !this.canAct()) return;
    const m = input.menu('any');
    if (!(m.confirm || m.start)) return;
    if (this.animating) {
      this.finish?.();
      return;
    }
    this.leaving = true;
    audio.sfx('ui_confirm');
    flow.tournamentAdvance();
  }
}
