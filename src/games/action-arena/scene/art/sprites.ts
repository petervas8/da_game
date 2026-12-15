/**
 * Code-drawn stand-ins for the `arena_sprites` atlas (ART_NEEDS 1). Frame names and sizes match the
 * atlas exactly, so shipped frames replace these one by one (see `scene/textures.ts`).
 * Gameplay objects get a closed 1 px ink outline; FX do not.
 */
import { C } from './colors';
import { EMPTY, INK, type FrameDef, type Pix } from './pix';

type Draw = (p: Pix, i: number) => void;

const seq = (base: string, n: number, w: number, h: number, draw: Draw): FrameDef[] =>
  Array.from({ length: n }, (_, i) => ({ name: `${base}_${i}`, w, h, draw: (p: Pix) => draw(p, i) }));
const one = (name: string, w: number, h: number, draw: (p: Pix) => void): FrameDef => ({ name, w, h, draw });

/** Tiny deterministic hash for scattered detail (no Math.random in art either: stable textures). */
export function hash(a: number, b = 0, c = 0): number {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Star polygon centred on (cx, cy). */
export function star(p: Pix, cx: number, cy: number, ro: number, ri: number, points: number, c: number, rot = 0): void {
  const pts: [number, number][] = [];
  for (let k = 0; k < points * 2; k++) {
    const r = k % 2 === 0 ? ro : ri;
    const a = rot + (Math.PI * k) / points - Math.PI / 2;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  p.poly(pts, c);
}

/** Alpha-scaled copy of every painted pixel (fading frames). */
function fade(p: Pix, a: number): void {
  for (let i = 0; i < p.data.length; i++) if (p.data[i] !== EMPTY) p.alpha[i] = Math.round(p.alpha[i] * a);
}

// ---- projectiles -------------------------------------------------------------

function projectiles(): FrameDef[] {
  return [
    ...seq('arena_proj_shot', 2, 14, 10, (p, i) => {
      p.ellipse(7, 5, 6, 4, C.o4).ellipse(7, 5, i ? 3 : 4, i ? 2 : 3, C.white);
      p.rect(1, 4, 2, 2, C.r8);
      p.outline();
    }),
    ...seq('arena_proj_bullet', 2, 12, 6, (p, i) => {
      p.rect(3, 1, 6, 4, C.b4).rect(9, 2, 2, 2, C.r7).rect(4, 1, 4, 1, C.white);
      p.rect(1, 2, 2, i ? 1 : 2, C.white);
      p.outline();
    }),
    ...seq('arena_proj_minigun', 2, 10, 6, (p, i) => {
      p.rect(1, 1, 8, 4, C.r7).rect(3, 2, 5, 2, i ? C.white : C.o4);
      p.outline();
    }),
    ...seq('arena_proj_bouquet', 4, 18, 18, (p, i) => {
      const a0 = (i * Math.PI) / 2;
      for (let k = 0; k < 3; k++) {
        const a = a0 + (k * Math.PI * 2) / 3;
        const fx = 9 + Math.cos(a) * 5;
        const fy = 9 + Math.sin(a) * 5;
        p.line(9, 9, fx, fy, C.n1, 2);
        p.disc(fx, fy, 3, k === 1 ? C.k3 : C.white);
        p.set(fx, fy, k === 1 ? C.k6 : C.r8);
      }
      p.disc(9, 9, 2, C.k9);
      p.outline();
    }),
    ...seq('arena_proj_chicken', 4, 22, 16, (p, i) => {
      p.ellipse(11, 9, 8, 5, C.r8).ellipse(10, 8, 6, 3, C.o4, true);
      p.rect(17, 4, 3, 4, C.r8).rect(18, 2, 2, 2, C.r5).rect(20, 6, 2, 2, C.r7);
      p.set(18, 5, INK);
      p.rect(7, 13, 1, 3, C.r7).rect(12, 13, 1, 3, C.r7);
      if (i === 1 || i === 3) p.rect(4, 6, 3, 2, C.b4);
      if (i >= 2) flipY(p);
      p.outline();
    }),
  ];
}

function flipY(p: Pix): void {
  for (let y = 0; y < Math.floor(p.h / 2); y++) {
    for (let x = 0; x < p.w; x++) {
      const a = y * p.w + x;
      const b = (p.h - 1 - y) * p.w + x;
      const t = p.data[a];
      p.data[a] = p.data[b];
      p.data[b] = t;
    }
  }
}

// ---- traps ---------------------------------------------------------------------

function chair(p: Pix, i: number): void {
  p.rect(6, 3, 4, 13, C.g1).rect(7, 4, 2, 11, C.g2);
  p.rect(6, 14, 17, 4, C.g1).rect(7, 14, 15, 2, C.g2);
  p.rect(13, 18, 3, 5, C.g7);
  p.rect(6, 23, 17, 2, C.g7);
  const off = i % 3;
  for (const wx of [6, 14, 22]) p.disc(wx, 26, 2, C.g0).set(wx - 1 + off, 25, C.g8);
  // taped fuse with a spark
  p.rect(18, 10, 4, 4, C.g8).line(20, 10, 23, 4, C.b3);
  p.disc(24, 3, 2, i === 1 ? C.white : C.r8);
  p.outline();
}

function traps(): FrameDef[] {
  return [
    ...seq('arena_trap_chair', 3, 28, 28, chair),
    one('arena_trap_chair_arm', 28, 28, (p) => {
      p.ring(14, 14, 13, 2, C.r5).ring(14, 14, 11, 1, C.r8);
    }),
    one('arena_trap_peel_0', 22, 10, (p) => {
      p.poly([[2, 9], [6, 3], [9, 6], [11, 1], [13, 6], [16, 3], [20, 9]], C.r8);
      p.rect(9, 6, 5, 3, C.k9).rect(10, 2, 1, 2, C.o4);
      p.rect(4, 8, 14, 1, C.b3);
      p.outline();
    }),
  ];
}

// ---- waves (origin bottom-centre) --------------------------------------------------

function waves(): FrameDef[] {
  return [
    ...seq('arena_wave_dust', 3, 26, 18, (p, i) => {
      for (let k = 0; k < 5; k++) {
        const x = 4 + k * 4.5 + (i % 2);
        const r = 3 + ((k + i) % 3);
        p.disc(x, 17 - r - (k === 2 ? 3 : 0), r, k % 2 ? C.g7 : C.g8);
      }
      for (let k = 0; k < 4; k++) p.rect(3 + hash(k, i) * 20, 2 + hash(i, k) * 8, 2, 2, C.g4);
      p.outline();
    }),
    ...seq('arena_wave_kernel', 3, 28, 20, (p, i) => {
      p.poly([[1, 19], [7, 6], [14, 1], [21, 6], [27, 19]], C.u3);
      p.poly([[5, 19], [10, 9], [14, 5], [18, 9], [23, 19]], C.u4);
      for (let k = 0; k < 14; k++) {
        const x = Math.floor(hash(k, i, 3) * 26) + 1;
        const y = Math.floor(hash(i, k, 5) * 16) + 3;
        p.over(x, y, k % 3 ? C.white : C.u2);
        p.over(x + 1, y, C.white);
      }
      p.outline(C.u1);
    }),
    ...seq('arena_wave_cake', 3, 30, 18, (p, i) => {
      for (let k = 0; k < 6; k++) p.disc(3 + k * 4.8, 13 - ((k + i) % 3) * 2, 4, k % 2 ? C.k9 : C.white);
      for (let k = 0; k < 5; k++) p.over(4 + k * 5 + i, 9 + (k % 2) * 3, C.k3);
      p.rect(2, 15, 26, 3, C.k9);
      p.outline();
    }),
  ];
}

// ---- blasts ------------------------------------------------------------------------

const EXPLO_RAMP = [C.white, C.o4, C.r7, C.r2, C.g2];

function blast(p: Pix, i: number, w: number, h: number): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = w / 2 - 1;
  const ry = h / 2 - 1;
  if (i === 0) {
    p.ellipse(cx, cy, rx, ry, C.white);
    return;
  }
  if (i === 4) {
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      p.disc(cx + Math.cos(a) * rx * 0.55, cy + Math.sin(a) * ry * 0.5, Math.min(rx, ry) * 0.3, k % 2 ? C.g2 : C.g5);
    }
    fade(p, 0.75);
    return;
  }
  // jagged fireball: outer colour, inner rings toward the core
  const outer = EXPLO_RAMP[i + 1];
  const pts: [number, number][] = [];
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * Math.PI * 2;
    const r = k % 2 ? 0.82 : 1;
    pts.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]);
  }
  p.poly(pts, outer);
  p.ellipse(cx, cy, rx * 0.72, ry * 0.72, EXPLO_RAMP[i]);
  if (i < 3) p.ellipse(cx - 2, cy - 2, rx * 0.4, ry * 0.4, EXPLO_RAMP[i - 1]);
}

