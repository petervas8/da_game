import type { LadderLevel } from '@/core/contracts';
import type { Lane } from './tuning';

/**
 * The 15-level ladder (UPDATE_2 section 1). Pure data. Level 1 has no raccoons and no crew; every level
 * adds one thing; level 15 is the hardest. `LEVEL_SPECS[i]` is the wave recipe of `LADDER[i]`.
 * Ids are saved in progress: never renumber them, add new ones at the end of the file instead.
 */

export interface BaseLevel {
  /** Raccoon start times (s after GO). Empty = a targets-only level. */
  bandits: number[];
  sneak: number;
  grabS: number;
  rows: { every: [number, number]; max: number; slide: number; flip: number; size: [number, number]; lanes: Lane[] };
  critters: { every: [number, number]; max: number; subs: string[]; lanes: Lane[]; show: [number, number] };
  gold?: { start: number; every: [number, number] };
  drones?: { start: number; every: [number, number]; burst: [number, number] };
  /** Absent = no crew walks through (level 1). */
  friendly?: { start: number; every: [number, number]; max: number; subs: string[] };
  crate: { start: number; every: [number, number] };
  bucket: { start: number; every: [number, number] };
  hose: { start: number; every: [number, number] };
  /** Targets-only levels end when this many targets (discs, gold, critters, drones) are popped. */
  goal?: number;
  /** Level timer in seconds. */
  limitS: number;
}

export const LEVEL_COUNT = 15;

const ramp = (i: number, a: number, b: number): number => a + ((b - a) * i) / (LEVEL_COUNT - 1);
const r1 = (v: number): number => Math.round(v * 10) / 10;
const pair = (i: number, a: [number, number], b: [number, number]): [number, number] => [r1(ramp(i, a[0], b[0])), r1(ramp(i, a[1], b[1]))];

/** Raccoons per level: none, none, then one more every two levels. */
const RACCOONS = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7];

/** Raccoon start times: the first comes later on the gentle levels, then they are spaced closer as the count grows. */
function banditTimes(n: number): number[] {
  const gap = Math.max(4.5, 16 - 1.7 * n);
  const first = n <= 2 ? 15 : n <= 3 ? 9 : 3;
  return Array.from({ length: n }, (_, k) => r1(first + k * gap));
}

function spec(i: number): BaseLevel {
  const n = RACCOONS[i];
  const crew = i >= 1;
  const friendlySubs = i === 1 ? ['director'] : i === 2 ? ['director', 'cat'] : ['director', 'stunt', 'cat'];
  const critterSubs = i < 6 ? ['duck', 'duck', 'robot'] : i < 10 ? ['duck', 'robot', 'pinata', 'robot'] : ['duck', 'robot', 'pinata', 'pinata', 'robot'];
  const out: BaseLevel = {
    bandits: banditTimes(n),
    sneak: Math.round(ramp(i, 95, 150)),
    grabS: r1(ramp(i, 4.5, 3.6)),
    rows: {
      every: pair(i, [5.2, 8], [3, 5]), max: i < 4 ? 2 : i < 9 ? 3 : 4, slide: r1(ramp(i, 0.2, 0.7)),
      flip: i < 8 ? 0 : r1(ramp(i, 0.25, 0.5)), size: [2, 3], lanes: i < 4 ? [2, 1, 1] : i < 8 ? [2, 1, 1, 0] : [2, 1, 0, 1, 0],
    },
    critters: {
      every: pair(i, [3.6, 5.5], [2, 3.5]), max: i < 2 ? 2 : i < 6 ? 3 : i < 10 ? 4 : 5, subs: critterSubs,
      lanes: i < 3 ? [1, 2, 1, 0] : [1, 2, 0, 1], show: pair(i, [2.6, 3.6], [1.6, 2.4]),
    },
    crate: { start: Math.round(ramp(i, 7, 5)), every: pair(i, [16, 22], [13, 17]) },
    bucket: { start: Math.round(ramp(i, 4, 3)), every: pair(i, [9, 13], [7, 10]) },
    hose: { start: Math.round(ramp(i, 18, 12)), every: pair(i, [32, 42], [24, 30]) },
    limitS: n === 0 ? 50 : 75,
  };
  if (n === 0) out.goal = i === 0 ? 12 : 16;
  if (crew) {
    out.friendly = {
      start: Math.round(ramp(i, 10, 5)), every: pair(i, [18, 24], [8, 13]), max: i < 2 ? 1 : i < 9 ? 2 : 3, subs: friendlySubs,
    };
  }
  if (i >= 5) out.gold = { start: Math.round(ramp(i, 12, 8)), every: pair(i, [26, 34], [15, 21]) };
  if (i >= 3) {
    out.drones = { start: Math.round(ramp(i, 9, 6)), every: pair(i, [16, 22], [8, 12]), burst: i < 5 ? [1, 1] : i < 12 ? [1, 2] : [2, 3] };
  }
  return out;
}

export const LEVEL_SPECS: readonly BaseLevel[] = Array.from({ length: LEVEL_COUNT }, (_, i) => spec(i));

const L = (n: number, name: string, location: string, stars: LadderLevel['stars'], intro: string): LadderLevel => ({
  id: `tf_${String(n).padStart(2, '0')}`, name, location, stars, intro,
});

export const LADDER: LadderLevel[] = [
  L(1, 'Warm-Up', 'studio', 1, 'Pop the targets. Nothing fights back.'),
  L(2, 'Crew Walk-By', 'studio', 1, 'The film crew strolls through. Do not shoot them.'),
  L(3, 'First Raccoon', 'desert', 2, 'A raccoon sneaks in. Hit it 3 times.'),
  L(4, 'Clay Drones', 'nakatomato', 2, 'Clay drones fly across. Pop them.'),
  L(5, 'Office Hours', 'nakatomato', 2, 'Two raccoons at the water cooler.'),
  L(6, 'Gold Discs', 'city', 3, 'Gold discs dash by. Worth 100.'),
  L(7, 'Pinata Party', 'doomas_manor', 3, 'Pinatas pop up fast. 40 points each.'),
  L(8, 'Three Thieves', 'doomas_manor', 3, 'Three raccoons raid the hall.'),
  L(9, 'Flip Side', 'volcano_lair', 3, 'Some discs flip. Wait for the front.'),
  L(10, 'Crew Rush', 'volcano_lair', 4, 'More crew on the move. Look before you fire.'),
  L(11, 'Convoy', 'thunderdump', 4, 'Pop-ups drift on the trucks. Lead your shots.'),
  L(12, 'Dust Run', 'thunderdump', 4, 'Faster targets, faster raccoons.'),
  L(13, 'Neon Rush', 'city', 5, 'Drones come in bursts of three.'),
  L(14, 'Hot Lair', 'volcano_lair', 5, 'Six raccoons. Pop-ups leave sooner.'),
  L(15, 'Last Stand', 'thunderdump', 5, 'Seven raccoons. Everything is fast.'),
];
