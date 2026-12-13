/**
 * Code-drawn player kit (sheet `tf_player`, ART_NEEDS 5) and HUD pieces (sheet `tf_hud`, ART_NEEDS 6).
 * These are final in code: crosshairs, launchers, paint splats, ammo pips and small signs.
 * Player identity is colour AND shape (ART_BIBLE 3): P1 circle, P2 diamond, P3 triangle, P4 square.
 */
import { PLAYER_COLORS, PLAYER_COLORS_DARK, PLAYER_SHAPES as SHAPES } from '@/core/contracts';
import { C, hash01 } from './colors';
import { EMPTY, INK, Pix, type FrameDef } from './pix';

export const XHAIR = 33;
export const XC = 16.5;
const LIGHT = [C.pk7, C.bl4, C.ol4, C.gr3] as const;

type Shape = 'circle' | 'diamond' | 'triangle' | 'square';


/** Distance-like metric whose level sets are the player's shape (centred on the cell centre). */
function metric(shape: Shape, dx: number, dy: number): number {
  switch (shape) {
    case 'circle': return Math.hypot(dx, dy);
    case 'diamond': return (Math.abs(dx) + Math.abs(dy)) * 0.9;
    case 'square': return Math.max(Math.abs(dx), Math.abs(dy)) * 1.08;
    case 'triangle': return Math.max(dy, 0.866 * dx - 0.5 * dy, -0.866 * dx - 0.5 * dy) * 1.82;
  }
}

function strokeShape(p: Pix, shape: Shape, r: number, t: number, c: number, dash = -1): void {
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      const dx = x + 0.5 - XC;
      const dy = y + 0.5 - XC;
      const m = metric(shape, dx, dy);
      if (m > r || m <= r - t) continue;
      if (dash >= 0) {
        const a = Math.atan2(dy, dx) + Math.PI;
        if (Math.floor((a / (Math.PI * 2)) * 8 + dash * 0.5) % 2 === 0) continue;
      }
      p.set(x, y, c);
    }
  }
}

type XState = 'idle' | 'fire_0' | 'fire_1' | 'precise' | 'dry' | 'hose_0' | 'hose_1';

function drawCrosshair(p: Pix, i: number, st: XState): void {
  const shape = SHAPES[i];
  const col = st === 'dry' ? C.g6 : st === 'fire_0' ? C.white : PLAYER_COLORS[i];
  const r = st === 'fire_1' ? 14 : 13;
  if (st === 'hose_0' || st === 'hose_1') {
    strokeShape(p, shape, r, 3, col);
    strokeShape(p, shape, r, 3, LIGHT[i], st === 'hose_0' ? 0 : 1);
  } else {
    strokeShape(p, shape, r, 3, col);
  }
  // Light from the top-left: a 1 px lighter rim on the upper-left of the stroke.
  if (st !== 'dry' && st !== 'fire_0') {
    for (let y = 0; y < p.h; y++) {
      for (let x = 0; x < p.w; x++) {
        if (p.get(x, y) !== col) continue;
        if (p.get(x - 1, y - 1) === EMPTY && (x + y) < 2 * XC - 2) p.set(x, y, LIGHT[i]);
      }
    }
  }
  // Ticks pointing at the centre, with a gap so the target under the centre stays visible.
  const inner = st === 'precise' ? 2 : 4;
  const outer = st === 'precise' ? 6 : 8;
  const tc = st === 'dry' ? C.g6 : C.white;
  for (let k = inner; k <= outer; k++) {
    p.set(16, 16 - k, tc);
    p.set(16, 16 + k, tc);
    p.set(16 - k, 16, tc);
    p.set(16 + k, 16, tc);
  }
  if (st === 'precise') strokeShape(p, shape, 8, 1, col);
  p.set(16, 16, st === 'dry' ? C.g6 : C.white);
  if (st === 'dry') {
    for (let k = -4; k <= 4; k++) {
      p.set(16 + k, 16 + k, C.g8);
      p.set(16 + k, 16 - k, C.g8);
    }
  }
  p.outline(INK);
}

