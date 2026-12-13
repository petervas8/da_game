/**
 * Pixel painting for Bridge Brawl's code-drawn art: a clipped painter over a canvas region, a small
 * shelf-packed atlas builder (one canvas texture, many named frames, so the WebGL batch stays
 * short), and shared shape helpers. Palette colours only, whole pixels, hard edges.
 */
import type * as Phaser from 'phaser';
import { cssColor } from '@/core/ui/palette';
import type { Mask } from '@/core/ui/pixelTex';

export const INK = 0x18141f;

export interface Paint {
  readonly w: number;
  readonly h: number;
  px(x: number, y: number, c: number, a?: number): void;
  rect(x: number, y: number, w: number, h: number, c: number, a?: number): void;
  /** Fill a mask at (ox, oy); edge pixels (4-neighbour) get `outline` when given. */
  mask(m: Mask, fill: number, outline?: number, ox?: number, oy?: number): void;
  /** Mask from ASCII rows with a colour per character (`.` and space are empty). */
  ascii(rows: readonly string[], colors: Record<string, number>, ox?: number, oy?: number): void;
  /** Read back whether a pixel is painted (alpha > 0). */
  has(x: number, y: number): boolean;
}

export function makePaint(ctx: CanvasRenderingContext2D, ox: number, oy: number, w: number, h: number): Paint {
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h;
  const p: Paint = {
    w,
    h,
    px(x, y, c, a = 1) {
      x = Math.floor(x);
      y = Math.floor(y);
      if (!inside(x, y)) return;
      ctx.clearRect(ox + x, oy + y, 1, 1);
      ctx.fillStyle = cssColor(c, a);
      ctx.fillRect(ox + x, oy + y, 1, 1);
    },
    rect(x, y, rw, rh, c, a = 1) {
      const x0 = Math.max(0, Math.floor(x));
      const y0 = Math.max(0, Math.floor(y));
      const x1 = Math.min(w, Math.floor(x + rw));
      const y1 = Math.min(h, Math.floor(y + rh));
      if (x1 <= x0 || y1 <= y0) return;
      ctx.clearRect(ox + x0, oy + y0, x1 - x0, y1 - y0);
      ctx.fillStyle = cssColor(c, a);
      ctx.fillRect(ox + x0, oy + y0, x1 - x0, y1 - y0);
    },
    mask(m, fill, outline, mx = 0, my = 0) {
      for (let y = 0; y < m.length; y++) {
        for (let x = 0; x < m[y].length; x++) {
          if (!m[y][x]) continue;
          const edge = !m[y - 1]?.[x] || !m[y + 1]?.[x] || !m[y]?.[x - 1] || !m[y]?.[x + 1];
          p.px(mx + x, my + y, outline !== undefined && edge ? outline : fill);
        }
      }
    },
    ascii(rows, colors, ax = 0, ay = 0) {
      rows.forEach((r, y) => {
        for (let x = 0; x < r.length; x++) {
          const c = colors[r[x]];
          if (c !== undefined) p.px(ax + x, ay + y, c);
        }
      });
    },
    has(x, y) {
      if (!inside(x, y)) return false;
      return ctx.getImageData(ox + x, oy + y, 1, 1).data[3] > 0;
    },
  };
  return p;
}

export interface FrameDef {
  name: string;
  w: number;
  h: number;
  paint(p: Paint): void;
}

/**
 * Paint every frame into one canvas texture `key` (shelf packing, 1 px gutter). Painted once per
 * game: an existing key is reused.
 */
export function buildAtlas(scene: Phaser.Scene, key: string, frames: readonly FrameDef[], width = 512): void {
  if (scene.textures.exists(key)) return;
  const order = frames.slice().sort((a, b) => b.h - a.h || b.w - a.w);
  const pos = new Map<string, { x: number; y: number }>();
  let x = 0;
  let y = 0;
  let rowH = 0;
  for (const f of order) {
    if (x + f.w > width) {
      x = 0;
      y += rowH + 1;
      rowH = 0;
    }
    pos.set(f.name, { x, y });
    x += f.w + 1;
    rowH = Math.max(rowH, f.h);
  }
  const height = y + rowH;
  const tex = scene.textures.createCanvas(key, width, height);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  for (const f of order) {
    const at = pos.get(f.name)!;
    f.paint(makePaint(ctx, at.x, at.y, f.w, f.h));
    tex.add(f.name, 0, at.x, at.y, f.w, f.h);
  }
  tex.refresh();
}

/** One big canvas texture (backdrops). */
export function buildCanvas(scene: Phaser.Scene, key: string, w: number, h: number, paint: (p: Paint) => void): string {
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return key;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  paint(makePaint(ctx, 0, 0, w, h));
  tex.refresh();
  return key;
}

// ---- shared shapes ----------------------------------------------------------------------------

/** 5x5 player shape marks (ART_BIBLE 7), index = PLAYER_SHAPES order. */
export const MARKS: Record<'circle' | 'diamond' | 'triangle' | 'square', readonly string[]> = {
  circle: ['.###.', '#...#', '#...#', '#...#', '.###.'],
  diamond: ['..#..', '.###.', '#####', '.###.', '..#..'],
  triangle: ['..#..', '.###.', '.###.', '#####', '#####'],
  square: ['#####', '#####', '#####', '#####', '#####'],
};

/** Filled 5x5 versions (trail dots). */
export const MARKS_SOLID: Record<'circle' | 'diamond' | 'triangle' | 'square', readonly string[]> = {
  circle: ['.###.', '#####', '#####', '#####', '.###.'],
  diamond: MARKS.diamond,
  triangle: MARKS.triangle,
  square: ['####', '####', '####', '####'],
};

/**
 * A raised box: ink outline, base fill, 1 px light top + left, 2 px shadow bottom, 1 px shadow
 * right (key light from the top-left).
 */
export function bevelBox(p: Paint, x: number, y: number, w: number, h: number, dark: number, base: number, light: number, topLight = true): void {
  p.rect(x, y, w, h, INK);
  p.rect(x + 1, y + 1, w - 2, h - 2, base);
  if (topLight) {
    p.rect(x + 1, y + 1, w - 2, 1, light);
    p.rect(x + 1, y + 1, 1, h - 3, light);
  }
  p.rect(x + 1, y + h - 3, w - 2, 2, dark);
  p.rect(x + w - 2, y + 1, 1, h - 2, dark);
}

/** Pixel glyphs used on bricks and badges (5x7). */
export const GLYPH5: Record<string, readonly string[]> = {
  x: ['.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
};

/** Draw a string of GLYPH5 characters, 1 px apart, optionally with a 1 px ink outline. */
export function glyphText(p: Paint, s: string, x: number, y: number, color: number, outline?: number): void {
  const draw = (dx: number, dy: number, c: number) => {
    let ix = x;
    for (const ch of s) {
      const g = GLYPH5[ch];
      if (!g) continue;
      g.forEach((r, gy) => {
        for (let gx = 0; gx < r.length; gx++) if (r[gx] === '#') p.px(ix + gx + dx, y + gy + dy, c);
      });
      ix += 6;
    }
  };
  if (outline !== undefined) {
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]] as const) draw(dx, dy, outline);
  }
  draw(0, 0, color);
}

export function glyphWidth(s: string): number {
  return s.length * 6 - 1;
}
