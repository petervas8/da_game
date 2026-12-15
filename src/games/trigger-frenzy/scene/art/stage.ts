/**
 * Code-drawn backdrops per theme (ART_BIBLE 6): `far` (sky, skyline, back wall; opaque),
 * `mid` (set pieces at the edges), `play` (crane girder, catwalk, rails, burrows, ledges; no ink:
 * decoration) and `front` (the near counter, a solid you shoot over). Dim and cool behind the lanes,
 * detail pushed to the edges, gameplay colours never used. Shipped files replace any layer.
 */
import type * as Phaser from 'phaser';
import { backdropKey } from '../../assets';
import { GAME_W } from '@/core/contracts';
import { THEMES, type ThemeId } from '../../data/themes';
import { C, hash01 } from './colors';
import { buildImage, INK, Pix } from './pix';
import { DISC_R, STALK } from './targets';

/** Geometry shared by the backdrop and the scene. */
export const CATWALK_Y = 237;
export const MID_LEDGE_Y = 356;
export const COUNTER_Y = 462;
export const FRONT_Y = 420;
export const FRONT_H = 540 - FRONT_Y;
export const CRANE_Y = 40;
/** Bottom of a disc stalk below the disc centre, per lane. */
export const RAIL_OFF = [0, 1, 2].map((l) => DISC_R[l] + 1 + STALK[l]) as readonly number[];
/** Bottom of a pop-up critter cell below its centre, per lane (duck cell). */
export const CRIT_BOTTOM = [16, 21, 30] as const;

interface StagePal {
  sky: readonly number[];
  skyline: number;
  skylineHi: number;
  window: number;
  wall: number;
  wallLow: number;
  seam: number;
  ledgeTop: number;
  ledgeFace: number;
  ledgeDark: number;
  rail: number;
  railHi: number;
  stripe: number;
  counterTop: number;
  counterFace: number;
  counterPanel: number;
}

/** Code-drawn placeholder look of a theme: story maps reuse an original set's drawing with their own palette. */
const LOOK: Record<ThemeId, 'studio' | 'desert' | 'city'> = {
  studio: 'studio', desert: 'desert', city: 'city',
  nakatomato: 'city', doomas_manor: 'studio', volcano_lair: 'desert', thunderdump: 'desert',
};

const PALS: Record<ThemeId, StagePal> = {
  studio: {
    sky: [C.bl0, C.bl1, C.bl1, C.bl1],
    skyline: C.bl0, skylineHi: C.bl0, window: C.g6,
    wall: C.bl0, wallLow: C.g1, seam: C.g1,
    ledgeTop: C.g6, ledgeFace: C.g2, ledgeDark: C.g1,
    rail: C.g1, railHi: C.g6, stripe: C.g4,
    counterTop: C.g6, counterFace: C.g1, counterPanel: C.bl0,
  },
  desert: {
    sky: [C.bl0, C.te0, C.te0, C.mo1],
    skyline: C.pk0, skylineHi: C.br0, window: C.br0,
    wall: C.pu0, wallLow: C.g0, seam: C.g0,
    ledgeTop: C.br3, ledgeFace: C.br1, ledgeDark: C.br0,
    rail: C.br0, railHi: C.br2, stripe: C.ol0,
    counterTop: C.br2, counterFace: C.pu0, counterPanel: C.br0,
  },
  city: {
    sky: [C.pu0, C.pk0, C.pk0, C.br0],
    skyline: C.g0, skylineHi: C.g1, window: C.br1,
    wall: C.g1, wallLow: C.g0, seam: C.pu0,
    ledgeTop: C.g7, ledgeFace: C.g2, ledgeDark: C.g1,
    rail: C.g2, railHi: C.g6, stripe: C.pk0,
    counterTop: C.g6, counterFace: C.g1, counterPanel: C.pu0,
  },
  nakatomato: {
    sky: [C.bl0, C.bl1, C.bl1, C.pu0],
    skyline: C.g0, skylineHi: C.g1, window: C.br1,
    wall: C.g1, wallLow: C.g0, seam: C.bl0,
    ledgeTop: C.g6, ledgeFace: C.g2, ledgeDark: C.g1,
    rail: C.g2, railHi: C.g6, stripe: C.red1,
    counterTop: C.g6, counterFace: C.g1, counterPanel: C.bl0,
  },
  doomas_manor: {
    sky: [C.pu0, C.pu0, C.pk0, C.pk0],
    skyline: C.pu0, skylineHi: C.pk0, window: C.br1,
    wall: C.pu0, wallLow: C.g0, seam: C.g0,
    ledgeTop: C.br3, ledgeFace: C.br1, ledgeDark: C.br0,
    rail: C.br0, railHi: C.br2, stripe: C.pk0,
    counterTop: C.br2, counterFace: C.pu0, counterPanel: C.br0,
  },
  volcano_lair: {
    sky: [C.g0, C.pu0, C.pk0, C.br0],
    skyline: C.g0, skylineHi: C.pu0, window: C.br1,
    wall: C.g0, wallLow: C.pu0, seam: C.g1,
    ledgeTop: C.g6, ledgeFace: C.g2, ledgeDark: C.g1,
    rail: C.g1, railHi: C.g6, stripe: C.br1,
    counterTop: C.g6, counterFace: C.g1, counterPanel: C.pu0,
  },
  thunderdump: {
    sky: [C.bl0, C.te0, C.te0, C.mo1],
    skyline: C.pk0, skylineHi: C.br0, window: C.br0,
    wall: C.pu0, wallLow: C.g0, seam: C.g0,
    ledgeTop: C.br3, ledgeFace: C.br1, ledgeDark: C.br0,
    rail: C.br0, railHi: C.br2, stripe: C.ol0,
    counterTop: C.br2, counterFace: C.pu0, counterPanel: C.br0,
  },
};

