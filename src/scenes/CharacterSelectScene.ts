/**
 * Character Select, fighting-game style: a 6-column grid of heads (23 heroes, the last cell stays empty), one cursor per human seat moving at
 * the same time (each seat reads only its own device), four player panels with a 160x160 bust,
 * name, title, an animated sprite and a READY stamp. A locks in, B unlocks (or goes back when
 * nobody is locked). Duplicate picks get the next palette from `session.setCharacter`.
 * CPU heroes: the first human changes them with L / R (X picks which CPU, Y randomises it).
 * Action Arena also shows the inspected hero's five moves. When every human is locked: PRESS START
 * or a 3 s countdown -> flow.charactersDone().
 */
import type * as Phaser from 'phaser';
import {
  MAX_PLAYERS,
  PLAYER_COLORS,
  PLAYER_COLORS_DARK,
  PLAYER_LABELS,
  type ControlHint,
  type PlayerSlot,
} from '@/core/contracts';
import { audio } from '@/core/audio';
import { Fx } from '@/core/fx';
import { fastMs } from '@/core/game/flags';
import { t } from '@/core/i18n';
import { input } from '@/core/input';
import { flow, session } from '@/core/session';
import { settings } from '@/core/settings';
import { PAL, PlayerTag, drawPanel, fitText, strokeCutRect, ui } from '@/core/ui';
import { setPortraitCrop } from '@/core/characters';
import { CHARACTERS, getCharacter } from '@/data/characters';
import { ARENA_MOVE_SLOTS, arenaMoves } from './menu/arenaMoves';
import { cursorCorner, gridMove, predictVariant, randomOther, wrapIndex } from './menu/logic';
import { MenuScene } from './menu/MenuScene';
import { HeroFigure, header, portraitKey, pulse } from './menu/widgets';
import { SceneKeys } from './sceneKeys';

/** 6 columns x 4 rows hold the 23 heroes (one spare cell). Tiles are tall so the face and shoulders still show. */
const COLS = 6;
const ROWS = Math.ceil(CHARACTERS.length / COLS);
const TILE_W = 64;
const TILE_H = 78;
const PITCH_X = 68;
const PITCH_Y = 82;
const GRID_X = 278;
const GRID_Y = 94;
const PANEL_W = 250;
const PANEL_H = 196;
const PANEL_POS: [number, number][] = [[16, 88], [694, 88], [16, 288], [694, 288]];
const ART_H = PANEL_H - 46;
const BAR_X = 275;
const BAR_Y = 424;
const BAR_W = 410;
const BAR_H = 60;
const COUNTDOWN_MS = 3000;
/** Where the face sits in a 160x160 bust: the tile shows a 60x74 crop of it at 1x. */
const FACE_X = 50;
const FACE_Y = 14;

interface PanelView {
  c: Phaser.GameObjects.Container;
  portrait: Phaser.GameObjects.Image;
  flash: Phaser.GameObjects.Rectangle;
  hero: HeroFigure;
  name: Phaser.GameObjects.BitmapText;
  title: Phaser.GameObjects.BitmapText;
  note: Phaser.GameObjects.BitmapText;
  ready: Phaser.GameObjects.Container;
  shown: string;
  variant: number;
}

interface CursorView {
  frame: Phaser.GameObjects.Graphics;
  tag: PlayerTag;
}

export class CharacterSelectScene extends MenuScene {
  private fx!: Fx;
  private cursor = new Map<number, number>();
  private locked = new Set<number>();
  private panels: (PanelView | null)[] = [];
  private cursors = new Map<number, CursorView>();
  private tiles: Phaser.GameObjects.Graphics | null = null;
  private status!: Phaser.GameObjects.BitmapText;
  private bar!: Phaser.GameObjects.Container;
  private inspected = 0;
  private cpuTarget = 0;
  private countdownAt = 0;
  private lastCount = -1;
  private leaving = false;
  private arena = false;
  private hintKey = '';

  constructor() {
    super({ key: SceneKeys.CharacterSelect });
  }