function crosshairFrames(): FrameDef[] {
  const out: FrameDef[] = [];
  const states: XState[] = ['idle', 'fire_0', 'fire_1', 'precise', 'dry', 'hose_0', 'hose_1'];
  for (let i = 0; i < 4; i++) {
    for (const st of states) out.push({ name: `xhair_p${i + 1}_${st}`, w: XHAIR, h: XHAIR, draw: (p) => drawCrosshair(p, i, st) });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Launchers: 72x56, pivot of the barrel at (36, 34), base on y 55. Five aim frames.

export const LAUNCHER_W = 72;
export const LAUNCHER_H = 56;
export const LAUNCHER_PIVOT = { x: 36, y: 34 } as const;
export const LAUNCHER_AIMS = [-36, -18, 0, 18, 36] as const;
const BARREL_LEN = 26;

export function muzzleOffset(aimIndex: number): { x: number; y: number } {
  const a = (LAUNCHER_AIMS[aimIndex] * Math.PI) / 180;
  return { x: Math.round(Math.sin(a) * BARREL_LEN), y: Math.round(-Math.cos(a) * BARREL_LEN) };
}

function drawLauncher(p: Pix, i: number, aim: number, fill: 'full' | 'low' | 'empty'): void {
  const base = PLAYER_COLORS[i];
  const dark = PLAYER_COLORS_DARK[i];
  const light = LIGHT[i];
  const { x: px, y: py } = LAUNCHER_PIVOT;
  // Large glass paint hopper facing the player. Aim frames turn behind the glass.
  const tip = muzzleOffset(aim);
  const x = px + tip.x;
  const y = Math.max(8, py + tip.y);
  p.line(px, py, x, y, dark, 14);
  p.line(px - 1, py, x - 1, y, base, 10);
  p.line(px - 4, py, x - 4, y, light, 2);
  p.disc(x, y, 7, dark).disc(x, y - 1, 6, base).ellipse(x - 2, y - 4, 3, 1, C.white);
  p.ellipse(px, py + 4, 23, 18, dark);
  p.ellipse(px, py + 1, 23, 16, light);
  p.ellipse(px, py + 2, 22, 16, base);
  p.ellipse(px, py + 3, 21, 14, C.g8);
  p.ellipse(px, py + 4, 20, 13, C.bl0);
  p.ellipse(px, py + 6, 18, 11, C.g0);
  const balls = fill === 'full' ? 8 : fill === 'low' ? 2 : 0;
  const spots = [[-7, 9], [6, 10], [-12, 4], [12, 4], [-5, 0], [5, 0], [0, 7], [10, 9]];
  for (let k = 0; k < balls; k++) {
    const bx = px + spots[k][0];
    const by = py + spots[k][1];
    p.disc(bx, by, 5.5, dark).disc(bx, by - 1, 4.5, base);
    p.disc(bx - 1, by - 2, 2, light).rect(bx - 2, by - 4, 2, 2, C.white);
  }
  p.line(px - 17, py, px - 12, py - 5, C.white, 2);
  p.rect(px - 12, py - 6, 6, 1, C.white);
  p.ellipse(px + 16, py + 1, 1, 2, C.white);
  p.rect(px - 12, 47, 24, 9, C.g0).rect(px - 10, 48, 20, 8, dark);
  p.rect(px - 8, 49, 16, 7, base).rect(px - 7, 49, 10, 2, light);
  p.outline(INK);
}

function launcherFrames(): FrameDef[] {
  const out: FrameDef[] = [];
  for (let i = 0; i < 4; i++) {
    for (let a = 0; a < LAUNCHER_AIMS.length; a++) {
      for (const fill of ['full', 'low', 'empty'] as const) {
        out.push({ name: `launcher_p${i + 1}_aim${a}_${fill}`, w: LAUNCHER_W, h: LAUNCHER_H, draw: (p) => drawLauncher(p, i, a, fill) });
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Paint splats: white masks (tinted at runtime) with a closed ink edge, 3 shapes per lane size.

export const SPLAT_SIZE = [16, 24, 32] as const;

function drawSplat(p: Pix, size: number, v: number): void {
  const c = size / 2;
  const R = size * 0.27;
  // blob: a disc with noisy lobes
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - c;
      const dy = y + 0.5 - c;
      const a = Math.atan2(dy, dx);
      const lobe = 1 + 0.28 * Math.sin(a * (5 + v) + v * 1.7) + 0.12 * Math.sin(a * 11 + v);
      if (Math.hypot(dx, dy) <= R * lobe) p.set(x, y, C.white);
    }
  }
  // droplets flung outward
  const n = 4 + v;
  for (let k = 0; k < n; k++) {
    const a = hash01(v, k, size) * Math.PI * 2;
    const d = R * (1.35 + hash01(k, v, 7) * 0.5);
    const rr = Math.max(1, Math.round(size / 16 + hash01(k, size, v) * (size / 14)));
    p.disc(c + Math.cos(a) * d, c + Math.sin(a) * d, rr, C.white);
  }
  // one drip running down (paint is wet)
  p.rect(Math.round(c + R * 0.3), Math.round(c), Math.max(1, Math.round(size / 14)), Math.round(R * 1.4), C.white);
  p.outline(INK);
}

function splatFrames(): FrameDef[] {
  const out: FrameDef[] = [];
  for (let lane = 0; lane < 3; lane++) {
    for (let v = 0; v < 3; v++) {
      const s = SPLAT_SIZE[lane];
      out.push({ name: `splat_${['f', 'm', 'n'][lane]}_${v}`, w: s, h: s, draw: (p) => drawSplat(p, s, v) });
    }
  }
  return out;
}

/** 8x8 shape stamps (white with ink) so a splat names its shooter without colour. */
function markFrames(): FrameDef[] {
  return SHAPES.map((shape) => ({
    name: `splat_mark_${shape}`, w: 9, h: 9, draw: (p: Pix) => {
      for (let y = 0; y < 9; y++) {
        for (let x = 0; x < 9; x++) {
          const dx = x + 0.5 - 4.5;
          const dy = y + 0.5 - 4.5;
          if (metric(shape, dx, dy) <= (shape === 'triangle' ? 3.6 : 3.4)) p.set(x, y, C.white);
        }
      }
      p.outline(INK);
    },
  }));
}

export function playerFrames(): FrameDef[] {
  return [...crosshairFrames(), ...launcherFrames(), ...splatFrames(), ...markFrames()];
}

// ---------------------------------------------------------------------------
// HUD pieces

function pip(p: Pix, col: number, light: number, dark: number): void {
  p.disc(3, 3, 2.6, col);
  p.set(2, 1, light);
  p.set(1, 2, light);
  p.set(4, 5, dark);
  p.set(5, 4, dark);
}

/** Alarm siren (bandit warning): red dome with yellow rays, 2 frames. */
function drawAlarm(p: Pix, on: boolean): void {
  p.rect(5, 14, 14, 4, C.g2);
  p.rect(5, 14, 14, 1, C.g6);
  p.ellipse(12, 12, 6, 7, on ? C.red : C.crimson);
  p.rect(6, 12, 13, 3, on ? C.red : C.crimson);
  p.rect(9, 7, 2, 4, on ? C.pk7 : C.red);
  p.outline(INK);
  if (on) {
    for (const [x0, y0, x1, y1] of [[1, 2, 4, 5], [23, 2, 20, 5], [12, 0, 12, 1], [0, 10, 2, 10], [22, 10, 24, 10]] as const) {
      p.line(x0, y0, x1, y1, C.yellow);
    }
  }
}

/** Clapperboard with a green tick: the "crew, do not shoot" sign floating over friendlies. */
function drawCrewSign(p: Pix, big: boolean): void {
  const w = big ? 22 : 16;
  const h = big ? 18 : 14;
  const top = big ? 5 : 4;
  // clapper stick (ink and white stripes)
  for (let x = 1; x < w - 1; x++) {
    const stripe = Math.floor((x + 1) / (big ? 4 : 3)) % 2 === 0;
    for (let y = 1; y < top; y++) p.set(x, y, stripe ? C.white : C.g1);
  }
  // board
  p.rect(1, top, w - 2, h - top - 1, C.te0);
  p.rect(1, top, w - 2, 1, C.te1);
  // green tick
  const s = big ? 1 : 0.75;
  const ox = w / 2 - 6 * s;
  const oy = top + 2;
  p.line(ox + 1 * s, oy + 5 * s, ox + 4 * s, oy + 8 * s, C.gr3, big ? 3 : 2);
  p.line(ox + 4 * s, oy + 8 * s, ox + 11 * s, oy + 1 * s, C.gr3, big ? 3 : 2);
  p.outline(INK);
}

/** Red X shown on a friendly hit. */
function drawRedX(p: Pix): void {
  p.line(4, 4, 17, 17, C.red, 4);
  p.line(17, 4, 4, 17, C.red, 4);
  p.line(4, 4, 17, 17, C.pk7, 1);
  p.outline(INK);
}

/** Paw print pip for the raccoon's hits left. */
function drawPaw(p: Pix, full: boolean): void {
  const c = full ? C.white : C.g2;
  p.ellipse(5.5, 7, 3, 2.5, c);
  p.disc(2, 3.5, 1.3, c);
  p.disc(4.5, 2, 1.3, c);
  p.disc(7, 2, 1.3, c);
  p.disc(9.5, 3.5, 1.3, c);
  p.outline(INK);
}

/** FULL ROW star-burst plate (text goes on top in the bitmap font). */
function drawRowPlate(p: Pix): void {
  const w = p.w;
  const h = p.h;
  const pts: [number, number][] = [];
  const spikes = 18;
  for (let k = 0; k < spikes * 2; k++) {
    const a = (k / (spikes * 2)) * Math.PI * 2;
    const rx = k % 2 === 0 ? w / 2 - 1 : w / 2 - 9;
    const ry = k % 2 === 0 ? h / 2 - 1 : h / 2 - 5;
    pts.push([w / 2 + Math.cos(a) * rx, h / 2 + Math.sin(a) * ry]);
  }
  p.poly(pts, C.orange);
  p.ellipse(w / 2, h / 2, w / 2 - 12, h / 2 - 6, C.amber);
  p.ellipse(w / 2 - 2, h / 2 - 2, w / 2 - 16, h / 2 - 9, C.yellow);
  p.outline(INK);
}

function drawHoseIcon(p: Pix): void {
  p.disc(7, 8, 6, C.red);
  p.disc(7, 8, 3, C.gr2);
  p.disc(7, 8, 1, C.g7);
  p.line(11, 11, 14, 14, C.gr2, 2);
  p.outline(INK);
}

/** Slot crates on the counter: the paintballs the raccoon reaches for (0, 1, 2 grabs). */
function drawSlotCrate(p: Pix, stolen: number): void {
  p.rect(2, 14, 40, 18, C.br1);
  p.rect(2, 14, 40, 2, C.br2);
  p.rect(2, 22, 40, 1, C.br0);
  p.rect(5, 17, 34, 1, C.br3);
  for (const x of [6, 35]) {
    p.rect(x, 14, 4, 18, C.br0).rect(x, 14, 3, 18, C.br2);
    p.rect(x, 15, 2, 2, C.g7).rect(x, 28, 2, 2, C.g7);
  }
  p.rect(2, 14, 2, 18, C.br2);
  p.rect(40, 14, 2, 18, C.br0);
  const balls = [C.yellow, C.pk6, C.bl3, C.gr2, C.orange, C.te3, C.red];
  const n = stolen === 0 ? 7 : stolen === 1 ? 4 : 1;
  const pos = [[8, 11], [14, 9], [20, 11], [26, 9], [32, 11], [17, 6], [26, 5]];
  for (let k = 0; k < n; k++) {
    p.disc(pos[k][0], pos[k][1], 3.2, balls[k]);
    p.set(pos[k][0] - 1, pos[k][1] - 2, C.white);
  }
  p.outline(INK);
}

export function hudFrames(): FrameDef[] {
  const out: FrameDef[] = [];
  for (let i = 0; i < 4; i++) {
    out.push({ name: `pip_p${i + 1}`, w: 7, h: 7, draw: (p) => { pip(p, PLAYER_COLORS[i], LIGHT[i], PLAYER_COLORS_DARK[i]); p.outline(INK); } });
  }
  out.push({ name: 'pip_empty', w: 7, h: 7, draw: (p) => { p.disc(3, 3, 2.6, C.g1); p.set(4, 4, C.g0); p.outline(INK); } });
  out.push({ name: 'alarm_0', w: 25, h: 19, draw: (p) => drawAlarm(p, true) });
  out.push({ name: 'alarm_1', w: 25, h: 19, draw: (p) => drawAlarm(p, false) });
  out.push({ name: 'crew_sign_s', w: 16, h: 14, draw: (p) => drawCrewSign(p, false) });
  out.push({ name: 'crew_sign_b', w: 22, h: 18, draw: (p) => drawCrewSign(p, true) });
  out.push({ name: 'red_x', w: 22, h: 22, draw: drawRedX });
  out.push({ name: 'paw_full', w: 12, h: 10, draw: (p) => drawPaw(p, true) });
  out.push({ name: 'paw_empty', w: 12, h: 10, draw: (p) => drawPaw(p, false) });
  out.push({ name: 'banner_full_row', w: 144, h: 36, draw: drawRowPlate });
  out.push({ name: 'icon_hose', w: 16, h: 16, draw: drawHoseIcon });
  for (let k = 0; k < 3; k++) out.push({ name: `slot_crate_${k}`, w: 44, h: 33, draw: (p) => drawSlotCrate(p, k) });
  return out;
}