function blasts(): FrameDef[] {
  return [
    ...seq('arena_fx_explosion', 5, 84, 76, (p, i) => blast(p, i, 84, 76)),
    ...seq('arena_fx_explosion_small', 5, 72, 64, (p, i) => blast(p, i, 72, 64)),
    ...seq('arena_fx_thorns', 4, 56, 48, (p, i) => {
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2 + i * 0.2;
        const ex = 28 + Math.cos(a) * 24;
        const ey = 24 + Math.sin(a) * 20;
        p.line(28, 24, ex, ey, C.n1, 2);
        p.set(28 + Math.cos(a) * 14 + 1, 24 + Math.sin(a) * 12 - 1, C.n3);
      }
      for (let k = 0; k < 8; k++) p.disc(6 + hash(k, i) * 44, 6 + hash(i, k, 2) * 36, 2, k % 2 ? C.k3 : C.white);
      p.outline(C.n0);
      if (i === 3) fade(p, 0.6);
    }),
    ...seq('arena_fx_confetti', 3, 64, 40, (p, i) => {
      const cols = [C.r5, C.u3, C.r8, C.n2, C.p3, C.white];
      for (let k = 0; k < 40; k++) {
        const x = 32 + (hash(k, 1) - 0.5) * (24 + i * 18);
        const y = 2 + hash(k, 2) * (14 + i * 12);
        p.rect(x, y, k % 3 ? 2 : 3, 2, cols[k % cols.length]);
      }
    }),
  ];
}

