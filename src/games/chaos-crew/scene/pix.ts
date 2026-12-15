/**
 * Pixel painting for Chaos Crew's code-drawn art. Paints into an RGBA buffer (fast, whole pixels,
 * hard edges), then packs many named frames into ONE canvas texture so the WebGL batch stays short.
 * Palette colours only. `outline()` closes a 1 px ink outline around everything painted so far,
 * which is how every gameplay sprite gets its ART_BIBLE outline without hand-placing it.
 */
import type * as Phaser from 'phaser';

export const INK = 0x18141f;

export class Pix {
  readonly data: Uint8ClampedArray<ArrayBuffer>;
  constructor(readonly w: number, readonly h: number) {
    this.data = new Uint8ClampedArray(w * h * 4);
  }

  px(x: number, y: number, c: number, a = 1): void {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    this.data[i] = (c >> 16) & 255;
    this.data[i + 1] = (c >> 8) & 255;
    this.data[i + 2] = c & 255;
    this.data[i + 3] = Math.round(a * 255);
  }

  rect(x: number, y: number, w: number, h: number, c: number, a = 1): void {
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) this.px(x + xx, y + yy, c, a);
  }

  /** Filled ellipse in the box (x, y, w, h). */
  ellipse(x: number, y: number, w: number, h: number, c: number, a = 1): void {
    const rx = w / 2;
    const ry = h / 2;
    for (let yy = 0; yy < h; yy++) {
      for (let xx = 0; xx < w; xx++) {
        const dx = (xx + 0.5 - rx) / rx;
        const dy = (yy + 0.5 - ry) / ry;
        if (dx * dx + dy * dy <= 1.0001) this.px(x + xx, y + yy, c, a);
      }
    }
  }

  /** Ellipse ring `t` px thick. */
  ring(x: number, y: number, w: number, h: number, t: number, c: number, a = 1): void {
    const rx = w / 2;
    const ry = h / 2;
    const irx = rx - t;
    const iry = ry - t;
    for (let yy = 0; yy < h; yy++) {
      for (let xx = 0; xx < w; xx++) {
        const dx = xx + 0.5 - rx;
        const dy = yy + 0.5 - ry;
        const out = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1.0001;
        const inn = irx > 0 && iry > 0 && (dx * dx) / (irx * irx) + (dy * dy) / (iry * iry) <= 1.0001;
        if (out && !inn) this.px(x + xx, y + yy, c, a);
      }
    }
  }

  /** 1 px line (Bresenham). */
  line(x0: number, y0: number, x1: number, y1: number, c: number, a = 1): void {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.px(x0, y0, c, a);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  }

  /** ASCII art with a colour per character ('.' and ' ' are empty). */
  ascii(rows: readonly string[], colors: Record<string, number>, ox = 0, oy = 0): void {
    rows.forEach((r, y) => {
      for (let x = 0; x < r.length; x++) {
        const c = colors[r[x]];
        if (c !== undefined) this.px(ox + x, oy + y, c);
      }
    });
  }

  has(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return false;
    return this.data[(y * this.w + x) * 4 + 3] > 0;
  }

  get(x: number, y: number): number {
    const i = (y * this.w + x) * 4;
    return (this.data[i] << 16) | (this.data[i + 1] << 8) | this.data[i + 2];
  }

  /** Every empty pixel 4-touching a painted one becomes `c`: a closed 1 px outline. */
  outline(c = INK): void {
    const add: number[] = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.has(x, y)) continue;
        if (this.has(x - 1, y) || this.has(x + 1, y) || this.has(x, y - 1) || this.has(x, y + 1)) add.push(x, y);
      }
    }
    for (let i = 0; i < add.length; i += 2) this.px(add[i], add[i + 1], c);
  }

  /** Recolour painted pixels of colour `from` that touch empty space on the right or bottom (form shade). */
  shadeEdge(from: number, to: number, dirs: readonly [number, number][] = [[1, 0], [0, 1]]): void {
    const hit: number[] = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (!this.has(x, y) || this.get(x, y) !== from) continue;
        if (dirs.some(([dx, dy]) => !this.has(x + dx, y + dy))) hit.push(x, y);
      }
    }
    for (let i = 0; i < hit.length; i += 2) this.px(hit[i], hit[i + 1], to);
  }

  /** Mirror left-right in place. */
  flipX(): void {
    const row = new Uint8ClampedArray(this.w * 4);
    for (let y = 0; y < this.h; y++) {
      const o = y * this.w * 4;
      row.set(this.data.subarray(o, o + this.w * 4));
      for (let x = 0; x < this.w; x++) {
        const s = (this.w - 1 - x) * 4;
        this.data.set(row.subarray(s, s + 4), o + x * 4);
      }
    }
  }

  /** Copy another painter onto this one at (ox, oy), skipping empty pixels. */
  blit(src: Pix, ox: number, oy: number): void {
    for (let y = 0; y < src.h; y++) {
      for (let x = 0; x < src.w; x++) {
        const i = (y * src.w + x) * 4;
        if (src.data[i + 3] === 0) continue;
        this.px(ox + x, oy + y, (src.data[i] << 16) | (src.data[i + 1] << 8) | src.data[i + 2], src.data[i + 3] / 255);
      }
    }
  }
}

