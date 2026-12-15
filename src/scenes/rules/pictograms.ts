/**
 * Code-drawn icons for rules-card lines whose subject has no shipped sprite (a crate, a footprint, a
 * ball, a brick...). Same look as the game art: ink outline, palette colours, whole pixels, 48x48.
 * A card line names one as `pg:<name>`. Real sprites are always preferred (see `resolveIcon`).
 */
import type * as Phaser from 'phaser';
import { paintTexture, type Painter } from '@/scenes/menu/paint';

const INK = 0x18141f;
const WHITE = 0xffffff;

/** Filled box with a 1 px ink outline. */
function box(p: Painter, x: number, y: number, w: number, h: number, fill: number, hi?: number): void {
  p.rect(x - 1, y - 1, w + 2, h + 2, INK);
  p.rect(x, y, w, h, fill);
  if (hi !== undefined) p.rect(x, y, w, 2, hi);
}

function ball(p: Painter, cx: number, cy: number, r: number, fill: number, hi: number): void {
  p.disc(cx, cy, r + 1, INK);
  p.disc(cx, cy, r, fill);
  p.disc(cx - r / 3, cy - r / 3, Math.max(1, r / 3), hi);
}

export const PICTOGRAMS: Record<string, (p: Painter) => void> = {
  crate(p) {
    box(p, 8, 10, 32, 30, 0xcd683d, 0xe6904e);
    p.rect(8, 20, 32, 2, 0x7a3045);
    p.rect(8, 30, 32, 2, 0x7a3045);
    p.rect(22, 10, 4, 30, 0x7a3045);
    box(p, 17, 3, 14, 7, 0xf9c22b, 0xfbff86);
  },
  bullseye(p) {
    ball(p, 24, 24, 19, WHITE, WHITE);
    p.disc(24, 24, 15, 0xe83b3b);
    p.disc(24, 24, 11, WHITE);
    p.disc(24, 24, 7, 0xe83b3b);
    p.disc(24, 24, 3, 0xf9c22b);
  },
  footprints(p) {
    for (const [x, y] of [[8, 22], [26, 6]]) {
      box(p, x, y + 8, 12, 16, 0x4d9be6, 0x92c7f6);
      box(p, x + 1, y, 10, 8, 0x4d9be6, 0x92c7f6);
      for (let i = 0; i < 3; i++) p.rect(x + 1 + i * 4, y + 26, 3, 3, 0x4d9be6);
    }
  },
  donut(p) {
    ball(p, 24, 24, 19, 0xcd683d, 0xe6904e);
    p.disc(24, 24, 15, 0xf04f78);
    p.disc(24, 24, 6, INK);
    for (const [x, y, c] of [[14, 14, WHITE], [30, 12, 0xfbff86], [34, 26, WHITE], [18, 34, 0x4d9be6], [28, 35, 0xfbff86]] as const) p.rect(x, y, 4, 2, c);
  },
  horn(p) {
    p.span(14, 36, (y) => 10 + Math.abs(y - 25) * -0.2, (y) => 34 + Math.abs(y - 25) * 0.9, INK);
    p.span(16, 34, (y) => 12, (y) => 32 + Math.abs(y - 25) * 0.9, 0xe83b3b);
    box(p, 4, 19, 10, 12, 0x625565);
    for (const y of [6, 12]) p.rect(38, y + 14, 8, 2, 0xfbff86);
    p.rect(38, 24, 8, 2, 0xfbff86);
  },
  exit(p) {
    box(p, 8, 4, 32, 40, 0x1ebc73, 0x6bde8a);
    p.rect(12, 8, 24, 36, 0x0e5a3c);
    p.ascii(['..#..', '...#.', '#####', '...#.', '..#..'], { '#': 0xfbff86 }, 15, 20, 4);
  },
  ball(p) {
    ball(p, 24, 24, 14, WHITE, 0xc7dcd0);
    p.rect(8, 40, 32, 3, INK, 0.3);
  },
  shield(p) {
    box(p, 4, 18, 40, 12, 0x4d9be6, 0x92c7f6);
    p.rect(6, 26, 36, 2, 0x323353);
  },
  brick(p) {
    box(p, 4, 12, 40, 24, 0xe8751a, 0xf9a02b);
    p.rect(4, 22, 40, 2, 0xb45a12);
    p.rect(22, 12, 2, 10, 0xb45a12);
    p.rect(12, 24, 2, 12, 0xb45a12);
    p.rect(34, 24, 2, 12, 0xb45a12);
  },
  plank(p) {
    box(p, 3, 16, 42, 16, 0xd9964f, 0xf8d79a);
    for (const x of [10, 22, 34]) p.rect(x, 22, 2, 2, 0x5e3322);
    p.rect(3, 30, 42, 2, 0x9a5f34);
  },
  trophy(p) {
    box(p, 14, 6, 20, 18, 0xf9c22b, 0xfbff86);
    box(p, 4, 8, 8, 10, 0xf9c22b);
    box(p, 36, 8, 8, 10, 0xf9c22b);
    box(p, 21, 24, 6, 10, 0xf79617);
    box(p, 12, 34, 24, 8, 0xf79617, 0xf9c22b);
  },
  tnt(p) {
    box(p, 6, 12, 36, 28, 0xe83b3b, 0xf68181);
    p.rect(6, 22, 36, 8, WHITE);
    p.ascii(['###.###.#.#', '.#..#.#.###', '.#..#.#.#.#'].map((r) => r), { '#': INK }, 10, 22, 3);
    p.rect(23, 4, 2, 8, INK);
    p.rect(21, 2, 6, 3, 0xf9c22b);
  },
  crash(p) {
    const star = ['.....##.....', '.#...##...#.', '.##..##..##.', '..##.##.##..', '...######...', '############', '############', '...######...', '..##.##.##..', '.##..##..##.', '.#...##...#.', '.....##.....'];
    p.ascii(star, { '#': INK }, 0, 0, 4);
    p.ascii(star, { '#': 0xf9c22b }, 1, 1, 4);
    p.disc(24, 24, 9, INK);
    p.disc(24, 24, 7, 0xe83b3b);
    p.disc(22, 22, 2, 0xf68181);
  },
  heart(p) {
    p.ascii(['.##...##.', '####.####', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'], { '#': 0xe83b3b }, 6, 8, 4);
    p.rect(10, 12, 6, 4, 0xf68181);
  },
  wall(p) {
    box(p, 3, 6, 42, 36, 0x625565, 0x7f708a);
    for (const y of [16, 26, 36]) p.rect(3, y, 42, 2, INK);
    for (const [x, y] of [[14, 6], [30, 6], [22, 18], [8, 28], [34, 28]]) p.rect(x, y + 2, 2, 10, INK);
  },
  question(p) {
    ball(p, 24, 24, 18, 0x625565, 0x7f708a);
    p.ascii(['.###.', '#...#', '...#.', '..#..', '.....', '..#..'], { '#': WHITE }, 14, 12, 4);
  },
};

export type PictogramName = keyof typeof PICTOGRAMS;

/** Paints (once) and returns the texture key for a pictogram. Unknown names give a question mark. */
export function pictogramKey(scene: Phaser.Scene, name: string): string {
  const paint = PICTOGRAMS[name] ?? PICTOGRAMS.question;
  return paintTexture(scene, `rc_pg_${PICTOGRAMS[name] ? name : 'question'}`, 48, 48, paint);
}
