/**
 * Game Select: six cards (3x2) with an illustrated preview (or a code-drawn emblem), a detail
 * panel (title, tagline, players, versus/co-op badge, rules, controls) and a description strip.
 * A / Start -> flow.chooseGame(id). B -> back to the main menu.
 */
import type * as Phaser from 'phaser';
import type { GameId, MinigameDef } from '@/core/contracts';
import { audio } from '@/core/audio';
import { allGameDefs } from '@/core/game/catalog';
import { t } from '@/core/i18n';
import { input } from '@/core/input';
import { flow } from '@/core/session';
import { settings } from '@/core/settings';
import {
  PAL,
  Panel,
  arrowTexture,
  drawPanel,
  familyFor,
  fitText,
  strokeCutRect,
  ui,
  type GlyphFamily,
} from '@/core/ui';
import { hasTexture } from './menu/assets';
import { EMBLEM_H, EMBLEM_W, GAME_ACCENT, emblemKey } from './menu/emblems';
import { gridMove, playersRange } from './menu/logic';
import { MenuScene } from './menu/MenuScene';
import { glyphRow, header, pulse } from './menu/widgets';
import { SceneKeys } from './sceneKeys';

const COLS = 3;
const CARD_W = 210;
const LABEL_H = 39;
const CARD_H = EMBLEM_H + LABEL_H + 6;
const GRID_X = 36;
const GRID_Y = 106;
const GAP_X = 8;
const GAP_Y = 10;
const PANEL_X = 690;
const PANEL_W = 250;
const PANEL_Y = 96;
const PANEL_H = 382;

interface Card {
  def: MinigameDef;
  c: Phaser.GameObjects.Container;
  veil: Phaser.GameObjects.Rectangle;
  x: number;
  y: number;
}

export class GameSelectScene extends MenuScene {
  private cards: Card[] = [];
  private index = 0;
  private focusGfx!: Phaser.GameObjects.Graphics;
  private marker!: Phaser.GameObjects.Image;
  private detail: Phaser.GameObjects.Container | null = null;
  private note!: Phaser.GameObjects.BitmapText;
  private family: GlyphFamily | null = null;
  private leaving = false;

  constructor() {
    super({ key: SceneKeys.GameSelect });
  }

  create(): void {
    this.cards = [];
    this.detail = null;
    this.family = null;
    this.leaving = false;
    this.setupMenu({
      music: 'menu',
      backdrop: { dim: 0.15 },
      hints: [
        { button: 'a', label: t('hint.select') },
        { button: 'b', label: t('hint.back') },
      ],
    });
    header(this, t('gameselect.title'));

    const defs = allGameDefs();
    defs.forEach((def, i) => {
      const x = GRID_X + (i % COLS) * (CARD_W + GAP_X);
      const y = GRID_Y + Math.floor(i / COLS) * (CARD_H + GAP_Y);
      this.cards.push(this.makeCard(def, x, y));
    });
    const start = defs.findIndex((d) => d.id === flow.gameId);
    this.index = start >= 0 ? start : 0;

    this.focusGfx = this.add.graphics().setDepth(25);
    this.marker = this.add.image(0, 0, arrowTexture(this, 'right')).setOrigin(0, 0).setScale(2).setDepth(26);

    this.note = ui.text(this, 480, 60, '', 'body', { align: 'center', outline: true }).setDepth(21);

    new Panel(this, PANEL_X, PANEL_Y, PANEL_W, PANEL_H, { cut: 8, alpha: 0.94 }).setDepth(20);
    this.refresh();
  }

  private makeCard(def: MinigameDef, x: number, y: number): Card {
    const c = this.add.container(x, y).setDepth(22);
    const bg = this.make.graphics({}, false);
    drawPanel(bg, 0, 0, CARD_W, CARD_H, { cut: 6, fill: PAL.ink });
    c.add(bg);
    // Keep a 240x135 preview at half resolution, trimming the edges inside the grid.
    const shipped = hasTexture(this, def.previewKey);
    const scale = shipped ? 0.5 : 1;
    const inset = (EMBLEM_W - CARD_W + 6) / 2;
    const img = this.make.image({ x: 3 - inset, y: 3, key: shipped ? def.previewKey : emblemKey(this, def.id) }, false)
      .setOrigin(0).setScale(scale).setCrop(inset / scale, 0, (CARD_W - 6) / scale, EMBLEM_H / scale);
    c.add(img);
    const bar = this.make.graphics({}, false);
    const accent = GAME_ACCENT[def.id] ?? PAL.focus;
    bar.fillStyle(PAL.panel, 1).fillRect(3, 3 + EMBLEM_H, CARD_W - 6, LABEL_H);
    bar.fillStyle(accent, 1).fillRect(3, 3 + EMBLEM_H, CARD_W - 6, 2);
    c.add(bar);
    const label = ui.text(this, CARD_W / 2, 3 + EMBLEM_H + 9, def.title.toUpperCase(), 'title', { align: 'center' });
    fitText(label, CARD_W - 12);
    c.add(label);
    const veil = this.add.rectangle(3, 3, CARD_W - 6, EMBLEM_H + LABEL_H, PAL.ink, 0.16).setOrigin(0, 0);
    c.add(veil);
    return { def, c, veil, x, y };
  }

