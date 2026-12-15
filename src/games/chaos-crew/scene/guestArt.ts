/**
 * Code-drawn guests (stand-ins when `guests_mini.png` is missing). Painted at 32x32, sampled down to
 * 24x24 and doubled into the shipped atlas's 48x48 cells, feet at (24, 40), facing right
 * (UPDATE_3: mini guests at mini hero scale).
 * Five types differ by silhouette first (tall + tray, hunched + bun, headphones + cap, short + wide
 * basket, four-legged dog) and by dominant colour second. None uses a player colour as body colour.
 *
 * Frame names follow ART_NEEDS.md: `<type>_<anim>_<n>`, plus the sash overlay `<type>_sash_<n>`.
 */
import { GUEST_MINI_CELL, GUEST_MINI_FEET_Y } from '@/core/contracts';
import type { GuestType } from '../sim/types';
import { INK, Pix, type FrameDef } from './pix';

/** Cell of the shipped `guests_mini` / `guest_sash_mini` atlases (GUEST_MINI_CELL in contracts). */
export const GUEST_CELL = GUEST_MINI_CELL;
export const GUEST_FEET_X = GUEST_MINI_CELL / 2;
export const GUEST_FEET_Y = GUEST_MINI_FEET_Y;
/** Draw a guest image (origin at its centre) this far above its floor point. */
export const GUEST_LIFT = GUEST_FEET_Y - GUEST_CELL / 2;
/** Painter cell of the code fallback: sampled to 3/4, then doubled into GUEST_CELL. */
const SRC = 32;
const SAMPLED = 24;

export const GUEST_ANIMS = {
  walk: { frames: 4, fps: 6 },
  run: { frames: 4, fps: 12 },
  dance: { frames: 8, fps: 8 },
  conga: { frames: 4, fps: 8 },
  dazed: { frames: 2, fps: 4 },
  pose: { frames: 1, fps: 1 },
} as const;
export type GuestAnim = keyof typeof GUEST_ANIMS;

type Arms = 'down' | 'swingA' | 'swingB' | 'pump' | 'forward' | 'up' | 'upL' | 'upR' | 'out';
interface Pose {
  view: 'side' | 'front' | 'back';
  front: number;
  back: number;
  kick?: boolean;
  lean: number;
  bob: number;
  arms: Arms;
  dizzy?: boolean;
  tilt?: number;
}

interface Look {
  skin: number;
  skinShade: number;
  hair: number;
  top: number;
  topShade: number;
  legs: number;
  shoe: number;
  /** Rows. */
  legH: number;
  torsoH: number;
  headH: number;
  torsoW: number;
  /** Upper body pushed forward (granny's hunch). */
  hunch: number;
}

const LOOKS: Record<Exclude<GuestType, 'dog'>, Look> = {
  waiter: { skin: 0xfdcbb0, skinShade: 0xfca790, hair: 0x4c3e24, top: 0x3e3546, topShade: 0x2e222f, legs: 0x2e222f, shoe: INK, legH: 7, torsoH: 9, headH: 8, torsoW: 8, hunch: 0 },
  granny: { skin: 0xfdcbb0, skinShade: 0xfca790, hair: 0xffffff, top: 0xa884f3, topShade: 0x905ea9, legs: 0xc7dcd0, shoe: 0x694f62, legH: 4, torsoH: 10, headH: 8, torsoW: 9, hunch: 2 },
  dj: { skin: 0xcd683d, skinShade: 0x9e4539, hair: 0x2e222f, top: 0x0eaf9b, topShade: 0x0b8a8f, legs: 0x484a77, shoe: 0xffffff, legH: 6, torsoH: 9, headH: 8, torsoW: 9, hunch: 0 },
  flower_kid: { skin: 0xfca790, skinShade: 0xe6904e, hair: 0xe6904e, top: 0xed8099, topShade: 0xcf657f, legs: 0xfdcbb0, shoe: 0x7a3045, legH: 4, torsoH: 8, headH: 8, torsoW: 8, hunch: 0 },
};