/** Fill rows y0..y1 with c, dithering the first `dither` rows against `prev`. */
function band(p: Pix, y0: number, y1: number, c: number, prev: number, dither = 4): void {
  for (let y = y0; y < y1; y++) {
    for (let x = 0; x < p.w; x++) {
      const k = y - y0;
      const useA = k >= dither || ((x + y) % 2 === 0 && k >= dither / 2) || ((x + y) % 4 === 0 && k < dither / 2);
      p.set(x, y, useA ? c : prev);
    }
  }
}

// ---------------------------------------------------------------------------
// far: sky + skyline + the back wall behind the lanes

function skyline(p: Pix, theme: ThemeId, pal: StagePal): void {
  const base = 236;
  if (LOOK[theme] === 'desert') {
    // mesas and a canyon edge
    const mesas = [[0, 150, 168], [120, 300, 190], [420, 560, 176], [610, 820, 184], [800, 960, 160]];
    for (const [x0, x1, top] of mesas) {
      p.poly([[x0, base], [x0 + 12, top], [x1 - 12, top], [x1, base]], pal.skyline);
      p.rect(x0 + 12, top, x1 - x0 - 24, 2, pal.skylineHi);
    }
    for (let x = 0; x < GAME_W; x += 2) {
      const h = 6 + Math.round(4 * Math.sin(x * 0.02) + 3 * Math.sin(x * 0.053));
      p.rect(x, base - h, 2, h, C.pu0);
    }
    return;
  }
  // buildings
  let x = -10;
  let k = 0;
  while (x < GAME_W) {
    const w = 34 + Math.floor(hash01(k, 3) * 50);
    const h = (LOOK[theme] === 'city' ? 60 : 30) + Math.floor(hash01(k, 9) * (LOOK[theme] === 'city' ? 80 : 40));
    const top = base - h;
    p.rect(x, top, w, h, LOOK[theme] === 'studio' ? C.g1 : pal.skyline);
    p.rect(x, top, w, 1, pal.skylineHi);
    // sparse dim windows
    for (let wy = top + 6; wy < base - 6; wy += 9) {
      for (let wx = x + 5; wx < x + w - 5; wx += 8) {
        if (hash01(wx, wy, k) < (LOOK[theme] === 'city' ? 0.28 : 0.12)) p.rect(wx, wy, 3, 4, pal.window);
      }
    }
    if (LOOK[theme] === 'studio' && k % 3 === 1) {
      // chimney
      p.rect(x + Math.floor(w / 2), top - 18, 6, 18, pal.skyline);
    }
    x += w + 4 + Math.floor(hash01(k, 21) * 18);
    k++;
  }
  if (LOOK[theme] === 'studio') {
    // water tower
    p.rect(560, 150, 34, 22, pal.skyline);
    p.poly([[556, 150], [577, 138], [598, 150]], pal.skyline);
    p.rect(562, 172, 3, 50, pal.skyline);
    p.rect(588, 172, 3, 50, pal.skyline);
    p.line(565, 180, 588, 210, pal.skyline, 1);
    p.line(588, 180, 565, 210, pal.skyline, 1);
  }
}

