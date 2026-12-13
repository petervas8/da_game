/**
 * Code-drawn lobby art: big player badges (P-number on the player's shape) and device pictures
 * (gamepad, keyboard half, CPU robot, join plus). Palette colours, ink outlines, whole pixels.
 */
import type * as Phaser from 'phaser';
import { PLAYER_COLORS, PLAYER_COLORS_DARK, PLAYER_SHAPES } from '@/core/contracts';
import { paintTexture, type Painter } from './paint';

const K = 0x18141f;

/** Fill a shape (circle/diamond/triangle/square) inside a w x h box with an outline of `o` px. */
function shape(p: Painter, kind: (typeof PLAYER_SHAPES)[number], x: number, y: number, w: number, h: number, color: number): void {
  switch (kind) {
    case 'circle':
      p.ellipse(x, y, w, h, color);
      break;
    case 'square':
      p.rect(x + 2, y + 2, w - 4, h - 4, color);
      break;
    case 'diamond':
      p.span(y, y + h, (yy) => x + w / 2 - (w / 2) * (1 - Math.abs((yy + 0.5 - y - h / 2) / (h / 2))), (yy) => x + w / 2 + (w / 2) * (1 - Math.abs((yy + 0.5 - y - h / 2) / (h / 2))), color);
      break;
    case 'triangle':
      p.span(y, y + h, (yy) => x + w / 2 - (w / 2) * ((yy + 1 - y) / h), (yy) => x + w / 2 + (w / 2) * ((yy + 1 - y) / h), color);
      break;
  }
}

/** 56x52 badge: the player's shape in colour with a 2 px ink rim. The P-number is drawn on top as text. */
export function bigBadgeKey(scene: Phaser.Scene, index: number): string {
  const kind = PLAYER_SHAPES[index];
  return paintTexture(scene, `mn_badge_${index}`, 56, 52, (p) => {
    shape(p, kind, 0, 0, 56, 52, K);
    shape(p, kind, 3, 3, 50, 46, PLAYER_COLORS[index]);
    // light top edge
    p.rect(14, kind === 'triangle' ? 14 : 5, 28, 2, 0xffffff, 0.35);
  });
}

/** Where the P-number sits inside the badge (triangles carry it low). */
export function badgeLabelY(index: number): number {
  return PLAYER_SHAPES[index] === 'triangle' ? 24 : 15;
}

export function gamepadArtKey(scene: Phaser.Scene, index: number): string {
  return paintTexture(scene, `mn_pad_${index}`, 128, 84, (p) => {
    const grip = PLAYER_COLORS[index];
    const gripDark = PLAYER_COLORS_DARK[index];
    // grips
    p.ellipse(4, 26, 44, 58, K);
    p.ellipse(80, 26, 44, 58, K);
    p.ellipse(7, 29, 38, 52, grip);
    p.ellipse(83, 29, 38, 52, grip);
    p.ellipse(10, 60, 30, 18, gripDark);
    p.ellipse(88, 60, 30, 18, gripDark);
    // body
    p.rect(18, 12, 92, 46, K);
    p.ellipse(12, 10, 104, 40, K);
    p.rect(21, 15, 86, 40, 0xc7dcd0);
    p.ellipse(15, 13, 98, 34, 0xc7dcd0);
    p.rect(26, 15, 76, 3, 0xffffff);
    // d-pad
    p.rect(26, 30, 22, 8, K);
    p.rect(33, 23, 8, 22, K);
    p.rect(27, 31, 20, 6, 0x3e3546);
    p.rect(34, 24, 6, 20, 0x3e3546);
    // face buttons
    const btn: [number, number, number][] = [[92, 22, 0xe83b3b], [102, 31, 0xf9c22b], [82, 31, 0x4d9be6], [92, 40, 0x1ebc73]];
    for (const [x, y, c] of btn) {
      p.disc(x, y, 5, K);
      p.disc(x, y, 4, c);
    }
    // sticks
    for (const x of [50, 74]) {
      p.disc(x, 50, 9, K);
      p.disc(x, 50, 8, 0x625565);
      p.disc(x, 49, 5, 0x3e3546);
    }
    // centre lights
    for (let i = 0; i < 4; i++) p.rect(54 + i * 6, 22, 4, 3, i === index ? grip : 0x9babb2);
  });
}