// ---------------------------------------------------------------------------------------------
// Poses per animation
// ---------------------------------------------------------------------------------------------

function posesFor(anim: GuestAnim): Pose[] {
  switch (anim) {
    case 'walk':
      return [
        { view: 'side', front: 2, back: -2, lean: 0, bob: 0, arms: 'swingA' },
        { view: 'side', front: 0, back: 0, lean: 0, bob: -1, arms: 'down' },
        { view: 'side', front: -2, back: 2, lean: 0, bob: 0, arms: 'swingB' },
        { view: 'side', front: 0, back: 0, lean: 0, bob: -1, arms: 'down' },
      ];
    case 'run':
      return [
        { view: 'side', front: 3, back: -3, lean: 2, bob: 0, arms: 'pump' },
        { view: 'side', front: 1, back: -1, lean: 2, bob: -1, arms: 'swingB' },
        { view: 'side', front: -3, back: 3, lean: 2, bob: 0, arms: 'pump' },
        { view: 'side', front: -1, back: 1, lean: 2, bob: -1, arms: 'swingA' },
      ];
    case 'dance':
      return [
        { view: 'front', front: 0, back: 0, lean: 0, bob: -2, arms: 'up' },
        { view: 'side', front: 1, back: -1, lean: 0, bob: 0, arms: 'out', tilt: -1 },
        { view: 'back', front: 0, back: 0, lean: 0, bob: -2, arms: 'up' },
        { view: 'side', front: 1, back: -1, lean: 0, bob: 0, arms: 'out', tilt: 1 },
      ];
    case 'conga':
      return [
        { view: 'side', front: 1, back: -1, lean: 0, bob: 0, arms: 'forward' },
        { view: 'side', front: 2, back: -1, kick: true, lean: 0, bob: -1, arms: 'forward' },
        { view: 'side', front: -1, back: 1, lean: 0, bob: 0, arms: 'forward' },
        { view: 'side', front: 2, back: -1, kick: true, lean: 0, bob: -1, arms: 'forward' },
      ];
    case 'dazed':
      return [
        { view: 'front', front: 0, back: 0, lean: 0, bob: 0, arms: 'out', dizzy: true, tilt: -1 },
        { view: 'front', front: 0, back: 0, lean: 0, bob: 0, arms: 'out', dizzy: true, tilt: 1 },
      ];
    case 'pose':
      return [{ view: 'front', front: 0, back: 0, lean: 0, bob: -1, arms: 'upR' }];
  }
}

// ---------------------------------------------------------------------------------------------
// Humanoid painter
// ---------------------------------------------------------------------------------------------

const FEET = 27;

interface Geo {
  legTop: number;
  torsoTop: number;
  headTop: number;
  tx: number; // torso left
  hx: number; // head left
  uy: number; // upper body y offset
}

function geo(L: Look, pose: Pose): Geo {
  const legTop = 28 - L.legH;
  const torsoTop = legTop - L.torsoH;
  const headTop = torsoTop - L.headH + 1;
  const uy = pose.bob;
  if (pose.view === 'side') {
    const tx = 12 + pose.lean + Math.floor((8 - L.torsoW) / 2);
    return { legTop, torsoTop: torsoTop + uy, headTop: headTop + uy, tx, hx: 12 + pose.lean + L.hunch + (pose.tilt ?? 0), uy };
  }
  const tx = 16 - Math.ceil(L.torsoW / 2) - 1;
  return { legTop, torsoTop: torsoTop + uy, headTop: headTop + uy, tx, hx: 12 + (pose.tilt ?? 0), uy };
}

