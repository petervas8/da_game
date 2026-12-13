/**
 * Code-drawn menu art used until (or instead of) painted files: one emblem card per game
 * (240x135, the exact half-size of a 480x270 preview) and 16 px main-menu icons.
 * Palette colours only, whole pixels, heroes stamped straight from their atlases.
 */
import type * as Phaser from 'phaser';
import type { GameId } from '@/core/contracts';
import { atlasKeyFor } from '@/data/characters';
import { paintTexture, hash01, type Painter } from './paint';

export const EMBLEM_W = 240;
export const EMBLEM_H = 135;

const K = 0x18141f; // ink

/** Accent colour per game (card label bar, detail panel trim). */
export const GAME_ACCENT: Record<GameId, number> = {
  'maze-mayhem': 0x1ebc73,
  'bridge-brawl': 0xf79617,
  'trigger-frenzy': 0xe83b3b,
  'chaos-crew': 0xf04f78,
  'bomb-squad': 0x4d9be6,
  'action-arena': 0xa884f3,
};

function vbands(p: Painter, cols: number[], y0 = 0, y1 = EMBLEM_H): void {
  const h = Math.ceil((y1 - y0) / cols.length);
  cols.forEach((c, i) => p.rect(0, y0 + i * h, EMBLEM_W, h, c));
}

function hero(p: Painter, scene: Phaser.Scene, id: string, frame: string, feetX: number, feetY: number, flip = false, variant = 0): void {
  // atlas cell is 96x96 with feet at (48, 88)
  p.stamp(scene, atlasKeyFor(id, variant), frame, feetX - 48, feetY - 88, 1, flip);
}

function paintMaze(p: Painter, scene: Phaser.Scene): void {
  // hedge maze seen from above: dark hedges, pale paths in a loop-and-spur layout
  p.rect(0, 0, EMBLEM_W, EMBLEM_H, 0x165a4c);
  for (let i = 0; i < 90; i++) p.rect(hash01(i * 5) * EMBLEM_W, hash01(i * 5 + 1) * EMBLEM_H, 3, 2, 0x239063);
  const path = 0xb2ba90;
  const lanes: [number, number, number, number][] = [
    [12, 14, 216, 12], [12, 62, 216, 12], [12, 110, 216, 12],
    [12, 14, 12, 108], [216, 14, 12, 108], [84, 14, 12, 60], [144, 62, 12, 60],
    [48, 62, 12, 60], [180, 14, 12, 60],
  ];
  for (const [x, y, w, h] of lanes) {
    p.rect(x - 1, y - 1, w + 2, h + 2, 0x374e4a);
  }
  for (const [x, y, w, h] of lanes) {
    p.rect(x, y, w, h, path);
    p.rect(x, y, w, 1, 0xcddf6c);
  }
  // stamped tiles: red trail along the top lane, blue along the middle
  for (let x = 14; x < 120; x += 12) p.rect(x, 17, 8, 6, 0xe83b3b, 0.75);
  for (let x = 98; x < 214; x += 12) p.rect(x, 65, 8, 6, 0x4d9be6, 0.75);
  p.rect(0, 0, EMBLEM_W, EMBLEM_H, K, 0.15);
  hero(p, scene, 'mcpain', 'run_1', 70, 122);
  hero(p, scene, 'tuxinator', 'run_3', 186, 122, true);
}

