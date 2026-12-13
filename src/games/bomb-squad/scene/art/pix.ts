/**
 * Small pixel painter for Bomb Squad's code-drawn art. Shapes fill on an integer grid (pixel
 * centres tested), so edges stay hard. Colours are palette hex numbers; EMPTY is transparent.
 * NOTE: trigger-frenzy has a near twin of this; it belongs in src/core/ui (reported to the lead).
 */
import type * as Phaser from 'phaser';
import { ensureTexture, type PixelPainter } from '@/core/ui/pixelTex';

export const EMPTY = -1;
export const INK = 0x18141f;

export class Pix {
  readonly data: Int32Array;
  readonly alpha: Uint8Array;

  constructor(readonly w: number, readonly h: number) {
    this.data = new Int32Array(w * h).fill(EMPTY);
    this.alpha = new Uint8Array(w * h).fill(255);
  }

  get(x: number, y: number): number {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return EMPTY;
    return this.data[y * this.w + x];
  }

  set(x: number, y: number, c: number, a = 255): this {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this;
    this.data[y * this.w + x] = c;
    this.alpha[y * this.w + x] = a;
    return this;
  }

  over(x: number, y: number, c: number): void {
    if (this.get(Math.round(x), Math.round(y)) !== EMPTY) this.set(x, y, c);
  }

  rect(x: number, y: number, w: number, h: number, c: number, a = 255): this {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.set(xx, yy, c, a);
    return this;
  }

  /** Filled ellipse centred on (cx, cy). */
  ellipse(cx: number, cy: number, rx: number, ry: number, c: number, onlyOver = false, a = 255): this {
    if (rx <= 0 || ry <= 0) return this;
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy > 1.0001) continue;
        if (onlyOver) this.over(x, y, c);
        else this.set(x, y, c, a);
      }
    }
    return this;
  }

  disc(cx: number, cy: number, r: number, c: number, onlyOver = false): this {
    return this.ellipse(cx, cy, r, r, c, onlyOver);
  }

  /** Thick line with a square brush. */
  line(x0: number, y0: number, x1: number, y1: number, c: number, t = 1): this {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2));
    const h = (t - 1) / 2;
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      const y = y0 + ((y1 - y0) * i) / n;
      this.rect(Math.round(x - h), Math.round(y - h), t, t, c);
    }
    return this;
  }

  /** Filled polygon (even-odd scanline). */
  poly(pts: readonly (readonly [number, number])[], c: number, onlyOver = false): this {
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [, y] of pts) {
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      const sy = y + 0.5;
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i];
        const [bx, by] = pts[(i + 1) % pts.length];
        if ((ay <= sy && by > sy) || (by <= sy && ay > sy)) xs.push(ax + ((sy - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let x = Math.ceil(xs[k] - 0.5); x <= Math.floor(xs[k + 1] - 0.5); x++) {
          if (onlyOver) this.over(x, y, c);
          else this.set(x, y, c);
        }
      }
    }
    return this;
  }

  /** Closed 1 px outline around everything painted (outer, 4-neighbour). */
  outline(c = INK): this {
    const add: number[] = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y) !== EMPTY) continue;
        if (this.get(x - 1, y) !== EMPTY || this.get(x + 1, y) !== EMPTY || this.get(x, y - 1) !== EMPTY || this.get(x, y + 1) !== EMPTY) {
          add.push(y * this.w + x);
        }
      }
    }
    for (const i of add) {
      this.data[i] = c;
      this.alpha[i] = 255;
    }
    return this;
  }

  /** Replace one colour with another. */
  swap(from: number, to: number): this {
    for (let i = 0; i < this.data.length; i++) if (this.data[i] === from) this.data[i] = to;
    return this;
  }

  writeTo(p: PixelPainter, ox: number, oy: number): void {
    for (let y = 0; y < this.h; y++) {
      let x = 0;
      while (x < this.w) {
        const start = x;
        const i = y * this.w + x;
        const c = this.data[i];
        const a = this.alpha[i];
        do { x++; } while (x < this.w && this.data[y * this.w + x] === c && this.alpha[y * this.w + x] === a);
        if (c !== EMPTY) p.rect(ox + start, oy + y, x - start, 1, c, a / 255);
      }
    }
  }
}

export interface FrameDef {
  name: string;
  w: number;
  h: number;
  draw(p: Pix): void;
}

/**
 * Paint frames into one canvas texture (shelf packed, 1 px gap) with named frames. Skipped when
 * the key already exists (a shipped atlas, or an earlier scene in this page).
 */
export function buildSheet(scene: Phaser.Scene, key: string, frames: readonly FrameDef[], width = 1024): boolean {
  if (scene.textures.exists(key)) return false;
  const pos: { f: FrameDef; x: number; y: number }[] = [];
  let x = 0;
  let y = 0;
  let rowH = 0;
  for (const f of frames) {
    if (x + f.w > width) {
      x = 0;
      y += rowH + 1;
      rowH = 0;
    }
    pos.push({ f, x, y });
    x += f.w + 1;
    rowH = Math.max(rowH, f.h);
  }
  ensureTexture(scene, key, width, Math.max(1, y + rowH), (painter) => {
    for (const { f, x: fx, y: fy } of pos) {
      const p = new Pix(f.w, f.h);
      f.draw(p);
      p.writeTo(painter, fx, fy);
    }
  });
  const tex = scene.textures.get(key);
  for (const { f, x: fx, y: fy } of pos) tex.add(f.name, 0, fx, fy, f.w, f.h);
  return true;
}

/** Deterministic 0..1 hash for decoration placement (no Math.random in art either). */
export function hash01(a: number, b = 0, c = 0): number {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
