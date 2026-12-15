/**
 * Code-drawn small art: trait badges, crash FX, power-ups and HUD icons. Hard pixels, palette only,
 * ink outline on everything that is gameplay or HUD. Frame names follow ART_NEEDS.md.
 */
import type { GuestType } from '../sim/types';
import { INK, Pix, type FrameDef } from './pix';

const C = {
  white: 0xffffff,
  pale: 0xfbff86,
  yellow: 0xf9c22b,
  orange: 0xf79617,
  red: 0xe83b3b,
  darkRed: 0xae2334,
  deepRed: 0x6e2727,
  pink: 0xf04f78,
  pinkDark: 0xc32454,
  blue: 0x4d9be6,
  blueLight: 0x8fd3ff,
  blueDark: 0x4d65b4,
  ice: 0x8ff8e2,
  grey: 0xc7dcd0,
  greyMid: 0x9babb2,
  greyDark: 0x625565,
  brown: 0xcd683d,
  gold: 0xf9c22b,
};

function star(p: Pix, cx: number, cy: number, r: number, fill: number, light?: number): void {
  // 5-point star by scanline test against a polygon
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  const inside = (x: number, y: number) => {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i];
      const [xj, yj] = pts[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  for (let y = Math.floor(cy - r); y <= cy + r; y++) {
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      if (inside(x + 0.5, y + 0.5)) p.px(x, y, light !== undefined && x + y < cx + cy - 1 ? light : fill);
    }
  }
}

function heart(p: Pix, ox: number, oy: number, fill: number, light: number, shade: number): void {
  const big = [
    '..###...###..',
    '.#####.#####.',
    '#############',
    '#############',
    '#############',
    '#############',
    '.###########.',
    '..#########..',
    '...#######...',
    '....#####....',
    '.....###.....',
    '......#......',
  ];
  big.forEach((r, y) => {
    for (let x = 0; x < r.length; x++) {
      if (r[x] !== '#') continue;
      const c = (y <= 2 && x >= 1 && x <= 4) || (y === 3 && x === 2) ? light : x + y > 16 ? shade : fill;
      p.px(ox + x, oy + y, c);
    }
  });
}

// ---------------------------------------------------------------------------------------------
// FX atlas
// ---------------------------------------------------------------------------------------------

