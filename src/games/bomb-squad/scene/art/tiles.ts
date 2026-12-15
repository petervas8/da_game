/**
 * Arena tilesets, painted in code (ART_NEEDS 1). One sheet per arena, 48x48 frames with the names
 * of ART_NEEDS, so a shipped atlas with the same frame names drops in with no code change.
 * Grid read (ART_BIBLE 7): floor = lightest and flattest, walls = ink outline + light top face +
 * dark front, crates = warm, saturated, planked, clearly breakable.
 */
import type { ArenaId } from '../../data/arenas';
import { hash01, INK, type FrameDef, type Pix } from './pix';

const T = 48;
/** Front face height (the "side" of a block seen from the 3/4 camera). */
const FRONT = 11;

export interface ArenaLook {
  floor: { base: number; light: number; dark: number; fleck: number };
  wall: { top: number; light: number; front: number; frontDark: number; detail: number; glint: number };
  crate: { base: number; light: number; dark: number; deep: number; trim: number; extra: number };
  ground?: { base: number; light: number; dark: number };
}

export const LOOKS: Record<ArenaId, ArenaLook> = {
  bunker: {
    floor: { base: 0xab947a, light: 0xc7dcd0, dark: 0x966c6c, fleck: 0x9babb2 },
    wall: { top: 0x625565, light: 0x7f708a, front: 0x3e3546, frontDark: 0x2e222f, detail: 0x3e3546, glint: 0xc7dcd0 },
    crate: { base: 0xcd683d, light: 0xe6904e, dark: 0x9e4539, deep: 0x7a3045, trim: 0xfbb954, extra: 0x9e4539 },
  },
  server_farm: {
    floor: { base: 0x9babb2, light: 0xc7dcd0, dark: 0x7f708a, fleck: 0x8ff8e2 },
    wall: { top: 0x484a77, light: 0x4d65b4, front: 0x323353, frontDark: 0x2e222f, detail: 0x30e1b9, glint: 0x8fd3ff },
    crate: { base: 0xe6904e, light: 0xfbb954, dark: 0xcd683d, deep: 0x9e4539, trim: 0xc7dcd0, extra: 0x4d9be6 },
  },
  ice_station: {
    floor: { base: 0xc7dcd0, light: 0xffffff, dark: 0x9babb2, fleck: 0x8fd3ff },
    wall: { top: 0x4d65b4, light: 0x8fd3ff, front: 0x484a77, frontDark: 0x323353, detail: 0x323353, glint: 0xffffff },
    crate: { base: 0xf79617, light: 0xf9c22b, dark: 0xcd683d, deep: 0x9e4539, trim: 0xffffff, extra: 0x2e222f },
    ground: { base: 0x8fd3ff, light: 0xffffff, dark: 0x4d9be6 },
  },
  // Story places: the code-drawn fallback reuses the closest look. The shipped atlases replace it.
  nakatomato: {
    floor: { base: 0x9babb2, light: 0xc7dcd0, dark: 0x7f708a, fleck: 0x8fd3ff },
    wall: { top: 0x4d65b4, light: 0x8fd3ff, front: 0x484a77, frontDark: 0x323353, detail: 0x30e1b9, glint: 0xffffff },
    crate: { base: 0x8fd3ff, light: 0xc7dcd0, dark: 0x4d9be6, deep: 0x4d65b4, trim: 0xffffff, extra: 0x4d65b4 },
  },
  nostromop: {
    floor: { base: 0x7f708a, light: 0x9babb2, dark: 0x625565, fleck: 0xf9c22b },
    wall: { top: 0x625565, light: 0x9babb2, front: 0x3e3546, frontDark: 0x2e222f, detail: 0xf9c22b, glint: 0xc7dcd0 },
    crate: { base: 0xf9c22b, light: 0xfbff86, dark: 0xcd683d, deep: 0x9e4539, trim: 0x2e222f, extra: 0x2e222f },
  },
  thunderdump: {
    floor: { base: 0xc79a62, light: 0xe6c488, dark: 0x966c6c, fleck: 0x694f62 },
    wall: { top: 0x694f62, light: 0xab947a, front: 0x4c3e24, frontDark: 0x2e222f, detail: 0xcd683d, glint: 0xe6c488 },
    crate: { base: 0xcd683d, light: 0xe6904e, dark: 0x9e4539, deep: 0x7a3045, trim: 0xfbb954, extra: 0x2e222f },
    ground: { base: 0x3e3546, light: 0x7f708a, dark: 0x2e222f },
  },
  volcano_lair: {
    floor: { base: 0x694f62, light: 0x7f708a, dark: 0x45293f, fleck: 0xf79617 },
    wall: { top: 0x3e3546, light: 0x694f62, front: 0x2e222f, frontDark: 0x18141f, detail: 0xf79617, glint: 0xf9c22b },
    crate: { base: 0xe83b3b, light: 0xfb6b1d, dark: 0x9e4539, deep: 0x6e2727, trim: 0xf9c22b, extra: 0x2e222f },
  },
  jungle_camp: {
    floor: { base: 0xb2ba90, light: 0xcddf6c, dark: 0x92a984, fleck: 0xa2a947 },
    wall: { top: 0x547e64, light: 0x92a984, front: 0x374e4a, frontDark: 0x313638, detail: 0x239063, glint: 0xb2ba90 },
    crate: { base: 0xcd683d, light: 0xe6904e, dark: 0x9e4539, deep: 0x7a3045, trim: 0x239063, extra: 0x165a4c },
    ground: { base: 0x966c6c, light: 0xab947a, dark: 0x694f62 },
  },
};

