/**
 * Focus menu driven by `input.menu` (ARCHITECTURE 4.7, ART_BIBLE 10).
 * Vertical lists and grids, wrap-around, disabled items, value rows (left/right), a pulsing 2 px
 * focus frame plus an arrow marker, and the ui_move / ui_confirm / ui_back sounds.
 */
import * as Phaser from 'phaser';
import { audio } from '@/core/audio';
import { input } from '@/core/input';
import { settings } from '@/core/settings';
import { FONT_LINE, type FontStyle } from './fonts';
import { arrowTexture } from './glyphs';
import { isTransitioning } from './overlay';
import { PAL } from './palette';
import { fillCutRect, strokeCutRect } from './panel';
import { fitText, text } from './text';

export interface MenuItem {
  id: string;
  label: string;
  disabled?: boolean;
  /** Shown right-aligned with < > arrows; left/right fire `onChange`. */
  value?: string;
  /** One short sentence for a help line (read it in `onFocus`). */
  help?: string;
}

export type MenuButton = 'x' | 'y' | 'start' | 'l' | 'r';

export interface MenuOptions {
  /** 'vertical' (default) or 'grid'. */
  layout?: 'vertical' | 'grid';
  columns?: number;
  /** Item size. Default width 240, height 24 (body) or 30 (title). */
  width?: number;
  itemHeight?: number;
  gap?: number;
  font?: FontStyle;
  /** Which device drives the menu: an id, 'any' (default), or a function read every frame. */
  device?: string | 'any' | (() => string | 'any');
  /** Wrap from last to first. Default true. */
  wrap?: boolean;
  startIndex?: number;
  /** Draw a dark row background behind every item. Default true for vertical lists. */
  rowFill?: boolean;
  /** Play the ui_* sounds. Default true. */
  sounds?: boolean;
  onSelect?(item: MenuItem, index: number): void;
  onBack?(): void;
  onFocus?(item: MenuItem, index: number): void;
  /** Left/right on a value row. */
  onChange?(item: MenuItem, dir: -1 | 1, index: number): void;
  /** X, Y, Start, L or R pressed while the menu has input. */
  onButton?(button: MenuButton, item: MenuItem, index: number): void;
  /** Custom cell content (grid cards). Return objects positioned relative to the cell's top-left. */
  renderItem?(scene: Phaser.Scene, item: MenuItem, w: number, h: number): Phaser.GameObjects.GameObject[];
}

interface Row {
  item: MenuItem;
  x: number;
  y: number;
  bg: Phaser.GameObjects.Graphics | null;
  label: Phaser.GameObjects.BitmapText | null;
  value: Phaser.GameObjects.BitmapText | null;
  custom: Phaser.GameObjects.GameObject[];
}

const PULSE_HZ = 1.2; // well under the 3 Hz flashing limit

export class MenuList extends Phaser.GameObjects.Container {
  private rows: Row[] = [];
  private _index = 0;
  private readonly frameGfx: Phaser.GameObjects.Graphics;
  private readonly marker: Phaser.GameObjects.Image;
  private readonly leftArrow: Phaser.GameObjects.Image;
  private readonly rightArrow: Phaser.GameObjects.Image;
  private readonly opts: Required<Pick<MenuOptions, 'layout' | 'columns' | 'width' | 'itemHeight' | 'gap' | 'font' | 'wrap' | 'rowFill' | 'sounds'>> & MenuOptions;
  private inputEnabled = true;
  private armedFrame: number;