export function fxFrames(): FrameDef[] {
  const f: FrameDef[] = [];
  const add = (name: string, w: number, h: number, paint: (p: Pix) => void) => f.push({ name, w, h, paint });

  for (let n = 0; n < 2; n++) {
    add(`badge_speedy_${n}`, 12, 12, (p) => {
      p.ascii(['....###', '...###.', '..###..', '.######', '...###.', '..###..', '.##....', '##.....'], { '#': n ? C.pale : C.yellow }, 2, 2);
      p.outline();
    });
    add(`badge_dancing_${n}`, 12, 12, (p) => {
      p.rect(6, 2, 4, 2, C.pink);
      p.rect(6, 2, 2, 6, C.pink);
      p.ellipse(3, 6 + n, 5, 4, C.pink);
      p.px(4, 7 + n, C.white);
      p.outline();
    });
    add(`badge_vip_${n}`, 12, 12, (p) => {
      star(p, 6, 6.5, n ? 5.4 : 5, C.gold, C.pale);
      p.outline();
    });
  }
  for (let n = 0; n < 3; n++) {
    add(`fx_dazed_stars_${n}`, 20, 10, (p) => {
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + n * 0.7;
        const x = Math.round(10 + Math.cos(a) * 7);
        const y = Math.round(5 + Math.sin(a) * 2.5);
        p.ascii(['.#.', '###', '.#.'], { '#': k === 0 ? C.white : C.pale }, x - 1, y - 1);
      }
      p.outline();
    });
    add(`fx_ice_sparkle_${n}`, 16, 16, (p) => {
      const spots = [[4, 4], [11, 6], [6, 11]];
      spots.forEach(([x, y], k) => {
        const big = (k + n) % 3 === 0;
        if (big) p.ascii(['..#..', '..#..', '#####', '..#..', '..#..'], { '#': C.ice }, x - 2, y - 2);
        else p.ascii(['.#.', '###', '.#.'], { '#': C.blueLight }, x - 1, y - 1);
        p.px(x, y, C.white);
      });
    });
  }
  for (let n = 0; n < 5; n++) {
    add(`fx_poof_${n}`, 32, 32, (p) => {
      const r = 5 + n * 2.5;
      const puffs = 6;
      for (let k = 0; k < puffs; k++) {
        const a = (k / puffs) * Math.PI * 2;
        const pr = Math.max(2, 6 - n);
        const x = 16 + Math.cos(a) * r;
        const y = 17 + Math.sin(a) * r * 0.8;
        p.ellipse(Math.round(x - pr), Math.round(y - pr), pr * 2, pr * 2, n < 3 ? C.grey : C.greyMid);
      }
      if (n < 2) p.ellipse(16 - 5, 17 - 4, 10, 8, C.white);
    });
  }
  for (let n = 0; n < 3; n++) {
    add(`fx_bonk_${n}`, 24, 24, (p) => {
      const r = 6 + n * 2.5;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + (n % 2) * 0.2;
        const len = k % 2 ? r * 0.6 : r;
        p.line(12 + Math.cos(a) * 3, 12 + Math.sin(a) * 3, 12 + Math.cos(a) * len, 12 + Math.sin(a) * len, k % 2 ? C.orange : C.yellow);
      }
      star(p, 12, 12.5, 5 - n, C.white);
      p.outline();
    });
  }
  for (let n = 0; n < 4; n++) {
    add(`fx_snip_${n}`, 24, 24, (p) => {
      // scissors: two blades closing over frames
      const open = [0.55, 0.3, 0.08, 0.3][n];
      for (const s of [-1, 1]) {
        const a = Math.PI + s * open;
        const x1 = 12 + Math.cos(a) * 10;
        const y1 = 12 + Math.sin(a) * 10;
        p.line(12, 12, x1, y1, C.grey);
        p.line(12, 13, x1, y1 + 1, C.greyMid);
        const b = s * open;
        p.ring(Math.round(12 + Math.cos(b) * 6) - 3, Math.round(12 + Math.sin(b) * 6) - 3, 7, 7, 2, C.red);
      }
      p.px(12, 12, C.white);
      p.outline();
    });
  }
  for (let n = 0; n < 3; n++) {
    add(`fx_speed_streak_${n}`, 24, 8, (p) => {
      for (let k = 0; k < 3; k++) {
        const len = 8 + ((k + n) % 3) * 5;
        const x = 22 - len - ((k * 3 + n * 2) % 5);
        p.rect(x, 1 + k * 3, len, 1, k === 1 ? C.yellow : C.orange);
        p.px(x + len - 1, 1 + k * 3, C.white);
      }
    });
    add(`fx_syrup_drip_${n}`, 12, 16, (p) => {
      p.rect(3, 0, 6, 2, C.blue);
      p.rect(5, 2, 2, 3 + n * 2, C.blue);
      p.ellipse(4, 4 + n * 3, 4, 5, C.blue);
      p.px(5, 5 + n * 3, C.blueLight);
      p.outline();
    });
    add(`fx_flame_${n}`, 10, 12, (p) => {
      const h = [10, 8, 11][n];
      for (let y = 0; y < h; y++) {
        const w = Math.max(1, Math.round(Math.sin(((y + 1) / h) * Math.PI * 0.85) * 4));
        const c = y < h * 0.35 ? C.pale : y < h * 0.7 ? C.orange : C.red;
        p.rect(5 - Math.ceil(w / 2) + (y < 3 ? (n % 2) : 0), 11 - h + 1 + y, w, 1, c);
      }
      p.outline(C.darkRed);
    });
    add(`fx_note_${n}`, 8, 10, (p) => {
      const c = [C.pink, C.pale, C.blueLight][n];
      p.rect(4, 0, 3, 1, c);
      p.rect(4, 0, 1, 7, c);
      p.ellipse(1, 5, 4, 4, c);
      p.outline();
    });
  }
  // floor glow under each guest of a line, tinted with the player colour
  // Sized for mini guests (UPDATE_3: about 24 px wide at the feet, 2/3 of the old 36).
  add('line_glow', 24, 8, (p) => {
    p.ellipse(0, 0, 24, 8, C.white, 0.55);
    p.ring(0, 0, 24, 8, 1, C.white, 0.9);
  });
  add('catch_ring', 28, 10, (p) => {
    p.ring(0, 0, 28, 10, 2, C.pale);
  });
  add('guest_shadow', 20, 6, (p) => p.ellipse(0, 0, 20, 6, INK, 0.35));
  add('tail_marker', 13, 16, (p) => {
    // a little flag pole: the shape glyph is drawn on top by the scene
    p.rect(6, 10, 1, 6, INK);
    p.rect(0, 0, 13, 11, C.white);
    p.outline();
  });
  return f;
}