// ---------------------------------------------------------------- floor

function floor(p: Pix, look: ArenaLook, variant: number, seed: number): void {
  const f = look.floor;
  p.rect(0, 0, T, T, f.base);
  // bevelled slab: 1 px light top/left seam, 1 px dark bottom/right seam (quiet grid)
  p.rect(0, 0, T, 1, f.light, 110);
  p.rect(0, 0, 1, T, f.light, 110);
  p.rect(0, T - 1, T, 1, f.dark);
  p.rect(T - 1, 0, 1, T, f.dark);
  const n = variant === 0 ? 4 : variant === 1 ? 8 : 3;
  for (let i = 0; i < n; i++) {
    const x = 4 + Math.floor(hash01(seed, i, 1) * 39);
    const y = 4 + Math.floor(hash01(seed, i, 2) * 39);
    p.set(x, y, i % 2 ? f.dark : f.fleck, 150);
  }
  if (variant === 2) {
    // hairline crack
    let x = 10;
    let y = 30;
    for (let i = 0; i < 12; i++) {
      p.set(x, y, f.dark, 180);
      x += 1;
      y += hash01(seed, i, 7) < 0.5 ? 0 : -1;
    }
  }
}

function spawnFloor(p: Pix, look: ArenaLook): void {
  floor(p, look, 0, 77);
  // faint corner brackets: a spawn reads as a place, never as an object
  const c = look.floor.light;
  for (const [x, y, dx, dy] of [[5, 5, 1, 1], [42, 5, -1, 1], [42, 42, -1, -1], [5, 42, 1, -1]] as const) {
    for (let i = 0; i < 7; i++) {
      p.set(x + dx * i, y, c, 200);
      p.set(x, y + dy * i, c, 200);
    }
  }
}

function iceFloor(p: Pix, look: ArenaLook, variant: number): void {
  const g = look.ground!;
  p.rect(0, 0, T, T, g.base);
  p.rect(0, T - 1, T, 1, g.dark);
  p.rect(T - 1, 0, 1, T, g.dark);
  // diagonal sheen bands + glints: "slippery" without any outline (it is ground, not an object)
  for (let i = 0; i < T * 2; i++) {
    const off = variant ? 18 : 6;
    for (let k = 0; k < 3; k++) {
      const x = i - k;
      const y = T - 1 - i + off;
      if (x >= 0 && y >= 0 && x < T && y < T && (i + k) % 9 < 5) p.set(x, y, g.light, 150);
    }
  }
  p.line(8, 38, 16, 33, g.dark).line(16, 33, 19, 35, g.dark);
  const gx = variant ? 34 : 12;
  const gy = variant ? 12 : 14;
  p.set(gx, gy, 0xffffff).set(gx - 1, gy, 0xffffff, 200).set(gx + 1, gy, 0xffffff, 200).set(gx, gy - 1, 0xffffff, 200).set(gx, gy + 1, 0xffffff, 200);
}