function paintHumanSide(p: Pix, type: Exclude<GuestType, 'dog'>, pose: Pose): Geo {
  const L = LOOKS[type];
  const g = geo(L, pose);
  const tw = L.torsoW + 1;
  const shoulderX = g.tx + 3;
  const shoulderY = g.torsoTop + 2;
  // back arm (behind the body, shade colour)
  const backArm = (dx: number, dy: number) => {
    p.line(shoulderX, shoulderY, shoulderX + dx, shoulderY + dy, L.topShade);
    p.line(shoulderX + 1, shoulderY, shoulderX + dx + 1, shoulderY + dy, L.topShade);
    p.px(shoulderX + dx, shoulderY + dy + 1, L.skinShade);
  };
  if (pose.arms === 'swingA') backArm(-3, 5);
  else if (pose.arms === 'swingB') backArm(3, 5);
  else if (pose.arms === 'pump') backArm(-4, 3);
  else if (pose.arms === 'forward') backArm(7, 1);
  else if (pose.arms === 'out') backArm(-5, 1);
  // legs
  const leg = (x: number, kick: boolean, color: number) => {
    if (kick) {
      for (let i = 0; i < L.legH; i++) {
        const kx = Math.round((i / L.legH) * 4);
        p.rect(x + kx, g.legTop + i - Math.round(i * 0.4), 2, 1, color);
      }
      p.rect(x + 4, FEET - 3, 3, 1, L.shoe);
      return;
    }
    p.rect(x, g.legTop, 2, L.legH - 1, color);
    p.rect(x, FEET, 3, 1, L.shoe);
  };
  leg(13 + pose.back, false, L.legs);
  leg(16 + pose.front, !!pose.kick, L.legs);
  // torso (granny and kid: a flared dress)
  p.rect(g.tx, g.torsoTop, tw - 1, L.torsoH, L.top);
  if (type === 'granny' || type === 'flower_kid') {
    const flare = type === 'granny' ? 2 : 3;
    for (let i = 0; i < flare + 1; i++) p.rect(g.tx - 1 - Math.floor(i / 2), g.legTop - 2 + i, tw + 1 + Math.floor(i / 2) * 2, 1, L.top);
  }
  p.shadeEdge(L.top, L.topShade, [[1, 0], [0, 1]]);
  // head
  const hy = g.headTop;
  const hx = g.hx;
  p.rect(hx + 1, hy, 7, L.headH, L.skin);
  p.rect(hx, hy + 1, 9, L.headH - 2, L.skin);
  p.rect(hx + 7, hy + 4, 1, 3, L.skinShade); // jaw shade
  // hair / face per type
  const eye = (x: number, y: number) => {
    if (pose.dizzy) {
      p.px(x, y, INK);
      p.px(x - 1, y - 1, INK);
      p.px(x + 1, y + 1, INK);
      return;
    }
    p.rect(x, y, 1, 2, INK);
  };
  switch (type) {
    case 'waiter':
      p.rect(hx + 1, hy, 7, 2, L.hair);
      p.rect(hx, hy + 1, 3, 4, L.hair);
      eye(hx + 6, hy + 3);
      p.px(hx + 7, hy + 6, 0x9e4539);
      // shirt front, bow tie
      p.rect(g.tx + tw - 3, g.torsoTop, 2, L.torsoH - 2, 0xffffff);
      p.rect(g.tx + tw - 4, g.torsoTop, 2, 1, 0xae2334);
      p.px(g.tx + tw - 2, g.torsoTop + 1, 0xae2334);
      break;
    case 'granny':
      p.rect(hx + 1, hy, 7, 2, L.hair);
      p.rect(hx, hy + 1, 3, 3, L.hair);
      p.ellipse(hx - 3, hy - 3, 5, 5, L.hair);
      p.px(hx - 2, hy - 2, 0xc7dcd0);
      // round glasses
      p.rect(hx + 5, hy + 3, 3, 3, INK);
      p.px(hx + 6, hy + 4, pose.dizzy ? INK : 0x8fd3ff);
      p.px(hx + 4, hy + 4, INK);
      // handbag
      p.rect(g.tx + tw - 1, g.torsoTop + 5, 3, 3, 0x7a3045);
      p.px(g.tx + tw, g.torsoTop + 4, 0x7a3045);
      break;
    case 'dj':
      // cap with forward brim (hot pink), headphones on the ear
      p.rect(hx + 1, hy - 1, 7, 3, 0xf04f78);
      p.rect(hx + 7, hy + 1, 3, 1, 0xc32454);
      p.rect(hx, hy + 2, 2, 2, L.hair);
      eye(hx + 6, hy + 3);
      p.rect(hx + 2, hy + 2, 4, 5, 0x2e222f);
      p.rect(hx + 3, hy + 3, 2, 3, 0x625565);
      p.rect(hx + 3, hy - 2, 2, 1, 0x2e222f);
      // light stripe on the jacket
      p.rect(g.tx + 1, g.torsoTop + 1, 1, L.torsoH - 2, 0x30e1b9);
      break;
    case 'flower_kid':
      p.rect(hx + 1, hy, 7, 2, L.hair);
      p.rect(hx, hy + 1, 3, 5, L.hair);
      eye(hx + 6, hy + 3);
      // bow
      p.rect(hx - 1, hy - 1, 2, 2, 0xfbff86);
      p.rect(hx + 2, hy - 1, 2, 2, 0xfbff86);
      p.px(hx + 1, hy, 0xfbb954);
      break;
  }
  // front arm
  const arm = (dx: number, dy: number) => {
    p.line(shoulderX + 1, shoulderY, shoulderX + 1 + dx, shoulderY + dy, L.top);
    p.line(shoulderX + 2, shoulderY, shoulderX + 2 + dx, shoulderY + dy, L.top);
    p.rect(shoulderX + 1 + dx, shoulderY + dy, 2, 2, L.skin);
  };
  const tray = type === 'waiter';
  if (tray && pose.arms !== 'up' && pose.arms !== 'upR') {
    // the waiter keeps the tray balanced up high whatever the legs do
    p.line(shoulderX + 2, shoulderY, shoulderX + 5, shoulderY - 6, L.top);
    p.line(shoulderX + 3, shoulderY, shoulderX + 6, shoulderY - 6, L.top);
    p.rect(shoulderX + 5, shoulderY - 8, 2, 2, L.skin);
    p.rect(shoulderX + 1, shoulderY - 9, 10, 1, 0xc7dcd0);
    p.rect(shoulderX + 2, shoulderY - 8, 8, 1, 0x9babb2);
    p.rect(shoulderX + 3, shoulderY - 12, 2, 3, 0x8fd3ff);
    p.rect(shoulderX + 7, shoulderY - 11, 2, 2, 0xfbb954);
  } else {
    switch (pose.arms) {
      case 'down': arm(0, 6); break;
      case 'swingA': arm(3, 5); break;
      case 'swingB': arm(-3, 5); break;
      case 'pump': arm(4, -1); break;
      case 'forward': arm(7, 1); break;
      case 'out': arm(5, -2); break;
      case 'up': arm(2, -9); break;
      case 'upR': arm(3, -9); break;
      default: arm(0, 6);
    }
  }
  if (type === 'flower_kid') {
    // wide basket held in front at the waist (the kid's silhouette)
    const bx = g.tx + tw - 2;
    const by = g.torsoTop + L.torsoH - 3;
    p.rect(bx, by, 7, 4, 0xcd683d);
    p.rect(bx, by, 7, 1, 0xe6904e);
    p.rect(bx + 1, by + 2, 5, 1, 0x9e4539);
    p.line(bx, by, bx + 3, by - 4, 0x9e4539);
    p.line(bx + 6, by, bx + 3, by - 4, 0x9e4539);
    p.px(bx + 1, by - 1, 0xffffff);
    p.px(bx + 3, by - 1, 0xf68181);
    p.px(bx + 5, by - 1, 0xffffff);
  }
  return g;
}