// ---- items -------------------------------------------------------------------------

function bomb(p: Pix, lit: number): void {
  p.disc(10, 11, 8, C.g1);
  // clapper stripe (studio prop marking instead of text)
  for (let x = 3; x < 18; x++) p.over(x, 9 + ((x >> 1) % 2), (x >> 1) % 2 ? C.white : INK);
  p.disc(7, 8, 2, C.g2, true).set(6, 7, C.g8);
  p.rect(9, 1, 3, 3, C.g7);
  if (lit >= 0) {
    p.disc(13, 1, 2, lit ? C.white : C.r8);
    p.set(14, 0, C.r7);
  }
  p.outline();
}

function items(): FrameDef[] {
  return [
    one('arena_item_burger_0', 20, 20, (p) => {
      p.ellipse(10, 7, 8, 5, C.b3).rect(2, 7, 17, 2, C.b3);
      p.set(6, 4, C.b4);
      p.set(10, 3, C.b4);
      p.set(13, 5, C.b4);
      p.rect(2, 9, 17, 2, C.n3).rect(2, 11, 17, 3, C.b1).rect(3, 14, 15, 3, C.b3);
      p.rect(3, 4, 3, 1, C.b4);
      p.outline();
    }),
    one('arena_item_bomb_0', 20, 20, (p) => bomb(p, -1)),
    ...seq('arena_item_bomb_lit', 2, 20, 20, (p, i) => bomb(p, i)),
    one('arena_item_drink_0', 20, 20, (p) => {
      p.rect(5, 2, 10, 17, C.u3).rect(5, 2, 10, 2, C.g8).rect(5, 17, 10, 2, C.g7);
      p.rect(6, 4, 1, 12, C.u4);
      p.poly([[11, 5], [7, 11], [10, 11], [8, 16], [13, 9], [10, 9]], C.o4);
      p.outline();
    }),
    one('arena_item_bubble_0', 20, 20, (p) => {
      p.disc(10, 10, 9, C.u4, false);
      p.disc(10, 10, 7, C.p4);
      p.disc(10, 10, 6, C.u4);
      fade(p, 0.85);
      p.rect(5, 5, 3, 2, C.white);
      p.set(5, 7, C.white);
      p.set(13, 14, C.white);
      p.outline(C.u2);
    }),
    ...seq('arena_bubble_ring', 2, 64, 72, (p, i) => {
      p.ellipse(32, 36, 31, 35, C.u4).ellipse(32, 36, 29, 33, EMPTY);
      fade(p, 0.75);
      p.rect(12 + i * 2, 12, 4, 2, C.white).rect(11 + i * 2, 14, 2, 3, C.white);
    }),
    ...seq('arena_item_sparkle', 4, 8, 8, (p, i) => {
      const r = [1, 2, 3, 2][i];
      p.rect(4 - r, 3, r * 2, 2, C.white).rect(3, 4 - r, 2, r * 2, C.white);
      if (i === 2) p.rect(3, 3, 2, 2, C.o4);
    }),
  ];
}