function paintBridge(p: Painter, scene: Phaser.Scene): void {
  vbands(p, [0x0b8a8f, 0x0eaf9b, 0x30e1b9]);
  // canyon walls
  p.span(40, EMBLEM_H, () => 0, (y) => 40 + (y - 40) * 0.25, 0x9e4539);
  p.span(40, EMBLEM_H, (y) => EMBLEM_W - 40 - (y - 40) * 0.25, () => EMBLEM_W, 0x9e4539);
  p.rect(0, 40, 40, 3, 0xcd683d);
  p.rect(EMBLEM_W - 40, 40, 40, 3, 0xcd683d);
  p.rect(40, 100, 160, 35, 0x7a3045);
  // rope bridge planks
  for (let x = 30; x < 210; x += 10) {
    const sag = Math.round(Math.sin(((x - 30) / 180) * Math.PI) * 10);
    p.rect(x, 82 + sag, 8, 5, K);
    p.rect(x + 1, 82 + sag, 6, 4, 0xe6904e);
  }
  for (let x = 30; x < 210; x++) {
    const sag = Math.round(Math.sin(((x - 30) / 180) * Math.PI) * 10);
    p.rect(x, 64 + sag, 1, 1, 0x4c3e24);
  }
  hero(p, scene, 'governator', 'attack_1', 92, 88);
  hero(p, scene, 'bride', 'guard_0', 150, 90, true);
}

function paintTrigger(p: Painter, scene: Phaser.Scene): void {
  vbands(p, [0x3e3546, 0x4c3e24, 0x676633]);
  // catwalk rail
  p.rect(0, 104, EMBLEM_W, 4, 0x625565);
  for (let x = 4; x < EMBLEM_W; x += 16) p.rect(x, 108, 3, 27, 0x625565);
  // bullseye
  const cx = 160;
  const cy = 58;
  const rings = [0xffffff, 0xe83b3b, 0xffffff, 0xe83b3b, 0xffffff, 0xe83b3b];
  p.disc(cx, cy, 40, K);
  rings.forEach((c, i) => p.disc(cx, cy, 38 - i * 6, c));
  // paint splats
  for (let i = 0; i < 9; i++) {
    const a = hash01(i + 77) * Math.PI * 2;
    const r = 6 + hash01(i + 99) * 24;
    p.disc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2 + hash01(i + 5) * 4, i % 2 ? 0x91db69 : 0xa884f3);
  }
  hero(p, scene, 'riley', 'attack_1', 70, 120);
}

function paintChaos(p: Painter, scene: Phaser.Scene): void {
  vbands(p, [0x753c54, 0xa24b6f, 0xcf657f]);
  // confetti
  for (let i = 0; i < 60; i++) {
    const c = [0xf9c22b, 0x8fd3ff, 0xfdcbb0, 0x91db69][i % 4];
    p.rect(hash01(i * 3) * EMBLEM_W, hash01(i * 3 + 1) * 90, 2, 2, c);
  }
  // wedding cake
  const x = 178;
  p.rect(x - 22, 70, 44, 40, K);
  p.rect(x - 21, 71, 42, 38, 0xfdcbb0);
  p.rect(x - 15, 44, 30, 27, K);
  p.rect(x - 14, 45, 28, 26, 0xffffff);
  p.rect(x - 8, 26, 16, 19, K);
  p.rect(x - 7, 27, 14, 18, 0xfdcbb0);
  p.rect(x - 21, 71, 42, 3, 0xed8099);
  p.rect(x - 14, 45, 28, 3, 0xed8099);
  p.rect(0, 110, EMBLEM_W, 25, 0x45293f);
  // conga line
  hero(p, scene, 'bride', 'run_0', 44, 124);
  hero(p, scene, 'wuhoo', 'run_2', 84, 124);
  hero(p, scene, 'yeti', 'run_1', 126, 124);
}