  create(): void {
    this.cursor = new Map();
    this.locked = new Set();
    this.panels = [];
    this.cursors = new Map();
    this.countdownAt = 0;
    this.lastCount = -1;
    this.leaving = false;
    this.hintKey = '';
    this.cpuTarget = 0;
    this.arena = flow.gameId === 'action-arena';
    this.setupMenu({ music: 'lobby', backdrop: { dim: 0.25 } });
    this.fx = new Fx(this);
    header(this, t('charselect.title'));
    this.status = ui.text(this, 480, 62, '', 'title', { align: 'center', outline: true }).setDepth(40);

    for (const s of session.seats) {
      const i = CHARACTERS.findIndex((c) => c.id === s.characterId);
      this.cursor.set(s.index, i >= 0 ? i : 0);
    }
    this.inspected = session.humans()[0]?.index ?? 0;
    audio.preloadVoices(session.seats.map((s) => s.characterId));

    this.buildGrid();
    for (let i = 0; i < MAX_PLAYERS; i++) this.panels.push(this.buildPanel(i));
    for (const s of session.humans()) {
      const frame = this.add.graphics().setDepth(31 + s.index);
      const tag = new PlayerTag(this, s.index, { pointer: false, depth: 36 + s.index });
      this.cursors.set(s.index, { frame, tag });
    }
    this.bar = this.add.container(BAR_X, BAR_Y).setDepth(30);
    this.refreshAll();
  }

  // ---- building --------------------------------------------------------------

  private tileXY(i: number): [number, number] {
    return [GRID_X + (i % COLS) * PITCH_X, GRID_Y + Math.floor(i / COLS) * PITCH_Y];
  }

  private buildGrid(): void {
    const g = this.add.graphics().setDepth(20);
    drawPanel(g, GRID_X - 8, GRID_Y - 8, COLS * PITCH_X + 12, ROWS * PITCH_Y + 12, { cut: 8, alpha: 0.94 });
    CHARACTERS.forEach((c, i) => {
      const [x, y] = this.tileXY(i);
      g.fillStyle(PAL.ink, 1).fillRect(x, y, TILE_W, TILE_H);
      g.fillStyle(PLAYER_COLORS_DARK[i % 4], 1).fillRect(x + 2, y + 2, TILE_W - 4, TILE_H - 4);
      g.fillStyle(c.accent, 0.45).fillRect(x + 2, y + 2, TILE_W - 4, TILE_H - 4);
      g.fillStyle(0xffffff, 0.15).fillRect(x + 2, y + 2, TILE_W - 4, 2);
      const img = this.add.image(x + 2 - FACE_X, y + 2 - FACE_Y, portraitKey(this, c.id)).setOrigin(0, 0).setDepth(21);
      setPortraitCrop(img, FACE_X, FACE_Y, TILE_W - 4, TILE_H - 4);
    });
    // spare cells of the last row: a dim empty slot, never selectable (gridMove skips them)
    for (let i = CHARACTERS.length; i < COLS * ROWS; i++) {
      const [x, y] = this.tileXY(i);
      g.fillStyle(PAL.ink, 1).fillRect(x, y, TILE_W, TILE_H);
      g.fillStyle(0x251d29, 1).fillRect(x + 2, y + 2, TILE_W - 4, TILE_H - 4);
    }
    this.tiles = this.add.graphics().setDepth(30);
  }

