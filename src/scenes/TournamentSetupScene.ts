/**
 * Tournament Setup: switch games on and off (six cards), choose Random or Manual order, the
 * length (3, 6 or 9 games) and the Challenge (where each game starts on its level ladder), then start. Gamepad only: D-pad moves, A toggles / changes, START begins.
 * In Manual order the cards show the number each game will be played at.
 */
import type * as Phaser from 'phaser';
import type { GameId } from '@/core/contracts';
import { audio } from '@/core/audio';
import { allGameDefs } from '@/core/game/catalog';
import { t } from '@/core/i18n';
import { input } from '@/core/input';
import { CHALLENGES, DEFAULT_CHALLENGE } from '@/core/progress';
import { flow } from '@/core/session';
import {
  TOURNAMENT_LENGTHS,
  type TournamentLength,
  type TournamentOrder,
  type TournamentSetup,
} from '@/core/tournament/tournament';
import { settings } from '@/core/settings';
import { PAL, arrowTexture, drawPanel, fitText, strokeCutRect, ui } from '@/core/ui';
import { MenuScene } from './menu/MenuScene';
import { GAME_ACCENT } from './menu/emblems';
import { gridMove, wrapIndex } from './menu/logic';
import { header, pulse } from './menu/widgets';
import { SceneKeys } from './sceneKeys';
import { previewImage } from './TournamentWidgets';

const COLS = 3;
const CARD_W = 296;
const CARD_H = 124;
const GRID_X = 24;
const GRID_Y = 72;
const GAP = 12;
const OPT_Y = 344;
const OPT_H = 34;
const OPT_PITCH = OPT_H + 2;
const OPT_ROWS = ['order', 'length', 'challenge', 'start'] as const;
type OptRow = (typeof OPT_ROWS)[number];

interface Card {
  id: GameId;
  c: Phaser.GameObjects.Container;
  veil: Phaser.GameObjects.Rectangle;
  badge: Phaser.GameObjects.Graphics;
  num: Phaser.GameObjects.BitmapText;
  x: number;
  y: number;
}

export class TournamentSetupScene extends MenuScene {
  private cards: Card[] = [];
  private setup!: TournamentSetup;
  private zone: 'grid' | 'opt' = 'grid';
  private index = 0;
  private opt = 0;
  private focusGfx!: Phaser.GameObjects.Graphics;
  private optGfx!: Phaser.GameObjects.Graphics;
  private optText: Record<OptRow, { value: Phaser.GameObjects.BitmapText; arrows: Phaser.GameObjects.Image[] }> | null = null;
  private help!: Phaser.GameObjects.BitmapText;
  private summary!: Phaser.GameObjects.BitmapText;
  private leaving = false;

  constructor() {
    super({ key: SceneKeys.TournamentSetup });
  }

  create(): void {
    this.cards = [];
    this.leaving = false;
    this.zone = 'grid';
    this.index = 0;
    this.opt = 0;
    const saved = flow.tournamentSetup;
    this.setup = { games: saved.games.slice(), order: saved.order, length: saved.length, challenge: saved.challenge ?? DEFAULT_CHALLENGE };
    this.setupMenu({
      music: 'menu',
      backdrop: { dim: 0.2 },
      hints: [
        { button: 'a', label: t('hint.toggle') },
        { button: 'start', label: t('hint.start') },
        { button: 'b', label: t('hint.back') },
      ],
    });
    header(this, t('tournament.setup'));
    allGameDefs().forEach((def, i) => {
      this.cards.push(this.makeCard(def, GRID_X + (i % COLS) * (CARD_W + GAP), GRID_Y + Math.floor(i / COLS) * (CARD_H + GAP)));
    });
    this.focusGfx = this.add.graphics().setDepth(30);
    this.buildOptions();
    this.refresh();
  }

  private makeCard(def: ReturnType<typeof allGameDefs>[number], x: number, y: number): Card {
    const c = this.add.container(x, y).setDepth(22);
    const bg = this.make.graphics({}, false);
    drawPanel(bg, 0, 0, CARD_W, CARD_H, { cut: 6, fill: PAL.ink });
    c.add(bg);
    // the 240x135 preview, cropped to its middle band; the dark strip on its right holds the pick badge
    const img = previewImage(this, def, 0, 0, false);
    c.add(img);
    const scale = img.scaleX;
    const w = 240 / scale;
    const h = 82 / scale;
    img.setCrop(Math.max(0, (img.width - w) / 2), Math.max(0, (img.height - h) / 2), w, h);
    img.setPosition(3 - Math.max(0, (img.width - w) / 2) * scale, 3 - Math.max(0, (img.height - h) / 2) * scale);
    const bar = this.make.graphics({}, false);
    bar.fillStyle(PAL.panel, 1).fillRect(3, 85, CARD_W - 6, CARD_H - 88);
    bar.fillStyle(PAL.panel, 1).fillRect(243, 3, CARD_W - 246, 82);
    bar.fillStyle(GAME_ACCENT[def.id] ?? PAL.focus, 1).fillRect(3, 85, CARD_W - 6, 2);
    c.add(bar);
    const label = ui.text(this, 12, 94, def.title.toUpperCase(), 'title');
    fitText(label, CARD_W - 24);
    c.add(label);
    const veil = this.add.rectangle(3, 3, CARD_W - 6, CARD_H - 6, PAL.ink, 0.55).setOrigin(0);
    c.add(veil);
    // pick marker (top-right): empty box, check mark, or the play number
    const badge = this.make.graphics({}, false);
    c.add(badge);
    const num = ui.text(this, CARD_W - 28, 30, '', 'title', { align: 'center', color: PAL.ink, shadow: false });
    c.add(num);
    return { id: def.id, c, veil, badge, num, x, y };
  }

