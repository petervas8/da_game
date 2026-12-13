/**
 * Shared Bomb Squad sprites (ART_NEEDS 2 and 3), painted in code with the ART_NEEDS frame names.
 * Danger look for bombs, flames and the steel target; collectible look for power-ups.
 */
import { PLAYER_COLORS, PLAYER_SHAPES } from '@/core/contracts';
import { INK, type FrameDef, type Pix } from './pix';

const W = 0xffffff;
const YEL = 0xf9c22b;
const ORA = 0xf79617;
const RED_O = 0xfb6b1d;
const PALE = 0xfbff86;

const f = (name: string, w: number, h: number, draw: (p: Pix) => void): FrameDef => ({ name, w, h, draw });

// ---------------------------------------------------------------- shapes

type Shape = (typeof PLAYER_SHAPES)[number];

function shapeMark(p: Pix, cx: number, cy: number, shape: Shape, c: number): void {
  switch (shape) {
    case 'circle': p.disc(cx, cy, 3.6, c); break;
    case 'diamond': p.poly([[cx, cy - 4.5], [cx + 4.5, cy], [cx, cy + 4.5], [cx - 4.5, cy]], c); break;
    case 'triangle': p.poly([[cx, cy - 4], [cx + 4.5, cy + 4], [cx - 4.5, cy + 4]], c); break;
    default: p.rect(cx - 3, cy - 3, 7, 7, c); break;
  }
}

// ---------------------------------------------------------------- bombs

const BX = 24;
const BY = 28;
const BR = 14;

function bombBody(p: Pix): void {
  p.disc(BX, BY, BR, 0x3e3546);
  // lower-right core shade, upper-left rim light, specular
  p.ellipse(BX + 3, BY + 3, BR - 3, BR - 3, 0x2e222f, true);
  p.ellipse(BX - 1, BY - 1, BR - 3, BR - 3, 0x3e3546, true);
  for (let a = 200; a <= 270; a += 3) {
    const r = (a * Math.PI) / 180;
    p.over(BX + Math.cos(r) * (BR - 2), BY + Math.sin(r) * (BR - 2), 0x7f708a);
  }
  p.rect(BX - 7, BY - 8, 3, 3, W).set(BX - 8, BY - 6, 0xc7dcd0).set(BX - 4, BY - 9, 0xc7dcd0);
  // fuse cap
  p.rect(BX - 3, BY - BR - 3, 7, 5, 0x625565);
  p.rect(BX - 3, BY - BR - 3, 7, 1, 0x9babb2);
}

function fuse(p: Pix, k: number): void {
  p.line(BX + 1, BY - BR - 4, BX + 3, BY - BR - 8, 0xab947a);
  p.line(BX + 3, BY - BR - 8, BX + 7, BY - BR - 10, 0xab947a);
  const sx = BX + 8;
  const sy = BY - BR - 11;
  const s = [3, 4, 2][k];
  const core = [W, PALE, YEL][k];
  const ray = [YEL, ORA, RED_O][k];
  p.line(sx - s, sy, sx + s, sy, ray).line(sx, sy - s, sx, sy + s, ray);
  if (k !== 2) p.set(sx - s + 1, sy - s + 1, ray).set(sx + s - 1, sy + s - 1, ray).set(sx + s - 1, sy - s + 1, ray).set(sx - s + 1, sy + s - 1, ray);
  p.rect(sx - 1, sy - 1, 3, 3, core);
}

function bombFrame(k: number) {
  return (p: Pix) => {
    bombBody(p);
    p.outline();
    fuse(p, k);
  };
}

function bombBand(player: number) {
  return (p: Pix) => {
    const col = PLAYER_COLORS[player];
    // band clipped to the body: owner at a glance, shape so colour is never alone
    for (let y = BY - 1; y <= BY + 4; y++) {
      for (let x = BX - BR; x <= BX + BR; x++) {
        const dx = x + 0.5 - BX;
        const dy = y + 0.5 - BY;
        if (dx * dx + dy * dy <= (BR - 0.5) * (BR - 0.5)) p.set(x, y, y === BY + 4 ? INK : col);
      }
    }
    p.rect(BX - 6, BY - 4, 13, 12, INK);
    p.rect(BX - 5, BY - 3, 11, 10, col);
    shapeMark(p, BX, BY + 2, PLAYER_SHAPES[player], W);
  };
}

