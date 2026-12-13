/**
 * Tiny pixel painter for code-drawn art. Shapes are filled on an integer grid (pixel centres
 * tested), so every edge is hard. `outline()` then wraps everything painted in a closed 1 px ink
 * line (ART_BIBLE 4). Colours are palette hex numbers; EMPTY is transparent.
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

  set(x: number, y: number, c: number, a = 255): void {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.data[y * this.w + x] = c;
    this.alpha[y * this.w + x] = a;
  }

  /** Only over pixels already painted (shading, rings, details stay inside a shape). */
  over(x: number, y: number, c: number): void {
    if (this.get(Math.round(x), Math.round(y)) !== EMPTY) this.set(x, y, c);
  }

  rect(x: number, y: number, w: number, h: number, c: number, onlyOver = false): this {
    for (let yy = Math.round(y); yy < Math.round(y + h); yy++) {
      for (let xx = Math.round(x); xx < Math.round(x + w); xx++) {
        if (onlyOver) this.over(xx, yy, c);
        else this.set(xx, yy, c);
      }
    }
    return this;
  }

  /** Filled ellipse centred on (cx, cy) with radii rx, ry (float ok). */
  ellipse(cx: number, cy: number, rx: number, ry: number, c: number, onlyOver = false): this {
    if (rx <= 0 || ry <= 0) return this;
    const x0 = Math.floor(cx - rx - 1);
    const x1 = Math.ceil(cx + rx + 1);
    const y0 = Math.floor(cy - ry - 1);
    const y1 = Math.ceil(cy + ry + 1);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1.0001) {
          if (onlyOver) this.over(x, y, c);
          else this.set(x, y, c);
        }
      }
    }
    return this;
  }

  disc(cx: number, cy: number, r: number, c: number, onlyOver = false): this {
    return this.ellipse(cx, cy, r, r, c, onlyOver);
  }

  /** Ring between radius r - t and r. */
  ring(cx: number, cy: number, r: number, t: number, c: number, onlyOver = false): this {
    const x0 = Math.floor(cx - r - 1);
    const x1 = Math.ceil(cx + r + 1);
    for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d <= r + 0.0001 && d > r - t) {
          if (onlyOver) this.over(x, y, c);
          else this.set(x, y, c);
        }
      }
    }
    return this;
  }

  /** Thick line (square brush of size t). */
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

  /**
   * Cel shading for a painted blob: pixels whose upper-left neighbour is empty get `light`,
   * pixels whose lower-right neighbour is empty get `shade` (light from the top-left).
   */
  shadeEdges(base: number, light: number, shade: number, depth = 1): this {
    const out: [number, number, number][] = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y) !== base) continue;
        let lit = false;
        let dark = false;
        for (let d = 1; d <= depth; d++) {
          if (this.get(x - d, y) === EMPTY || this.get(x, y - d) === EMPTY) lit = true;
          if (this.get(x + d, y) === EMPTY || this.get(x, y + d) === EMPTY) dark = true;
        }
        if (dark) out.push([x, y, shade]);
        else if (lit) out.push([x, y, light]);
      }
    }
    for (const [x, y, c] of out) this.set(x, y, c);
    return this;
  }

  /** Replace one colour with another. */
  swap(from: number, to: number): this {
    for (let i = 0; i < this.data.length; i++) if (this.data[i] === from) this.data[i] = to;
    return this;
  }

  /** Copy another painter into this one (non-empty pixels). */
  stamp(src: Pix, ox: number, oy: number): this {
    for (let y = 0; y < src.h; y++) {
      for (let x = 0; x < src.w; x++) {
        const c = src.get(x, y);
        if (c !== EMPTY) this.set(ox + x, oy + y, c, src.alpha[y * src.w + x]);
      }
    }
    return this;
  }

  /** Mirror left-right. */
  flipX(): this {
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < Math.floor(this.w / 2); x++) {
        const a = y * this.w + x;
        const b = y * this.w + (this.w - 1 - x);
        const t = this.data[a];
        this.data[a] = this.data[b];
        this.data[b] = t;
        const ta = this.alpha[a];
        this.alpha[a] = this.alpha[b];
        this.alpha[b] = ta;
      }
    }
    return this;
  }

  /** Send runs of equal pixels to the shared painter, including translucent stage lights. */
  writeTo(p: PixelPainter, ox: number, oy: number): void {
    for (let y = 0; y < this.h; y++) {
      let x = 0;
      while (x < this.w) {
        const start = x;
        const i = y * this.w + x;
        const c = this.data[i];
        const alpha = this.alpha[i];
        do { x++; } while (x < this.w && this.get(x, y) === c && this.alpha[y * this.w + x] === alpha);
        if (c !== EMPTY) p.rect(ox + start, oy + y, x - start, 1, c, alpha / 255);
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
 * Paint a list of frames into one canvas texture (shelf packed, 1 px gap) and register each as a
 * named frame. Skipped when the key already exists (a shipped atlas, or an earlier scene).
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
  const height = Math.max(1, y + rowH);
  ensureTexture(scene, key, width, height, (painter) => {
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

/** One whole-image canvas texture (backdrops). */
export function buildImage(scene: Phaser.Scene, key: string, w: number, h: number, draw: (p: Pix) => void): boolean {
  if (scene.textures.exists(key)) return false;
  ensureTexture(scene, key, w, h, (painter) => {
    const p = new Pix(w, h);
    draw(p);
    p.writeTo(painter, 0, 0);
  });
  return true;
}