  private buildPanel(i: number): PanelView | null {
    const [px, py] = PANEL_POS[i];
    const slot = session.slot(i);
    const c = this.add.container(px, py).setDepth(22);
    const g = this.make.graphics({}, false);
    if (!slot) {
      drawPanel(g, 0, 0, PANEL_W, PANEL_H, { cut: 10, fill: 0x251d29, alpha: 0.9 });
      c.add(g);
      const tag = new PlayerTag(this, i, { pointer: false });
      tag.setPosition(10, 10).setAlpha(0.5);
      c.add(tag);
      c.add(ui.text(this, PANEL_W / 2, PANEL_H / 2 - 8, t('charselect.empty'), 'title', { align: 'center', color: PAL.disabled }));
      return null;
    }
    const right = i % 2 === 1;
    drawPanel(g, 0, 0, PANEL_W, PANEL_H, { cut: 10, border: PLAYER_COLORS[i] });
    // art backdrop: seat colour with diagonal speed bands
    g.fillStyle(PLAYER_COLORS_DARK[i], 1).fillRect(3, 3, PANEL_W - 6, ART_H - 3);
    g.fillStyle(PLAYER_COLORS[i], 0.25);
    for (let r = 0; r < ART_H - 4; r += 2) {
      for (let x = 3 + (r / 2) % 34; x < PANEL_W - 3; x += 34) {
        g.fillRect(x, 3 + r, Math.min(12, PANEL_W - 3 - x), 2);
      }
    }
    g.fillStyle(PAL.ink, 1).fillRect(3, ART_H, PANEL_W - 6, 1);
    g.fillStyle(PAL.panel, 1).fillRect(3, ART_H + 1, PANEL_W - 6, PANEL_H - ART_H - 4);
    c.add(g);
    const portrait = this.make.image({ x: right ? PANEL_W - 168 : 8, y: ART_H - 160 + 6, key: portraitKey(this, slot.characterId) }, false).setOrigin(0, 0);
    portrait.setFlipX(right);
    setPortraitCrop(portrait, 0, 7, 160, 147);
    c.add(portrait);
    const flash = this.add.rectangle(3, 3, PANEL_W - 6, ART_H - 3, PAL.white, 0.6);
    flash.setOrigin(0, 0).setVisible(false);
    c.add(flash);
    const tag = new PlayerTag(this, i, { pointer: false });
    tag.setPosition(right ? PANEL_W - 10 - tag.tagWidth : 10, 10);
    c.add(tag);
    const name = ui.text(this, PANEL_W / 2, ART_H + 4, '', 'title', { align: 'center' });
    const title = ui.text(this, PANEL_W / 2, ART_H + 26, '', 'body', { align: 'center', color: PAL.textMuted });
    const note = ui.text(this, right ? 10 : PANEL_W - 10, 12, '', 'body', { align: right ? 'left' : 'right', outline: true });
    c.add([name, title, note]);
    const ready = this.add.container(0, 0);
    c.add(ready);
    const heroX = px + (right ? 44 : PANEL_W - 44);
    const hero = new HeroFigure(this, heroX, py + ART_H - 6, slot.characterId, slot.variant, { depth: 24, facing: right ? -1 : 1 });
    return { c, portrait, flash, hero, name, title, note, ready, shown: '', variant: -1 };
  }

  // ---- state helpers ---------------------------------------------------------

  private firstHuman(): PlayerSlot | undefined {
    return this.connectedHumans()[0];
  }

  private connectedHumans(): PlayerSlot[] {
    return session.humans().filter((s) => s.connected);
  }

  private allLocked(): boolean {
    const hs = session.humans();
    return hs.length > 0 && hs.every((s) => s.connected && this.locked.has(s.index));
  }

  private shownHero(slot: PlayerSlot): { id: string; variant: number } {
    if (slot.isBot || this.locked.has(slot.index)) return { id: slot.characterId, variant: slot.variant };
    const id = CHARACTERS[this.cursor.get(slot.index) ?? 0].id;
    return { id, variant: predictVariant(session.seats, slot.index, id) };
  }

  // ---- update ----------------------------------------------------------------

  override update(time: number): void {
    const alpha = pulse(this, 1.2, 0.68);
    for (const [index, view] of this.cursors) view.frame.setAlpha(this.locked.has(index) ? 1 : alpha);
    this.updateHints();
    if (this.leaving) return;
    this.updateCountdown(time);
    if (this.leaving || !this.canAct()) return;
    if (session.seats.some(s => !s.connected) && input.menu('any').back) {
      audio.sfx('ui_back');
      this.leaving = true;
      flow.back();
      return;
    }
    let changed = false;
    const first = this.firstHuman();
    for (const slot of session.humans()) {
      if (!slot.deviceId || !slot.connected) continue;
      const m = input.menu(slot.deviceId);
      const i = slot.index;
      const isLocked = this.locked.has(i);
      if (!isLocked) {
        const dir = m.left ? 'left' : m.right ? 'right' : m.up ? 'up' : m.down ? 'down' : null;
        if (dir) {
          this.cursor.set(i, gridMove(this.cursor.get(i) ?? 0, dir, COLS, CHARACTERS.length));
          this.inspected = i;
          audio.sfx('ui_move');
          changed = true;
        }
        if (m.y && !(slot === first && session.bots().length > 0)) {
          this.cursor.set(i, randomOther(CHARACTERS.length, this.cursor.get(i) ?? 0, Math.random()));
          this.inspected = i;
          audio.sfx('ui_move');
          changed = true;
        }
        if (m.confirm) {
          this.lock(slot);
          changed = true;
          continue;
        }
        if (m.back) {
          if (this.locked.size === 0) {
            this.leaving = true;
            audio.sfx('ui_back');
            flow.back();
            return;
          }
          audio.sfx('ui_error');
        }
      } else if (m.back) {
        this.locked.delete(i);
        this.countdownAt = 0;
        audio.sfx('ui_back');
        changed = true;
      }
      if (slot === first && session.bots().length > 0) changed = this.cpuControls(m) || changed;
      if (m.start) {
        if (this.allLocked()) {
          this.finish();
          return;
        }
        audio.sfx('ui_error');
      }
    }
    if (changed) this.refreshAll();
  }