function bombFlash(p: Pix): void {
  bombBody(p);
  p.outline(W);
  for (let i = 0; i < p.data.length; i++) if (p.data[i] !== -1) p.data[i] = W;
}

// ---------------------------------------------------------------- flames

/** Flame cross-section half heights for burst, full, flicker, dying. */
const HH = [13, 17, 15, 9];

function wave(x: number, k: number): number {
  return Math.round(Math.sin((x + k * 7) * 0.55) * 1.4 + Math.sin((x * 1.7 + k * 3) * 0.3));
}

function flameColors(k: number): [number, number, number, number] {
  return k === 3 ? [RED_O, ORA, YEL, PALE] : [RED_O, ORA, YEL, W];
}

/** Paint a flame band along x with half height `h(x)`. Layers: outer, mid, inner, core. */
function band(p: Pix, k: number, h: (x: number) => number, x0: number, x1: number, cy = 24): void {
  const [outer, mid, inner, core] = flameColors(k);
  for (let x = x0; x <= x1; x++) {
    const hh = h(x);
    if (hh <= 0) continue;
    const w = wave(x, k);
    const layers: [number, number][] = [[hh + w, outer], [hh - 3, mid], [hh - 7, inner], [hh - 11, core]];
    for (const [r, c] of layers) if (r > 0) for (let y = cy - r; y <= cy + r; y++) p.set(x, y, c);
  }
}

function flameMid(k: number) {
  return (p: Pix) => {
    band(p, k, () => HH[k], 0, 47);
    p.outline();
    if (k === 3) for (const [x, y] of [[8, 14], [30, 33], [40, 15]]) p.rect(x, y, 2, 2, 0x625565);
  };
}

function flameTip(k: number) {
  return (p: Pix) => {
    const full = 22;
    band(p, k, (x) => (x < full ? HH[k] : Math.round(HH[k] * Math.sqrt(Math.max(0, 1 - (x - full) / (46 - full))))), 0, 46);
    p.outline();
  };
}

function flameCenter(k: number) {
  return (p: Pix) => {
    const [outer, mid, inner, core] = flameColors(k);
    band(p, k, () => HH[k], 0, 47);
    // vertical band: same profile, transposed
    for (let y = 0; y < 48; y++) {
      const hh = HH[k] + wave(y, k + 2);
      const layers: [number, number][] = [[hh, outer], [HH[k] - 3, mid], [HH[k] - 7, inner], [HH[k] - 11, core]];
      for (const [r, c] of layers) if (r > 0) for (let x = 24 - r; x <= 24 + r; x++) p.set(x, y, c);
    }
    const R = HH[k] + 5;
    p.disc(24, 24, R, outer).disc(24, 24, R - 3, mid).disc(24, 24, R - 7, inner);
    if (R - 11 > 0) p.disc(24, 24, R - 11, core);
    p.outline();
  };
}

// ---------------------------------------------------------------- power-ups

function token(p: Pix): void {
  p.disc(24, 25, 15, 0xfbb954);
  p.ellipse(25, 26, 13, 13, 0xe6904e, true);
  p.ellipse(23, 24, 12, 12, 0xfbb954, true);
  p.ellipse(22, 22, 9, 9, PALE, true);
  p.ellipse(24, 25, 11, 11, 0xfbb954, true);
}

function puBomb(p: Pix): void {
  token(p);
  p.disc(21, 28, 8, 0x3e3546);
  p.disc(23, 30, 6, 0x2e222f, true);
  p.rect(17, 24, 2, 2, W);
  p.rect(19, 18, 4, 3, 0x625565);
  // big plus
  p.rect(30, 12, 4, 12, INK).rect(26, 16, 12, 4, INK);
  p.rect(31, 13, 2, 10, W).rect(27, 17, 10, 2, W);
  p.outline();
}