// ---- crane ---------------------------------------------------------------------------

function crane(): FrameDef[] {
  return [
    one('arena_crane_trolley', 32, 16, (p) => {
      p.rect(2, 2, 28, 9, C.g2).rect(2, 2, 28, 2, C.g7).rect(2, 9, 28, 2, C.g1);
      for (let x = 4; x < 28; x += 6) p.rect(x, 5, 3, 3, C.r8);
      p.disc(8, 2, 2, C.g1).disc(24, 2, 2, C.g1);
      p.rect(14, 11, 4, 4, C.g7);
      p.outline();
    }),
    one('arena_crane_cable', 2, 8, (p) => p.rect(0, 0, 1, 8, C.g7).rect(1, 0, 1, 8, C.g2)),
    ...seq('arena_crane_claw', 2, 24, 16, (p, i) => {
      p.rect(8, 0, 8, 5, C.g7).rect(8, 0, 8, 1, C.g8);
      const s = i ? 4 : 0;
      p.line(9, 5, 4 - s, 11, C.g7, 2).line(4 - s, 11, 7 - s, 15, C.g7, 2);
      p.line(14, 5, 19 + s, 11, C.g7, 2).line(19 + s, 11, 16 + s, 15, C.g7, 2);
      p.outline();
    }),
  ];
}

// ---- generic fight FX --------------------------------------------------------------------

function sparkFrames(base: string, size: number, n: number, points: number): FrameDef[] {
  return seq(base, n, size, size, (p, i) => {
    const c = size / 2;
    const k = [0.7, 1, 0.85, 0.6][i] ?? 0.6;
    const ro = (size / 2 - 1) * k;
    star(p, c, c, ro, ro * 0.32, points, i >= n - 1 ? C.r7 : C.o4, i * 0.3);
    star(p, c, c, ro * 0.62, ro * 0.22, points, i >= n - 1 ? C.o4 : C.white, i * 0.3);
    if (i < n - 1) p.disc(c, c, Math.max(1.5, ro * 0.25), C.white);
    if (i === n - 1) fade(p, 0.7);
  });
}

const SHIELD_SIZES = [80, 68, 56, 44, 32];

function statusIcon(kind: string): FrameDef {
  return one(`arena_fx_status_${kind}`, 12, 12, (p) => {
    switch (kind) {
      case 'slow': // hourglass
        p.poly([[2, 1], [10, 1], [6, 6]], C.b4).poly([[6, 6], [10, 11], [2, 11]], C.b4);
        p.rect(5, 8, 2, 2, C.b2);
        break;
      case 'freeze': // snowflake
        p.line(6, 1, 6, 10, C.u4).line(1, 6, 10, 6, C.u4).line(2, 2, 10, 10, C.white).line(10, 2, 2, 10, C.white);
        break;
      case 'burn': // flame
        p.poly([[6, 0], [10, 6], [9, 11], [3, 11], [2, 6], [4, 3], [5, 6]], C.r7);
        p.poly([[6, 5], [8, 9], [6, 11], [4, 9]], C.o4);
        break;
      case 'root': // vine knot
        p.ring(6, 6, 5, 2, C.n2).line(1, 11, 11, 1, C.n1, 2);
        break;
      case 'slip': // droplet
        p.poly([[6, 0], [10, 6], [6, 11], [2, 6]], C.u3).disc(6, 7, 3.5, C.u3).set(4, 6, C.white);
        break;
      case 'silence': // crossed bubble
        p.rect(1, 2, 10, 7, C.white).rect(3, 9, 2, 2, C.white).line(1, 11, 11, 1, C.r5, 2);
        break;
      default: // stun: zig-zag bolt
        p.poly([[7, 0], [2, 7], [6, 7], [4, 11], [10, 4], [6, 4]], C.o4);
        break;
    }
    p.outline();
  });
}