function drawFar(p: Pix, theme: ThemeId): void {
  const pal = PALS[theme];
  const stops = [0, 46, 112, 166];
  let prev = pal.sky[0];
  pal.sky.forEach((c, i) => {
    band(p, stops[i], i + 1 < stops.length ? stops[i + 1] : 260, c, prev);
    prev = c;
  });
  // a few faint stars / dust high up
  for (let i = 0; i < 40; i++) {
    const sx = Math.floor(hash01(i, 1) * GAME_W);
    const sy = Math.floor(hash01(i, 2) * 90) + 4;
    p.set(sx, sy, LOOK[theme] === 'city' ? C.pk1 : C.bl1);
  }
  // Back-lit banks of clouds and a second line of silhouetted rooftops.
  for (let i = 0; i < 7; i++) {
    const x = 68 + i * 139;
    const y = 55 + Math.floor(52 * hash01(i, 2));
    const cloud = LOOK[theme] === 'studio' ? C.g6 : LOOK[theme] === 'city' ? C.pk1 : C.mo2;
    for (let k = 0; k < 5; k++) {
      const width = 8 + Math.floor(hash01(i, k) * 28);
      p.rect(x + k * 11, y - Math.round(Math.sin(k * 0.8) * 7), width, 3, cloud);
    }
    p.rect(x - 9, y + 3, 91, 2, cloud);
  }
  if (LOOK[theme] === 'studio') {
    for (let x = 0; x < GAME_W; x += 38) {
      const top = 120 + Math.floor(hash01(x, 8) * 56);
      p.rect(x, top, 36, 236 - top, C.bl0);
      p.rect(x + 4, top - 4, 19, 4, C.bl0);
      if (x % 3 === 0) p.rect(x + 18, top - 20, 2, 20, C.bl0);
    }
  }
  skyline(p, theme, pal);
  // back wall of the range: big quiet panels, darker toward the front
  band(p, 236, 360, pal.wall, pal.skyline, 2);
  band(p, 360, 540, pal.wallLow, pal.wall, 6);
  for (let x = 0; x < GAME_W; x += 120) p.rect(x, 246, 1, 104, pal.seam);
  for (let x = 6; x < GAME_W; x += 118) {
    // Recessed bays with top-lit steel pillars. Leave the play lanes clear.
    for (const y of [247, 367]) {
      p.rect(x, y, 116, 5, pal.ledgeDark);
      p.rect(x, y + 5, 10, 90, pal.ledgeDark);
      p.rect(x + 1, y + 5, 2, 90, pal.rail);
      p.rect(x - 3, y, 16, 8, pal.ledgeFace);
      p.rect(x + 4, y + 2, 3, 3, pal.ledgeDark);
      p.line(x + 9, y + 24, x + 29, y + 4, pal.ledgeDark, 4);
      p.line(x + 96, y + 4, x + 115, y + 23, pal.ledgeDark, 4);
      for (let j = 0; j < 3; j++) p.rect(x + 32, y + 12 + j * 4, 26, 2, pal.seam);
    }
  }
  if (LOOK[theme] === 'city') {
    // brick hint, very low contrast
    for (let y = 250; y < 350; y += 8) {
      for (let x = (y / 8) % 2 === 0 ? 0 : 12; x < GAME_W; x += 24) p.rect(x, y, 1, 4, pal.seam);
    }
  }
  if (LOOK[theme] === 'desert') {
    // palisade planks
    for (let x = 0; x < GAME_W; x += 16) p.rect(x, 240, 1, 112, pal.seam);
  }
}