  private buildOptions(): void {
    const p = ui.panel(this, GRID_X, OPT_Y - 8, 912, 150, { cut: 10 }).setDepth(20);
    this.optGfx = this.make.graphics({}, false);
    p.add(this.optGfx);
    const labels: Record<OptRow, string> = {
      order: t('tournament.order'), length: t('tournament.length'), challenge: t('tournament.challenge'), start: '',
    };
    const refs = {} as NonNullable<TournamentSetupScene['optText']>;
    OPT_ROWS.forEach((row, i) => {
      const y = i * OPT_PITCH;
      p.add(ui.text(this, 22, 8 + y + 6, labels[row].toUpperCase(), 'title', { color: PAL.textDim }));
      const value = ui.text(this, 300, 8 + y + 6, '', 'title', { align: 'center' });
      p.add(value);
      const arrows = row === 'start' ? [] : [
        this.make.image({ x: 196, y: 8 + y + 8, key: arrowTexture(this, 'left') }, false).setOrigin(0).setScale(2),
        this.make.image({ x: 392, y: 8 + y + 8, key: arrowTexture(this, 'right') }, false).setOrigin(0).setScale(2),
      ];
      arrows.forEach((a) => p.add(a));
      refs[row] = { value, arrows };
    });
    this.optText = refs;
    // help and summary on the right
    this.help = ui.text(this, 450, 14, '', 'body', { color: PAL.textDim, maxWidth: 440 });
    this.summary = ui.text(this, 450, 70, '', 'body', { color: PAL.focus, maxWidth: 440 });
    p.add([this.help, this.summary]);
    this.optPanel = p;
  }

  private optPanel!: Phaser.GameObjects.Container;

  // ---- state ---------------------------------------------------------------

  private toggle(id: GameId): void {
    const i = this.setup.games.indexOf(id);
    if (i >= 0) this.setup.games.splice(i, 1);
    else this.setup.games.push(id);
    audio.sfx(i >= 0 ? 'ui_back' : 'ui_confirm');
  }

  private change(row: OptRow, dir: -1 | 1): void {
    if (row === 'order') {
      this.setup.order = (this.setup.order === 'random' ? 'manual' : 'random') as TournamentOrder;
    } else if (row === 'length') {
      const i = TOURNAMENT_LENGTHS.indexOf(this.setup.length);
      this.setup.length = TOURNAMENT_LENGTHS[wrapIndex(i + dir, TOURNAMENT_LENGTHS.length)] as TournamentLength;
    } else if (row === 'challenge') {
      const i = CHALLENGES.indexOf(this.setup.challenge ?? DEFAULT_CHALLENGE);
      this.setup.challenge = CHALLENGES[wrapIndex(i + dir, CHALLENGES.length)];
    } else return;
    audio.sfx('ui_move');
    this.refresh();
  }

  private begin(): void {
    if (this.setup.games.length === 0) {
      audio.sfx('ui_error');
      ui.toast(this, t('tournament.need_game'), 1800);
      return;
    }
    this.leaving = true;
    audio.sfx('ready');
    flow.tournamentSetupDone(this.setup);
  }

  // ---- drawing -----------------------------------------------------------------