  /** L / R: change the targeted CPU's hero. X: next CPU. Y: random hero for it. */
  private cpuControls(m: ReturnType<typeof input.menu>): boolean {
    const bots = session.bots();
    this.cpuTarget = wrapIndex(this.cpuTarget, bots.length);
    let bot = bots[this.cpuTarget];
    let changed = false;
    if (m.x && bots.length > 1) {
      this.cpuTarget = wrapIndex(this.cpuTarget + 1, bots.length);
      bot = bots[this.cpuTarget];
      audio.sfx('ui_move');
      changed = true;
    }
    if (m.l || m.r) {
      session.cycleCharacter(bot.index, m.r ? 1 : -1);
      audio.sfx('ui_move');
      changed = true;
    }
    if (m.y) {
      const cur = CHARACTERS.findIndex((c) => c.id === bot.characterId);
      session.setCharacter(bot.index, CHARACTERS[randomOther(CHARACTERS.length, cur, Math.random())].id);
      audio.sfx('ui_move');
      changed = true;
    }
    if (changed) this.inspected = bot.index;
    return changed;
  }

  private lock(slot: PlayerSlot): void {
    const id = CHARACTERS[this.cursor.get(slot.index) ?? 0].id;
    session.setCharacter(slot.index, id);
    this.locked.add(slot.index);
    this.inspected = slot.index;
    audio.sfx('ready');
    audio.voice(id, 'select', { playerIndex: slot.index, force: true });
    audio.announce(`name_${id}`, { priority: 1 });
    const p = this.panels[slot.index];
    if (p) {
      if (settings.get('flashes')) {
        p.flash.setVisible(true);
        this.time.delayedCall(34, () => p.flash.setVisible(false));
      }
      this.fx.squash(p.portrait, 1.06, 0.94, 160);
      p.hero.play('victory', true);
    }
    const [tx, ty] = this.tileXY(this.cursor.get(slot.index) ?? 0);
    this.fx.burst(tx + TILE_W / 2, ty + TILE_H / 2, 'sparkle', { tint: PLAYER_COLORS[slot.index] });
    input.rumble(slot.deviceId ?? '', 0.4, 80);
  }

  private updateCountdown(time: number): void {
    if (!this.allLocked()) {
      this.countdownAt = 0;
      this.lastCount = -1;
      return;
    }
    if (this.countdownAt === 0) this.countdownAt = time + fastMs(COUNTDOWN_MS);
    const left = Math.max(0, Math.ceil((this.countdownAt - time) / fastMs(1000)));
    if (left !== this.lastCount) {
      this.lastCount = left;
      if (left > 0) audio.sfx('ui_tick');
      this.refreshStatus();
    }
    if (time >= this.countdownAt && this.canAct()) this.finish();
  }

  private finish(): void {
    if (this.leaving) return;
    this.leaving = true;
    audio.sfx('ui_confirm');
    flow.charactersDone();
  }

  // ---- drawing -------------------------------------------------------------

  private refreshAll(): void {
    for (const s of session.seats) this.refreshPanel(s);
    this.refreshStatus();
    this.refreshBar();
    this.drawTiles();
    this.drawCursors();
  }

