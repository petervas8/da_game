import * as Phaser from 'phaser';
import { PAL } from './palette';

export interface PanelOptions {
  /** Inner fill. Default 2e222f. */
  fill?: number;
  /** 2 px inner border. Default 3e3546. */
  border?: number;
  /** 45-degree corner cut in px. Default 6. */
  cut?: number;
  /** 1 px outer outline. Default ink. */
  outline?: number;
  /** Fill alpha (border and outline stay opaque). Default 1. */
  alpha?: number;
}

/**
 * Fill a rectangle with 45-degree cut corners using whole-pixel rows only (no polygons, so no
 * anti-aliased edges whatever the renderer).
 */
export function fillCutRect(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  cut: number,
  color: number,
  alpha = 1,
): void {
  if (w <= 0 || h <= 0) return;
  const c = Math.max(0, Math.min(cut, Math.floor(w / 2), Math.floor(h / 2)));
  g.fillStyle(color, alpha);
  for (let r = 0; r < c; r++) {
    const inset = c - r;
    g.fillRect(x + inset, y + r, w - inset * 2, 1);
    g.fillRect(x + inset, y + h - 1 - r, w - inset * 2, 1);
  }
  g.fillRect(x, y + c, w, h - c * 2);
}

/**
 * The game's panel (ART_BIBLE 10): ink outline, 2 px border, fill, cut corners. Drawn as stacked
 * cut rectangles. When the fill is translucent, the border ring is drawn as a frame so the fill
 * does not double up under it.
 */
export function drawPanel(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: PanelOptions = {},
): void {
  const cut = opts.cut ?? 6;
  const fill = opts.fill ?? PAL.panel;
  const border = opts.border ?? PAL.panelBorder;
  const outline = opts.outline ?? PAL.ink;
  const alpha = opts.alpha ?? 1;
  x = Math.round(x);
  y = Math.round(y);
  w = Math.round(w);
  h = Math.round(h);
  if (alpha >= 1) {
    fillCutRect(g, x, y, w, h, cut, outline);
    fillCutRect(g, x + 1, y + 1, w - 2, h - 2, Math.max(0, cut - 1), border);
    fillCutRect(g, x + 3, y + 3, w - 6, h - 6, Math.max(0, cut - 2), fill);
    return;
  }
  // Translucent: fill first (inset), then opaque rings as thin frames.
  fillCutRect(g, x + 3, y + 3, w - 6, h - 6, Math.max(0, cut - 2), fill, alpha);
  strokeCutRect(g, x, y, w, h, cut, outline, 1);
  strokeCutRect(g, x + 1, y + 1, w - 2, h - 2, Math.max(0, cut - 1), border, 2);
}

/** Outline of a cut rectangle, `t` px thick, inside the given box. */
export function strokeCutRect(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  cut: number,
  color: number,
  t = 1,
  alpha = 1,
): void {
  const c = Math.max(0, Math.min(cut, Math.floor(w / 2), Math.floor(h / 2)));
  g.fillStyle(color, alpha);
  // straight edges
  g.fillRect(x + c, y, w - c * 2, t);
  g.fillRect(x + c, y + h - t, w - c * 2, t);
  g.fillRect(x, y + c, t, h - c * 2);
  g.fillRect(x + w - t, y + c, t, h - c * 2);
  // diagonal corners: t px wide steps
  for (let r = 0; r < c; r++) {
    const inset = c - r;
    const len = Math.min(t, w);
    g.fillRect(x + inset, y + r, len, 1);
    g.fillRect(x + w - inset - len, y + r, len, 1);
    g.fillRect(x + inset, y + h - 1 - r, len, 1);
    g.fillRect(x + w - inset - len, y + h - 1 - r, len, 1);
  }
}

/** A panel container. Children are positioned relative to its top-left corner. */
export class Panel extends Phaser.GameObjects.Container {
  readonly gfx: Phaser.GameObjects.Graphics;
  private opts: PanelOptions;
  panelWidth: number;
  panelHeight: number;

  constructor(scene: Phaser.Scene, x: number, y: number, w: number, h: number, opts: PanelOptions = {}) {
    super(scene, Math.round(x), Math.round(y));
    this.opts = { ...opts };
    this.panelWidth = w;
    this.panelHeight = h;
    this.gfx = scene.make.graphics({}, false);
    this.add(this.gfx);
    this.redraw();
    scene.add.existing(this);
  }

  setPanelSize(w: number, h: number): this {
    this.panelWidth = w;
    this.panelHeight = h;
    return this.redraw();
  }

  setPanelStyle(opts: PanelOptions): this {
    this.opts = { ...this.opts, ...opts };
    return this.redraw();
  }

  redraw(): this {
    this.gfx.clear();
    drawPanel(this.gfx, 0, 0, this.panelWidth, this.panelHeight, this.opts);
    return this;
  }
}

export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, opts?: PanelOptions): Panel {
  return new Panel(scene, x, y, w, h, opts);
}
