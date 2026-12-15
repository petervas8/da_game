import { ARENAS } from '../data/arenas';
import { FIELD, FIELD_BOTTOM, FIELD_RIGHT } from '../data/tuning';
import type { ThemeId } from '../sim';
import { hash2, INK, Pix, shrinkFrame, type FrameDef } from './pix';
import { isStoryTheme, storyFloor, storyPropFrames } from './storyArt';

const cream = 0xfdcbb0, blush = 0xfca790, rose = 0xcf657f, wine = 0x753c54;
const plum = 0x45293f, lilac = 0x905ea9, gold = 0xfbb954, ivory = 0xffffff;
const slate = 0x484a77, night = 0x323353, steel = 0x9babb2, silver = 0xc7dcd0;

function flower(p: Pix, x: number, y: number): void {
  p.ascii(['..gg..g.', 'ggrrrggg', 'grwpprog', 'grporpr.', '.rpppro.', '..rrrog.', '.gggg...'],
    { g: 0x547e64, r: wine, w: ivory, p: 0xed8099, o: cream }, x - 4, y - 3);
}

/** Alpha here lets the plum backing show through without inventing extra palette shades. */
export function floor(p: Pix, arena: ThemeId): void {
  if (isStoryTheme(arena)) {
    storyFloor(p, arena);
    return;
  }
  const wedding = arena === 'wedding_hall', roof = arena === 'rooftop_party';
  const base = wedding ? plum : night;
  const edge = wedding ? wine : roof ? 0x831c5d : 0x625565;
  p.rect(0, 0, p.w, p.h, base);
  for (let x = 0; x < p.w; x += 16) {
    const h = 6 + Math.floor(12 * hash2(x, 1));
    p.rect(x, 540 - h, 15, h, roof ? slate : edge);
    if (roof) for (let y = 542 - h; y < 540; y += 4) p.rect(x + 2, y, 4, 2, 0x7f708a);
  }
  for (let y = 46; y < 530; y += 48) {
    for (const x of [0, 938]) {
      p.rect(x, y, 22, 46, wedding ? 0x694f62 : slate);
      p.rect(x + 3, y + 3, 16, 40, base);
      if (wedding) {
        p.rect(x + 5, y + 5, 12, 35, wine);
        p.rect(x + 8, y + 5, 3, 35, 0xa24b6f);
        p.rect(x + 13, y + 5, 2, 35, 0x694f62);
        if (y % 96 === 46) {
          flower(p, x + 7, y + 26);
          flower(p, x + 14, y + 24);
          flower(p, x + 11, y + 20);
        }
      } else {
        for (let k = 0; k < 4; k++) {
          p.rect(x + 6, y + 6 + k * 9, 10, 5, roof ? slate : k % 2 ? wine : 0x966c6c);
          p.rect(x + 7, y + 6 + k * 9, 4, 1, k % 2 ? lilac : steel);
        }
      }
    }
  }
  p.rect(22, 46, 916, 484, INK);
  p.rect(23, 47, 914, 482, edge);
  const tile = wedding ? 32 : 48;
  for (let y = FIELD.y; y < FIELD_BOTTOM; y += tile) {
    for (let x = FIELD.x; x < FIELD_RIGHT; x += tile) {
      const odd = ((x - FIELD.x + y - FIELD.y) / tile) % 2;
      const fade = Math.min(x - FIELD.x, FIELD_RIGHT - tile - x, y - FIELD.y, FIELD_BOTTOM - tile - y);
      const alpha = (wedding ? 0.94 - odd * 0.09 : 0.9 - odd * 0.025) - (fade < 1 ? 0.12 : fade < 33 ? 0.04 : 0);
      p.rect(x, y, Math.min(tile, FIELD_RIGHT - x), tile, wedding ? cream : roof ? silver : 0xab947a, alpha);
      if (roof) {
        p.rect(x, y, tile, 1, steel);
        p.rect(x, y, 1, tile, steel);
        p.rect(x + 3, y + 3, 2, 2, steel);
      }
    }
  }
  if (wedding) {
    for (const r of [77, 82]) p.ring(480 - r, 288 - r, r * 2, r * 2, 2, blush, 0.82);
    for (let k = 0; k < 24; k++) {
      const a = k * Math.PI / 12;
      p.ellipse(476 + 70 * Math.cos(a), 284 + 70 * Math.sin(a), 8, 8, blush, 0.8);
    }
  } else if (!roof) {
    for (const o of ARENAS.street_parade.obstacles) {
      if (!o.move) continue;
      for (let x = 36; x < 930; x += 48) {
        p.rect(x, o.y - 2, 24, 4, cream, 0.62);
        for (const side of [-26, 26]) p.rect(x, o.y + side, 24, 1, 0x966c6c, 0.5);
      }
    }
    for (let x = 30; x < 930; x += 38) {
      for (const y of [51, 518]) p.rect(x, y, 36, 7, x % 4 ? steel : 0x7f708a);
    }
  }
  p.rect(24, 48, 912, 2, roof ? 0x8ff8e2 : cream);
  p.rect(24, 526, 912, 2, roof ? 0xeaaded : gold);
  for (const x of [24, 934]) p.rect(x, 50, 2, 476, roof ? 0xeaaded : gold);
  // Scalloped string lights sit just inside the top rail.
  for (let x = 26; x < 934; x++) {
    const k = (x - 26) % 114;
    const y = 49 + Math.round(9 * Math.sin(Math.PI * k / 114));
    p.px(x, y, 0x694f62);
    if (k % 19 === 9) {
      p.rect(x - 1, y + 1, 3, 3, roof ? 0xeaaded : gold);
      p.rect(x, y + 1, 1, 2, ivory);
    }
  }
}