  constructor(scene: Phaser.Scene, x: number, y: number, items: MenuItem[], opts: MenuOptions = {}) {
    super(scene, Math.round(x), Math.round(y));
    const font = opts.font ?? 'body';
    const layout = opts.layout ?? 'vertical';
    this.opts = {
      ...opts,
      layout,
      columns: layout === 'grid' ? Math.max(1, opts.columns ?? 3) : 1,
      width: opts.width ?? 240,
      itemHeight: opts.itemHeight ?? (font === 'title' ? 32 : FONT_LINE[font] + 8),
      gap: opts.gap ?? (layout === 'grid' ? 8 : 2),
      font,
      wrap: opts.wrap ?? true,
      rowFill: opts.rowFill ?? layout === 'vertical',
      sounds: opts.sounds ?? true,
    };
    this.frameGfx = scene.make.graphics({}, false);
    this.marker = scene.make.image({ x: 0, y: 0, key: arrowTexture(scene, 'right') }, false).setOrigin(0, 0);
    this.leftArrow = scene.make.image({ x: 0, y: 0, key: arrowTexture(scene, 'left') }, false).setOrigin(0, 0);
    this.rightArrow = scene.make.image({ x: 0, y: 0, key: arrowTexture(scene, 'right') }, false).setOrigin(0, 0);
    this.setItems(items, opts.startIndex ?? 0);
    this.armedFrame = scene.game.loop.frame;
    scene.add.existing(this);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.tick, this);
    this.once(Phaser.GameObjects.Events.DESTROY, () => {
      scene.events.off(Phaser.Scenes.Events.UPDATE, this.tick, this);
    });
  }

  get index(): number {
    return this._index;
  }

  get items(): MenuItem[] {
    return this.rows.map((r) => r.item);
  }

  get focused(): MenuItem | undefined {
    return this.rows[this._index]?.item;
  }

  /** Size of the whole menu in px. */
  get menuWidth(): number {
    const cols = Math.min(this.opts.columns, Math.max(1, this.rows.length));
    return cols * this.opts.width + (cols - 1) * this.opts.gap;
  }

  get menuHeight(): number {
    const lines = Math.ceil(this.rows.length / this.opts.columns);
    return lines * this.opts.itemHeight + Math.max(0, lines - 1) * this.opts.gap;
  }

  /** Replace every item and rebuild. */
  setItems(items: MenuItem[], focusIndex = this._index): this {
    // keep the focus decorations; destroy only the old rows
    this.remove([this.frameGfx, this.marker, this.leftArrow, this.rightArrow], false);
    this.removeAll(true);
    this.rows = [];
    const { width: w, itemHeight: h, gap, columns } = this.opts;
    items.forEach((item, i) => {
      const col = i % columns;
      const line = Math.floor(i / columns);
      const x = col * (w + gap);
      const y = line * (h + gap);
      const row: Row = { item: { ...item }, x, y, bg: null, label: null, value: null, custom: [] };
      if (this.opts.rowFill) {
        row.bg = this.scene.make.graphics({}, false);
        fillCutRect(row.bg, x, y, w, h, 3, PAL.ink, 0.55);
        this.add(row.bg);
      }
      if (this.opts.renderItem) {
        row.custom = this.opts.renderItem(this.scene, row.item, w, h);
        for (const o of row.custom) {
          const t = o as unknown as { x: number; y: number };
          t.x += x;
          t.y += y;
          this.add(o);
        }
      } else {
        const lh = FONT_LINE[this.opts.font];
        const ty = y + Math.floor((h - lh) / 2);
        row.label = text(this.scene, x + 14, ty, item.label, this.opts.font);
        this.add(row.label);
        let valueW = 0;
        if (item.value !== undefined) {
          row.value = text(this.scene, x + w - 16, ty, item.value, this.opts.font, { align: 'right' });
          this.add(row.value);
          valueW = Math.ceil(row.value.width) + 22;
        }
        fitText(row.label, w - 14 - 6 - valueW);
      }
      this.rows.push(row);
    });
    this.add([this.frameGfx, this.marker, this.leftArrow, this.rightArrow]);
    this._index = this.clampToEnabled(Math.max(0, Math.min(focusIndex, items.length - 1)));
    this.refreshStyles();
    return this;
  }

  setValue(id: string, value: string): this {
    const row = this.rows.find((r) => r.item.id === id);
    if (row) {
      row.item.value = value;
      row.value?.setText(value);
    }
    return this;
  }

  setLabel(id: string, label: string): this {
    const row = this.rows.find((r) => r.item.id === id);
    if (row) {
      row.item.label = label;
      row.label?.setText(label);
    }
    return this;
  }

  setDisabled(id: string, disabled: boolean): this {
    const row = this.rows.find((r) => r.item.id === id);
    if (row) {
      row.item.disabled = disabled;
      this.refreshStyles();
    }
    return this;
  }

  focus(index: number, silent = true): this {
    if (index < 0 || index >= this.rows.length) return this;
    const changed = index !== this._index;
    this._index = index;
    this.refreshStyles();
    if (changed && !silent) this.opts.onFocus?.(this.rows[index].item, index);
    return this;
  }

  focusId(id: string): this {
    const i = this.rows.findIndex((r) => r.item.id === id);
    return i >= 0 ? this.focus(i) : this;
  }

  /** Stop or resume reading input (e.g. while a sub-menu is open). The frame stays visible. */
  setInputEnabled(on: boolean): this {
    if (on && !this.inputEnabled) this.armedFrame = this.scene.game.loop.frame;
    this.inputEnabled = on;
    return this;
  }

  private deviceId(): string | 'any' {
    const d = this.opts.device;
    return typeof d === 'function' ? d() : d ?? 'any';
  }

  private sfx(id: string): void {
    if (this.opts.sounds) audio.sfx(id);
  }

  private tick(): void {
    if (!this.visible || this.rows.length === 0) return;
    this.animateFocus();
    if (!this.inputEnabled || isTransitioning()) return;
    // Skip the frame the menu was created or re-enabled on: the press that opened it is not ours.
    if (this.scene.game.loop.frame <= this.armedFrame) return;
    const m = input.menu(this.deviceId());
    const grid = this.opts.layout === 'grid';
    const item = this.rows[this._index].item;
    if (m.up) this.move(grid ? -this.opts.columns : -1);
    else if (m.down) this.move(grid ? this.opts.columns : 1);
    else if (m.left) {
      if (grid) this.move(-1);
      else if (item.value !== undefined && !item.disabled) this.change(-1);
    } else if (m.right) {
      if (grid) this.move(1);
      else if (item.value !== undefined && !item.disabled) this.change(1);
    }
    if (m.confirm) {
      const cur = this.rows[this._index].item;
      if (cur.disabled) this.sfx('ui_error');
      else {
        this.sfx('ui_confirm');
        this.opts.onSelect?.(cur, this._index);
      }
    } else if (m.back && this.opts.onBack) {
      this.sfx('ui_back');
      this.opts.onBack();
    }
    if (!this.opts.onButton) return;
    const cur = this.rows[this._index]?.item;
    if (!cur) return;
    if (m.x) this.opts.onButton('x', cur, this._index);
    if (m.y) this.opts.onButton('y', cur, this._index);
    if (m.start) this.opts.onButton('start', cur, this._index);
    if (m.l) this.opts.onButton('l', cur, this._index);
    if (m.r) this.opts.onButton('r', cur, this._index);
  }

  private change(dir: -1 | 1): void {
    this.sfx('ui_move');
    this.opts.onChange?.(this.rows[this._index].item, dir, this._index);
  }

  private move(step: number): void {
    const n = this.rows.length;
    let i = this._index;
    for (let tries = 0; tries < n; tries++) {
      let next = i + step;
      if (next < 0 || next >= n) {
        if (!this.opts.wrap) return;
        if (Math.abs(step) === 1) next = (next + n) % n;
        else {
          // grid column wrap: same column on the other end
          const col = this._index % this.opts.columns;
          const lines = Math.ceil(n / this.opts.columns);
          next = step > 0 ? col : Math.min(n - 1, (lines - 1) * this.opts.columns + col);
          if (next === this._index) return;
        }
      }
      i = next;
      if (!this.rows[i].item.disabled) break;
    }
    if (i === this._index || this.rows[i].item.disabled) return;
    this._index = i;
    this.sfx('ui_move');
    this.refreshStyles();
    this.opts.onFocus?.(this.rows[i].item, i);
  }

  private clampToEnabled(i: number): number {
    if (!this.rows[i]?.item.disabled) return i;
    const j = this.rows.findIndex((r) => !r.item.disabled);
    return j >= 0 ? j : i;
  }

  private refreshStyles(): void {
    this.rows.forEach((r, i) => {
      const focused = i === this._index;
      const color = r.item.disabled ? PAL.disabled : focused ? PAL.focus : PAL.textDim;
      if (r.label) {
        r.label.clearTint();
        r.label.setTint(color);
      }
      if (r.value) {
        r.value.clearTint();
        r.value.setTint(r.item.disabled ? PAL.disabled : focused ? PAL.white : PAL.textDim);
      }
    });
    const row = this.rows[this._index];
    if (!row) return;
    const { width: w, itemHeight: h } = this.opts;
    this.frameGfx.clear();
    strokeCutRect(this.frameGfx, row.x - 2, row.y - 2, w + 4, h + 4, 4, PAL.focus, 2);
    const grid = this.opts.layout === 'grid';
    this.marker.setPosition(grid ? row.x + 3 : row.x - 9, row.y + Math.floor((h - 9) / 2));
    const showArrows = !!row.value && !row.item.disabled;
    this.leftArrow.setVisible(showArrows);
    this.rightArrow.setVisible(showArrows);
    if (row.value && showArrows) {
      const vx = row.x + w - 16 - Math.ceil(row.value.width);
      this.leftArrow.setPosition(vx - 9, row.y + Math.floor((h - 9) / 2));
      this.rightArrow.setPosition(row.x + w - 12, row.y + Math.floor((h - 9) / 2));
    }
  }

  private animateFocus(): void {
    const still = settings.get('reducedMotion');
    const t = this.scene.game.loop.time / 1000;
    const s = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * PULSE_HZ);
    this.frameGfx.setAlpha(still ? 1 : 0.55 + 0.45 * s);
    if (this.opts.layout === 'vertical') {
      const row = this.rows[this._index];
      const bob = still ? 0 : s > 0.5 ? 1 : 0;
      this.marker.x = row.x - 9 + bob;
    }
  }
}

export function menu(scene: Phaser.Scene, x: number, y: number, items: MenuItem[], opts?: MenuOptions): MenuList {
  return new MenuList(scene, x, y, items, opts);
}