function puRange(p: Pix): void {
  token(p);
  // flame tongue that rises out of the token (silhouette)
  p.poly([[24, 3], [33, 16], [35, 28], [30, 37], [18, 37], [13, 28], [16, 18], [21, 22]], RED_O);
  p.poly([[24, 12], [30, 22], [30, 30], [26, 35], [20, 35], [17, 29], [19, 23], [22, 26]], ORA);
  p.poly([[24, 20], [27, 28], [25, 34], [21, 33], [20, 29]], YEL);
  p.rect(22, 31, 3, 2, W);
  // arrow up on the right
  p.rect(37, 20, 3, 13, INK).poly([[34, 21], [38.5, 14], [43, 21]], INK);
  p.rect(38, 21, 1, 11, W).poly([[36, 20], [38.5, 16], [41, 20]], W);
  p.outline();
}

function puSpeed(p: Pix): void {
  token(p);
  // winged boot
  p.poly([[17, 14], [26, 14], [26, 28], [35, 30], [36, 36], [15, 36]], 0x4d9be6);
  p.rect(15, 33, 22, 3, W);
  p.rect(17, 14, 9, 2, 0x8fd3ff);
  // wing sticks out of the token on the left
  p.poly([[16, 18], [3, 12], [6, 18], [2, 21], [7, 24], [4, 28], [16, 26]], W);
  p.line(6, 18, 14, 20, 0xc7dcd0).line(7, 24, 14, 24, 0xc7dcd0);
  p.outline();
}

function puKick(p: Pix): void {
  token(p);
  // boot swinging into a small bomb that pokes out right
  p.poly([[10, 12], [18, 12], [19, 26], [28, 28], [28, 34], [9, 34]], 0xe83b3b);
  p.rect(9, 31, 19, 3, 0x6e2727);
  p.rect(11, 12, 7, 2, 0xf68181);
  p.disc(37, 25, 7, 0x3e3546);
  p.disc(39, 27, 5, 0x2e222f, true);
  p.rect(34, 22, 2, 2, W);
  for (const [x, y] of [[30, 17], [31, 20], [29, 14]]) p.rect(x, y, 2, 2, W);
  p.outline();
}

function puShield(p: Pix): void {
  // a hexagon instead of the round token: different silhouette
  const hex = (r: number): [number, number][] => [0, 1, 2, 3, 4, 5].map((i) => {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    return [24 + Math.cos(a) * r, 25 + Math.sin(a) * r];
  });
  p.poly(hex(17), 0x4d9be6);
  p.poly(hex(13), 0x8fd3ff);
  p.poly([[24, 13], [33, 17], [32, 28], [24, 36], [16, 28], [15, 17]], 0x4d65b4);
  p.poly([[24, 13], [33, 17], [32, 28], [24, 36]], 0x484a77);
  p.rect(23, 17, 2, 14, PALE).rect(18, 22, 12, 2, PALE);
  p.set(12, 17, W).set(13, 16, W).set(14, 15, W);
  p.outline();
}

function puGlow(k: number) {
  return (p: Pix) => {
    const r = k ? 21 : 19;
    for (let y = 0; y < 48; y++) {
      for (let x = 0; x < 48; x++) {
        const d = Math.hypot(x + 0.5 - 24, (y + 0.5 - 27) * 1.6);
        if (d <= r && d > r - 3) p.set(x, y, PALE, 170);
        else if (d <= r - 3) p.set(x, y, PALE, 60);
      }
    }
  };
}

function sparkle(k: number) {
  return (p: Pix) => {
    const s = [2, 4, 6, 3][k];
    p.line(8 - s, 8, 8 + s, 8, W).line(8, 8 - s, 8, 8 + s, W);
    if (k === 2) p.set(7, 7, W).set(9, 9, W).set(9, 7, W).set(7, 9, W);
  };
}

// ---------------------------------------------------------------- sudden death, shield, warp

