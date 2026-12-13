/**
 * A tiny software pixel buffer for code-drawn art. Draw with rect/ellipse/shape, add an ink outline,
 * then flush into a canvas texture as horizontal colour runs (fast even for the 912x528 board).
 */
import type * as Phaser from 'phaser';
import { ensureTexture, type PixelPainter } from '@/core/ui/pixelTex';

export const INK = 0x18141f;

export type ShapeKind = 'circle' | 'diamond' | 'triangle' | 'square';

export class Buf {
  readonly c: Int32Array;
  readonly a: Uint8Array;

  constructor(readonly w: number, readonly h: number) {
    this.c = new Int32Array(w * h).fill(-1);
    this.a = new Uint8Array(w * h);
  }

  get(x: number, y: number): number {
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : this.c[y * this.w + x];
  }

  px(x: number, y: number, color: number, alpha = 255): this {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this;
    const i = y * this.w + x;
    this.c[i] = color;
    this.a[i] = alpha;
    return this;
  }

  rect(x: number, y: number, w: number, h: number, color: number, alpha = 255): this {
    for (let yy = Math.max(0, y); yy < Math.min(this.h, y + h); yy++) {
      for (let xx = Math.max(0, x); xx < Math.min(this.w, x + w); xx++) this.px(xx, yy, color, alpha);
    }
    return this;
  }

  /** Filled ellipse, pixel centres tested. (cx, cy) is the centre in pixel units (may be .5). */
  ellipse(cx: number, cy: number, rx: number, ry: number, color: number, alpha = 255): this {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.px(x, y, color, alpha);
      }
    }
    return this;
  }

  /** Player shape with an optional 1 px ink rim. r = half size in px. */
  shape(kind: ShapeKind, cx: number, cy: number, r: number, color: number, ink = true): this {
    const draw = (rr: number, col: number): void => {
      for (let y = -rr; y <= rr; y++) {
        for (let x = -rr; x <= rr; x++) {
          let inside = false;
          if (kind === 'square') inside = true;
          else if (kind === 'circle') inside = x * x + y * y <= rr * rr + rr * 0.6;
          else if (kind === 'diamond') inside = Math.abs(x) + Math.abs(y) <= rr;
          else inside = y >= -rr && y <= rr && Math.abs(x) <= (y + rr) / 2 + 0.5;
          if (inside) this.px(cx + x, cy + y, col);
        }
      }
    };
    if (ink) draw(r + 1, INK);
    draw(r, color);
    return this;
  }

  /** Paint ink on every empty pixel that touches a drawn one (4-neighbours). */
  outline(color = INK): this {
    const add: number[] = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y) !== -1) continue;
        if (this.get(x - 1, y) !== -1 || this.get(x + 1, y) !== -1 || this.get(x, y - 1) !== -1 || this.get(x, y + 1) !== -1) {
          add.push(y * this.w + x);
        }
      }
    }
    for (const i of add) {
      this.c[i] = color;
      this.a[i] = 255;
    }
    return this;
  }

  blit(src: Buf, ox: number, oy: number): this {
    for (let y = 0; y < src.h; y++) {
      for (let x = 0; x < src.w; x++) {
        const col = src.c[y * src.w + x];
        if (col !== -1) this.px(ox + x, oy + y, col, src.a[y * src.w + x]);
      }
    }
    return this;
  }

  /** Quarter turns clockwise. Art is drawn once facing up/right and turned for the other directions. */
  rot(turns: number): Buf {
    const n = ((turns % 4) + 4) % 4;
    if (n === 0) return this;
    const out = n === 2 ? new Buf(this.w, this.h) : new Buf(this.h, this.w);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const col = this.c[y * this.w + x];
        if (col === -1) continue;
        const al = this.a[y * this.w + x];
        if (n === 1) out.px(this.h - 1 - y, x, col, al);
        else if (n === 2) out.px(this.w - 1 - x, this.h - 1 - y, col, al);
        else out.px(y, this.w - 1 - x, col, al);
      }
    }
    return out;
  }

  flipX(): Buf {
    const out = new Buf(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const col = this.c[y * this.w + x];
      if (col !== -1) out.px(this.w - 1 - x, y, col, this.a[y * this.w + x]);
    }
    return out;
  }

  flush(p: PixelPainter): void {
    for (let y = 0; y < this.h; y++) {
      let x = 0;
      while (x < this.w) {
        const i = y * this.w + x;
        const col = this.c[i];
        if (col === -1) {
          x++;
          continue;
        }
        const al = this.a[i];
        let x2 = x + 1;
        while (x2 < this.w && this.c[y * this.w + x2] === col && this.a[y * this.w + x2] === al) x2++;
        p.rect(x, y, x2 - x, 1, col, al / 255);
        x = x2;
      }
    }
  }
}

/** Paint a texture once (key reused if it exists). */
export function bufTexture(scene: Phaser.Scene, key: string, w: number, h: number, draw: (b: Buf) => void): string {
  return ensureTexture(scene, key, w, h, (p) => {
    const b = new Buf(w, h);
    draw(b);
    b.flush(p);
  });
}

/** Deterministic hash for tile variation (no Math.random in art either, so screenshots repeat). */
export function hash2(a: number, b: number, salt = 0): number {
  let h = (a * 374761393 + b * 668265263 + salt * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

export function mix(a: number, b: number, k: number): number {
  const r = Math.round(((a >> 16) & 255) * (1 - k) + ((b >> 16) & 255) * k);
  const g = Math.round(((a >> 8) & 255) * (1 - k) + ((b >> 8) & 255) * k);
  const bl = Math.round((a & 255) * (1 - k) + (b & 255) * k);
  return (r << 16) | (g << 8) | bl;
}