function mudFloor(p: Pix, look: ArenaLook, variant: number): void {
  const g = look.ground!;
  p.rect(0, 0, T, T, g.base);
  for (let i = 0; i < 7; i++) {
    const x = 6 + Math.floor(hash01(variant, i, 3) * 36);
    const y = 6 + Math.floor(hash01(variant, i, 4) * 36);
    p.ellipse(x, y, 5 + (i % 3), 3 + (i % 2), g.dark);
  }
  // bubbles: a ring with a light glint
  const bubbles = variant ? [[14, 30, 3], [34, 14, 2]] : [[30, 32, 3], [12, 12, 2]];
  for (const [x, y, r] of bubbles) {
    p.disc(x, y, r + 1, g.dark);
    p.disc(x, y, r, g.base);
    p.set(x - 1, y - 1, g.light);
  }
  p.rect(0, T - 1, T, 1, g.dark);
  p.rect(T - 1, 0, 1, T, g.dark);
}

// ---------------------------------------------------------------- walls

function blockBody(p: Pix, top: number, light: number, front: number, frontDark: number): void {
  p.rect(0, 0, T, T, INK);
  p.rect(1, 1, T - 2, T - 2 - FRONT, top);
  p.rect(1, T - 1 - FRONT, T - 2, FRONT, front);
  p.rect(1, T - 3, T - 2, 2, frontDark);
  // 2 px light top edge + 1 px left edge (light from the top-left)
  p.rect(1, 1, T - 2, 2, light);
  p.rect(1, 1, 1, T - 2 - FRONT, light);
  // crisp ink seam between top face and front face
  p.rect(1, T - 2 - FRONT, T - 2, 1, frontDark);
}

function rivet(p: Pix, x: number, y: number, dark: number, glint: number): void {
  p.rect(x, y, 3, 3, dark);
  p.set(x, y, glint);
}

function pillar(p: Pix, arena: ArenaId, look: ArenaLook, border: boolean): void {
  const w = look.wall;
  blockBody(p, w.top, w.light, w.front, w.frontDark);
  switch (arena) {
    case 'bunker':
      for (const [x, y] of [[6, 6], [39, 6], [6, 28], [39, 28]]) rivet(p, x, y, w.frontDark, w.glint);
      if (border) p.rect(4, 17, 40, 1, w.frontDark).rect(4, 18, 40, 1, w.light);
      // blast-door hazard notch on the front
      for (let x = 4; x < 44; x += 8) p.rect(x, T - 1 - FRONT + 3, 4, 3, w.light);
      break;
    case 'server_farm':
      // rack: vent slats on top, LED row on the front (decoration: dim)
      for (let y = 8; y < 30; y += 4) p.rect(8, y, 32, 1, w.front);
      for (let x = 7; x < 42; x += 6) p.set(x, T - 1 - FRONT + 4, x % 12 === 1 ? w.detail : w.glint, 200);
      if (border) p.rect(4, 4, 2, 28, w.front);
      break;
    case 'ice_station':
      // frost cap and icicle drips
      p.rect(1, 1, T - 2, 4, 0xffffff);
      p.rect(1, 5, T - 2, 1, w.light);
      for (const x of [6, 15, 29, 40]) p.rect(x, 6, 2, 2 + (x % 3), 0xffffff);
      p.rect(10, 14, 28, 14, w.front);
      p.rect(11, 15, 26, 1, w.light);
      for (const x of [16, 23, 30]) p.rect(x, 18, 3, 1, w.frontDark);
      if (border) p.rect(4, 32, 40, 1, w.light);
      break;
    case 'jungle_camp':
      // stone post with moss
      p.rect(7, 9, 15, 10, w.light);
      p.rect(25, 18, 16, 12, w.light);
      p.rect(7, 18, 15, 1, w.front).rect(25, 29, 16, 1, w.front);
      for (const [x, y] of [[4, 4], [5, 5], [36, 4], [37, 5], [38, 4], [20, 31], [21, 32]]) p.set(x, y, w.detail);
      p.rect(2, T - 1 - FRONT, 7, 3, w.detail);
      p.rect(38, T - 1 - FRONT, 8, 2, w.detail);
      break;
  }
}

// ---------------------------------------------------------------- crates