function linen(p: Pix, cx: number, y: number, r: number, h: number): void {
  for (let x = -r; x <= r; x++) {
    const curve = Math.round(Math.sqrt(r * r - x * x) * 0.53);
    const fold = (x + r) % 9;
    const colour = fold < 2 ? lilac : fold < 4 || x > r * 0.62 ? 0xeaaded : fold === 4 ? ivory : cream;
    p.rect(cx + x, y, 1, curve + h - (fold < 3 ? 2 : 0), colour);
    p.px(cx + x, y + curve + h - (fold < 3 ? 3 : 1), wine);
  }
  p.ellipse(cx - r, y - r / 2, 2 * r + 1, r + 1, ivory);
  p.ring(cx - r, y - r / 2, 2 * r + 1, r + 1, 2, 0xeaaded);
}

export function cake(p: Pix): void {
  linen(p, 48, 65, 44, 22);
  for (let i = 0; i < 4; i++) {
    const r = 37 - i * 7, y = 52 - i * 12;
    for (let x = -r; x <= r; x++) {
      const rim = y + Math.round(Math.sqrt(r * r - x * x) * 0.38);
      const shade = x < -r * 0.65 ? ivory : x > r * 0.66 ? rose : cream;
      p.rect(48 + x, y, 1, rim - y + 16, shade);
      p.rect(48 + x, rim + 13, 1, 3, wine);
      p.rect(48 + x, rim + 12, 1, 2, rose);
      const swag = rim + 3 + Math.round(5 * Math.abs(Math.sin(x * Math.PI / 14)));
      p.rect(48 + x, swag, 1, 3, rose);
      p.rect(48 + x, swag, 1, 2, ivory);
    }
    p.ellipse(48 - r, y - r * 0.38, r * 2 + 1, r * 0.76 + 1, ivory);
    p.ring(48 - r, y - r * 0.38, r * 2 + 1, r * 0.76 + 1, 1, 0xeaaded);
    for (let x = 0; x < r; x += 14) {
      const cy = y + 5 + Math.round(Math.sqrt(r * r - x * x) * 0.38);
      flower(p, 48 + x, cy);
      if (x) flower(p, 48 - x, cy);
    }
  }
  p.ascii(['.rrr..rrr.', 'rwwrrrrrrr', 'rwrrrrrrrd', 'rrrrrrrrdd', '.rrrrrrdd.', '..rrrrdd..', '...rrdd...', '....dd....'],
    { r: 0xf04f78, d: 0x831c5d, w: ivory }, 43, 3);
  p.rect(47, 11, 2, 5, gold);
}

function table(p: Pix): void {
  linen(p, 28, 33, 24, 14);
  for (const x of [12, 36]) {
    p.ellipse(x, 32, 9, 5, steel);
    p.ellipse(x + 1, 32, 7, 4, ivory);
    p.rect(x + 2, 33, 5, 2, 0xed8099);
  }
  p.ellipse(20, 33, 16, 5, wine);
  for (const x of [21, 28, 35]) {
    const y = x === 28 ? 10 : 16;
    p.rect(x - 1, y + 6, 3, 28 - y, 0xcd683d);
    p.rect(x - 1, y + 6, 2, 24 - y, gold);
    p.ellipse(x - 2, y, 5, 6, 0xf79617);
    p.rect(x, y + 2, 1, 3, 0xfbff86);
  }
  flower(p, 23, 30);
  flower(p, 33, 30);
  flower(p, 28, 33);
}

function box(p: Pix, color: number, lid: number, height: number): void {
  p.rect(1, 1, p.w - 2, p.h - 2, color);
  p.rect(1, 1, p.w - 2, height, lid);
  p.rect(1, 1, p.w - 2, 2, silver);
  p.rect(2, height, p.w - 4, 2, night);
  p.rect(p.w - 5, height, 4, p.h - height - 1, plum);
}