// ---------------------------------------------------------------------------------------------
// Power-ups
// ---------------------------------------------------------------------------------------------

function hotSauce(p: Pix, ox: number, oy: number, s = 1): void {
  // bottle: red body, white label, green-free cap, flame on top
  p.rect(ox + 8, oy + 3, 4, 4, C.deepRed);
  p.rect(ox + 7, oy + 7, 6, 2, C.darkRed);
  p.rect(ox + 6, oy + 9, 8, 11, C.red);
  p.rect(ox + 7, oy + 9, 1, 10, 0xf68181);
  p.rect(ox + 6, oy + 12, 8, 4, C.white);
  p.ascii(['.#.', '###', '.#.'], { '#': C.orange }, ox + 9, oy + 13);
  p.shadeEdge(C.red, C.darkRed);
  if (s) {
    p.ascii(['..#..', '.###.', '.#o#.', '##o##'], { '#': C.orange, o: C.pale }, ox + 13, oy);
  }
}

function syrup(p: Pix, ox: number, oy: number): void {
  p.rect(ox + 8, oy + 2, 4, 3, C.blueDark);
  p.rect(ox + 5, oy + 5, 10, 14, C.blue);
  p.rect(ox + 14, oy + 7, 4, 2, C.blue);
  p.rect(ox + 17, oy + 7, 1, 6, C.blue);
  p.rect(ox + 14, oy + 12, 4, 1, C.blue);
  p.rect(ox + 6, oy + 6, 2, 11, C.blueLight);
  p.rect(ox + 7, oy + 10, 6, 4, 0xfbb954);
  p.shadeEdge(C.blue, C.blueDark);
  p.rect(ox + 3, oy + 17, 2, 3, C.blue);
  p.px(ox + 3, oy + 19, C.blueLight);
}

function clapper(p: Pix, ox: number, oy: number): void {
  // yellow clapperboard with a snowflake
  p.rect(ox + 3, oy + 9, 18, 11, C.yellow);
  p.rect(ox + 3, oy + 9, 18, 1, C.pale);
  p.shadeEdge(C.yellow, C.orange);
  for (let i = 0; i < 18; i++) p.px(ox + 3 + i, oy + 6 - Math.floor(i / 6), Math.floor(i / 3) % 2 ? INK : C.white);
  for (let i = 0; i < 18; i++) p.px(ox + 3 + i, oy + 7 - Math.floor(i / 6), Math.floor(i / 3) % 2 ? INK : C.white);
  const sx = ox + 12;
  const sy = oy + 14;
  p.rect(sx - 3, sy, 7, 1, C.blueDark);
  p.rect(sx, sy - 3, 1, 7, C.blueDark);
  p.px(sx - 2, sy - 2, C.blueDark);
  p.px(sx + 2, sy + 2, C.blueDark);
  p.px(sx + 2, sy - 2, C.blueDark);
  p.px(sx - 2, sy + 2, C.blueDark);
  p.px(sx, sy, C.white);
}