function crate(p: Pix, arena: ArenaId, look: ArenaLook): void {
  const c = look.crate;
  blockBody(p, c.base, c.light, c.dark, c.deep);
  // planks on the top face
  const top = T - 2 - FRONT;
  for (let y = 12; y < top; y += 11) p.rect(2, y, T - 4, 1, c.dark);
  // X brace: the universal "breakable crate" sign
  p.line(6, 6, 41, top - 4, c.dark, 3);
  p.line(41, 6, 6, top - 4, c.dark, 3);
  p.line(6, 5, 41, top - 5, c.light, 1);
  // frame
  p.rect(3, 3, T - 6, 2, c.dark).rect(3, top - 3, T - 6, 2, c.dark);
  p.rect(3, 3, 2, top - 4, c.dark).rect(T - 5, 3, 2, top - 4, c.dark);
  // front-face plank seams
  for (let x = 10; x < 44; x += 12) p.rect(x, T - 1 - FRONT, 1, FRONT - 2, c.deep);
  switch (arena) {
    case 'bunker':
      p.rect(20, top + 3, 8, 4, c.trim).rect(21, top + 4, 6, 2, c.deep);
      break;
    case 'server_farm':
      // cardboard: tape across, "this side up" arrows
      p.rect(21, 1, 6, top - 1, c.trim).rect(21, 1, 6, 1, 0xffffff);
      p.rect(8, top + 3, 5, 5, c.extra).rect(35, top + 3, 5, 5, c.extra);
      break;
    case 'ice_station':
      // snow on top
      p.rect(1, 1, T - 2, 5, 0xffffff);
      p.rect(4, 6, 10, 2, 0xffffff).rect(28, 6, 14, 3, 0xffffff);
      p.rect(1, 6, 3, 1, c.trim);
      p.rect(18, top + 3, 12, 4, c.extra);
      break;
    case 'jungle_camp':
      // camo-net strap
      p.rect(1, 18, T - 2, 4, c.trim).rect(1, 18, T - 2, 1, 0x91db69);
      for (let x = 3; x < 46; x += 5) p.set(x, 20, c.extra);
      p.rect(18, top + 3, 12, 4, c.extra);
      break;
  }
}

/** Crumble frames over the 30 burning ticks: cracks glow, it splits, it falls to debris. */
function crateBurn(p: Pix, arena: ArenaId, look: ArenaLook, k: number): void {
  const c = look.crate;
  if (k <= 1) {
    crate(p, arena, look);
    const glow = k === 0 ? 0xf9c22b : 0xfb6b1d;
    p.line(10, 8, 22, 22, glow, 2).line(22, 22, 18, 34, glow, 2).line(36, 6, 28, 20, glow, 2);
    if (k === 1) {
      // split down the middle, charred
      for (let y = 0; y < T; y++) for (let x = 22; x < 26; x++) p.set(x, y, -1);
      p.swap(c.base, c.dark);
      p.swap(c.light, c.base);
    }
    return;
  }
  // debris on the floor (no top face: it is no longer a block for the eye)
  const chunks = k === 2
    ? [[8, 20, 12, 10], [26, 16, 14, 12], [14, 32, 10, 8], [30, 32, 12, 8]]
    : [[10, 34, 8, 5], [24, 36, 10, 5], [34, 30, 6, 4], [16, 28, 5, 4]];
  for (const [x, y, w, h] of chunks) {
    p.rect(x - 1, y - 1, w + 2, h + 2, INK);
    p.rect(x, y, w, h, k === 2 ? c.dark : c.deep);
    p.rect(x, y, w, 1, k === 2 ? c.base : c.dark);
  }
  if (k === 2) for (const [x, y] of [[20, 14], [12, 40], [38, 26]]) p.rect(x, y, 2, 2, 0xf9c22b);
}

// ---------------------------------------------------------------- teleport pad

function pad(p: Pix, k: number): void {
  p.ellipse(24, 26, 20, 17, INK);
  p.ellipse(24, 26, 19, 16, 0x0b5e65);
  p.ellipse(24, 26, 15, 12, 0x0b8a8f);
  p.ellipse(24, 26, 11, 8, 0x0b5e65);
  p.ellipse(24, 26, 6, 4, 0x8ff8e2);
  // bright arc chasing round the ring
  for (let a = 0; a < 360; a += 4) {
    const r = (a * Math.PI) / 180;
    const lit = Math.floor(((a + k * 90) % 360) / 90) === 0;
    const x = 24 + Math.cos(r) * 17;
    const y = 26 + Math.sin(r) * 14;
    p.set(Math.round(x), Math.round(y), lit ? 0xffffff : 0x30e1b9);
  }
}

// ---------------------------------------------------------------- story-place stand-ins

