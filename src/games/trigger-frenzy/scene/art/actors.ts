/**
 * Code-drawn stand-ins for the characters of Trigger Frenzy (sheets `tf_bandit`, `tf_friendlies`, `tf_props`): the raccoon
 * bandit (threat), the three friendlies (crew: do not shoot), and the refills (crate, bucket, hose).
 * These are placeholders for painted sprites, so their job is silhouette and meaning:
 *  - bandit: masked raccoon, red bandana, red/yellow striped loot bag (hazard code), angry brows.
 *  - friendlies: tall human (or upright cat) shapes in calm blue-greys, teal CREW badge, and a
 *    clapperboard sign floating above (drawn by the scene) - never round, never ringed.
 *  - refills: warm bright centre, white sparkle (collectible code).
 */
import { C } from './colors';
import { EMPTY, INK, Pix, type FrameDef } from './pix';
import { LANE_SUFFIX } from './targets';

const SKIN = [0xe6904e, 0xfca790, 0xfdcbb0] as const;

function shade(p: Pix, base: number, light: number, dark: number, depth = 1): void {
  const t = new Pix(p.w, p.h);
  t.stamp(p, 0, 0);
  t.shadeEdges(base, light, dark, depth);
  p.stamp(t, 0, 0);
}

/** Pixels just outside the silhouette (2 px), as a white mask for the pulsing danger rim. */
function rimOf(src: Pix): Pix {
  const out = new Pix(src.w, src.h);
  for (let y = 0; y < src.h; y++) {
    for (let x = 0; x < src.w; x++) {
      if (src.get(x, y) !== EMPTY) continue;
      let near = false;
      for (let dy = -2; dy <= 2 && !near; dy++) {
        for (let dx = -2; dx <= 2 && !near; dx++) {
          if (Math.abs(dx) + Math.abs(dy) <= 2 && src.get(x + dx, y + dy) !== EMPTY) near = true;
        }
      }
      if (near) out.set(x, y, C.white);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Raccoon at the counter: 112x112, hit centre (56,56); the counter front hides y > ~86.

export const BANDIT_CELL = 112;

type CounterPose = 'idle_0' | 'idle_1' | 'reach_0' | 'reach_1' | 'reach_2' | 'reach_3' | 'hit_0' | 'hit_1' | 'steal_0' | 'flee_0';

function lootBag(p: Pix, cx: number, cy: number, r: number): void {
  const bag = new Pix(p.w, p.h);
  bag.ellipse(cx, cy, r, r * 0.9, 1);
  bag.poly([[cx - r * 0.4, cy - r * 0.8], [cx + r * 0.4, cy - r * 0.8], [cx + r * 0.2, cy - r * 1.3], [cx - r * 0.2, cy - r * 1.3]], 1);
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      if (bag.get(x, y) === EMPTY) continue;
      // diagonal red / yellow stripes: the reserved danger look
      const band = Math.floor((x + y) / Math.max(2, Math.round(r / 2.5)));
      p.set(x, y, band % 2 === 0 ? C.red : C.yellow);
    }
  }
  p.rect(cx - r * 0.45, cy - r * 0.85, r * 0.9, Math.max(1, r * 0.2), C.br1);
}

function drawCounterBandit(p: Pix, pose: CounterPose): void {
  const hit = pose === 'hit_0' || pose === 'hit_1' || pose === 'flee_0';
  const reach = pose.startsWith('reach') ? Number(pose.slice(-1)) + 1 : 0;
  const hx = 56 + (hit ? -3 : 0) + (pose === 'idle_1' ? 1 : 0);
  const hy = 40 + (hit ? 2 : 0) - (reach > 2 ? 1 : 0);
  // tail behind, ringed
  for (let k = 0; k < 6; k++) {
    p.disc(18 - k * 2, 66 - k * 6, 7, k % 2 === 0 ? C.g6 : C.g1);
  }
  // torso
  p.ellipse(56, 82, 30, 24, C.g6);
  p.ellipse(56, 86, 16, 16, C.g8);
  // left arm resting on the counter (screen left), holding the loot bag
  p.line(32, 70, 24, 86, C.g6, 9);
  p.ellipse(22, 88, 7, 5, C.g2);
  // right arm: reaches for the crates on its right (screen right)
  const rx = [84, 90, 95, 100, 104][reach] + (pose === 'steal_0' ? 8 : 0);
  const ry = [86, 84, 82, 80, 78][reach] - (pose === 'steal_0' ? 18 : 0);
  p.line(80, 70, rx, ry, C.g6, 9);
  // ears
  p.poly([[hx - 26, hy - 6], [hx - 22, hy - 28], [hx - 8, hy - 18]], C.g6);
  p.poly([[hx + 26, hy - 6], [hx + 22, hy - 28], [hx + 8, hy - 18]], C.g6);
  // head
  p.ellipse(hx, hy, 26, 21, C.g7);
  shade(p, C.g7, C.g8, C.g6, 2);
  shade(p, C.g6, C.g7, C.g2, 2);
  p.poly([[hx - 23, hy - 10], [hx - 21, hy - 22], [hx - 13, hy - 16]], C.pk2);
  p.poly([[hx + 23, hy - 10], [hx + 21, hy - 22], [hx + 13, hy - 16]], C.pk2);
  // white cheeks + muzzle, forehead stripe
  p.ellipse(hx - 12, hy + 8, 11, 8, C.g8);
  p.ellipse(hx + 12, hy + 8, 11, 8, C.g8);
  p.ellipse(hx, hy + 10, 10, 8, C.white);
  p.rect(hx - 2, hy - 20, 4, 10, C.g2);
  // bandit mask
  p.poly([[hx - 27, hy - 4], [hx - 18, hy - 11], [hx - 3, hy - 6], [hx + 3, hy - 6], [hx + 18, hy - 11], [hx + 27, hy - 4],
    [hx + 20, hy + 5], [hx + 4, hy + 2], [hx - 4, hy + 2], [hx - 20, hy + 5]], C.g0);
  if (hit) {
    // eyes squeezed shut
    p.line(hx - 17, hy - 6, hx - 9, hy - 2, C.white, 2);
    p.line(hx - 17, hy + 1, hx - 9, hy - 2, C.white, 2);
    p.line(hx + 17, hy - 6, hx + 9, hy - 2, C.white, 2);
    p.line(hx + 17, hy + 1, hx + 9, hy - 2, C.white, 2);
    // open "ow" mouth
    p.ellipse(hx, hy + 15, 5, 4, C.redDark);
    p.ellipse(hx, hy + 16, 3, 2, C.pk2);
  } else {
    p.ellipse(hx - 12, hy - 2, 5, 4, C.white);
    p.ellipse(hx + 12, hy - 2, 5, 4, C.white);
    const look = reach > 0 || pose === 'steal_0' ? 2 : pose === 'idle_1' ? -1 : 0;
    p.rect(hx - 12 + look, hy - 3, 3, 4, C.ink);
    p.rect(hx + 11 + look, hy - 3, 3, 4, C.ink);
    // angry brows
    p.line(hx - 19, hy - 12, hx - 7, hy - 8, C.ink, 2);
    p.line(hx + 19, hy - 12, hx + 7, hy - 8, C.ink, 2);
    // sly grin with teeth
    p.line(hx - 8, hy + 14, hx + 8, hy + 14, C.ink, 1);
    p.line(hx - 8, hy + 14, hx - 10, hy + 12, C.ink, 1);
    p.line(hx + 8, hy + 14, hx + 10, hy + 12, C.ink, 1);
    p.rect(hx - 4, hy + 15, 3, 2, C.white);
    p.rect(hx + 1, hy + 15, 3, 2, C.white);
  }
  // nose
  p.ellipse(hx, hy + 7, 4, 3, C.ink);
  p.set(hx - 1, hy + 6, C.g7);
  // red bandana (threat)
  p.poly([[34, 58], [78, 58], [74, 66], [38, 66]], C.red);
  p.poly([[50, 64], [62, 64], [56, 74]], C.red1);
  p.rect(34, 58, 44, 2, C.pk7);
  // loot bag in the left paw / held up when stealing
  if (pose === 'steal_0') lootBag(p, rx + 2, ry - 4, 11);
  else lootBag(p, 18, 80, 9);
  // paws
  p.ellipse(rx, ry, 6, 5, C.g2);
  if (hit && pose !== 'flee_0') {
    // sweat drop
    p.ellipse(hx + 28, hy - 14, 2, 3, C.bl4);
  }
  if (pose === 'hit_1' || pose === 'flee_0') {
    for (const [sx, sy] of [[hx - 22, hy - 30], [hx + 2, hy - 34], [hx + 22, hy - 30]] as const) {
      p.rect(sx - 1, sy, 3, 1, C.yellow);
      p.rect(sx, sy - 1, 1, 3, C.yellow);
    }
  }
  p.outline(INK);
}

function counterFrames(): FrameDef[] {
  const poses: CounterPose[] = ['idle_0', 'idle_1', 'reach_0', 'reach_1', 'reach_2', 'reach_3', 'hit_0', 'hit_1', 'steal_0', 'flee_0'];
  const out: FrameDef[] = [];
  for (const pose of poses) {
    out.push({ name: `bandit_counter_${pose}`, w: BANDIT_CELL, h: BANDIT_CELL, draw: (p) => drawCounterBandit(p, pose) });
    out.push({
      name: `bandit_counter_${pose}_rim`, w: BANDIT_CELL, h: BANDIT_CELL, draw: (p) => {
        const src = new Pix(BANDIT_CELL, BANDIT_CELL);
        drawCounterBandit(src, pose);
        p.stamp(rimOf(src), 0, 0);
      },
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Sneaking raccoon (far lane), 36x32, facing right; centre (18,16).

function drawSneak(p: Pix, frame: number, hit: boolean): void {
  const bob = frame % 2;
  // tail, ringed, behind
  for (let k = 0; k < 4; k++) p.disc(7 - k * 1.5, 17 - k * 3 + bob, 3.2, k % 2 === 0 ? C.g6 : C.g1);
  // body
  p.ellipse(17, 20 + bob, 10, 6.5, C.g6);
  // legs
  const legs = [[0, 3], [2, 1], [3, 0], [1, 2]][frame];
  p.rect(10 + legs[0], 24 + bob, 3, 5 - bob, C.g2);
  p.rect(21 + legs[1], 24 + bob, 3, 5 - bob, C.g2);
  // loot sack on the back
  lootBag(p, 15, 12 + bob, 5);
  // head
  p.disc(27, 15 + bob, 6.5, C.g7);
  p.poly([[22, 11 + bob], [23, 4 + bob], [27, 9 + bob]], C.g6);
  p.poly([[29, 9 + bob], [32, 4 + bob], [32, 11 + bob]], C.g6);
  p.ellipse(33, 18 + bob, 3, 2.5, C.g8);
  p.set(35, 17 + bob, C.ink);
  p.rect(23, 13 + bob, 11, 4, C.g0);
  if (hit) {
    p.line(27, 13 + bob, 29, 16 + bob, C.white);
    p.line(29, 13 + bob, 27, 16 + bob, C.white);
  } else {
    p.rect(28, 14 + bob, 2, 2, C.white);
    p.set(29, 14 + bob, C.ink);
  }
  shade(p, C.g6, C.g7, C.g2);
  p.outline(INK);
}

function sneakFrames(): FrameDef[] {
  const out: FrameDef[] = [];
  for (let f = 0; f < 4; f++) out.push({ name: `bandit_sneak_walk_${f}`, w: 36, h: 32, draw: (p) => drawSneak(p, f, false) });
  out.push({ name: 'bandit_sneak_hit_0', w: 36, h: 32, draw: (p) => drawSneak(p, 0, true) });
  out.push({
    name: 'bandit_sneak_duck_0', w: 36, h: 32, draw: (p) => {
      // only ears and the masked eyes peek over the catwalk
      p.poly([[21, 27], [22, 20], [26, 25]], C.g6);
      p.poly([[29, 25], [32, 20], [33, 27]], C.g6);
      p.ellipse(27, 31, 7, 5, C.g7);
      p.rect(21, 28, 12, 3, C.g0);
      p.rect(28, 29, 2, 1, C.white);
      p.outline(INK);
    },
  });
  return out;
}

// ---------------------------------------------------------------------------
// Friendlies: three lane sizes (f 32x40, m 48x60, n 64x80). Design space 64x80, scaled.

type FriendlySub = 'director' | 'stunt' | 'cat';
const FRIEND_CELL = [[32, 40], [48, 60], [64, 80]] as const;

function crewBadge(p: Pix, x: number, y: number, s: number): void {
  const w = Math.max(3, Math.round(6 * s));
  p.rect(x, y, w, w, C.te2);
  p.rect(x, y, w, 1, C.te3);
  if (w >= 5) p.rect(x + 1, y + Math.floor(w / 2), w - 2, 1, C.te0);
}

function drawDirector(p: Pix, s: number, frame: number, stun: boolean): void {
  const U = (v: number) => Math.round(v * s);
  const legA = [0, 4, 0, -4][frame];
  const bob = frame % 2 === 1 ? U(1) : 0;
  // legs
  p.rect(U(24) + legA * s, U(58), U(7), U(18), C.bl0);
  p.rect(U(33) - legA * s, U(58), U(7), U(18), C.bl0);
  p.rect(U(22) + legA * s, U(74), U(10), U(4), C.g0);
  p.rect(U(32) - legA * s, U(74), U(10), U(4), C.g0);
  // jacket (calm blue-grey)
  p.rect(U(20), U(30) + bob, U(24), U(30), C.bl1);
  shade(p, C.bl1, C.g6, C.bl0, Math.max(1, U(2)));
  // shirt + crew badge
  p.rect(U(29), U(31) + bob, U(6), U(14), C.g8);
  crewBadge(p, U(36), U(36) + bob, s);
  // arms
  if (stun) {
    p.line(U(20), U(34) + bob, U(10), U(16), C.bl1, Math.max(2, U(6)));
    p.line(U(44), U(34) + bob, U(54), U(16), C.bl1, Math.max(2, U(6)));
    p.disc(U(10), U(14), Math.max(1, U(3.5)), SKIN[1]);
    p.disc(U(54), U(14), Math.max(1, U(3.5)), SKIN[1]);
  } else {
    p.line(U(21), U(34) + bob, U(16), U(54) + bob, C.bl1, Math.max(2, U(6)));
    p.line(U(43), U(34) + bob, U(50), U(44) + bob, C.bl1, Math.max(2, U(6)));
    // megaphone
    p.poly([[U(48), U(42) + bob], [U(60), U(34) + bob], [U(60), U(52) + bob], [U(48), U(46) + bob]], C.g8);
    p.rect(U(58), U(34) + bob, Math.max(1, U(2)), U(18), C.g7);
  }
  // head
  p.ellipse(U(32), U(20) + bob, U(10), U(11), SKIN[1]);
  shade(p, SKIN[1], SKIN[2], SKIN[0]);
  // beret
  p.ellipse(U(31), U(11) + bob, U(12), U(5), C.pu1);
  p.rect(U(31), U(4) + bob, Math.max(1, U(2)), U(3), C.pu1);
  // sunglasses or ouch eyes
  if (stun) {
    p.line(U(25), U(17), U(29), U(21), C.ink, Math.max(1, U(2)));
    p.line(U(25), U(21), U(29), U(17), C.ink, Math.max(1, U(2)));
    p.line(U(35), U(17), U(39), U(21), C.ink, Math.max(1, U(2)));
    p.line(U(35), U(21), U(39), U(17), C.ink, Math.max(1, U(2)));
    p.ellipse(U(32), U(26), Math.max(1, U(3)), Math.max(1, U(2.5)), C.redDark);
  } else {
    p.rect(U(23), U(17) + bob, U(18), U(5), C.ink);
    p.rect(U(25), U(18) + bob, U(4), Math.max(1, U(2)), C.bl2);
    p.rect(U(23), U(26) + bob, U(14), Math.max(1, U(2)), C.br1);
  }
}

function drawStunt(p: Pix, s: number, frame: number, stun: boolean): void {
  const U = (v: number) => Math.round(v * s);
  const tilt = frame === 1 ? U(2) : 0;
  // hang-glider wing: wide flat triangle above (a shape no target has)
  p.poly([[U(1), U(18) + tilt], [U(32), U(2)], [U(63), U(18) - tilt], [U(32), U(12)]], C.mo3);
  p.poly([[U(32), U(2)], [U(63), U(18) - tilt], [U(32), U(12)]], C.mo2);
  p.line(U(32), U(12), U(32), U(28), C.g2, Math.max(1, U(2)));
  p.line(U(16), U(16), U(28), U(36), C.g2, 1);
  p.line(U(48), U(16), U(36), U(36), C.g2, 1);
  // body in a grey-blue jumpsuit, legs trailing
  p.rect(U(25), U(34), U(14), U(24), C.g6);
  p.rect(U(26), U(56), U(5), U(16), C.g6);
  p.rect(U(33), U(56), U(5), U(16), C.g6);
  p.rect(U(25), U(70), U(7), U(4), C.g0);
  p.rect(U(32), U(70), U(7), U(4), C.g0);
  shade(p, C.g6, C.g7, C.g2, Math.max(1, U(2)));
  crewBadge(p, U(33), U(38), s);
  // arms up to the bar
  p.line(U(26), U(36), U(20), U(30), C.g6, Math.max(2, U(5)));
  p.line(U(38), U(36), U(44), U(30), C.g6, Math.max(2, U(5)));
  p.rect(U(16), U(28), U(32), Math.max(1, U(2)), C.g7);
  // helmet head
  p.ellipse(U(32), U(28), U(7), U(7), SKIN[1]);
  p.ellipse(U(32), U(25), U(8), U(5), stun ? C.g7 : C.bl3);
  if (stun) {
    p.line(U(28), U(28), U(31), U(31), C.ink, 1);
    p.line(U(28), U(31), U(31), U(28), C.ink, 1);
    p.line(U(33), U(28), U(36), U(31), C.ink, 1);
    p.line(U(33), U(31), U(36), U(28), C.ink, 1);
  } else {
    p.rect(U(27), U(27), U(10), Math.max(1, U(3)), C.ink);
  }
}

function drawCat(p: Pix, s: number, frame: number, stun: boolean): void {
  const U = (v: number) => Math.round(v * s);
  const legA = [0, 3, 0, -3][frame];
  const bob = frame % 2 === 1 ? U(1) : 0;
  const fur = C.g4;
  // tail
  p.line(U(42), U(60), U(54), U(48) + bob, fur, Math.max(2, U(4)));
  p.line(U(54), U(48) + bob, U(56), U(38) + bob, fur, Math.max(2, U(4)));
  // legs
  p.rect(U(24) + legA * s, U(62), U(7), U(14), fur);
  p.rect(U(33) - legA * s, U(62), U(7), U(14), fur);
  // body + apron
  p.ellipse(U(32), U(50) + bob, U(13), U(16), fur);
  shade(p, fur, C.br4, C.g3, Math.max(1, U(2)));
  p.rect(U(24), U(40) + bob, U(16), U(24), C.g8);
  p.rect(U(24), U(40) + bob, U(16), Math.max(1, U(2)), C.white);
  crewBadge(p, U(30), U(46) + bob, s);
  // head with ears
  p.poly([[U(20), U(20) + bob], [U(21), U(6) + bob], [U(30), U(14) + bob]], fur);
  p.poly([[U(44), U(20) + bob], [U(43), U(6) + bob], [U(34), U(14) + bob]], fur);
  p.ellipse(U(32), U(24) + bob, U(13), U(11), fur);
  shade(p, fur, C.br4, C.g3);
  p.poly([[U(22), U(16) + bob], [U(22), U(9) + bob], [U(27), U(14) + bob]], C.pk3);
  p.poly([[U(42), U(16) + bob], [U(42), U(9) + bob], [U(37), U(14) + bob]], C.pk3);
  if (stun) {
    p.line(U(24), U(21), U(29), U(26), C.ink, Math.max(1, U(2)));
    p.line(U(24), U(26), U(29), U(21), C.ink, Math.max(1, U(2)));
    p.line(U(35), U(21), U(40), U(26), C.ink, Math.max(1, U(2)));
    p.line(U(35), U(26), U(40), U(21), C.ink, Math.max(1, U(2)));
  } else {
    p.rect(U(25), U(22) + bob, Math.max(1, U(3)), Math.max(2, U(4)), C.ink);
    p.rect(U(36), U(22) + bob, Math.max(1, U(3)), Math.max(2, U(4)), C.ink);
    p.rect(U(31), U(28) + bob, Math.max(1, U(3)), Math.max(1, U(2)), C.pk2);
  }
  // tray of snacks held out (or flung up when stunned)
  const ty = stun ? U(8) : U(42) + bob;
  const tx = stun ? U(4) : U(2);
  p.rect(tx, ty, U(20), Math.max(1, U(3)), C.g7);
  p.disc(tx + U(6), ty - U(3), Math.max(1, U(3.5)), C.pk6);
  p.disc(tx + U(14), ty - U(3), Math.max(1, U(3.5)), C.br4);
  p.line(tx + U(18), ty + U(2), U(22), U(46) + bob, fur, Math.max(2, U(4)));
}

function friendlyFrames(): FrameDef[] {
  const out: FrameDef[] = [];
  const draws: Record<FriendlySub, (p: Pix, s: number, f: number, stun: boolean) => void> = {
    director: drawDirector, stunt: drawStunt, cat: drawCat,
  };
  for (let lane = 0; lane < 3; lane++) {
    const [w, h] = FRIEND_CELL[lane];
    const s = w / 64;
    for (const sub of ['director', 'stunt', 'cat'] as const) {
      const walk = sub === 'stunt' ? 'glide' : 'walk';
      const count = sub === 'stunt' ? 2 : 4;
      for (let f = 0; f < count; f++) {
        out.push({
          name: `friendly_${sub}_${LANE_SUFFIX[lane]}_${walk}_${f}`, w, h, draw: (p) => {
            draws[sub](p, s, f, false);
            p.outline(INK);
          },
        });
      }
      out.push({
        name: `friendly_${sub}_${LANE_SUFFIX[lane]}_stun_0`, w, h, draw: (p) => {
          draws[sub](p, s, 0, true);
          p.outline(INK);
        },
      });
    }
  }
  return out;
}

export function friendlyCell(lane: number): { w: number; h: number } {
  return { w: FRIEND_CELL[lane][0], h: FRIEND_CELL[lane][1] };
}

// ---------------------------------------------------------------------------
// Refills

function sparkle(p: Pix, x: number, y: number, big: boolean): void {
  p.set(x, y, C.white);
  p.set(x - 1, y, C.white);
  p.set(x + 1, y, C.white);
  p.set(x, y - 1, C.white);
  p.set(x, y + 1, C.white);
  if (big) {
    p.set(x - 2, y, C.ol4);
    p.set(x + 2, y, C.ol4);
    p.set(x, y - 2, C.ol4);
    p.set(x, y + 2, C.ol4);
  }
}

function drawCrate(p: Pix, broken: number, glintAt: number): void {
  // rope from the crane trolley, hook
  if (!broken) {
    p.rect(23, 0, 2, 14, C.g4);
    p.ring(24, 17, 4, 2, C.g7);
    p.rect(20, 17, 9, 5, EMPTY);
    p.rect(14, 21, 20, 2, C.g4);
  }
  const lift = broken * 2;
  // crate body (box of paintballs): wood with metal bands
  p.rect(5, 24 + lift, 38, 30 - lift, C.br2);
  p.rect(5, 24 + lift, 38, 3, C.br3);
  p.rect(5, 24 + lift, 3, 30 - lift, C.br3);
  p.rect(40, 24 + lift, 3, 30 - lift, C.br1);
  p.rect(5, 51, 38, 3, C.br1);
  p.rect(5, 36, 38, 2, C.g6);
  // open window showing bright paintballs (warm centre)
  if (broken < 2) {
    p.rect(13, 28 + lift, 22, 8, C.ol0);
    const balls = [C.yellow, C.pk6, C.te3, C.br4];
    balls.forEach((c, i) => p.disc(16 + i * 5.5, 32 + lift, 2.6, c));
  }
  // stencilled "+" on the front
  p.rect(22, 41, 4, 9, C.ol4);
  p.rect(19, 44, 10, 3, C.ol4);
  if (broken) {
    p.rect(5, 24, 38, 2, EMPTY);
    p.line(8, 27 + lift, 20, 40, C.br1, 1);
  }
  p.outline(INK);
  if (glintAt >= 0) sparkle(p, glintAt, 27, true);
}

function drawBucket(p: Pix, glint: number): void {
  // handle
  p.ring(18, 14, 11, 2, C.g6);
  p.rect(6, 14, 24, 12, EMPTY);
  // pail
  p.poly([[7, 14], [29, 14], [27, 34], [9, 34]], C.g7);
  shade(p, C.g7, C.g8, C.g6, 2);
  p.rect(7, 13, 22, 3, C.g8);
  // bright paint overflowing (warm centre) + drips
  p.ellipse(18, 14, 10, 3, C.yellow);
  p.ellipse(16, 13, 5, 1.5, C.ol4);
  p.rect(10, 16, 3, 6, C.yellow);
  p.rect(22, 16, 3, 9, C.amber);
  p.rect(22, 25, 3, 2, C.yellow);
  // label
  p.rect(11, 24, 14, 6, C.pk6);
  p.rect(12, 26, 12, 2, C.white);
  p.outline(INK);
  sparkle(p, glint ? 27 : 9, glint ? 9 : 6, true);
}

function drawHose(p: Pix, glint: number): void {
  // reel wheel
  p.disc(22, 24, 17, C.red);
  shade(p, C.red, C.pk7, C.crimson, 2);
  p.disc(22, 24, 11, C.gr2);
  // coiled hose
  p.ring(22, 24, 11, 3, C.gr1);
  p.ring(22, 24, 7, 3, C.gr3);
  p.disc(22, 24, 3, C.g7);
  // nozzle sticking out
  p.line(32, 30, 40, 38, C.gr2, 4);
  p.rect(37, 35, 6, 6, C.br4);
  p.rect(37, 35, 6, 2, C.ol4);
  // stand
  p.rect(8, 38, 4, 5, C.g2);
  p.rect(32, 38, 4, 5, C.g2);
  p.outline(INK);
  sparkle(p, glint ? 34 : 10, glint ? 10 : 12, true);
}

function bagFrame(): FrameDef {
  return {
    name: 'bandit_bag_idle', w: 24, h: 24, draw: (p) => {
      lootBag(p, 12, 14, 8);
      p.outline(INK);
    },
  };
}

function propFrames(): FrameDef[] {
  return [
    { name: 'crate_crane_swing_0', w: 48, h: 56, draw: (p) => drawCrate(p, 0, -1) },
    { name: 'crate_crane_swing_1', w: 48, h: 56, draw: (p) => drawCrate(p, 0, 38) },
    { name: 'crate_crane_hit_0', w: 48, h: 56, draw: (p) => drawCrate(p, 1, -1) },
    { name: 'crate_crane_hit_1', w: 48, h: 56, draw: (p) => drawCrate(p, 2, -1) },
    { name: 'bucket_idle_0', w: 36, h: 36, draw: (p) => drawBucket(p, 0) },
    { name: 'bucket_idle_1', w: 36, h: 36, draw: (p) => drawBucket(p, 1) },
    { name: 'hose_reel_idle_0', w: 44, h: 44, draw: (p) => drawHose(p, 0) },
    { name: 'hose_reel_idle_1', w: 44, h: 44, draw: (p) => drawHose(p, 1) },
    {
      // collectible glow ring (1 px fbff86 with a dotted outer step)
      name: 'refill_glow', w: 56, h: 56, draw: (p) => {
        p.ring(28, 28, 26, 1, C.ol4);
        for (let a = 0; a < 16; a++) {
          const ang = (a / 16) * Math.PI * 2;
          p.set(28 + Math.round(Math.cos(ang) * 27.5), 28 + Math.round(Math.sin(ang) * 27.5), C.yellow);
        }
      },
    },
  ];
}

/** Sheet `tf_bandit` (ART_NEEDS 2). */
export function banditFrames(): FrameDef[] {
  return [...counterFrames(), ...sneakFrames(), bagFrame()];
}

/** Sheet `tf_friendlies` (ART_NEEDS 3). */
export function friendlySheetFrames(): FrameDef[] {
  return friendlyFrames();
}

/** Sheet `tf_props` (ART_NEEDS 4). */
export function propSheetFrames(): FrameDef[] {
  return propFrames();
}