function paintBomb(p: Painter, scene: Phaser.Scene): void {
  // grid floor
  for (let gy = 0; gy < 6; gy++) {
    for (let gx = 0; gx < 10; gx++) {
      const x = gx * 24;
      const y = gy * 24;
      const solid = gx % 2 === 1 && gy % 2 === 1;
      const crate = !solid && hash01(gx * 13 + gy * 5) > 0.72;
      p.rect(x, y, 24, 24, (gx + gy) % 2 ? 0x323353 : 0x383a5e);
      if (solid) {
        p.rect(x, y, 24, 24, 0x484a77);
        p.rect(x, y, 24, 3, 0x4d65b4);
        p.rect(x, y + 21, 24, 3, 0x2e222f);
      } else if (crate) {
        p.rect(x + 1, y + 1, 22, 22, K);
        p.rect(x + 2, y + 2, 20, 20, 0xcd683d);
        p.rect(x + 2, y + 2, 20, 2, 0xe6904e);
        p.rect(x + 11, y + 2, 2, 20, 0x9e4539);
      }
    }
  }
  p.rect(0, 0, EMBLEM_W, EMBLEM_H, K, 0.2);
  // big bomb
  const cx = 150;
  const cy = 70;
  p.disc(cx, cy, 28, K);
  p.disc(cx, cy, 26, 0x2e222f);
  p.disc(cx - 9, cy - 9, 7, 0x625565);
  p.rect(cx + 10, cy - 34, 12, 10, K);
  p.rect(cx + 12, cy - 32, 8, 6, 0x9babb2);
  p.rect(cx + 18, cy - 44, 2, 12, 0xab947a);
  p.disc(cx + 20, cy - 46, 5, 0xf79617);
  p.disc(cx + 20, cy - 46, 2, 0xfbff86);
  hero(p, scene, 'germinator', 'run_1', 66, 122);
}

function paintArena(p: Painter, scene: Phaser.Scene): void {
  vbands(p, [0x323353, 0x45293f, 0x6b3e75]);
  // neon skyline
  for (let x = 0; x < EMBLEM_W; x += 22) {
    const h = 20 + Math.floor(hash01(x) * 40);
    p.rect(x, 96 - h, 18, h, 0x2e222f);
    if (hash01(x + 9) > 0.5) p.rect(x + 4, 96 - h + 6, 8, 2, 0xf04f78);
  }
  // rooftop platform
  p.rect(14, 104, 212, 4, 0xc7dcd0);
  p.rect(14, 108, 212, 27, 0x3e3546);
  p.rect(14, 103, 212, 1, K);
  // VS burst
  const cx = 120;
  const cy = 50;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    for (let r = 6; r < 24; r++) p.rect(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2, 2, r < 16 ? 0xfbff86 : 0xf9c22b);
  }
  hero(p, scene, 'deadfool', 'attack_1', 76, 104);
  hero(p, scene, 'ian', 'special_0', 166, 104, true);
}

const PAINTERS: Record<GameId, (p: Painter, scene: Phaser.Scene) => void> = {
  'maze-mayhem': paintMaze,
  'bridge-brawl': paintBridge,
  'trigger-frenzy': paintTrigger,
  'chaos-crew': paintChaos,
  'bomb-squad': paintBomb,
  'action-arena': paintArena,
};

/** Texture key of the code-drawn emblem for a game (240x135). */
export function emblemKey(scene: Phaser.Scene, id: GameId): string {
  return paintTexture(scene, `mn_emblem_${id}`, EMBLEM_W, EMBLEM_H, (p) => PAINTERS[id](p, scene));
}

// ---------------------------------------------------------------------------
// Main menu icons, 16x16 (shown at x2)
// ---------------------------------------------------------------------------

export type MenuIconId = 'quickplay' | 'tournament' | 'gallery' | 'settings' | 'controls' | 'credits';

const ICON_COLORS: Record<string, number> = {
  k: K, w: 0xffffff, Y: 0xfbff86, y: 0xf9c22b, o: 0xf79617, g: 0x9babb2, G: 0x625565,
  r: 0xe83b3b, b: 0x4d9be6, B: 0x323353, p: 0xa884f3, s: 0xfdcbb0,
};