function speakers(p: Pix): void {
  box(p, 0x3e3546, 0x625565, 11);
  const count = p.w > 40 ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const x = (2 * i + 1) * p.w / count / 2;
    p.rect(x - 13, 13, 26, p.h - 16, plum);
    for (const [cy, r] of [[21, 6], [p.h - 15, 11]]) {
      for (const [d, col] of [[r, 0x7f708a], [r - 1, night], [r - 3, 0x625565], [3, plum]]) {
        p.ellipse(x - d, cy - d, d * 2, d * 2, col);
      }
      p.rect(x - 2, cy - 2, 2, 1, steel);
    }
    p.rect(x - 11, 15, 3, 2, 0xf04f78);
    p.rect(x - 7, 15, 2, 2, gold);
  }
}

function pool(p: Pix, n: number): void {
  box(p, slate, silver, 120);
  p.rect(5, 5, 218, 112, ivory);
  p.rect(7, 7, 214, 108, 0x0b5e65);
  p.rect(11, 11, 210, 104, 0x0b8a8f);
  for (let y = 16; y < 111; y += 12) {
    for (let x = 16; x < 200; x += 28) {
      const dx = x + Math.floor(hash2(x, y) * 12), dy = y + (n + x) % 3;
      p.rect(dx, dy, 10, 1, 0x0eaf9b);
      if (hash2(y, x) > 0.66) p.rect(dx + 6, dy - 1, 5, 1, 0x8ff8e2);
    }
  }
  for (const x of [30, 48]) {
    p.rect(x, 98, 4, 24, night);
    p.rect(x, 97, 2, 24, ivory);
  }
  for (const y of [100, 107, 114]) p.rect(33, y, 15, 2, silver);
}

function tank(p: Pix): void {
  for (const x of [9, 42]) p.rect(x, 56, 12, 29, plum);
  for (let y = 33; y < 63; y++) p.ellipse(2, y - 14, 60, 29, 0x9e4539);
  for (let x = 3; x < 61; x += 6) p.rect(x, 27, 5, 49 - ((x - 32) / 8) ** 2, x > 40 ? 0x966c6c : 0xcd683d);
  for (const y of [26, 50]) {
    p.ring(2, y, 60, 23, 4, night);
    p.ring(2, y, 60, 23, 1, steel);
  }
  p.ellipse(1, 16, 62, 25, night);
  for (let y = 0; y < 24; y++) {
    p.ellipse(2 + y, 15 - y * 0.55, 60 - 2 * y, 22 - y * 0.7, slate);
  }
  for (const x of [7, 20, 44, 57]) p.line(32, 4, x, 34 - Math.abs(x - 32) * 0.25, 0x7f708a);
}

function fan(p: Pix, n: number): void {
  box(p, 0x625565, silver, 35);
  p.ellipse(9, 4, 38, 29, slate);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3 + n * 0.5;
    p.ellipse(24 + Math.cos(a) * 11, 15 + Math.sin(a) * 8, 9, 7, steel);
  }
  p.ellipse(24, 15, 8, 7, silver);
  for (let y = 39; y < 52; y += 3) p.rect(5, y, 34, 2, night);
  p.rect(43, 40, 4, 3, 0x30e1b9);
}

function planter(p: Pix): void {
  p.ellipse(5, 37, 30, 14, 0x9e4539);
  p.rect(5, 29, 30, 14, 0xcd683d);
  p.ellipse(2, 22, 36, 17, 0xe6904e);
  p.ellipse(5, 24, 30, 12, plum);
  p.rect(17, 14, 6, 19, 0x966c6c);
  for (const [x, y] of [[2, 9], [17, 10], [10, 2]]) {
    p.ellipse(x, y, 21, 17, 0x165a4c);
    p.ellipse(x, y, 18, 12, 0x239063);
    p.ellipse(x + 3, y + 2, 7, 5, 0x91db69);
  }
}

function hydrant(p: Pix): void {
  p.ellipse(2, 26, 20, 9, 0x6e2727);
  p.rect(5, 7, 14, 23, 0xb33831);
  p.rect(6, 7, 9, 23, 0xea4f36);
  p.rect(1, 15, 22, 7, 0x6e2727);
  p.ellipse(6, 12, 12, 12, 0xf57d4a);
  p.ellipse(8, 14, 8, 8, 0xb33831);
  p.ellipse(3, 2, 18, 10, 0xea4f36);
  p.rect(2, 9, 20, 2, gold);
  p.rect(8, 4, 5, 2, cream);
}

