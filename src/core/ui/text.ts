import * as Phaser from 'phaser';
import { fontKey, type FontStyle } from './fonts';
import { PAL } from './palette';

export interface TextOptions {
  /** Tint applied to the white glyphs. Default white. */
  color?: number;
  /** 'center' and 'right' also move the origin so x is the centre / right edge. */
  align?: 'left' | 'center' | 'right';
  /** Wrap at spaces when a line is wider than this (logical px). */
  maxWidth?: number;
  /** Ink drop shadow 1 px down-right (WebGL). Default true for body/small, false with `outline`. */
  shadow?: boolean;
  /** Use the font with the baked ink outline (`<style>_o`). Good over busy backgrounds. */
  outline?: boolean;
  /** Vertical origin: 'top' (default), 'middle' or 'bottom'. */
  valign?: 'top' | 'middle' | 'bottom';
}

const ALIGN = { left: 0, center: 1, right: 2 } as const;
const ORIGIN_X = { left: 0, center: 0.5, right: 1 } as const;
const ORIGIN_Y = { top: 0, middle: 0.5, bottom: 1 } as const;

/**
 * Bitmap text at the font's native size (never scaled), on whole pixels. Fonts are crisp 1-bit
 * bitmaps, so tint gives the colour.
 */
export function text(
  scene: Phaser.Scene,
  x: number,
  y: number,
  value: string,
  style: FontStyle = 'body',
  opts: TextOptions = {},
): Phaser.GameObjects.BitmapText {
  const outline = opts.outline ?? false;
  const key = fontKey(style, outline);
  const t = scene.add.bitmapText(Math.round(x), Math.round(y), key, value);
  const align = opts.align ?? 'left';
  t.setOrigin(ORIGIN_X[align], ORIGIN_Y[opts.valign ?? 'top']);
  t.align = ALIGN[align];
  if (opts.maxWidth) t.setMaxWidth(opts.maxWidth);
  if (opts.color !== undefined && opts.color !== PAL.white) t.setTint(opts.color);
  const shadow = opts.shadow ?? !outline;
  if (shadow && scene.renderer.type === Phaser.WEBGL) t.setDropShadow(1, 1, PAL.ink, 1);
  return t;
}

/** Width in px a string would take in a font, without keeping an object around. */
export function measure(scene: Phaser.Scene, value: string, style: FontStyle = 'body', outline = false): number {
  const t = scene.make.bitmapText({ x: 0, y: 0, font: fontKey(style, outline), text: value }, false);
  const w = t.width;
  t.destroy();
  return w;
}

/** Shorten a one-line BitmapText with "..." until it fits `maxW` px. Returns true if it was cut. */
export function fitText(t: Phaser.GameObjects.BitmapText, maxW: number): boolean {
  if (t.width <= maxW) return false;
  const full = t.text;
  let n = full.length;
  while (n > 1) {
    n--;
    t.setText(`${full.slice(0, n).trimEnd()}...`);
    if (t.width <= maxW) break;
  }
  return true;
}