function paintHumanFront(p: Pix, type: Exclude<GuestType, 'dog'>, pose: Pose, back: boolean): Geo {
  const L = LOOKS[type];
  const g = geo(L, pose);
  const tw = L.torsoW + 2;
  const tx = 16 - Math.floor(tw / 2);
  const shoulderY = g.torsoTop + 1;
  const arm = (side: -1 | 1, mode: 'down' | 'up' | 'out') => {
    const sx = side < 0 ? tx - 1 : tx + tw;
    const ex = mode === 'down' ? sx + side : mode === 'out' ? sx + side * 4 : sx + side * 2;
    const ey = mode === 'down' ? shoulderY + 6 : mode === 'out' ? shoulderY + 1 : shoulderY - 8;
    p.line(sx, shoulderY, ex, ey, L.top);
    p.line(sx - side, shoulderY, ex - side, ey, L.top);
    p.rect(Math.min(ex, ex - side), ey + (mode === 'up' ? -1 : 0), 2, 2, L.skin);
  };
  // legs
  p.rect(13, g.legTop, 2, L.legH - 1, L.legs);
  p.rect(17, g.legTop, 2, L.legH - 1, L.legs);
  p.rect(12, FEET, 3, 1, L.shoe);
  p.rect(17, FEET, 3, 1, L.shoe);
  // torso
  p.rect(tx, g.torsoTop, tw, L.torsoH, L.top);
  if (type === 'granny' || type === 'flower_kid') {
    for (let i = 0; i < 3; i++) p.rect(tx - 1 - Math.floor(i / 2), g.legTop - 2 + i, tw + 2 + Math.floor(i / 2) * 2, 1, L.top);
  }
  p.shadeEdge(L.top, L.topShade, [[1, 0], [0, 1]]);
  // arms by pose
  const a = pose.arms;
  arm(-1, a === 'up' ? 'up' : a === 'out' ? 'out' : 'down');
  arm(1, a === 'up' || a === 'upR' ? 'up' : a === 'out' ? 'out' : 'down');
  // head
  const hx = 12 + (pose.tilt ?? 0);
  const hy = g.headTop;
  p.rect(hx + 1, hy, 7, L.headH, L.skin);
  p.rect(hx, hy + 1, 9, L.headH - 2, L.skin);
  const eyes = () => {
    if (back) return;
    if (pose.dizzy) {
      for (const ex of [hx + 2, hx + 6]) {
        p.px(ex, hy + 3, INK);
        p.px(ex - 1, hy + 2, INK);
        p.px(ex + 1, hy + 4, INK);
      }
      p.rect(hx + 3, hy + 6, 3, 1, 0x9e4539);
      return;
    }
    p.rect(hx + 2, hy + 3, 1, 2, INK);
    p.rect(hx + 6, hy + 3, 1, 2, INK);
    p.rect(hx + 3, hy + 6, 3, 1, 0x9e4539);
  };
  switch (type) {
    case 'waiter':
      p.rect(hx + 1, hy, 7, back ? 6 : 2, L.hair);
      if (!back) {
        p.rect(tx + 3, g.torsoTop, tw - 6, L.torsoH - 1, 0xffffff);
        p.rect(tx + 3, g.torsoTop, tw - 6, 1, 0xae2334);
      }
      break;
    case 'granny':
      p.rect(hx + 1, hy, 7, back ? 7 : 2, L.hair);
      p.ellipse(hx + 2, hy - 4, 5, 5, L.hair);
      if (!back) {
        p.rect(hx + 1, hy + 3, 3, 3, INK);
        p.rect(hx + 5, hy + 3, 3, 3, INK);
        p.px(hx + 2, hy + 4, pose.dizzy ? INK : 0x8fd3ff);
        p.px(hx + 6, hy + 4, pose.dizzy ? INK : 0x8fd3ff);
      }
      break;
    case 'dj':
      p.rect(hx + 1, hy - 1, 7, 3, 0xf04f78);
      if (!back) p.rect(hx + 1, hy + 2, 7, 1, 0xc32454);
      p.rect(hx - 2, hy + 2, 3, 5, 0x2e222f);
      p.rect(hx + 8, hy + 2, 3, 5, 0x2e222f);
      p.rect(hx - 1, hy + 3, 1, 3, 0x625565);
      p.rect(hx + 9, hy + 3, 1, 3, 0x625565);
      if (back) p.rect(hx + 1, hy + 2, 7, 4, L.hair);
      break;
    case 'flower_kid':
      p.rect(hx + 1, hy, 7, back ? 6 : 2, L.hair);
      p.rect(hx, hy + 1, 1, 5, L.hair);
      p.rect(hx + 8, hy + 1, 1, 5, L.hair);
      p.rect(hx + 1, hy - 2, 3, 2, 0xfbff86);
      p.rect(hx + 5, hy - 2, 3, 2, 0xfbff86);
      p.px(hx + 4, hy - 1, 0xfbb954);
      break;
  }
  eyes();
  if (type === 'dj' && !pose.dizzy && !back) {
    // shades
    p.rect(hx + 1, hy + 3, 7, 2, INK);
  }
  return g;
}