function fightFx(): FrameDef[] {
  const out: FrameDef[] = [
    ...sparkFrames('arena_fx_spark_l', 16, 3, 4),
    ...sparkFrames('arena_fx_spark_m', 24, 3, 5),
    ...sparkFrames('arena_fx_spark_h', 40, 4, 8),
    ...seq('arena_fx_clank', 2, 20, 20, (p, i) => {
      star(p, 10, 10, 9 - i * 2, 2, 4, C.g8, Math.PI / 4);
      p.disc(10, 10, 2, C.white);
    }),
    ...seq('arena_fx_clash', 3, 32, 32, (p, i) => {
      const r = [10, 15, 13][i];
      p.line(16 - r, 16 - r, 16 + r, 16 + r, C.o4, 3).line(16 + r, 16 - r, 16 - r, 16 + r, C.o4, 3);
      p.line(16 - r, 16 - r, 16 + r, 16 + r, C.white, 1).line(16 + r, 16 - r, 16 - r, 16 + r, C.white, 1);
      if (i === 2) fade(p, 0.6);
    }),
  ];
  // Shield bubble: white, tinted with the player colour in the scene.
  SHIELD_SIZES.forEach((s, i) => {
    out.push(one(`arena_shield_${i}`, s, s, (p) => {
      const c = s / 2;
      p.disc(c, c, c - 0.5, C.white);
      fade(p, 0.28);
      p.ring(c, c, c - 0.5, 2, C.white);
      p.rect(c - c * 0.55, c - c * 0.6, Math.max(2, s / 10), 2, C.white).rect(c - c * 0.62, c - c * 0.48, 2, Math.max(2, s / 12), C.white);
    }));
  });
  out.push(
    ...seq('arena_fx_shield_crack', 4, 80, 80, (p, i) => {
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2 + hash(k) * 0.4;
        const r = 18 + i * 7;
        const x = 40 + Math.cos(a) * r;
        const y = 40 + Math.sin(a) * r;
        p.poly([[x, y], [x + Math.cos(a + 1.9) * 6, y + Math.sin(a + 1.9) * 6], [x + Math.cos(a) * 8, y + Math.sin(a) * 8]], k % 2 ? C.white : C.u4);
      }
      if (i === 0) p.ring(40, 40, 30, 2, C.white);
      if (i === 3) fade(p, 0.5);
    }),
    ...seq('arena_fx_dizzy', 4, 24, 12, (p, i) => {
      for (let k = 0; k < 3; k++) {
        const a = ((k + i / 4) / 3) * Math.PI * 2;
        const x = 12 + Math.cos(a) * 9;
        const y = 6 + Math.sin(a) * 3;
        star(p, x, y, 3, 1.2, 4, C.r8);
        p.set(x, y, C.white);
      }
      p.outline();
    }),
    ...['slow', 'freeze', 'burn', 'root', 'slip', 'silence', 'stun'].map(statusIcon),
    one('arena_fx_freeze_overlay', 48, 64, (p) => {
      p.poly([[4, 8], [14, 1], [40, 2], [46, 12], [45, 60], [30, 63], [6, 62], [2, 40]], C.u4);
      fade(p, 0.55);
      p.line(10, 8, 18, 4, C.white, 2).line(8, 14, 8, 30, C.white).line(36, 40, 42, 52, C.white);
      p.outline(C.u2);
    }),
    ...[1, 2, 3].map((lv) => one(`arena_fx_charge_${lv}`, 32, 32, (p) => {
      const col = [C.o4, C.r7, C.r5][lv - 1];
      star(p, 16, 16, 7 + lv * 3, 4 + lv, 4 + lv * 2, col, lv * 0.2);
      fade(p, 0.75);
      p.disc(16, 16, 3 + lv, C.white);
    })),
    // KO burst, drawn pointing +x (inward from the left edge); the scene turns it per edge.
    ...seq('arena_fx_ko', 5, 96, 96, (p, i) => {
      const len = [30, 60, 88, 92, 92][i];
      for (let k = -4; k <= 4; k++) {
        const a = (k / 4) * 0.75;
        const ex = 4 + Math.cos(a) * len;
        const ey = 48 + Math.sin(a) * len;
        p.line(4, 48, ex, ey, k % 2 ? C.o4 : C.white, i < 3 ? 4 : 2);
      }
      p.disc(8, 48, [14, 18, 14, 9, 5][i], C.white);
      p.disc(8, 48, [8, 10, 7, 4, 2][i], C.o4);
      if (i >= 3) fade(p, i === 3 ? 0.7 : 0.4);
    }),
    ...seq('arena_fx_counter', 2, 48, 48, (p, i) => {
      p.ring(24, 24, 22 - i * 3, 3, C.white).ring(24, 24, 17 - i * 3, 2, C.p3);
      p.rect(22, 12, 4, 16, C.o4).rect(22, 31, 4, 4, C.o4);
      p.outline();
    }),
    ...seq('arena_fx_reflect', 2, 32, 32, (p, i) => {
      const r = 14 - i * 2;
      const pts: [number, number][] = [];
      for (let k = 0; k < 6; k++) pts.push([16 + Math.cos((k * Math.PI) / 3) * r, 16 + Math.sin((k * Math.PI) / 3) * r]);
      p.poly(pts, C.u4);
      fade(p, 0.45);
      for (let k = 0; k < 6; k++) p.line(pts[k][0], pts[k][1], pts[(k + 1) % 6][0], pts[(k + 1) % 6][1], C.white);
    }),
    ...seq('arena_respawn_pad', 2, 56, 12, (p, i) => {
      p.rect(2, 2, 52, 5, C.g8).rect(2, 2, 52, 2, C.white).rect(4, 7, 48, 2, C.t1);
      for (let x = 6; x < 52; x += 8) p.rect(x, 4, 4, 2, i ? C.t4 : C.t3);
      p.outline();
      p.rect(10, 10, 36, 2, i ? C.t4 : C.t3, false);
    }),
    one('arena_hud_edge_arrow', 16, 16, (p) => {
      p.poly([[15, 8], [5, 1], [5, 15]], C.white);
      p.outline();
    }),
  );
  return out;
}

