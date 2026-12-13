/**
 * Runtime pixel-art textures (glyphs, tags, particles, shadows). Painted pixel by pixel on a canvas
 * so every edge is hard and every colour comes from the palette. Textures live in the game-wide
 * texture manager, so each key is painted once per game, not once per scene.
 */
import type * as Phaser from 'phaser';
import { cssColor } from './palette';

export type Mask = boolean[][]; // [y][x]

export interface PixelPainter {
  readonly w: number;
  readonly h: number;
  px(x: number, y: number, color: number, alpha?: number): void;
  rect(x: number, y: number, w: number, h: number, color: number, alpha?: number): void;
  /** Fill a mask; pixels on its edge get `outline` (4-neighbour test) when given. */
  mask(m: Mask, fill: number, outline?: number, ox?: number, oy?: number, alpha?: number): void;
}

export function emptyMask(w: number, h: number): Mask {
  return Array.from({ length: h }, () => new Array<boolean>(w).fill(false));
}

/** Filled ellipse inside a w x h box (pixel centres tested). */
export function ellipseMask(w: number, h: number): Mask {
  const m = emptyMask(w, h);
  const rx = w / 2;
  const ry = h / 2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (x + 0.5 - rx) / rx;
      const dy = (y + 0.5 - ry) / ry;
      m[y][x] = dx * dx + dy * dy <= 1.0001;
    }
  }
  return m;
}

/** Rectangle with 45-degree cut corners of `cut` px. */
export function cutRectMask(w: number, h: number, cut: number): Mask {
  const m = emptyMask(w, h);
  for (let y = 0; y < h; y++) {
    const fromTop = y < cut ? cut - y : 0;
    const fromBottom = y >= h - cut ? cut - (h - 1 - y) : 0;
    const inset = Math.max(fromTop, fromBottom);
    for (let x = inset; x < w - inset; x++) m[y][x] = true;
  }
  return m;
}

/** Mask from ASCII art: any char other than '.' or ' ' is set. */
export function asciiMask(rows: readonly string[]): Mask {
  return rows.map((r) => [...r].map((c) => c !== '.' && c !== ' '));
}

export function isEdge(m: Mask, x: number, y: number): boolean {
  const at = (xx: number, yy: number) => m[yy]?.[xx] === true;
  return !at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1);
}

/**
 * Paint a texture once. Returns the key. Safe to call every scene: an existing key is reused.
 * Falls back silently when canvas textures are unavailable (headless edge cases).
 */
export function ensureTexture(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  paint: (p: PixelPainter) => void,
): string {
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return key;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  const painter: PixelPainter = {
    w,
    h,
    px(x, y, color, alpha = 1) {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      ctx.clearRect(x, y, 1, 1);
      ctx.fillStyle = cssColor(color, alpha);
      ctx.fillRect(x, y, 1, 1);
    },
    rect(x, y, rw, rh, color, alpha = 1) {
      ctx.clearRect(x, y, rw, rh);
      ctx.fillStyle = cssColor(color, alpha);
      ctx.fillRect(x, y, rw, rh);
    },
    mask(m, fill, outline, ox = 0, oy = 0, alpha = 1) {
      for (let y = 0; y < m.length; y++) {
        for (let x = 0; x < m[y].length; x++) {
          if (!m[y][x]) continue;
          painter.px(ox + x, oy + y, outline !== undefined && isEdge(m, x, y) ? outline : fill, alpha);
        }
      }
    },
  };
  paint(painter);
  tex.refresh();
  return key;
}