// ---------------------------------------------------------------------------
// mid: set pieces at the edges only (the middle stays quiet)

function gantry(p: Pix, x: number, pal: StagePal, flip: boolean): void {
  const c = pal.ledgeDark;
  p.rect(x, 60, 4, 176, c);
  p.rect(x + 40, 60, 4, 176, c);
  for (let y = 70; y < 236; y += 28) {
    p.line(x + 4, y, x + 40, y + 28, c, 4);
    p.line(x + 40, y, x + 4, y + 28, c, 4);
    p.rect(x, y, 44, 2, c);
  }
  const d = flip ? -1 : 1;
  const lamp = x + 22 + d * 60;
  p.rect(flip ? lamp : x, 69, 84, 5, c);
  p.line(x + 22, 107, lamp, 70, c, 4);
  p.rect(lamp - 3, 66, 6, 20, c);
  p.ellipse(lamp, 83, 15, 11, c);
  p.rect(lamp - 10, 72, 18, 3, C.g2);
  p.ellipse(lamp + d * 11, 86, 7, 10, C.bl0);
  p.ellipse(lamp + d * 12, 86, 5, 7, C.g4);
  p.ellipse(lamp + d * 13, 85, 3, 5, C.g8);
  for (let i = 0; i < 76; i++) {
    for (let j = 0; j < 12 + i / 2; j++) {
      p.set(lamp + d * (18 + i), 81 + i * 0.2 + j, C.g8, Math.round(44 * (1 - i / 76)));
    }
  }
}

function drawMid(p: Pix, theme: ThemeId): void {
  const pal = PALS[theme];
  if (LOOK[theme] === 'studio') {
    gantry(p, 24, pal, false);
    gantry(p, 892, pal, true);
    // Flight cases with dull latches at the sides of the counter.
    for (const x of [-21, 895]) {
      for (let i = 0; i < 2; i++) {
        const y = 421 - i * 35;
        const left = x + i * (x < 0 ? -9 : 13);
        p.rect(left, y, 80, 36, C.g2).rect(left + 3, y + 3, 74, 30, C.bl0);
        p.rect(left, y, 80, 2, C.g6).rect(left, y + 11, 80, 2, C.g2);
        for (const dx of [13, 60]) p.rect(left + dx, y + 9, 7, 6, C.g6).rect(left + dx + 2, y + 11, 3, 3, C.g1);
        p.rect(left + 27, y + 19, 26, 7, C.g2).rect(left + 29, y + 21, 22, 4, C.g1);
      }
    }
    // crate stacks at the edges of the middle band
    p.rect(0, 300, 52, 56, pal.ledgeDark);
    p.rect(4, 304, 44, 1, pal.rail);
    p.rect(910, 296, 50, 60, pal.ledgeDark);
    p.rect(914, 300, 42, 1, pal.rail);
  } else if (LOOK[theme] === 'desert') {
    // watchtowers
    for (const x of [20, 890]) {
      p.rect(x, 90, 50, 14, pal.ledgeDark);
      p.poly([[x - 4, 90], [x + 25, 70], [x + 54, 90]], pal.ledgeDark);
      p.rect(x + 4, 104, 4, 132, pal.ledgeDark);
      p.rect(x + 42, 104, 4, 132, pal.ledgeDark);
      p.line(x + 8, 120, x + 42, 200, pal.ledgeDark, 1);
      p.line(x + 42, 120, x + 8, 200, pal.ledgeDark, 1);
    }
    // barrels and a cactus at the middle-band edges
    for (const x of [6, 36, 912]) {
      p.rect(x, 322, 24, 34, pal.ledgeDark);
      p.rect(x, 330, 24, 1, pal.rail);
      p.rect(x, 346, 24, 1, pal.rail);
    }
    p.rect(930, 290, 8, 66, C.mo1);
    p.rect(922, 306, 8, 4, C.mo1);
    p.rect(922, 296, 4, 12, C.mo1);
  } else {
    // building edges with fire escapes; a dim diner sign on the right
    p.rect(0, 40, 60, 196, pal.skyline);
    p.rect(900, 60, 60, 176, pal.skyline);
    for (let y = 80; y < 236; y += 36) {
      p.rect(0, y, 70, 2, pal.ledgeDark);
      p.line(10, y + 2, 50, y + 34, pal.ledgeDark, 1);
    }
    p.rect(880, 100, 74, 30, C.pu0);
    p.rect(882, 102, 70, 1, C.pk0);
    p.rect(882, 127, 70, 1, C.pk0);
    // wrecked car silhouette at the middle-band edge
    p.poly([[0, 356], [0, 322], [30, 316], [52, 330], [70, 334], [74, 356]], pal.ledgeDark);
    p.rect(900, 330, 60, 26, pal.ledgeDark);
  }
}