  private refreshPanel(slot: PlayerSlot): void {
    const p = this.panels[slot.index];
    if (!p) return;
    const { id, variant } = this.shownHero(slot);
    const def = getCharacter(id);
    const locked = slot.isBot || this.locked.has(slot.index);
    if (p.shown !== id) {
      p.portrait.setTexture(portraitKey(this, id));
      setPortraitCrop(p.portrait, 0, 7, 160, 147);
      p.name.setText(def.name.toUpperCase());
      fitText(p.name, PANEL_W - 12);
      p.title.setText(def.title);
      fitText(p.title, PANEL_W - 12);
      if (!settings.get('reducedMotion') && p.shown !== '') {
        const right = slot.index % 2 === 1;
        const baseX = right ? PANEL_W - 168 : 8;
        this.tweens.killTweensOf(p.portrait);
        p.portrait.x = baseX + (right ? 12 : -12);
        this.tweens.add({ targets: p.portrait, x: baseX, duration: 120, ease: 'Cubic.easeOut', onUpdate: () => p.portrait.setX(Math.round(p.portrait.x)) });
      }
      p.shown = id;
    }
    if (p.variant !== variant || p.hero.characterId !== id) {
      p.hero.setHero(id, variant);
      p.variant = variant;
    }
    if (!locked && p.hero.sprite.anims.currentAnim?.key.endsWith(':victory')) p.hero.play('idle');
    const notes: string[] = [];
    if (slot.isBot && slot === session.bots()[this.cpuTarget]) notes.push(t('charselect.cpu_focus'));
    else if (slot.isBot) notes.push(t('lobby.cpu_label', { level: t(`common.cpu_level.${slot.botLevel}`) }));
    if (variant > 0) notes.push(t('charselect.variant', { n: variant + 1 }));
    p.note.setText(notes.join('  '));
    p.ready.removeAll(true);
    if (locked && !slot.isBot) this.drawReady(p, slot.index);
    if (!slot.connected) {
      const off = ui.text(this, PANEL_W / 2, 60, t('lobby.disconnected'), 'title', { align: 'center', color: PAL.danger, outline: true });
      p.ready.add(off);
    }
  }

  /** READY! on a stepped slant across the shoulder (no rotated sprites, ART_BIBLE 2). */
  private drawReady(p: PanelView, index: number): void {
    const right = index % 2 === 1;
    const g = this.make.graphics({}, false);
    const x0 = right ? 18 : 92;
    const y0 = 92;
    for (let k = 0; k < 7; k++) {
      const x = x0 + k * 20;
      const y = y0 - k * 3;
      g.fillStyle(PAL.ink, 1).fillRect(x, y, 22, 32);
      g.fillStyle(PAL.focusDark, 1).fillRect(x, y + 2, 22, 28);
      g.fillStyle(PAL.focus, 1).fillRect(x, y + 2, 22, 3);
    }
    p.ready.add(g);
    p.ready.add(ui.text(this, x0 + 70, y0 - 7, t('charselect.ready'), 'title', { align: 'center', color: PAL.ink, shadow: false }));
  }

  private refreshStatus(): void {
    let msg: string;
    let color: number = PAL.focus;
    if (session.seats.some(s => !s.connected)) {
      msg = t('charselect.disconnected');
    } else if (this.allLocked()) {
      msg = this.lastCount > 0 ? `${t('charselect.press_start')}  ${t('charselect.starting', { n: this.lastCount })}` : t('charselect.press_start');
    } else {
      const waiting = this.connectedHumans().filter((s) => !this.locked.has(s.index)).map((s) => PLAYER_LABELS[s.index]);
      msg = t('charselect.waiting', { players: waiting.join(', ') });
      color = PAL.textDim;
    }
    if (this.status.text !== msg) this.status.setText(msg);
    this.status.clearTint();
    this.status.setTint(color);
  }

  private refreshBar(): void {
    this.bar.removeAll(true);
    const g = this.make.graphics({}, false);
    drawPanel(g, 0, 0, BAR_W, BAR_H, { cut: 6, alpha: 0.94 });
    this.bar.add(g);
    const slot = session.slot(this.inspected) ?? session.seats[0];
    if (!slot) return;
    const { id } = this.shownHero(slot);
    const tag = new PlayerTag(this, slot.index, { pointer: false });
    tag.setPosition(8, Math.floor((BAR_H - tag.tagHeight) / 2));
    this.bar.add(tag);
    const x0 = 14 + tag.tagWidth;
    const moves = this.arena ? arenaMoves(id) : null;
    if (moves) {
      const colW = Math.floor((BAR_W - x0 - 8) / 2);
      ARENA_MOVE_SLOTS.forEach((m, k) => {
        const col = k < 3 ? 0 : 1;
        const row = k < 3 ? k : k - 3;
        const x = x0 + col * colW;
        const y = 6 + row * 16;
        const key = ui.text(this, x, y, t(`charselect.move.${m}`), 'body', { color: PAL.focus });
        const name = ui.text(this, x + Math.max(30, Math.ceil(key.width) + 6), y, moves[m], 'body');
        fitText(name, colW - Math.max(30, Math.ceil(key.width) + 6) - 4);
        this.bar.add([key, name]);
      });
      this.bar.add(ui.text(this, x0 + colW, 38, t('charselect.moves'), 'body', { color: PAL.textDim }));
      return;
    }
    const def = getCharacter(id);
    const bio = ui.text(this, x0, 6, def.bio, 'body', { maxWidth: BAR_W - x0 - 10, color: PAL.textDim });
    this.bar.add(bio);
  }