  private refresh(): void {
    this.cards.forEach((card, i) => {
      const f = i === this.index;
      card.veil.setVisible(!f);
      card.c.y = card.y - (f ? 4 : 0);
      card.c.setDepth(f ? 24 : 22);
    });
    const card = this.cards[this.index];
    this.focusGfx.clear();
    strokeCutRect(this.focusGfx, card.x - 3, card.c.y - 3, CARD_W + 6, CARD_H + 6, 8, PAL.focus, 3);
    this.marker.setPosition(card.x - 13, card.c.y + Math.floor(CARD_H / 2) - 9);
    const notes: string[] = [];
    if (card.def.minPlayers >= 2 && card.def.supportsBots) notes.push(t('lobby.versus'));
    if (card.def.maxPlayers < 4) notes.push(t('gameselect.heats_note', { max: card.def.maxPlayers }));
    this.note.setText(notes.join('\n'));
    this.buildDetail(card.def);
  }

  private buildDetail(def: MinigameDef): void {
    this.detail?.destroy(true);
    this.family = familyFor(input.lastActiveDevice());
    const c = this.add.container(PANEL_X, PANEL_Y).setDepth(21);
    this.detail = c;
    const inner = PANEL_W - 24;
    const cx = PANEL_W / 2;
    let y = 10;
    const title = ui.text(this, cx, y, def.title.toUpperCase(), 'title', { align: 'center', color: PAL.focus });
    fitText(title, inner);
    c.add(title);
    y += 26;
    const tag = ui.text(this, cx, y, def.tagline, 'body', { align: 'center', maxWidth: inner });
    c.add(tag);
    y += Math.max(16, Math.ceil(tag.height)) + 8;

    // badges: players and kind
    const players = playersRange(def.minPlayers, def.maxPlayers);
    const kind = def.kind === 'co-op' ? t('gameselect.coop') : def.kind === 'versus/co-op' ? t('gameselect.versus_coop') : t('gameselect.versus');
    const pLabel = ui.text(this, 0, 0, `${players}P`, 'body');
    const kLabel = ui.text(this, 0, 0, kind.toUpperCase(), 'body');
    const bw1 = Math.ceil(pLabel.width) + 26;
    const bw2 = Math.ceil(kLabel.width) + 16;
    const total = bw1 + 6 + bw2;
    let bx = Math.round((PANEL_W - total) / 2);
    const badges = this.make.graphics({}, false);
    for (const w of [bw1, bw2]) {
      drawPanel(badges, bx, y, w, 24, { cut: 4, fill: PAL.ink, border: PAL.panelLight });
      bx += w + 6;
    }
    c.add(badges);
    bx = Math.round((PANEL_W - total) / 2);
    const people = this.make.graphics({}, false);
    // two tiny heads = "players"
    for (const ox of [0, 5]) {
      people.fillStyle(PAL.white, 1).fillRect(bx + 7 + ox, y + 7, 3, 3);
      people.fillRect(bx + 6 + ox, y + 11, 5, 5);
    }
    c.add(people);
    pLabel.setPosition(bx + 20, y + 4);
    kLabel.setPosition(bx + bw1 + 6 + 8, y + 4);
    kLabel.setTint(def.kind === 'versus' ? 0xf68181 : 0x91db69);
    c.add([pLabel, kLabel]);
    y += 34;

    c.add(this.divider(y));
    y += 8;
    c.add(ui.text(this, 12, y, t('gameselect.how_to_play'), 'body', { color: PAL.textMuted }));
    y += 18;
    for (const rule of def.rules.slice(0, 3)) {
      const dot = this.make.graphics({}, false);
      dot.fillStyle(GAME_ACCENT[def.id] ?? PAL.focus, 1).fillRect(12, y + 6, 4, 4);
      const tx = ui.text(this, 22, y, rule, 'body', { maxWidth: inner - 10 });
      c.add([dot, tx]);
      y += Math.max(16, Math.ceil(tx.height)) + 4;

    }
    y += 4;
    c.add(this.divider(y));
    y += 8;
    c.add(ui.text(this, 12, y, t('ui.controls'), 'body', { color: PAL.textMuted }));
    y += 20;
    for (const h of def.controls) {
      const row = glyphRow(this, 12, y, [h], this.family);
      c.add(row);
      y += 21;
    }
  }

  private divider(y: number): Phaser.GameObjects.Graphics {
    const g = this.make.graphics({}, false);
    g.fillStyle(PAL.panelBorder, 1).fillRect(10, y, PANEL_W - 20, 2);
    return g;
  }

  override update(): void {
    this.focusGfx.setAlpha(pulse(this, 1.2, 0.55));
    if (familyFor(input.lastActiveDevice()) !== this.family) this.buildDetail(this.cards[this.index].def);
    if (this.leaving || !this.canAct()) return;
    const m = input.menu('any');
    const dir = m.left ? 'left' : m.right ? 'right' : m.up ? 'up' : m.down ? 'down' : null;
    if (dir) {
      const next = gridMove(this.index, dir, COLS, this.cards.length);
      if (next !== this.index) {
        this.index = next;
        audio.sfx('ui_move');
        this.refresh();
      }
    }
    if (m.confirm || m.start) {
      const id: GameId = this.cards[this.index].def.id;
      this.leaving = true;
      audio.sfx('ui_confirm');
      audio.announce(`game_${id}`);
      if (!settings.get('reducedMotion')) {
        const c = this.cards[this.index].c;
        this.tweens.add({ targets: c, y: c.y - 4, duration: 60, yoyo: true });
      }
      flow.chooseGame(id);
    } else if (m.back) {
      this.leaving = true;
      audio.sfx('ui_back');
      flow.back();
    }
  }
}