// ---------------------------------------------------------------------------
// play: crane girder, catwalk, rails, burrows, ledges (decoration: no ink)

function ledge(p: Pix, y: number, h: number, pal: StagePal, stripes: boolean): void {
  p.rect(0, y, GAME_W, 2, pal.ledgeTop);
  p.rect(0, y + 2, GAME_W, h - 2, pal.ledgeFace);
  p.rect(0, y + h, GAME_W, 2, pal.ledgeDark);
  if (stripes) {
    for (let x = 12; x < GAME_W; x += 118) {
      p.rect(x, y + 2, 4, 5, pal.ledgeDark);
      p.rect(x, y + 2, 3, 2, pal.railHi);
      for (let i = 0; i < 3; i++) {
        const sx = x + 29 + 12 * i;
        p.line(sx, y + 7, sx + 4, y + 3, pal.stripe, 3);
      }
    }
  }
}

function drawPlay(p: Pix, theme: ThemeId): void {
  const pal = PALS[theme];
  const th = THEMES[theme];
  // crane girder at the top: the ammo crate's hook rides on it
  p.rect(0, CRANE_Y, GAME_W, 6, pal.ledgeDark);
  p.rect(0, CRANE_Y, GAME_W, 1, pal.rail);
  for (let x = 0; x < GAME_W; x += 12) p.line(x, CRANE_Y + 1, x + 6, CRANE_Y + 5, pal.rail, 1);
  // catwalk railing posts behind the sneak lane, then the catwalk floor
  for (let x = 8; x < GAME_W; x += 48) p.rect(x, CATWALK_Y - 22, 2, 22, pal.ledgeDark);
  p.rect(0, CATWALK_Y - 22, GAME_W, 2, pal.ledgeDark);
  ledge(p, CATWALK_Y, 9, pal, true);
  // middle ledge (floor of the middle lane)
  ledge(p, MID_LEDGE_Y, 9, pal, true);
  // rails for the bullseye rows
  for (const r of th.rails) {
    const y = r.y + RAIL_OFF[r.lane] - 2;
    const t = r.lane === 0 ? 3 : r.lane === 1 ? 4 : 5;
    const x0 = Math.max(0, r.x0 - 60);
    const x1 = Math.min(GAME_W, r.x1 + 60);
    for (let ex = x0 + 26; ex < x1 - 4; ex += 60) {
      p.rect(ex, y - t, 3, t + 5, pal.rail);
      p.rect(ex, y + t, 3, 2, pal.ledgeFace);
    }
    p.rect(x0, y, x1 - x0, t, pal.rail);
    p.rect(x0, y + t, x1 - x0, 1, pal.ledgeDark);
    p.rect(x0, y, x1 - x0, 1, pal.railHi);
    for (const ex of [x0 + 2, x1 - 6]) p.rect(ex, y - 3, 4, t + 6, pal.ledgeDark);
  }
  // burrows the critters pop out of (dark slot with a light lip)
  for (const s of th.spots) {
    if (s.use !== 'critter') continue;
    const y = s.y + CRIT_BOTTOM[s.lane];
    const w = [30, 42, 58][s.lane];
    p.rect(s.x - w / 2 - 4, y - 6, w + 8, 12, pal.ledgeDark);
    p.rect(s.x - w / 2 - 2, y - 5, w + 4, 8, pal.ledgeFace);
    p.rect(s.x - w / 2, y - 3, w, 6, C.g0);
    p.rect(s.x - w / 2 - 2, y + 3, w + 4, 2, pal.railHi);
    p.rect(s.x - w / 2 - 2, y + 5, w + 4, 2, pal.ledgeDark);
  }
  // little brackets under the shelf spots on the catwalk
  for (const s of th.spots) {
    if (s.use !== 'shelf') continue;
    p.rect(s.x - 20, CATWALK_Y - 1, 40, 2, pal.railHi);
  }
}