  private drawTiles(): void {
    if (!this.tiles) return;
    const g = this.tiles;
    g.clear();
    // locked picks and CPU picks: a solid seat-colour corner on the tile
    for (const s of session.seats) {
      if (!(s.isBot || this.locked.has(s.index))) continue;
      const i = CHARACTERS.findIndex((c) => c.id === s.characterId);
      if (i < 0) continue;
      const [x, y] = this.tileXY(i);
      const { right, bottom } = cursorCorner(s.index);
      g.fillStyle(PAL.ink, 1).fillRect(x + (right ? TILE_W - 14 : 0), y + (bottom ? TILE_H - 14 : 0), 14, 14);
      g.fillStyle(PLAYER_COLORS[s.index], 1).fillRect(x + (right ? TILE_W - 13 : 1), y + (bottom ? TILE_H - 13 : 1), 12, 12);
    }
  }

  private drawCursors(): void {
    const groups = new Map<number, number[]>();
    for (const s of session.humans()) {
      const c = this.cursor.get(s.index) ?? 0;
      const list = groups.get(c) ?? [];
      list.push(s.index);
      groups.set(c, list);
    }

    for (const [index, view] of this.cursors) {
      const slot = session.slot(index);
      if (!slot) {
        view.frame.clear();
        view.tag.setVisible(false);
        continue;
      }
      const tile = this.cursor.get(index) ?? 0;
      const [x, y] = this.tileXY(tile);
      const order = (groups.get(tile) ?? [index]).indexOf(index);
      const inset = order * 3;
      const locked = this.locked.has(index);
      view.frame.clear();
      strokeCutRect(view.frame, x - 3 + inset, y - 3 + inset, TILE_W + 6 - inset * 2, TILE_H + 6 - inset * 2, 4, PAL.ink, 1);
      strokeCutRect(view.frame, x - 2 + inset, y - 2 + inset, TILE_W + 4 - inset * 2, TILE_H + 4 - inset * 2, 4, PLAYER_COLORS[index], locked ? 4 : 3);

      const { right, bottom } = cursorCorner(index);
      const tx = right ? x + TILE_W - view.tag.tagWidth + 4 : x - 4;
      const ty = bottom ? y + TILE_H - view.tag.tagHeight + 9 : y - 9;
      view.tag.setVisible(true).setPos(tx, ty);
    }
  }

  private updateHints(): void {
    const dev = input.lastActiveDevice();
    const slot = dev ? session.slotOfDevice(dev) : undefined;
    const locked = slot ? this.locked.has(slot.index) : false;
    const cpuBoss = !!slot && slot === this.firstHuman() && session.bots().length > 0;
    const key = `${locked}${cpuBoss}${this.allLocked()}`;
    if (key === this.hintKey) return;
    this.hintKey = key;
    const hints: ControlHint[] = locked
      ? [{ button: 'b', label: t('hint.unlock') }]
      : [
          { button: 'move', label: t('hint.move') },
          { button: 'a', label: t('hint.lock') },
          { button: 'b', label: t('hint.back') },
          ...(cpuBoss ? [] : [{ button: 'y' as const, label: t('hint.random') }]),
        ];
    if (cpuBoss) {
      hints.push({ button: 'l', label: '' }, { button: 'r', label: t('hint.cpu_hero') },
        { button: 'y', label: t('hint.cpu_random') });
      if (session.bots().length > 1) hints.push({ button: 'x', label: t('hint.cpu_next') });
    }
    if (this.allLocked()) hints.push({ button: 'start', label: t('hint.start') });
    this.setHints(hints);
  }

  protected override onDeviceChange(): void {
    if (!this.sys.isActive()) return;
    this.refreshAll();
  }
}