/** A floor slab with a coloured plate in the middle: lift stop, vent. */
function plate(p: Pix, look: ArenaLook, c: number): void {
  floor(p, look, 0, 91);
  p.rect(8, 8, 32, 32, INK).rect(9, 9, 30, 30, look.floor.dark).rect(12, 12, 24, 24, c, 200);
  for (let y = 16; y < 34; y += 5) p.rect(14, y, 20, 2, INK, 200);
}

function lavaCrack(p: Pix, look: ArenaLook): void {
  floor(p, look, 1, 53);
  p.line(4, 10, 20, 24, 0xf79617, 3).line(20, 24, 14, 40, 0xf79617, 3).line(20, 24, 42, 30, 0xf9c22b, 2);
}

function conveyor(p: Pix, look: ArenaLook, dir: 'right' | 'down' | 'left' | 'up'): void {
  floor(p, look, 0, 61);
  p.rect(0, 6, T, 36, 0x2e222f).rect(0, 8, T, 32, 0x484a77);
  // chevrons point the way the belt carries you
  const flip = dir === 'left' || dir === 'up';
  for (let k = 0; k < 3; k++) {
    const x = 8 + k * 14;
    for (let i = 0; i < 8; i++) {
      const a = flip ? x + i : x + 8 - i;
      const b = 24 - 8 + i;
      const c = 24 + 8 - i;
      if (dir === 'right' || dir === 'left') p.rect(a, b, 3, 2, 0xf9c22b).rect(a, c, 3, 2, 0xf9c22b);
      else p.rect(b, a, 2, 3, 0xf9c22b).rect(c, a, 2, 3, 0xf9c22b);
    }
  }
}

function drum(p: Pix, look: ArenaLook): void {
  floor(p, look, 0, 71);
  p.rect(10, 5, 28, 40, INK).rect(11, 6, 26, 38, 0xcd683d).rect(11, 6, 5, 38, 0xe6904e);
  p.rect(11, 14, 26, 3, 0x9e4539).rect(11, 32, 26, 3, 0x9e4539).rect(18, 22, 12, 6, 0xf9c22b);
}

// ---------------------------------------------------------------- frames

export function tileFrames(arena: ArenaId): FrameDef[] {
  const look = LOOKS[arena];
  const f = (name: string, draw: (p: Pix) => void): FrameDef => ({ name, w: T, h: T, draw });
  const frames: FrameDef[] = [
    f('floor_a', (p) => floor(p, look, 0, 11)),
    f('floor_b', (p) => floor(p, look, 1, 23)),
    f('floor_c', (p) => floor(p, look, 2, 37)),
    f('floor_spawn', (p) => spawnFloor(p, look)),
    f('wall_border', (p) => pillar(p, arena, look, true)),
    f('pillar', (p) => pillar(p, arena, look, false)),
    f('crate', (p) => crate(p, arena, look)),
    ...[0, 1, 2, 3].map((k) => f(`crate_burn_${k}`, (p) => crateBurn(p, arena, look, k))),
  ];
  if (arena === 'ice_station' || arena === 'thunderdump') frames.push(f('ice_a', (p) => iceFloor(p, look, 0)), f('ice_b', (p) => iceFloor(p, look, 1)));
  if (arena === 'jungle_camp') frames.push(f('mud_a', (p) => mudFloor(p, look, 0)), f('mud_b', (p) => mudFloor(p, look, 1)));
  if (arena === 'server_farm' || arena === 'nakatomato' || arena === 'nostromop') for (let k = 0; k < 4; k++) frames.push(f(`pad_${k}`, (p) => pad(p, k)));
  // story-place signature tiles (simple stand-ins, the shipped atlases draw the real ones)
  if (arena === 'nakatomato') frames.push(f('elevator', (p) => plate(p, look, 0x30e1b9)));
  if (arena === 'nostromop') frames.push(f('vent', (p) => plate(p, look, 0xf9c22b)));
  if (arena === 'volcano_lair') {
    frames.push(f('lava_crack', (p) => lavaCrack(p, look)));
    for (const dir of ['right', 'down', 'left', 'up'] as const) frames.push(f(`conveyor_${dir}`, (p) => conveyor(p, look, dir)));
  }
  if (arena === 'thunderdump') {
    frames.push(f('oil_drum', (p) => drum(p, look)));
    frames.push(f('tyre_wall', (p) => pillar(p, 'bunker', look, false)));
  }
  return frames;
}