// ---- hazards (rooftop, temple; generic stand-ins for later arenas live in StageArt) ----------------

function hazards(): FrameDef[] {
  return [
    ...seq('arena_hazard_blimp', 2, 130, 52, (p, i) => {
      p.ellipse(62, 22, 56, 20, C.g7);
      p.ellipse(58, 17, 46, 12, C.g8, true);
      p.rect(30, 16, 62, 14, C.k6, true).rect(32, 18, 58, 10, C.p1, true);
      for (let x = 36; x < 88; x += 9) p.rect(x, 21, 5, 4, x % 2 ? C.o4 : C.white, true);
      // danger fins: red/yellow stripes
      p.poly([[4, 6], [18, 14], [18, 30], [4, 38]], C.r5);
      for (let y = 8; y < 38; y += 6) p.rect(5, y, 12, 3, C.r8, true);
      p.rect(48, 41, 28, 8, C.g2).rect(50, 43, 4, 3, C.o4).rect(58, 43, 4, 3, C.o4).rect(66, 43, 4, 3, C.o4);
      p.rect(120, 18 + (i ? 0 : 6), 3, 10, C.g2).rect(118, 21, 2, 4, C.g1);
      p.outline();
    }),
    ...seq('arena_hazard_blimp_warn', 2, 32, 32, (p, i) => {
      p.poly([[16, 2], [30, 28], [2, 28]], i ? C.r5 : C.r8);
      p.poly([[16, 7], [25, 25], [7, 25]], i ? C.r8 : C.r5);
      p.rect(15, 12, 3, 8, INK).rect(15, 21, 3, 3, INK);
      p.outline();
    }),
    ...seq('arena_hazard_boulder', 4, 44, 44, (p, i) => {
      p.disc(22, 22, 20, C.g4);
      p.shadeEdges(C.g4, C.m4, C.g3, 3);
      const a = (i * Math.PI) / 2;
      for (let k = 0; k < 3; k++) {
        const b = a + (k * Math.PI * 2) / 3;
        p.line(22 + Math.cos(b) * 4, 22 + Math.sin(b) * 4, 22 + Math.cos(b + 0.3) * 16, 22 + Math.sin(b + 0.3) * 16, C.g5, 2);
      }
      p.set(22 + Math.cos(a) * 10, 22 + Math.sin(a) * 10, C.r5);
      p.outline();
    }),
    ...seq('arena_hazard_door_glow', 2, 24, 32, (p, i) => {
      p.rect(2, 4, 20, 28, C.ink).rect(2, 2, 20, 2, C.m1);
      p.rect(5, 12, 4, 3, i ? C.o4 : C.r5).rect(15, 12, 4, 3, i ? C.o4 : C.r5);
      p.rect(6, 13, 2, 1, C.white).rect(16, 13, 2, 1, C.white);
    }),
  ];
}