export function powerupFrames(): FrameDef[] {
  const f: FrameDef[] = [];
  const sparkle = (p: Pix, n: number) => {
    const [x, y] = n ? [3, 4] : [19, 3];
    p.ascii(['.#.', '#w#', '.#.'], { '#': C.pale, w: C.white }, x - 1, y - 1);
  };
  for (let n = 0; n < 2; n++) {
    f.push({ name: `pickup_hot_sauce_${n}`, w: 24, h: 24, paint: (p) => { hotSauce(p, 0, 2 - n); p.outline(); sparkle(p, n); } });
    f.push({ name: `pickup_syrup_${n}`, w: 24, h: 24, paint: (p) => { syrup(p, 0, 2 - n); p.outline(); sparkle(p, n); } });
    f.push({ name: `pickup_freeze_frame_${n}`, w: 24, h: 24, paint: (p) => { clapper(p, 0, 2 - n); p.outline(); sparkle(p, n); } });
  }
  for (let n = 0; n < 4; n++) {
    f.push({
      name: `pickup_glow_${n}`, w: 40, h: 40,
      paint: (p) => {
        const r = 14 + n * 1.5;
        p.ellipse(20 - r, 26 - r * 0.45, r * 2, r * 0.9, C.white, 0.35);
        p.ring(20 - r, 26 - r * 0.45, r * 2, r * 0.9, 1, C.white, 0.9);
      },
    });
  }
  f.push({ name: 'icon_hot_sauce', w: 16, h: 16, paint: (p) => { p.rect(6, 1, 4, 3, C.deepRed); p.rect(4, 4, 8, 11, C.red); p.rect(4, 7, 8, 3, C.white); p.outline(); } });
  f.push({ name: 'icon_syrup', w: 16, h: 16, paint: (p) => { p.rect(6, 1, 4, 2, C.blueDark); p.rect(3, 3, 9, 11, C.blue); p.rect(4, 7, 7, 3, 0xfbb954); p.rect(12, 5, 2, 5, C.blue); p.outline(); } });
  f.push({ name: 'icon_freeze_frame', w: 16, h: 16, paint: (p) => {
    p.rect(1, 6, 14, 9, C.yellow);
    for (let i = 0; i < 14; i++) p.px(1 + i, 4, Math.floor(i / 3) % 2 ? INK : C.white);
    for (let i = 0; i < 14; i++) p.px(1 + i, 3, Math.floor(i / 3) % 2 ? INK : C.white);
    p.rect(5, 10, 6, 1, C.blueDark);
    p.rect(7, 8, 1, 5, C.blueDark);
    p.outline();
  } });
  return f;
}

// ---------------------------------------------------------------------------------------------
// HUD
// ---------------------------------------------------------------------------------------------

/** Tiny head icon per guest type for the HUD VIP reminder and card rows (16x16). */
function guestHead(p: Pix, type: GuestType): void {
  switch (type) {
    case 'waiter':
      p.rect(4, 3, 8, 8, 0xfdcbb0);
      p.rect(4, 2, 8, 3, 0x4c3e24);
      p.rect(6, 7, 1, 2, INK);
      p.rect(10, 7, 1, 2, INK);
      p.rect(5, 11, 6, 3, 0x3e3546);
      p.rect(7, 11, 2, 3, 0xffffff);
      break;
    case 'granny':
      p.ellipse(5, 0, 6, 5, 0xffffff);
      p.rect(3, 4, 10, 8, 0xfdcbb0);
      p.rect(3, 4, 10, 2, 0xffffff);
      p.rect(4, 7, 3, 3, INK);
      p.rect(9, 7, 3, 3, INK);
      p.rect(4, 12, 8, 3, 0xa884f3);
      break;
    case 'dj':
      p.rect(4, 2, 8, 3, 0xf04f78);
      p.rect(4, 5, 8, 7, 0xcd683d);
      p.rect(2, 6, 2, 5, 0x2e222f);
      p.rect(12, 6, 2, 5, 0x2e222f);
      p.rect(5, 7, 6, 2, INK);
      p.rect(4, 12, 8, 3, 0x0eaf9b);
      break;
    case 'flower_kid':
      p.rect(4, 4, 8, 8, 0xfca790);
      p.rect(4, 4, 8, 2, 0xe6904e);
      p.rect(3, 2, 3, 2, 0xfbff86);
      p.rect(10, 2, 3, 2, 0xfbff86);
      p.rect(6, 7, 1, 2, INK);
      p.rect(9, 7, 1, 2, INK);
      p.rect(4, 12, 8, 3, 0xed8099);
      break;
    case 'dog':
      p.ellipse(3, 3, 10, 10, 0xcd683d);
      p.rect(2, 4, 2, 6, 0x7a3045);
      p.rect(12, 4, 2, 6, 0x7a3045);
      p.rect(6, 7, 1, 2, INK);
      p.rect(9, 7, 1, 2, INK);
      p.rect(7, 10, 2, 1, INK);
      p.rect(5, 13, 6, 2, 0xb33831);
      break;
  }
  p.outline();
}

