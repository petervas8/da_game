/**
 * Code-drawn targets (sheet `tf_targets`): bullseye discs, gold discs, pop-up critters, clay drones.
 * Frame names follow ART_NEEDS.md: `<sprite>_<frame>`, e.g. `disc_red_f_up`, `critter_duck_n_hit_0`.
 * Gameplay objects: full saturation, 1 px ink outline, light from the top-left.
 */
import { C, RAMP } from './colors';
import { INK, Pix, type FrameDef } from './pix';

export const LANE_SUFFIX = ['f', 'm', 'n'] as const;
export const DISC_R = [12, 17, 24] as const;
export const GOLD_R = [14, 19, 26] as const;
export const STALK = [8, 12, 16] as const;
export const CRITTER_R = [13, 18, 25] as const;

type Ramp = readonly [number, number, number];

/** Shaded filled circle: base inside, light rim on the top-left, shade rim on the bottom-right. */
export function shadedDisc(p: Pix, cx: number, cy: number, r: number, ramp: Ramp, rim = Math.max(1, Math.round(r / 7))): void {
  for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y++) {
    for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      if (d > r + 0.0001) continue;
      let c = ramp[1];
      if (d > r - rim) c = dx + dy > 0 ? ramp[0] : ramp[2];
      p.set(x, y, c);
    }
  }
}

/** Bullseye face: alternating colour / white bands, shaded rims, specular dot. */
function bullseye(p: Pix, cx: number, cy: number, r: number, ramp: Ramp): void {
  const bands = r >= 20 ? 5 : r >= 15 ? 4 : 3;
  const step = r / bands;
  for (let b = 0; b < bands; b++) {
    const rr = r - b * step;
    shadedDisc(p, cx, cy, rr, b % 2 === 0 ? ramp : RAMP.white, b === 0 ? Math.max(1, Math.round(r / 8)) : 1);
  }
  // shadow arc on the inner bands' bottom-right to sell the dish shape
  p.set(cx - Math.round(r * 0.45), cy - Math.round(r * 0.55), C.white);
  if (r >= 17) p.set(cx - Math.round(r * 0.45) + 1, cy - Math.round(r * 0.55), C.white);
}

function stalk(p: Pix, cx: number, top: number, bottom: number, w: number): void {
  p.rect(cx - Math.floor(w / 2), top, w, bottom - top, C.g6);
  p.rect(cx - Math.floor(w / 2), top, 1, bottom - top, C.g7);
  p.rect(cx - Math.floor(w / 2) + w - 1, top, 1, bottom - top, C.g2);
  // clamp on the rail
  p.rect(cx - Math.floor(w / 2) - 2, bottom - 3, w + 4, 3, C.g2);
  p.rect(cx - Math.floor(w / 2) - 2, bottom - 3, w + 4, 1, C.g6);
}