// ---------------------------------------------------------------------------------------------
// Dog
// ---------------------------------------------------------------------------------------------

const DOG = { fur: 0xcd683d, shade: 0x9e4539, light: 0xe6904e, ear: 0x7a3045, bow: 0xb33831 };

function paintDog(p: Pix, anim: GuestAnim, n: number): void {
  const side = anim === 'walk' || anim === 'run' || anim === 'conga' || (anim === 'dance' && (n === 1 || n === 3));
  if (anim === 'dazed') {
    // lying on its side, legs up, wobbling
    const w = n === 0 ? 0 : 1;
    p.ellipse(6 + w, 19, 18, 8, DOG.fur);
    p.rect(9 + w, 25, 12, 1, DOG.light);
    p.ellipse(20 + w, 15, 9, 8, DOG.fur);
    p.rect(17 + w, 14, 3, 5, DOG.ear);
    for (const lx of [9, 13, 17]) p.rect(lx + w, 15 - (lx % 2), 2, 4, DOG.shade);
    p.px(23 + w, 17, INK);
    p.px(22 + w, 16, INK);
    p.px(24 + w, 18, INK);
    p.rect(26 + w, 18, 2, 2, INK);
    p.outline();
    return;
  }
  if (side) {
    const run = anim === 'run';
    const bob = anim === 'conga' ? (n % 2) : anim === 'walk' ? (n % 2) : run ? (n % 2) : 0;
    const lean = run ? 1 : 0;
    const by = 15 - bob;
    // tail (wags)
    const tailUp = n % 2 === 0;
    p.line(6, by + 1, 3, tailUp ? by - 3 : by - 1, DOG.shade);
    p.line(7, by + 1, 4, tailUp ? by - 3 : by - 1, DOG.shade);
    // legs: 4 legs, alternating
    const sw = run ? 3 : 2;
    const ph = [sw, -sw, -sw, sw];
    const o = n % 2 === 0 ? 1 : -1;
    const legs: [number, number, number][] = [
      [8, ph[0] * o, DOG.shade], [11, ph[1] * o, DOG.fur], [17, ph[2] * o, DOG.shade], [20, ph[3] * o, DOG.fur],
    ];
    for (const [lx, off, c] of legs) {
      const fx = lx + Math.round(off / 2);
      p.line(lx, by + 6, fx, FEET, c);
      p.line(lx + 1, by + 6, fx + 1, FEET, c);
    }
    // body
    p.ellipse(6 + lean, by, 17, 9, DOG.fur);
    p.rect(9 + lean, by + 6, 10, 1, DOG.light);
    p.shadeEdge(DOG.fur, DOG.shade, [[0, 1]]);
    // head + snout
    const hx = 18 + lean * 2;
    const hy = by - 6;
    p.ellipse(hx, hy, 9, 9, DOG.fur);
    p.rect(hx + 7, hy + 4, 4, 3, DOG.light);
    p.rect(hx + 10, hy + 4, 1, 2, INK);
    p.rect(hx + 5, hy + 2, 1, 2, INK);
    // floppy ear
    p.rect(hx + 1, hy + 1, 3, 5, DOG.ear);
    // bow tie
    p.rect(hx + 1, hy + 8, 2, 3, DOG.bow);
    p.rect(hx + 4, hy + 8, 2, 3, DOG.bow);
    p.px(hx + 3, hy + 9, DOG.bow);
    p.outline();
    return;
  }
  // front / back (dance frames 0 and 2, pose): sitting up, paws raised
  const back = anim === 'dance' && n === 2;
  const bob = anim === 'dance' ? -1 : 0;
  const pawUp = anim === 'pose' || anim === 'dance';
  p.ellipse(10, 15 + bob, 12, 12, DOG.fur);
  p.rect(12, 24, 3, 3, DOG.shade);
  p.rect(17, 24, 3, 3, DOG.shade);
  if (!back) p.ellipse(13, 18 + bob, 6, 7, DOG.light);
  if (pawUp) {
    p.rect(8, 10 + bob, 2, 5, DOG.fur);
    p.rect(22, anim === 'pose' ? 6 + bob : 10 + bob, 2, anim === 'pose' ? 9 : 5, DOG.fur);
  }
  p.ellipse(11, 5 + bob, 10, 9, DOG.fur);
  p.rect(9, 6 + bob, 2, 6, DOG.ear);
  p.rect(21, 6 + bob, 2, 6, DOG.ear);
  if (back) {
    p.line(16, 26, 19, 22, DOG.shade);
  } else {
    p.rect(14, 8 + bob, 1, 2, INK);
    p.rect(18, 8 + bob, 1, 2, INK);
    p.rect(15, 11 + bob, 3, 2, INK);
    p.rect(13, 14 + bob, 2, 2, DOG.bow);
    p.rect(18, 14 + bob, 2, 2, DOG.bow);
    p.px(16, 14 + bob, DOG.bow);
    p.px(17, 14 + bob, DOG.bow);
  }
  p.outline();
}

