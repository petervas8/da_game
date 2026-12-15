/**
 * Building-trick extras painted in code: the coloured tags that tell which two vents belong
 * together, and the puff of the Tropic Blunder smoke machine cloud. The trick sprites themselves
 * (vent, bookcase, slime, coin, smoke machine) are frames of each building's trick atlas (kit.ts).
 */
import type * as Phaser from 'phaser';
import { Buf, bufTexture, INK } from './buf';

/** Colour of vent pair k: the tag tells which two vents belong together. */
export const VENT_PAIR_COLORS = [0xf9c22b, 0x8fd3ff, 0xed8099, 0x1ebc73] as const;

export function ventTagKey(pair: number): string {
  return `mm_vent_tag_${pair % VENT_PAIR_COLORS.length}`;
}

export const SMOKE_PUFF = 'mm_smoke_puff';

function paintTag(b: Buf, col: number): void {
  for (let y = 0; y < 9; y++) {
    const w = 4 - Math.abs(4 - y);
    b.rect(5 - w, y + 1, w * 2 + 1, 1, col);
  }
  b.outline(INK);
}

/** Paint every trick extra whose file is not shipped (ensureTexture keeps loaded files). */
export function ensureStoryArt(scene: Phaser.Scene): void {
  VENT_PAIR_COLORS.forEach((col, k) => bufTexture(scene, ventTagKey(k), 11, 11, (b) => paintTag(b, col)));
  bufTexture(scene, SMOKE_PUFF, 24, 16, (b) => {
    b.ellipse(12, 9, 11, 6.5, 0xc7dcd0, 200);
    b.ellipse(9, 7, 6, 4.5, 0xffffff, 210);
    b.ellipse(16, 8, 5, 4, 0xffffff, 190);
  });
}
