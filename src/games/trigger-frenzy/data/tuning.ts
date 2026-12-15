/**
 * Trigger Frenzy tuning table. Every number that shapes the feel lives here.
 * Units: px, px/s, ticks (60/s) unless the name says otherwise. Screen is 960x540.
 */

export type Difficulty = 'easy' | 'normal' | 'hard';
export type Lane = 0 | 1 | 2;
export const LANE_FAR: Lane = 0;
export const LANE_MID: Lane = 1;
export const LANE_NEAR: Lane = 2;

export const TICKS = 60;
export const secs = (s: number): number => Math.round(s * TICKS);

export const TUNING = {
  /** Shots hit anything within radius + slop of the crosshair centre. */
  aimSlop: 5,

  crosshair: {
    /** Speed curve: v(m) = vSlow * min(1, m / slowKnee) + (vFast - vSlow) * m^curve. */
    vSlow: 45,
    vFast: 880,
    curve: 2.2,
    slowKnee: 0.15,
    /** Velocity change per second while speeding up / braking or reversing. */
    accel: 3600,
    brake: 8000,
    /** Holding B scales the speed by this. */
    precision: 0.32,
    /** Digital input (keys, d-pad) has no magnitude, so its "stick" ramps up with hold time. */
    rampStart: 0.28,
    rampTicks: 30,
    startY: 300,
  },

  fire: {
    /** 4 shots per second. */
    cooldown: 15,
    /** A press that arrives while cooling down is remembered this long. */
    buffer: 8,
    /** Dry clicks are rate limited so a masher does not spam the audio. */
    dryCooldown: 12,
    hoseTicks: 300,
  },

  ammo: {
    start: 20,
    max: 30,
    /** Ticks at zero ammo before the emergency drip. */
    dripAfter: 240,
    drip: 5,
    crate: 10,
    bucket: 5,
    steal: 4,
  },

  points: {
    /** Bullseye by lane: far, middle, near. */
    disc: [50, 30, 20] as readonly number[],
    gold: 100,
    drone: 80,
    fullRow: 100,
    critter: { duck: 10, robot: 25, pinata: 40 } as Readonly<Record<string, number>>,
    sneakHits: [30, 10] as readonly number[],
    counterHits: [20, 20, 60] as readonly number[],
    friendly: -100,
    accuracyMax: 500,
  },

  /** Hit radii (px) by lane, used when a target spawns. */
  radius: {
    disc: [12, 17, 24] as readonly number[],
    critter: [13, 18, 25] as readonly number[],
    discSpacing: [46, 64, 88] as readonly number[],
    gold: 16,
    drone: 14,
    crate: 22,
    bucket: 16,
    hose: 20,
    friendly: { director: 22, stunt: 22, cat: 22 } as Readonly<Record<string, number>>,
    banditSneak: 15,
    banditCounter: 38,
  },

  disc: {
    flipTurnTicks: 10,
    riseTicks: 12,
    sinkTicks: 14,
    hitTicks: 24,
    slideSpeed: [38, 56, 78] as readonly [number, number, number],
  },

  critter: { riseTicks: 12, sinkTicks: 12, hitTicks: 20 },

  friendly: {
    stunTicks: 50,
    speed: { director: 58, stunt: 118, cat: 74 } as Readonly<Record<string, number>>,
  },

  bandit: {
    /** Time to reach for the crates once it has popped up (4 s). */
    grabTicks: 240,
    popTicks: 20,
    duckTicks: 70,
    fleeTicks: 50,
    escapeTicks: 60,
    returnDelay: [300, 480] as readonly [number, number],
    hp: 3,
    sneakHitsMax: 2,
    sneakSpeed: 115,
  },

  flow: {
    introTicks: 75,
    clearTicks: 100,
    cardTicks: 420,
    cardSkipAfter: 150,
    levelLimitTicks: 75 * TICKS,
  },

  /** Ready-made scaling for the difficulty setting. */
  difficulty: {
    easy: { speed: 0.85, show: 1.25, friendly: 0.7, flip: 0.6, grab: 1.2, extraBandits: 0 },
    normal: { speed: 1, show: 1, friendly: 1, flip: 1, grab: 1, extraBandits: 0 },
    hard: { speed: 1.2, show: 0.82, friendly: 1.4, flip: 1.4, grab: 0.85, extraBandits: 1 },
  } as Readonly<Record<Difficulty, { speed: number; show: number; friendly: number; flip: number; grab: number; extraBandits: number }>>,

  /** Spawn pressure for 1..4 players: rate multiplier and cap multiplier. */
  players: {
    rate: (n: number): number => 0.6 + 0.4 * n,
    cap: (n: number): number => 1 + 0.4 * (n - 1),
    extraBandits: (n: number): number => (n >= 3 ? 1 : 0),
  },

  /**
   * Solo medals per ladder level: [bronze, silver, gold] level totals for ONE player. From soak runs (8 seeds,
   * normal): bronze is about the level-1 bot, silver a level-2 bot, gold a level-3 bot. Revisit after human playtests.
   */
  medals: [
    [900, 950, 1050],
    [1050, 1200, 1250],
    [600, 1050, 1150],
    [700, 1200, 1300],
    [1300, 1900, 2150],
    [1050, 2200, 2400],
    [1150, 2150, 2500],
    [1200, 2200, 2500],
    [1050, 2450, 2950],
    [900, 2300, 2900],
    [1250, 2900, 3300],
    [1100, 2750, 3250],
    [1250, 2550, 3250],
    [1150, 2700, 3650],
    [1300, 2950, 3400],
  ] as readonly (readonly [number, number, number])[],
} as const;

export function medalFor(levelIndex: number, total: number): 'none' | 'bronze' | 'silver' | 'gold' {
  const row = TUNING.medals[Math.min(levelIndex, TUNING.medals.length - 1)];
  if (total >= row[2]) return 'gold';
  if (total >= row[1]) return 'silver';
  if (total >= row[0]) return 'bronze';
  return 'none';
}