// ---- hero-specific FX ---------------------------------------------------------------------------

function heroFx(): FrameDef[] {
  return [
    ...seq('arena_fx_root', 4, 64, 72, (p, i) => {
      for (let k = 0; k < 16; k++) {
        const x = 6 + hash(k, 7) * 50;
        const y = (70 - ((hash(k, 9) * 70 + i * 8) % 70));
        p.rect(x, y, 3, 4, k % 3 ? C.n2 : C.n3);
        p.set(x + 1, y + 1, C.n0);
      }
      fade(p, 0.7);
    }),
    ...seq('arena_fx_sudo', 3, 40, 24, (p, i) => {
      star(p, 26, 12, 11 - i * 2, 4, 6, i === 2 ? C.n3 : C.white);
      p.rect(4 + i * 2, 8, 2, 9, C.n3).rect(8 + i * 2, 8, 2, 9, C.n3).rect(2 + i * 2, 10, 10, 2, C.n3).rect(2 + i * 2, 14, 10, 2, C.n3);
    }),
    ...seq('arena_fx_ice_trail', 3, 24, 8, (p, i) => {
      p.rect(i * 3, 3, 24 - i * 6, 3, C.u4).rect(i * 3 + 2, 4, 14 - i * 4, 1, C.white);
      fade(p, 1 - i * 0.25);
    }),
    ...seq('arena_fx_reboot', 3, 48, 24, (p, i) => {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2 + i * 0.2;
        p.rect(24 + Math.cos(a) * (12 + i * 5), 12 + Math.sin(a) * (4 + i * 2), 2, 2, k % 2 ? C.t3 : C.t4);
      }
    }),
    ...seq('arena_fx_muzzle', 2, 12, 10, (p, i) => {
      star(p, 6, 5, 5 - i, 2, 4, C.o4);
      p.disc(6, 5, 1.5, C.white);
    }),
    ...seq('arena_fx_tape', 3, 32, 32, (p, i) => {
      p.line(6, 16, 26, 10 + i * 6, C.g8, 4).line(8, 18, 24, 12 + i * 6, C.g7, 1);
      p.outline();
    }),
    one('arena_fx_hose_end', 8, 8, (p) => {
      p.rect(1, 2, 6, 4, C.n1).rect(5, 1, 2, 6, C.g7);
      p.outline();
    }),
    one('arena_fx_hose_mid', 4, 4, (p) => p.rect(0, 1, 4, 2, C.n1).rect(0, 1, 4, 1, C.n2)),
    ...seq('arena_fx_flame', 3, 12, 16, (p, i) => {
      p.poly([[6, 1 + i], [11, 10], [9, 15], [3, 15], [1, 10]], C.r7);
      p.poly([[6, 6 + i], [8, 12], [6, 15], [4, 12]], C.o4);
    }),
    ...seq('arena_fx_veil', 3, 48, 24, (p, i) => {
      p.poly([[2, 20 - i * 2], [24, 2], [46, 20 - i * 2], [40, 23], [24, 12], [8, 23]], C.white);
      fade(p, 0.7);
      p.line(8, 20, 24, 6, C.p4).line(40, 20, 24, 6, C.p4);
    }),
    ...seq('arena_fx_spring', 3, 90, 28, (p, i) => {
      const len = [30, 60, 76][i];
      for (let x = 0; x < len; x += 4) p.line(x, 8, x + 2, 20, C.g7, 2);
      p.disc(len + 6, 14, 8, C.r5).rect(len + 2, 8, 6, 3, C.k7);
      p.outline();
    }),
    ...seq('arena_fx_plot', 2, 40, 40, (p, i) => {
      star(p, 20, 20, 19 - i * 2, 11, 9, C.o4);
      p.rect(12, 10, 5, 12, INK).rect(12, 25, 5, 4, INK);
      p.rect(22, 10, 8, 3, INK).rect(27, 13, 3, 5, INK).rect(24, 18, 3, 4, INK).rect(24, 25, 3, 4, INK);
      p.outline();
    }),
    ...seq('arena_fx_spinup', 4, 32, 20, (p, i) => {
      for (let k = 0; k < 3; k++) p.rect(2, 3 + k * 5, 28, 4, C.g2).rect(2, 3 + k * 5, 28, 1, C.g7);
      p.rect(4 + i * 6, 3, 3, 14, C.white);
      p.outline();
    }),
    ...seq('arena_fx_mud', 4, 56, 24, (p, i) => {
      p.ellipse(28, 18, 26, 5, C.b1).ellipse(26, 17, 18, 3, C.b2, true);
      for (let k = 0; k < 3; k++) p.disc(10 + k * 17 + i * 2, 13 - ((k + i) % 2) * 3, 2, C.b1);
      p.outline(C.o0);
    }),
    one('arena_fx_ladder_mid', 12, 8, (p) => p.rect(1, 0, 2, 8, C.b3).rect(9, 0, 2, 8, C.b3).rect(1, 3, 10, 2, C.b4)),
    one('arena_fx_ladder_end', 12, 8, (p) => {
      p.rect(1, 0, 2, 7, C.b3).rect(9, 0, 2, 7, C.b3).rect(0, 5, 12, 3, C.b4);
      p.outline();
    }),
  ];
}