export const ICON_ROWS: Partial<Record<MenuIconId, readonly string[]>> = {
  quickplay: [
    '................',
    '.kkkkkkkkkkkkkk.',
    '.kYYkkYYkkYYkkk.',
    '.kkYYkkYYkkYYkk.',
    '.kkkkkkkkkkkkkk.',
    '................',
    '.kkkkkkkkkkkkkk.',
    '.kYYkkYYkkYYkkk.',
    '.kkYYkkYYkkYYkk.',
    '.kkkkkkkkkkkkkk.',
    '.kGGGGGGGGGGGGk.',
    '.kGwwwwwwwGGGGk.',
    '.kGGGGGGGGGGGGk.',
    '.kGwwwwwGGGGGGk.',
    '.kkkkkkkkkkkkkk.',
    '................',
  ],
  tournament: [
    '................',
    '...kkkkkkkkkk...',
    '.kkkYYYYYYyykkk.',
    'k.kkYYYYYYyykk.k',
    'k.kkYYYYYYyykk.k',
    '.kkkYYYYYYyykkk.',
    '...kYYYYYYyyk...',
    '....kYYYYyyk....',
    '.....kkYykk.....',
    '......kYyk......',
    '......kYyk......',
    '....kkyyyykk....',
    '...kGGGGGGGGk...',
    '...kGGGGGGGGk...',
    '...kkkkkkkkkk...',
    '................',
  ],
  gallery: [
    '................',
    'kkkkkkkkkkkkkkkk',
    'koooooooooooooyk',
    'kobbbbbbbbbbbbok',
    'kobbbbbkkbbbbbok',
    'kobbbbkwwkbbbbok',
    'kobbbbkwwkbbbbok',
    'kobbbbbkkbbbbbok',
    'kobbbkkrrkkbbbok',
    'kobbkrrrrrrkbbok',
    'kobbkrrrrrrkbbok',
    'kobbkrrrrrrkbbok',
    'kooooooooooooook',
    'kkkkkkkkkkkkkkkk',
    '................',
    '................',
  ],
};

function paintGear(p: Painter): void {
  const teeth: [number, number][] = [[6, 0], [6, 12], [0, 6], [12, 6], [1, 1], [11, 1], [1, 11], [11, 11]];
  for (const [x, y] of teeth) p.rect(x, y, 4, 4, K);
  p.disc(8, 8, 7, K);
  for (const [x, y] of teeth) p.rect(x + 1, y + 1, 2, 2, 0x9babb2);
  p.disc(8, 8, 6, 0x9babb2);
  p.rect(4, 4, 4, 2, 0xc7dcd0);
  p.disc(8, 8, 3, K);
  p.disc(8, 8, 1.5, 0x2e222f);
}

function paintPad(p: Painter): void {
  p.rect(1, 4, 14, 8, K);
  p.rect(0, 6, 16, 8, K);
  p.rect(2, 5, 12, 6, 0x9babb2);
  p.rect(1, 7, 14, 6, 0x9babb2);
  p.rect(1, 12, 4, 1, K);
  p.rect(11, 12, 4, 1, K);
  p.rect(2, 5, 12, 1, 0xc7dcd0);
  // d-pad
  p.rect(4, 7, 1, 3, K);
  p.rect(3, 8, 3, 1, K);
  // buttons
  p.rect(11, 7, 2, 2, 0xe83b3b);
  p.rect(9, 9, 2, 2, 0x4d9be6);
}

function paintReel(p: Painter): void {
  p.rect(9, 11, 7, 4, K);
  p.rect(10, 12, 6, 2, 0x625565);
  p.disc(7, 7, 7, K);
  p.disc(7, 7, 6, 0x9babb2);
  for (const [x, y] of [[7, 3.5], [3.5, 7], [10.5, 7], [7, 10.5]] as [number, number][]) p.disc(x, y, 1.6, K);
  p.disc(7, 7, 1, 0x2e222f);
}

/** Texture key of a 16x16 menu icon. */
export function menuIconKey(scene: Phaser.Scene, id: MenuIconId): string {
  return paintTexture(scene, `mn_icon_${id}`, 16, 16, (p) => {
    const rows = ICON_ROWS[id];
    if (rows) p.ascii(rows, ICON_COLORS, 0, 0);
    else if (id === 'settings') paintGear(p);
    else if (id === 'controls') paintPad(p);
    else paintReel(p);
  });
}