function steelBlock(p: Pix): void {
  p.rect(0, 0, 48, 48, INK);
  p.rect(1, 1, 46, 35, 0x9babb2);
  p.rect(1, 1, 46, 2, W);
  p.rect(1, 1, 1, 35, 0xc7dcd0);
  p.rect(5, 6, 38, 1, 0x7f708a).rect(5, 30, 38, 1, 0x7f708a);
  for (const [x, y] of [[4, 4], [41, 4], [4, 31], [41, 31], [22, 4], [22, 31]]) p.rect(x, y, 3, 3, 0x625565).set(x, y, W);
  // hazard stripes on the front face: "this is not a wall you know"
  for (let y = 36; y < 47; y++) for (let x = 1; x < 47; x++) p.set(x, y, Math.floor((x + y) / 5) % 2 ? YEL : 0x2e222f);
  p.rect(1, 36, 46, 1, INK);
}

function steelTarget(k: number) {
  return (p: Pix) => {
    for (let i = 0; i < 48; i++) {
      for (const [x, y] of [[i, 0], [i, 47], [0, i], [47, i], [i, 1], [i, 46], [1, i], [46, i]]) {
        const on = Math.floor(i / 6) % 2 === k;
        p.set(x, y, on ? 0xe83b3b : W);
      }
    }
    // corner brackets inside
    for (const [x, y, dx, dy] of [[4, 4, 1, 1], [43, 4, -1, 1], [43, 43, -1, -1], [4, 43, 1, -1]]) {
      for (let j = 0; j < 8; j++) {
        p.rect(x + dx * j, y, 2, 2, 0xe83b3b);
        p.rect(x, y + dy * j, 2, 2, 0xe83b3b);
      }
    }
  };
}

function steelShadow(p: Pix): void {
  p.ellipse(24, 26, 21, 16, INK, false, 210);
}

function shieldBubble(k: number) {
  return (p: Pix) => {
    const hex = (r: number): [number, number][] => [0, 1, 2, 3, 4, 5].map((i) => {
      const a = (Math.PI / 3) * i;
      return [32 + Math.cos(a) * r, 32 + Math.sin(a) * r * 0.95];
    });
    p.poly(hex(30), 0x8fd3ff);
    p.poly(hex(28), 0x4d9be6);
    for (let i = 0; i < p.data.length; i++) {
      if (p.data[i] === 0x4d9be6) p.alpha[i] = 40;
      else if (p.data[i] === 0x8fd3ff) p.alpha[i] = 220;
    }
    const sx = 14 + k * 3;
    p.line(sx, 18, sx + 6, 12, W).line(sx + 1, 19, sx + 7, 13, W);
  };
}

function warp(p: Pix): void {
  for (let y = 0; y < 96; y++) {
    const a = Math.round(255 * Math.min(1, y / 60));
    for (let x = 10; x < 38; x++) {
      const d = Math.abs(x + 0.5 - 24);
      const c = d < 4 ? W : d < 9 ? 0x8ff8e2 : 0x30e1b9;
      p.set(x, y, c, Math.round(a * (d < 9 ? 1 : 0.6)));
    }
  }
}

function tileFlash(p: Pix): void {
  p.disc(24, 24, 23, YEL);
}

export function spriteFrames(): FrameDef[] {
  return [
    ...[0, 1, 2].map((k) => f(`bomb_${k}`, 48, 48, bombFrame(k))),
    ...[0, 1, 2, 3].map((i) => f(`bomb_band_p${i + 1}`, 48, 48, bombBand(i))),
    f('bomb_flash', 48, 48, bombFlash),
    ...[0, 1, 2, 3].flatMap((k) => [
      f(`flame_center_${k}`, 48, 48, flameCenter(k)),
      f(`flame_mid_h_${k}`, 48, 48, flameMid(k)),
      f(`flame_tip_${k}`, 48, 48, flameTip(k)),
    ]),
    f('fx_explode_flash', 48, 48, tileFlash),
    f('pu_bomb', 48, 48, puBomb),
    f('pu_range', 48, 48, puRange),
    f('pu_speed', 48, 48, puSpeed),
    f('pu_kick', 48, 48, puKick),
    f('pu_shield', 48, 48, puShield),
    f('pu_glow_0', 48, 48, puGlow(0)),
    f('pu_glow_1', 48, 48, puGlow(1)),
    ...[0, 1, 2, 3].map((k) => f(`pu_sparkle_${k}`, 16, 16, sparkle(k))),
    ...[0, 1, 2].map((k) => f(`shield_bubble_${k}`, 64, 64, shieldBubble(k))),
    f('steel_block', 48, 48, steelBlock),
    f('steel_target_0', 48, 48, steelTarget(0)),
    f('steel_target_1', 48, 48, steelTarget(1)),
    f('steel_shadow', 48, 48, steelShadow),
    f('fx_warp', 48, 96, warp),
  ];
}

