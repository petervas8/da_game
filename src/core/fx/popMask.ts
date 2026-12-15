/** Pure pixel maths for `pop.ts` (no Phaser, no DOM), so it is unit tested in node. */

/** Alpha >= SOLID counts as part of the sprite. */
const SOLID = 128;

/**
 * Rim pixels of one frame (pure, unit tested). `rgba` is the whole source image (width `W`); the frame
 * is the rect (sx, sy, w, h). Returns a (w + 2t) x (h + 2t) mask, row-major: 1 where a transparent
 * pixel touches the sprite within `t` px (8-neighbour at t = 1, rounded square kernel above).
 */
export function rimMask(
  rgba: ArrayLike<number>, W: number, sx: number, sy: number, w: number, h: number, t: number,
): Uint8Array {
  const mw = w + t * 2;
  const out = new Uint8Array(mw * (h + t * 2));
  const solid = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < w && y < h && rgba[((sy + y) * W + sx + x) * 4 + 3] >= SOLID;
  for (let y = -t; y < h + t; y++) {
    for (let x = -t; x < w + t; x++) {
      if (solid(x, y)) continue;
      let hit = false;
      for (let dy = -t; dy <= t && !hit; dy++) {
        for (let dx = -t; dx <= t && !hit; dx++) {
          if (t > 1 && Math.abs(dx) === t && Math.abs(dy) === t) continue;
          if (solid(x + dx, y + dy)) hit = true;
        }
      }
      if (hit) out[(y + t) * mw + x + t] = 1;
    }
  }
  return out;
}