// ---------------------------------------------------------------------------------------------
// Public frame lists
// ---------------------------------------------------------------------------------------------

function paintGuest(p: Pix, type: GuestType, anim: GuestAnim, n: number): void {
  if (type === 'dog') {
    paintDog(p, anim, n);
    return;
  }
  const pose = posesFor(anim)[n];
  if (pose.view === 'side') {
    paintHumanSide(p, type, pose);
    p.outline();
    if (anim === 'dance' && n === 1) p.flipX();
    return;
  }
  paintHumanFront(p, type, pose, pose.view === 'back');
  p.outline();
}

/**
 * Paints a 32x32 fallback, takes every pixel but each fourth row and column (nearest neighbour, 3/4)
 * and doubles that into the 48x48 cell: whole pixels only, no smooth scaling. The painter's feet row
 * 28 lands on row 21, so the doubled sprite is lifted 2 px to put the feet on row 40.
 */
function doubled(paint: (p: Pix) => void): (p: Pix) => void {
  return (p) => {
    const src = new Pix(SRC, SRC);
    paint(src);
    for (let y = 0; y < SAMPLED; y++) {
      for (let x = 0; x < SAMPLED; x++) {
        const i = (Math.floor((y * 4) / 3) * SRC + Math.floor((x * 4) / 3)) * 4;
        if (src.data[i + 3] === 0) continue;
        const c = (src.data[i] << 16) | (src.data[i + 1] << 8) | src.data[i + 2];
        p.rect(x * 2, y * 2 - 2, 2, 2, c, src.data[i + 3] / 255);
      }
    }
  };
}