export function keyboardArtKey(scene: Phaser.Scene, half: 'kb1' | 'kb2', index: number): string {
  return paintTexture(scene, `mn_kb_${half}_${index}`, 136, 72, (p) => {
    const hl = PLAYER_COLORS[index];
    p.rect(0, 10, 136, 56, K);
    p.rect(2, 12, 132, 52, 0x4d65b4);
    p.rect(2, 12, 132, 3, 0x8fd3ff);
    p.rect(2, 60, 132, 4, 0x323353);
    // cable
    p.rect(64, 0, 3, 11, K);
    const rows = 4;
    for (let r = 0; r < rows; r++) {
      const off = r * 3;
      for (let k = 0; k < 11; k++) {
        const x = 7 + off + k * 11;
        const y = 18 + r * 10;
        if (x + 9 > 130) continue;
        // which half of the board the seat owns: kb1 = WASD side, kb2 = arrows/right side
        const mine = half === 'kb1' ? k < 5 : k >= 6;
        p.rect(x, y, 9, 8, K);
        p.rect(x + 1, y, 7, 6, mine ? hl : 0xc7dcd0);
        p.rect(x + 1, y + 6, 7, 1, mine ? PLAYER_COLORS_DARK[index] : 0x9babb2);
      }
    }
    // space bar
    p.rect(40, 56, 56, 6, K);
    p.rect(41, 56, 54, 4, 0xc7dcd0);
  });
}

export function cpuArtKey(scene: Phaser.Scene, index: number): string {
  return paintTexture(scene, `mn_cpu_${index}`, 112, 88, (p) => {
    // antenna
    p.rect(54, 4, 4, 14, K);
    p.disc(56, 6, 6, K);
    p.disc(56, 6, 4, 0xe83b3b);
    // ears
    p.rect(4, 36, 16, 26, K);
    p.rect(92, 36, 16, 26, K);
    p.rect(6, 38, 12, 22, 0x625565);
    p.rect(94, 38, 12, 22, 0x625565);
    // head
    p.rect(16, 18, 80, 64, K);
    p.rect(19, 21, 74, 58, 0xf9c22b);
    p.rect(19, 21, 74, 4, 0xfbff86);
    p.rect(19, 73, 74, 6, 0xf79617);
    // screen
    p.rect(27, 30, 58, 34, K);
    p.rect(29, 32, 54, 30, 0x2e222f);
    // happy eyes ^ ^
    for (const ex of [38, 62]) {
      for (let i = 0; i < 6; i++) {
        p.rect(ex + i, 46 - i, 2, 2, 0xfbff86);
        p.rect(ex + 12 - i, 46 - i, 2, 2, 0xfbff86);
      }
    }
    void index;
  });
}

export function plusArtKey(scene: Phaser.Scene): string {
  return paintTexture(scene, 'mn_plus', 96, 96, (p) => {
    // spark lines
    const sparks: [number, number, number, number][] = [[10, 10, 8, 3], [78, 10, 8, 3], [6, 46, 8, 3], [82, 46, 8, 3], [10, 82, 8, 3], [78, 82, 8, 3], [44, 0, 3, 8], [44, 88, 3, 8]];
    for (const [x, y, w, h] of sparks) p.rect(x, y, w, h, 0xf9c22b);
    p.rect(34, 16, 28, 64, K);
    p.rect(16, 34, 64, 28, K);
    p.rect(37, 19, 22, 58, 0xfdcbb0);
    p.rect(19, 37, 58, 22, 0xfdcbb0);
    // dotted texture
    for (let y = 21; y < 76; y += 4) for (let x = 39; x < 58; x += 4) p.rect(x, y, 1, 1, 0xe6904e);
    for (let y = 39; y < 58; y += 4) for (let x = 21; x < 76; x += 4) p.rect(x, y, 1, 1, 0xe6904e);
    p.rect(37, 19, 22, 2, 0xffffff);
    p.rect(19, 37, 18, 2, 0xffffff);
    p.rect(59, 37, 18, 2, 0xffffff);
  });
}