export interface FrameDef {
  name: string;
  w: number;
  h: number;
  paint(p: Pix): void;
}

/**
 * Nearest-neighbour copy of a frame at `ratio` (2/3 for the mini props, 3/4 for the bouncer), sampled
 * at pixel centres. Only the code-drawn STAND-INS use it, so a missing `_mini` atlas still gives
 * props that match the mini footprints. Painted atlases never go through here. `dy` moves the result
 * down (negative: up) after sampling.
 */
export function shrinkFrame(f: FrameDef, ratio: number, w = Math.round(f.w * ratio), h = Math.round(f.h * ratio), dy = 0): FrameDef {
  return {
    name: f.name,
    w,
    h,
    paint(p) {
      const src = new Pix(f.w, f.h);
      f.paint(src);
      for (let y = 0; y < h; y++) {
        const sy = Math.floor((y - dy + 0.5) / ratio);
        if (sy < 0 || sy >= f.h) continue;
        for (let x = 0; x < w; x++) {
          const sx = Math.min(f.w - 1, Math.floor((x + 0.5) / ratio));
          const i = (sy * f.w + sx) * 4;
          if (src.data[i + 3] === 0) continue;
          p.px(x, y, (src.data[i] << 16) | (src.data[i + 1] << 8) | src.data[i + 2], src.data[i + 3] / 255);
        }
      }
    },
  };
}

/**
 * Builds one canvas texture holding all frames (shelf packing, 1 px gutter). If `key` already
 * exists (a shipped atlas, or built by an earlier match) nothing is painted.
 * Returns false when the texture already existed.
 */
export function buildAtlas(scene: Phaser.Scene, key: string, frames: readonly FrameDef[], maxW = 1024): boolean {
  if (scene.textures.exists(key)) return false;
  const pos: { x: number; y: number }[] = [];
  let x = 0;
  let y = 0;
  let shelf = 0;
  let width = 0;
  for (const f of frames) {
    if (x + f.w > maxW) {
      x = 0;
      y += shelf + 1;
      shelf = 0;
    }
    pos.push({ x, y });
    x += f.w + 1;
    shelf = Math.max(shelf, f.h);
    width = Math.max(width, x);
  }
  const height = y + shelf;
  const tex = scene.textures.createCanvas(key, Math.max(1, width), Math.max(1, height));
  if (!tex) return false;
  const ctx = tex.getContext();
  frames.forEach((f, i) => {
    const p = new Pix(f.w, f.h);
    f.paint(p);
    ctx.putImageData(new ImageData(p.data, f.w, f.h), pos[i].x, pos[i].y);
  });
  tex.refresh();
  frames.forEach((f, i) => tex.add(f.name, 0, pos[i].x, pos[i].y, f.w, f.h));
  return true;
}

/** One-frame image texture (floors, big plates). */
export function buildImage(scene: Phaser.Scene, key: string, w: number, h: number, paint: (p: Pix) => void): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const p = new Pix(w, h);
  paint(p);
  tex.getContext().putImageData(new ImageData(p.data, w, h), 0, 0);
  tex.refresh();
}

/** Small deterministic hash noise for texture variation (no Math.random in art either: stable output). */
export function hash2(x: number, y: number, seed = 0): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