  private refresh(): void {
    const manual = this.setup.order === 'manual';
    this.cards.forEach((card, i) => {
      const n = this.setup.games.indexOf(card.id);
      const on = n >= 0;
      const f = this.zone === 'grid' && i === this.index;
      card.veil.setVisible(!on);
      card.c.y = card.y - (f ? 3 : 0);
      card.c.setDepth(f ? 24 : 22);
      const g = card.badge.clear();
      const bx = CARD_W - 46;
      drawPanel(g, bx, 26, 36, 30, { cut: 4, fill: on ? PAL.focus : PAL.ink, border: on ? PAL.focusDark : PAL.panelLight });
      if (on && !manual) {
        // check mark, drawn in whole pixels
        g.fillStyle(PAL.ink, 1);
        for (let k = 0; k < 5; k++) g.fillRect(bx + 9 + k * 2, 38 + k * 2, 3, 3);
        for (let k = 0; k < 8; k++) g.fillRect(bx + 17 + k * 2, 46 - k * 2, 3, 3);
      }
      card.num.setText(on && manual ? String(n + 1) : '').setX(bx + 18);
    });
    if (this.zone === 'grid') {
      const card = this.cards[this.index];
      this.focusGfx.clear();
      strokeCutRect(this.focusGfx, card.x - 3, card.c.y - 3, CARD_W + 6, CARD_H + 6, 8, PAL.focus, 3);
    } else this.focusGfx.clear();

    const refs = this.optText!;
    refs.order.value.setText((manual ? t('tournament.order_manual') : t('tournament.order_random')).toUpperCase());
    refs.length.value.setText(t('tournament.games', { n: this.setup.length }).toUpperCase());
    refs.challenge.value.setText(t(`tournament.challenge.${this.setup.challenge ?? DEFAULT_CHALLENGE}`).toUpperCase());
    refs.start.value.setText(t('tournament.start').toUpperCase());
    const picked = this.setup.games.length;
    const sum = picked === 0 ? t('tournament.need_game')
      : picked === this.setup.length ? t('tournament.summary_equal')
        : picked > this.setup.length ? t('tournament.summary_fewer', { n: this.setup.length, m: picked })
          : t('tournament.summary_more', { n: this.setup.length, m: picked });
    this.summary.setText(`${t('tournament.picked', { n: picked }).toUpperCase()}  -  ${sum}`);
    const row = OPT_ROWS[this.opt];
    this.help.setText(this.zone === 'grid' ? t('tournament.pick_help')
      : row === 'order' ? (manual ? t('tournament.order_help_manual') : t('tournament.order_help_random'))
        : row === 'length' ? t('tournament.length_help')
          : row === 'challenge' ? t(`tournament.challenge_help.${this.setup.challenge ?? DEFAULT_CHALLENGE}`)
            : t('tournament.start_help'));
    this.drawOptFocus();
  }

  private drawOptFocus(): void {
    const g = this.optGfx.clear();
    OPT_ROWS.forEach((row, i) => {
      const f = this.zone === 'opt' && i === this.opt;
      const y = 8 + i * OPT_PITCH;
      const w = row === 'start' ? 876 : 420;
      drawPanel(g, 12, y, w, OPT_H - 2, { cut: 5, fill: row === 'start' && f ? PAL.focusDark : PAL.ink, border: f ? PAL.focus : PAL.panelBorder });
      const tint = f ? (row === 'start' ? PAL.ink : PAL.focus) : PAL.white;
      this.optText![row].value.setTint(tint);
      this.optText![row].arrows.forEach((a) => a.setVisible(f));
    });
    // Start row spans the panel: centre its label
    this.optText!.start.value.setX(this.optPanelCentre());
  }

  private optPanelCentre(): number {
    return 12 + 876 / 2;
  }

  override update(): void {
    this.focusGfx?.setAlpha(pulse(this, 1.2, 0.55));
    if (this.leaving || !this.canAct()) return;
    const m = input.menu('any');
    if (m.start) {
      this.begin();
      return;
    }
    if (m.back) {
      this.leaving = true;
      audio.sfx('ui_back');
      flow.back();
      return;
    }
    if (this.zone === 'grid') {
      const dir = m.left ? 'left' : m.right ? 'right' : m.up ? 'up' : m.down ? 'down' : null;
      if (dir === 'down' && this.index >= COLS) {
        this.zone = 'opt';
        this.opt = 0;
        audio.sfx('ui_move');
        this.refresh();
      } else if (dir) {
        const next = gridMove(this.index, dir, COLS, this.cards.length);
        if (next !== this.index) {
          this.index = next;
          audio.sfx('ui_move');
          this.refresh();
        }
      }
      if (m.confirm) {
        this.toggle(this.cards[this.index].id);
        this.refresh();
        if (!settings.get('reducedMotion')) this.tweens.add({ targets: this.cards[this.index].c, y: this.cards[this.index].c.y - 3, duration: 60, yoyo: true });
      }
      return;
    }
    // option rows
    if (m.up) {
      if (this.opt === 0) {
        this.zone = 'grid';
        this.index = COLS + Math.min(COLS - 1, this.index % COLS);
      } else this.opt--;
      audio.sfx('ui_move');
      this.refresh();
    } else if (m.down) {
      this.opt = wrapIndex(this.opt + 1, OPT_ROWS.length);
      audio.sfx('ui_move');
      this.refresh();
    } else if (m.left || m.right) this.change(OPT_ROWS[this.opt], m.left ? -1 : 1);
    else if (m.confirm) {
      if (OPT_ROWS[this.opt] === 'start') this.begin();
      else this.change(OPT_ROWS[this.opt], 1);
    }
  }
}