// ---- finisher props and fight-engine FX (v2) -----------------------------------

/** Comic finisher props (FinisherStep.prop) plus the dazed stars and the super flash. */
function finisherProps(): FrameDef[] {
  return [
    one('arena_prop_anvil', 44, 30, (p) => {
      p.rect(4, 2, 36, 8, C.g2).rect(14, 10, 16, 10, C.g1).rect(8, 20, 28, 8, C.g2);
      p.poly([[0, 2], [6, 2], [6, 8]], C.g2);
      p.rect(4, 2, 36, 2, C.g7).rect(8, 20, 28, 2, C.g6);
      p.outline();
    }),
    one('arena_prop_sack', 44, 48, (p) => {
      p.ellipse(22, 30, 19, 17, C.b1).rect(16, 6, 12, 10, C.b1);
      p.rect(14, 12, 16, 3, C.r1);
      p.ellipse(16, 26, 5, 7, C.b2);
      p.rect(19, 2, 6, 4, C.b0);
      p.outline();
    }),
    one('arena_prop_elevator', 64, 100, (p) => {
      p.rect(0, 0, 64, 100, C.g1).rect(4, 14, 56, 86, C.g0);
      p.rect(6, 16, 25, 84, C.g6).rect(33, 16, 25, 84, C.g6);
      p.rect(31, 16, 2, 84, C.ink);
      p.rect(24, 3, 16, 8, C.ink).rect(26, 5, 3, 4, C.r8).rect(31, 5, 3, 4, C.r8).rect(36, 5, 2, 4, C.r8);
      p.rect(8, 18, 2, 80, C.g8).rect(35, 18, 2, 80, C.g8);
      p.outline();
    }),
    one('arena_prop_party_hat', 22, 26, (p) => {
      p.poly([[11, 0], [21, 24], [1, 24]], C.k6);
      p.line(6, 14, 15, 9, C.o4, 2).line(4, 20, 18, 16, C.u4, 2);
      p.disc(11, 2, 2, C.r8);
      p.rect(1, 23, 21, 2, C.r8);
      p.outline();
    }),
    ...seq('arena_fx_daze', 4, 48, 20, (p, i) => {
      for (let k = 0; k < 3; k++) {
        const a = (i / 4 + k / 3) * Math.PI * 2;
        star(p, 24 + Math.cos(a) * 18, 10 + Math.sin(a) * 5, 5, 2, 5, k === 1 ? C.u4 : C.r8);
      }
      p.outline();
    }),
  ];
}

export function arenaSpriteFrames(): FrameDef[] {
  return [
    ...projectiles(), ...traps(), ...waves(), ...blasts(), ...items(), ...crane(), ...fightFx(), ...hazards(), ...heroFx(),
    ...finisherProps(),
  ];
}