function stripes(p: Pix, x: number, y: number, w: number, h: number): void {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) p.px(x + i, y + j, (i + j) % 14 < 7 ? 0xe83b3b : 0xf9c22b);
}

function parade(p: Pix, k: number, n: number): void {
  const main = [0x905ea9, 0x0b8a8f, 0xc32454][k];
  const trim = [0xeaaded, 0x8ff8e2, 0xed8099][k];
  for (const x of [22, 90]) {
    p.ellipse(x - 12, 59, 24, 24, 0x3e3546);
    p.ellipse(x - 7, 64, 14, 14, steel);
    p.line(x - 5, n ? 66 : 71, x + 5, n ? 76 : 71, night);
    p.line(x + (n ? 5 : 0), 66, x - (n ? 5 : 0), 76, night);
  }
  p.rect(4, 36, 104, 34, main);
  p.rect(4, 36, 104, 13, trim);
  p.rect(4, 49, 104, 3, plum);
  stripes(p, 4, 62, 104, 7);
  for (let x = 8; x < 108; x += 10) p.ellipse(x, 54, 5, 5, gold);
  for (const x of [11, 82]) {
    p.rect(x + 8, 19, 2, 25, plum);
    p.ellipse(x, 9, 18, 22, main);
    p.ellipse(x + 3, 10, 10, 14, trim);
    p.rect(x + 5, 13, 3, 3, ivory);
    flower(p, x + 8, 43);
  }
  // Three floats: crown, planet, giant heart.
  if (k === 0) {
    for (let x = -22; x <= 22; x++) {
      const y = 6 + Math.round(20 * Math.abs(Math.sin(x * Math.PI / 22)));
      p.rect(56 + x, y, 1, 36 - y, gold);
    }
    for (const x of [34, 56, 78]) p.ellipse(x - 4, 3, 8, 8, 0xfbff86);
    p.rect(34, 36, 45, 4, 0xcd683d);
    for (const x of [40, 56, 72]) p.ellipse(x - 3, 28, 7, 6, 0xc32454);
  } else if (k === 1) {
    p.ellipse(35, 2, 42, 42, slate);
    p.ellipse(36, 2, 35, 37, 0x4d9be6);
    p.ellipse(42, 8, 11, 9, 0x8fd3ff);
    p.ring(24, 15, 64, 17, 4, gold);
  } else {
    for (const x of [30, 54]) p.ellipse(x, 4, 28, 28, main);
    for (let y = 0; y < 26; y++) p.rect(30 + y, 18 + y, 52 - 2 * y, 1, main);
    p.ellipse(35, 9, 11, 9, trim);
    flower(p, 56, 27);
  }
}

function prop(name: string, w: number, h: number, paint: FrameDef['paint']): FrameDef {
  return { name, w, h, paint(p) { paint(p); p.outline(); } };
}

/** Fallback frames per prop atlas key, painted full size here and shrunk to the `_mini` size below. */
const fullObstacleFrames: Record<string, FrameDef[]> = {
  ...storyPropFrames,
  obs_wedding: [
    prop('obs_cake', 96, 112, cake), prop('obs_table_round', 56, 64, table), prop('obs_speaker_stack', 64, 56, speakers),
  ],
  obs_rooftop: [
    prop('obs_water_tank', 64, 88, tank), prop('obs_speaker_small', 40, 60, speakers), prop('obs_planter', 40, 52, planter),
    ...[0, 1, 2].map(n => prop('obs_pool_' + n, 228, 128, p => pool(p, n))),
    ...[0, 1].map(n => prop('obs_ac_unit_' + n, 56, 56, p => fan(p, n))),
  ],
  obs_street: [
    prop('obs_hydrant', 24, 36, hydrant),
    ...['a', 'b', 'c'].flatMap((id, k) => [0, 1].map(n => prop('obs_float_' + id + '_' + n, 112, 84, p => parade(p, k, n)))),
    { name: 'lane_marker', w: 112, h: 8, paint: p => stripes(p, 0, 0, 112, 8) },
    ...[0, 1].map(n => ({ name: 'lane_arrow_' + n, w: 16, h: 12, paint(p: Pix) {
      for (let y = 0; y < 12; y++) p.rect(6 - Math.abs(6 - y), y, 8, 1, n ? 0xf9c22b : 0xe83b3b);
    } })),
  ],
};

/** UPDATE_3: every prop atlas is the 2/3-size `_mini` one; the stand-ins are shrunk the same way. */
export const obstacleFrames: Record<string, FrameDef[]> = Object.fromEntries(
  Object.entries(fullObstacleFrames).map(([key, frames]) => [key, frames.map(f => shrinkFrame(f, 2 / 3))]),
);