// ---------------------------------------------------------------------------
// front: the near counter (solid: ink line, light top edge, darker front face)

function drawFront(p: Pix, theme: ThemeId): void {
  const pal = PALS[theme];
  const top = COUNTER_Y - FRONT_Y;
  p.rect(0, top - 1, GAME_W, 1, INK);
  p.rect(0, top, GAME_W, 2, C.g8);
  p.rect(0, top + 2, GAME_W, 6, pal.counterTop);
  p.rect(0, top + 8, GAME_W, 1, INK);
  p.rect(0, top + 9, GAME_W, FRONT_H - top - 9, pal.counterFace);
  // front panels with bevels and rivets
  for (let x = 0; x < GAME_W; x += 120) {
    p.rect(x + 4, top + 14, 112, FRONT_H - top - 18, pal.counterPanel);
    p.rect(x + 4, top + 14, 112, 1, pal.ledgeFace);
    p.rect(x + 4, top + 14, 1, FRONT_H - top - 18, pal.ledgeFace);
    for (const rx of [x + 8, x + 110]) {
      p.rect(rx, top + 18, 2, 2, pal.ledgeTop);
      p.rect(rx, FRONT_H - 10, 2, 2, pal.ledgeTop);
    }
  }
  for (let x = 0; x < GAME_W; x += 48) {
    p.rect(x, top + 2, 2, 6, pal.counterFace);
    p.rect(x + 5, top + 3, 4, 4, C.g1).rect(x + 5, top + 3, 3, 2, C.g7);
  }
  // a dim stripe band under the counter lip
  for (let x = 0; x < GAME_W; x++) {
    if (Math.floor(x / 16) % 2 === 0) p.line(x, FRONT_H - 2, x + 9, FRONT_H - 11, pal.stripe);
  }
}

/** Paint any backdrop layer of a theme that no file provided. */
export function ensureStage(scene: Phaser.Scene, theme: ThemeId): void {
  buildImage(scene, backdropKey(theme, 'far'), GAME_W, 540, (p) => drawFar(p, theme));
  buildImage(scene, backdropKey(theme, 'mid'), GAME_W, 540, (p) => drawMid(p, theme));
  buildImage(scene, backdropKey(theme, 'play'), GAME_W, 540, (p) => drawPlay(p, theme));
  buildImage(scene, backdropKey(theme, 'front'), GAME_W, FRONT_H, (p) => drawFront(p, theme));
}

/** Slow-life lamps per theme (ART_BIBLE 6: slower and dimmer than gameplay). */
export const STAGE_LAMPS: Record<ThemeId, { x: number; y: number; c: number; period: number }[]> = {
  studio: [{ x: 47, y: 62, c: C.red1, period: 2400 }, { x: 914, y: 62, c: C.red1, period: 3100 }],
  desert: [{ x: 45, y: 96, c: C.br3, period: 2800 }, { x: 915, y: 96, c: C.br3, period: 3300 }],
  city: [{ x: 890, y: 112, c: C.pk2, period: 1900 }, { x: 930, y: 112, c: C.pk2, period: 2600 }],
  nakatomato: [{ x: 47, y: 62, c: C.red1, period: 2200 }, { x: 914, y: 62, c: C.red1, period: 3000 }],
  doomas_manor: [{ x: 45, y: 96, c: C.br3, period: 3100 }, { x: 915, y: 96, c: C.br3, period: 2700 }],
  volcano_lair: [{ x: 47, y: 62, c: C.red1, period: 1800 }, { x: 914, y: 62, c: C.pk2, period: 2400 }],
  thunderdump: [{ x: 45, y: 96, c: C.br3, period: 2500 }, { x: 915, y: 96, c: C.red1, period: 3300 }],
};