export function guestFrames(types: readonly GuestType[]): FrameDef[] {
  const out: FrameDef[] = [];
  for (const type of types) {
    for (const anim of Object.keys(GUEST_ANIMS) as GuestAnim[]) {
      for (let n = 0; n < GUEST_ANIMS[anim].frames; n++) {
        // The fallback has four dance poses; the painted atlas has eight per type.
        const k = anim === 'dance' ? n % 4 : n;
        out.push({ name: `${type}_${anim}_${n}`, w: GUEST_CELL, h: GUEST_CELL, paint: doubled((p) => paintGuest(p, type, anim, k)) });
      }
    }
  }
  return out;
}

/**
 * Sash overlay for the conga frames: light band (the engine tints it with the player colour) with a
 * flat area where the player's shape glyph goes. Anchor = top-left of the 5x5 glyph in 48x48 cell
 * pixels, measured on the painted `guest_sash_mini` atlas (ART_STATUS.md, "Mini guests"): every patch
 * is a flat 6x6 of sash (flower kid frames 1 and 3: 5x5). Mirror x as `GUEST_CELL - 5 - x`.
 */
const anchor = (x: number, y0: number, y1: number) => [0, 1, 2, 3].map((n) => ({ x, y: n % 2 === 1 ? y1 : y0 }));
export const SASH_ANCHORS: Record<GuestType, { x: number; y: number }[]> = {
  waiter: anchor(17, 24, 24),
  granny: anchor(19, 24, 24),
  dj: anchor(19, 24, 23),
  flower_kid: [{ x: 19, y: 26 }, { x: 19, y: 26 }, { x: 19, y: 26 }, { x: 19, y: 26 }],
  dog: anchor(23, 26, 25),
};
/** Side of the player-shape glyph on a mini sash. */
export const SASH_GLYPH = 5;