function discFrames(sub: 'red' | 'blue' | 'green' | 'gold', lane: number): FrameDef[] {
  const gold = sub === 'gold';
  const r = gold ? GOLD_R[lane] : DISC_R[lane];
  const sl = STALK[lane];
  const w = 2 * r + 2;
  const h = 2 * r + 2 + sl;
  const cx = r + 1;
  const cy = r + 1;
  const sw = lane === 0 ? 2 : lane === 1 ? 3 : 4;
  const name = `disc_${sub}_${LANE_SUFFIX[lane]}`;
  const ramp = RAMP[sub];
  const face = (p: Pix) => {
    if (gold) {
      shadedDisc(p, cx, cy, r, RAMP.gold, Math.max(1, Math.round(r / 7)));
      shadedDisc(p, cx, cy, r - Math.max(2, Math.round(r / 5)), [C.yellow, C.br4, C.ol4], 1);
      star(p, cx, cy + 1, Math.round(r * 0.6), C.white, C.amber);
    } else bullseye(p, cx, cy, r, ramp);
  };
  const frames: FrameDef[] = [
    {
      name: `${name}_up`, w, h, draw: (p) => {
        stalk(p, cx, cy + r - 2, h - 1, sw);
        face(p);
        p.outline(INK);
      },
    },
    {
      name: `${name}_hit_0`, w, h, draw: (p) => {
        // knocked backward: face tilts away (squashed), paint-dented
        stalk(p, cx, cy + r - 2, h - 1, sw);
        const ry = Math.max(3, Math.round(r * 0.5));
        for (let y = -ry; y <= ry; y++) {
          for (let x = -r; x <= r; x++) {
            const k = (x * x) / (r * r) + (y * y) / (ry * ry);
            if (k > 1) continue;
            const band = Math.floor(Math.sqrt(k) * (gold ? 2 : r >= 20 ? 5 : r >= 15 ? 4 : 3));
            const col = gold ? C.yellow : band % 2 === 0 ? ramp[0] : C.g8;
            p.set(cx + x, cy + r - ry - 2 + y, col);
          }
        }
        p.outline(INK);
      },
    },
    {
      name: `${name}_hit_1`, w, h, draw: (p) => {
        stalk(p, cx, cy + r - 2, h - 1, sw);
        p.rect(cx - r, cy + r - 5, 2 * r + 1, 3, gold ? C.amber : ramp[0]);
        p.rect(cx - r, cy + r - 5, 2 * r + 1, 1, gold ? C.yellow : ramp[1]);
        p.outline(INK);
      },
    },
  ];
  if (!gold) {
    frames.push(
      {
        name: `${name}_turn`, w, h, draw: (p) => {
          stalk(p, cx, cy + r - 2, h - 1, sw);
          const t = lane === 0 ? 1 : 2;
          p.ellipse(cx, cy, t + 0.5, r, ramp[1]);
          p.rect(cx - t, cy - r + 1, 1, 2 * r - 2, ramp[2]);
          p.outline(INK);
        },
      },
      {
        name: `${name}_back`, w, h, draw: (p) => {
          // the back reads as "off": dark, flat, no rings (greyscale safe)
          stalk(p, cx, cy + r - 2, h - 1, sw);
          shadedDisc(p, cx, cy, r, [C.g1, C.g2, C.g6], 1);
          p.rect(cx - Math.round(r * 0.6), cy - 1, Math.round(r * 1.2) + 1, 2, C.g1);
          p.rect(cx - 1, cy - Math.round(r * 0.6), 2, Math.round(r * 1.2) + 1, C.g1);
          p.outline(INK);
        },
      },
    );
  } else {
    for (let g = 0; g < 3; g++) {
      frames.push({
        name: `${name}_glint_${g}`, w, h, draw: (p) => {
          stalk(p, cx, cy + r - 2, h - 1, sw);
          face(p);
          // diagonal glint sweeping top-left to bottom-right
          const off = (g - 1) * Math.round(r * 0.6);
          for (let k = -r; k <= r; k++) {
            const x = cx + k + off;
            const y = cy - k + off;
            p.over(x, y, C.white);
            p.over(x + 1, y, C.white);
          }
          p.outline(INK);
        },
      });
    }
  }
  return frames;
}

/** Five-point star (filled), with a darker outline drawn inside the shape. */
export function star(p: Pix, cx: number, cy: number, r: number, fill: number, edge: number): void {
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  const s = new Pix(p.w, p.h);
  s.poly(pts, fill);
  s.shadeEdges(fill, fill, edge);
  p.stamp(s, 0, 0);
}

// ---------------------------------------------------------------------------
// Critters. Drawn in a 50-unit design space and scaled per lane (whole pixels after rounding).

type CritterSub = 'duck' | 'robot' | 'pinata';

function critterCell(sub: CritterSub, lane: number): { w: number; h: number } {
  const base = sub === 'robot' ? [[26, 32], [36, 44], [50, 60]] : [[26, 30], [36, 40], [50, 56]];
  return { w: base[lane][0], h: base[lane][1] };
}

/** Peg the critter sits on (bottom of the cell). */
function peg(p: Pix, cx: number, bottom: number, s: number): void {
  const w = Math.max(3, Math.round(6 * s));
  p.rect(cx - Math.floor(w / 2), bottom - Math.round(8 * s), w, Math.round(8 * s), C.g6);
  p.rect(cx - Math.floor(w / 2), bottom - Math.round(8 * s), 1, Math.round(8 * s), C.g7);
}