export function hudFrames(types: readonly GuestType[]): FrameDef[] {
  const f: FrameDef[] = [];
  f.push({ name: 'heart_full', w: 16, h: 16, paint: (p) => { heart(p, 1, 2, C.red, 0xf68181, C.darkRed); p.outline(); } });
  f.push({ name: 'heart_empty', w: 16, h: 16, paint: (p) => { heart(p, 1, 2, 0x45293f, 0x45293f, 0x45293f); p.outline(); } });
  f.push({ name: 'heart_warn', w: 16, h: 16, paint: (p) => { heart(p, 1, 2, 0xf68181, C.white, C.red); p.outline(); } });
  for (let n = 0; n < 4; n++) {
    f.push({
      name: `heart_pop_${n}`, w: 16, h: 16,
      paint: (p) => {
        if (n === 0) { heart(p, 1, 2, C.white, C.white, C.grey); p.outline(); return; }
        const r = 3 + n * 2;
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + 0.3;
          const x = Math.round(8 + Math.cos(a) * r);
          const y = Math.round(8 + Math.sin(a) * r);
          p.rect(x - 1, y - 1, n < 3 ? 2 : 1, n < 3 ? 2 : 1, k % 2 ? C.red : 0xf68181);
        }
      },
    });
  }
  f.push({ name: 'icon_line', w: 16, h: 16, paint: (p) => {
    for (let k = 0; k < 3; k++) {
      const x = 1 + k * 5;
      p.rect(x, 4 + (k % 2), 4, 4, [0xfdcbb0, 0xfca790, 0xfdcbb0][k]);
      p.rect(x, 8 + (k % 2), 4, 5, [0x3e3546, 0xa884f3, 0x0eaf9b][k]);
    }
    p.outline();
  } });
  f.push({ name: 'icon_quota', w: 16, h: 16, paint: (p) => {
    p.rect(3, 1, 1, 14, 0xc7dcd0);
    for (let y = 0; y < 7; y++) for (let x = 0; x < 9; x++) p.px(4 + x, 2 + y, (x >> 1) % 2 === (y >> 1) % 2 ? C.white : INK);
    p.outline();
  } });
  f.push({ name: 'icon_vip_small', w: 16, h: 16, paint: (p) => { star(p, 8, 8.5, 7, C.gold, C.pale); p.outline(); } });
  f.push({ name: 'tick', w: 14, h: 12, paint: (p) => {
    p.ascii(['.........##', '........###', '.......###.', '##....###..', '###..###...', '.#####.....', '..###......', '...#.......'], { '#': 0x1ebc73 }, 1, 2);
    p.outline();
  } });
  for (const t of types) f.push({ name: `head_${t}`, w: 16, h: 16, paint: (p) => guestHead(p, t) });
  // score-card row icons
  f.push({ name: 'card_row_icon_dancers', w: 16, h: 16, paint: (p) => {
    p.rect(2, 3, 5, 5, 0xfdcbb0); p.rect(2, 8, 5, 6, 0x3e3546);
    p.rect(9, 4, 5, 5, 0xfca790); p.rect(9, 9, 5, 5, 0xa884f3);
    p.outline();
  } });
  f.push({ name: 'card_row_icon_speedy', w: 16, h: 16, paint: (p) => {
    p.ascii(['.....###', '....###.', '...###..', '..######', '....###.', '...###..', '..##....', '.##.....', '##......'], { '#': C.yellow }, 4, 3);
    p.outline();
  } });
  f.push({ name: 'card_row_icon_dancing', w: 16, h: 16, paint: (p) => {
    p.rect(8, 2, 5, 2, C.pink); p.rect(8, 2, 2, 9, C.pink); p.ellipse(3, 9, 7, 5, C.pink);
    p.outline();
  } });
  f.push({ name: 'card_row_icon_vip', w: 16, h: 16, paint: (p) => { star(p, 8, 8.5, 7, C.gold, C.pale); p.outline(); } });
  f.push({ name: 'card_row_icon_runs', w: 16, h: 16, paint: (p) => {
    for (let k = 0; k < 3; k++) { p.rect(1 + k * 5, 4, 4, 4, 0xfdcbb0); p.rect(1 + k * 5, 8, 4, 5, 0xa884f3); }
    p.outline();
    p.rect(1, 14, 14, 1, C.pale);
  } });
  return f;
}