/** Fallback sash: a band round the anchor patch, wide enough to carry the glyph. */
function paintSash(p: Pix, type: GuestType, n: number): void {
  const a = SASH_ANCHORS[type][n];
  p.rect(a.x - 3, a.y - 3, 11, 9, 0xffffff);
  p.rect(a.x - 3, a.y + 5, 11, 1, 0xc7dcd0);
  p.outline();
}

export function sashFrames(types: readonly GuestType[]): FrameDef[] {
  const out: FrameDef[] = [];
  for (const type of types) {
    for (let n = 0; n < 4; n++) {
      out.push({ name: `${type}_sash_${n}`, w: GUEST_CELL, h: GUEST_CELL, paint: (p) => paintSash(p, type, n) });
    }
  }
  return out;
}

/** 64x64 VIP card for the level intro: gold frame, rays, the guest posing on a pedestal. */
export function vipFrame(type: GuestType): FrameDef {
  return {
    name: `vip_${type}`,
    w: 64,
    h: 64,
    paint: (p) => {
      // gold frame with cut corners
      for (let y = 0; y < 64; y++) {
        for (let x = 0; x < 64; x++) {
          const cut = Math.min(x, 63 - x) + Math.min(y, 63 - y);
          if (Math.min(x, 63 - x) + Math.min(y, 63 - y) < 6 && Math.min(x, y, 63 - x, 63 - y) < 6) {
            if (cut < 5) continue;
          }
          const edge = Math.min(x, y, 63 - x, 63 - y);
          p.px(x, y, edge === 0 ? INK : edge < 3 ? (x + y < 64 ? 0xfbff86 : 0xf79617) : edge < 4 ? INK : 0x45293f);
        }
      }
      // rays
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        p.line(32, 34, 32 + Math.cos(ang) * 26, 34 + Math.sin(ang) * 26, i % 2 ? 0x6b3e75 : 0x753c54);
      }
      // pedestal and the guest at 1x (one pixel density everywhere: no 2x blow-up)
      p.ellipse(14, 44, 36, 10, 0x2e222f);
      p.ellipse(16, 44, 32, 7, 0x6b3e75);
      const src = new Pix(SRC, SRC);
      paintGuest(src, type, 'pose', 0);
      p.blit(src, 16, 18);
      // sparkle dots
      for (const [sx, sy] of [[10, 12], [52, 10], [54, 46], [9, 48]] as const) {
        p.px(sx, sy, 0xffffff);
        p.px(sx - 1, sy, 0xfbff86);
        p.px(sx + 1, sy, 0xfbff86);
        p.px(sx, sy - 1, 0xfbff86);
        p.px(sx, sy + 1, 0xfbff86);
      }
    },
  };
}