function drawDuck(p: Pix, s: number, cx: number, cy: number, frame: number, hit: number): void {
  const U = (v: number) => v * s;
  const bob = frame === 1 ? U(1) : 0;
  // body
  p.ellipse(cx + U(2), cy + U(8) + bob, U(19), U(13), C.yellow);
  // tail
  p.poly([[cx + U(16), cy + U(2) + bob], [cx + U(24), cy - U(4) + bob], [cx + U(20), cy + U(8) + bob]], C.yellow);
  // head
  p.disc(cx - U(6), cy - U(9) + bob, U(11), C.yellow);
  // shading
  const tmp = new Pix(p.w, p.h);
  tmp.stamp(p, 0, 0);
  tmp.shadeEdges(C.yellow, C.ol4, C.amber, Math.max(1, Math.round(s * 2)));
  p.stamp(tmp, 0, 0);
  // wing
  p.ellipse(cx + U(5), cy + U(8) + bob, U(9), U(6), C.amber);
  p.ellipse(cx + U(4), cy + U(6) + bob, U(7), U(4), C.yellow);
  // beak
  p.ellipse(cx - U(17), cy - U(6) + bob, U(6), U(3.5), C.orange);
  p.rect(cx - U(22), cy - U(6) + bob, U(9), Math.max(1, U(1)), C.red1);
  // goggles
  if (hit) {
    p.line(cx - U(10), cy - U(14), cx - U(4), cy - U(8), C.ink, Math.max(1, Math.round(s * 2)));
    p.line(cx - U(10), cy - U(8), cx - U(4), cy - U(14), C.ink, Math.max(1, Math.round(s * 2)));
  } else {
    p.disc(cx - U(6), cy - U(11) + bob, U(5), C.bl4);
    p.ring(cx - U(6), cy - U(11) + bob, U(5), Math.max(1, Math.round(s * 1.6)), C.g2);
    p.disc(cx - U(7), cy - U(11) + bob, Math.max(1, U(2)), C.ink);
    p.set(cx - U(8), cy - U(13) + bob, C.white);
    p.rect(cx - U(1), cy - U(12) + bob, U(8), Math.max(1, U(2)), C.g2);
  }
}

function drawRobot(p: Pix, s: number, cx: number, cy: number, frame: number, hit: number): void {
  const U = (v: number) => v * s;
  const lean = hit ? U(3) : 0;
  // antenna (wobbles between frames)
  const ax = frame === 1 ? U(3) : -U(2);
  p.line(cx + lean, cy - U(20), cx + ax + lean, cy - U(27), C.g6, Math.max(1, Math.round(s * 2)));
  p.disc(cx + ax + lean, cy - U(28), Math.max(1.5, U(3.5)), hit ? C.g6 : C.red);
  // head
  p.rect(cx - U(12) + lean, cy - U(20), U(24), U(16), C.g7);
  // body
  p.rect(cx - U(15), cy - U(3), U(30), U(22), C.bl2);
  const tmp = new Pix(p.w, p.h);
  tmp.stamp(p, 0, 0);
  tmp.shadeEdges(C.g7, C.g8, C.g6, Math.max(1, Math.round(s * 2)));
  tmp.shadeEdges(C.bl2, C.bl3, C.bl1, Math.max(1, Math.round(s * 2)));
  p.stamp(tmp, 0, 0);
  // eyes
  if (hit) {
    p.rect(cx - U(8) + lean, cy - U(13), U(6), Math.max(1, U(2)), C.ink);
    p.rect(cx + U(2) + lean, cy - U(13), U(6), Math.max(1, U(2)), C.ink);
  } else {
    p.rect(cx - U(8), cy - U(15), U(6), U(6), C.yellow);
    p.rect(cx + U(2), cy - U(15), U(6), U(6), C.yellow);
    p.rect(cx - U(6), cy - U(13), Math.max(1, U(2)), Math.max(1, U(2)), C.ink);
    p.rect(cx + U(4), cy - U(13), Math.max(1, U(2)), Math.max(1, U(2)), C.ink);
  }
  // mouth grille
  p.rect(cx - U(6) + lean, cy - U(7), U(12), Math.max(1, U(2)), C.g2);
  // chest dial
  p.disc(cx, cy + U(7), U(5), C.yellow);
  p.disc(cx, cy + U(7), Math.max(1, U(2)), C.red1);
  // rivets
  p.set(cx - U(12), cy, C.bl4);
  p.set(cx + U(11), cy, C.bl4);
}

