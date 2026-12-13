/**
 * Canvas painting for menu art (backdrop layers, game emblems, menu icons). Like
 * `ensureTexture` in core/ui, but alpha fills blend instead of replacing, and hero atlas frames
 * can be stamped in. Every shape is whole-pixel rectangles: hard edges, palette colours only.
 */
import type * as Phaser from 'phaser';
import { cssColor } from '@/core/ui/palette';

export interface Painter {
  readonly ctx: CanvasRenderingContext2D;
  readonly w: number;
  readonly h: number;
  rect(x: number, y: number, w: number, h: number, color: number, alpha?: number): void;
  /** Filled disc (pixel-centre test). */
  disc(cx: number, cy: number, r: number, color: number, alpha?: number): void;
  /** Filled ellipse inside a box. */
  ellipse(x: number, y: number, w: number, h: number, color: number, alpha?: number): void;
  /** Horizontal spans between two x edges per row (trapezoids, beams, wedges). */
  span(y0: number, y1: number, left: (y: number) => number, right: (y: number) => number, color: number, alpha?: number): void;
  /** Copy a frame of a loaded texture (hero atlas, icon) at an integer scale. */
  stamp(scene: Phaser.Scene, key: string, frame: string | number | undefined, x: number, y: number, scale?: number, flip?: boolean): void;
  /** Rectangles from ASCII rows: each char maps to a colour, '.' is empty. */
  ascii(rows: readonly string[], colors: Record<string, number>, x: number, y: number, scale?: number): void;
}

export function makePainter(ctx: CanvasRenderingContext2D, w: number, h: number): Painter {
  const p: Painter = {
    ctx,
    w,
    h,
    rect(x, y, rw, rh, color, alpha = 1) {
      if (rw <= 0 || rh <= 0) return;
      ctx.fillStyle = cssColor(color, alpha);
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(rw), Math.round(rh));
    },
    disc(cx, cy, r, color, alpha = 1) {
      p.ellipse(cx - r, cy - r, r * 2, r * 2, color, alpha);
    },
    ellipse(x, y, ew, eh, color, alpha = 1) {
      const rx = ew / 2;
      const ry = eh / 2;
      ctx.fillStyle = cssColor(color, alpha);
      for (let yy = 0; yy < eh; yy++) {
        const dy = (yy + 0.5 - ry) / ry;
        const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - dy * dy)));
        if (half > 0) ctx.fillRect(Math.round(x + rx - half), Math.round(y + yy), half * 2, 1);
      }
    },
    span(y0, y1, left, right, color, alpha = 1) {
      ctx.fillStyle = cssColor(color, alpha);
      for (let y = Math.round(y0); y < Math.round(y1); y++) {
        const l = Math.round(left(y));
        const r = Math.round(right(y));
        if (r > l) ctx.fillRect(l, y, r - l, 1);
      }
    },
    stamp(scene, key, frame, x, y, scale = 1, flip = false) {
      if (!scene.textures.exists(key)) return;
      const tex = scene.textures.get(key);
      const f = tex.get(frame);
      const src = f.source.image as CanvasImageSource;
      const dw = f.cutWidth * scale;
      const dh = f.cutHeight * scale;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (flip) {
        ctx.translate(Math.round(x) + dw, Math.round(y));
        ctx.scale(-1, 1);
        ctx.drawImage(src, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, dw, dh);
      } else {
        ctx.drawImage(src, f.cutX, f.cutY, f.cutWidth, f.cutHeight, Math.round(x), Math.round(y), dw, dh);
      }
      ctx.restore();
    },
    ascii(rows, colors, x, y, scale = 1) {
      rows.forEach((row, ry) => {
        for (let rx = 0; rx < row.length; rx++) {
          const c = colors[row[rx]];
          if (c === undefined) continue;
          ctx.fillStyle = cssColor(c);
          ctx.fillRect(x + rx * scale, y + ry * scale, scale, scale);
        }
      });
    },
  };
  return p;
}

/** Paint a canvas texture once per game. Returns the key. */
export function paintTexture(scene: Phaser.Scene, key: string, w: number, h: number, paint: (p: Painter) => void): string {
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return key;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  paint(makePainter(ctx, w, h));
  tex.refresh();
  return key;
}

/** Small deterministic hash -> [0, 1), for scattering decoration without Math.random. */
export function hash01(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}