// ---------------------------------------------------------------- HUD icons (16x16)

function hudBomb(p: Pix): void {
  p.disc(7, 9, 5.5, 0x3e3546).rect(5, 6, 2, 2, W).rect(7, 2, 3, 2, 0x625565).set(11, 1, YEL).set(12, 2, ORA);
  p.outline();
}
function hudRange(p: Pix): void {
  p.poly([[8, 1], [13, 7], [13, 12], [10, 15], [5, 15], [2, 12], [3, 7], [6, 9]], RED_O);
  p.poly([[8, 6], [11, 11], [9, 14], [6, 14], [5, 11]], YEL);
  p.outline();
}
function hudSpeed(p: Pix): void {
  p.poly([[6, 2], [10, 2], [10, 9], [14, 10], [14, 14], [5, 14]], 0x4d9be6);
  p.rect(5, 12, 9, 2, W);
  p.poly([[6, 4], [1, 2], [2, 5], [0, 7], [6, 8]], W);
  p.outline();
}
function hudKick(p: Pix): void {
  p.poly([[1, 2], [5, 2], [6, 9], [10, 10], [10, 14], [1, 14]], 0xe83b3b);
  p.disc(13, 9, 3, 0x3e3546);
  p.outline();
}
function hudShield(p: Pix): void {
  p.poly([[8, 1], [14, 3], [13, 10], [8, 15], [3, 10], [2, 3]], 0x4d9be6);
  p.poly([[8, 1], [14, 3], [13, 10], [8, 15]], 0x4d65b4);
  p.rect(7, 4, 2, 8, PALE);
  p.outline();
}
function star(fill: number, rim: number) {
  return (p: Pix) => {
    const pts: [number, number][] = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (Math.PI / 5) * i;
      const r = i % 2 ? 3.2 : 7.6;
      pts.push([8 + Math.cos(a) * r, 8.6 + Math.sin(a) * r]);
    }
    p.poly(pts, rim);
    if (fill !== rim) {
      p.swap(rim, fill);
      p.set(6, 6, W).set(7, 5, W);
    }
    p.outline();
  };
}
function hudSkull(p: Pix): void {
  p.disc(8, 7, 6, 0xc7dcd0).rect(5, 11, 7, 4, 0xc7dcd0);
  p.rect(4, 6, 3, 3, INK).rect(9, 6, 3, 3, INK).rect(7, 10, 2, 1, INK);
  p.outline();
}
function hudOut(p: Pix): void {
  p.line(2, 2, 13, 13, 0xe83b3b, 3).line(13, 2, 2, 13, 0xe83b3b, 3);
  p.outline();
}
function hudClock(p: Pix): void {
  p.disc(8, 8, 7, W).disc(8, 8, 5.5, 0xc7dcd0, true);
  p.rect(7, 4, 2, 5, INK).rect(8, 8, 4, 2, INK);
  p.outline();
}

export function hudFrames(): FrameDef[] {
  return [
    f('hud_bomb', 16, 16, hudBomb),
    f('hud_range', 16, 16, hudRange),
    f('hud_speed', 16, 16, hudSpeed),
    f('hud_kick', 16, 16, hudKick),
    f('hud_shield', 16, 16, hudShield),
    f('hud_trophy', 16, 16, star(YEL, 0xf79617)),
    f('hud_trophy_empty', 16, 16, star(0x3e3546, 0x3e3546)),
    f('hud_skull', 16, 16, hudSkull),
    f('hud_out', 16, 16, hudOut),
    f('hud_clock', 16, 16, hudClock),
  ];
}