function drawPinata(p: Pix, s: number, cx: number, cy: number, frame: number, hit: number): void {
  const U = (v: number) => v * s;
  const bob = frame === 1 ? U(1) : 0;
  const stripes = [C.pk6, C.yellow, C.te2, C.orange, C.pu3];
  const body = new Pix(p.w, p.h);
  // donkey body, neck, head, ears, legs
  body.rect(cx - U(14), cy - U(2) + bob, U(30), U(16), 1);
  body.rect(cx - U(16), cy - U(18) + bob, U(10), U(18), 1);
  body.rect(cx - U(23), cy - U(20) + bob, U(14), U(9), 1);
  body.rect(cx - U(14), cy - U(28) + bob, U(3), U(9), 1);
  body.rect(cx - U(9), cy - U(28) + bob, U(3), U(9), 1);
  body.rect(cx - U(12), cy + U(14) + bob, U(4), U(6), 1);
  body.rect(cx + U(10), cy + U(14) + bob, U(4), U(6), 1);
  // colour bands (horizontal fringe stripes)
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      if (body.get(x, y) === -1) continue;
      const band = Math.floor((y - (cy - U(28))) / Math.max(2, U(4)));
      p.set(x, y, stripes[((band % stripes.length) + stripes.length) % stripes.length]);
    }
  }
  if (hit === 2) {
    // burst open: hollow middle
    p.rect(cx - U(8), cy + U(2) + bob, U(18), U(8), -1);
  }
  // eye
  if (hit) {
    p.line(cx - U(19), cy - U(18), cx - U(15), cy - U(14), C.ink, Math.max(1, Math.round(s * 1.5)));
    p.line(cx - U(19), cy - U(14), cx - U(15), cy - U(18), C.ink, Math.max(1, Math.round(s * 1.5)));
  } else {
    p.rect(cx - U(18), cy - U(17) + bob, Math.max(2, U(3)), Math.max(2, U(3)), C.ink);
    p.set(cx - U(18), cy - U(17) + bob, C.white);
  }
  // tail
  p.line(cx + U(16), cy + bob, cx + U(22), cy - U(4) + bob, C.pk6, Math.max(1, Math.round(s * 2)));
}

function critterFrames(sub: CritterSub, lane: number): FrameDef[] {
  const { w, h } = critterCell(sub, lane);
  const s = w / 50;
  const cx = Math.floor(w / 2);
  const cy = Math.round(h * 0.47);
  const name = `critter_${sub}_${LANE_SUFFIX[lane]}`;
  const draw = sub === 'duck' ? drawDuck : sub === 'robot' ? drawRobot : drawPinata;
  const make = (frame: string, f: number, hit: number, pegOn = true): FrameDef => ({
    name: `${name}_${frame}`, w, h, draw: (p) => {
      if (pegOn) peg(p, cx, h - 1, s);
      draw(p, s, cx, cy, f, hit);
      p.outline(INK);
    },
  });
  const frames = [make('up_0', 0, 0), make('up_1', 1, 0), make('hit_0', 0, 1), make('hit_1', 1, 1)];
  if (sub === 'pinata') frames.push(make('hit_2', 0, 2));
  return frames;
}

function droneFrames(): FrameDef[] {
  const w = 32;
  const h = 32;
  const frames: FrameDef[] = [];
  const widths = [13, 10, 6, 10];
  for (let f = 0; f < 4; f++) {
    frames.push({
      name: `drone_clay_fly_${f}`, w, h, draw: (p) => {
        const rx = widths[f];
        p.ellipse(16, 16, 14, Math.max(3, rx * 0.45), C.orange);
        p.ellipse(16, 15, 9, Math.max(2, rx * 0.3), C.amber);
        p.ellipse(16, 14, 4, Math.max(1, rx * 0.15), C.br4);
        const t = new Pix(w, h);
        t.stamp(p, 0, 0);
        t.shadeEdges(C.orange, C.orange1, C.red1);
        p.stamp(t, 0, 0);
        // spin mark
        p.rect(16 + [-8, -3, 3, 8][f], 16, 2, 2, C.red1);
        p.outline(INK);
      },
    });
  }
  for (let f = 0; f < 2; f++) {
    frames.push({
      name: `drone_clay_break_${f}`, w, h, draw: (p) => {
        const spread = 3 + f * 5;
        p.poly([[16 - spread - 10, 16], [16 - spread - 2, 11], [16 - spread, 18]], C.orange);
        p.poly([[16 + spread + 10, 15], [16 + spread + 2, 11], [16 + spread, 19]], C.amber);
        p.poly([[14, 18 + spread], [19, 18 + spread], [16, 24 + spread]], C.orange);
        p.outline(INK);
      },
    });
  }
  return frames;
}

export function targetFrames(): FrameDef[] {
  const out: FrameDef[] = [];
  for (let lane = 0; lane < 3; lane++) {
    for (const sub of ['red', 'blue', 'green', 'gold'] as const) out.push(...discFrames(sub, lane));
    for (const sub of ['duck', 'robot', 'pinata'] as const) out.push(...critterFrames(sub, lane));
  }
  out.push(...droneFrames());
  return out;
}

/** Visible top-to-peg height of a critter cell, for the rise crop. */
export function critterSize(sub: string, lane: number): { w: number; h: number } {
  return critterCell((sub === 'robot' || sub === 'pinata' ? sub : 'duck') as CritterSub, lane);
}

export function discCell(gold: boolean, lane: number): { w: number; h: number; r: number } {
  const r = gold ? GOLD_R[lane] : DISC_R[lane];
  return { w: 2 * r + 2, h: 2 * r + 2 + STALK[lane], r };
}
