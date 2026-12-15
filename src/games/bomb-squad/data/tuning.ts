/**
 * Bomb Squad tuning table. Every gameplay number lives here so balance passes never touch the sim.
 * Distances are sim pixels, times are ticks (60 per second) unless the name says otherwise.
 */
export const TUNING = {
  cols: 15,
  rows: 11,
  tile: 48,

  // --- heroes ---
  /** Base speed in px/s (GAME_DESIGN: 132). */
  baseSpeed: 132,
  /** Extra px/s per Speed Up. */
  speedStep: 18,
  speedStepsMax: 3,
  /** Half of the 30x30 hitbox. */
  hitboxHalf: 15,
  /**
   * Early-turn buffer: a hero who presses a perpendicular direction up to this many px before the
   * opening keeps walking and turns at the opening instead of stopping dead.
   */
  turnLookahead: 32,
  cornerAssist: 14,
  /** Analog stick magnitude that counts as a direction. */
  stickThreshold: 0.35,
  /** Mud slows heroes to this factor. */
  mudFactor: 0.7,
  /** Conveyor belt drift in px per tick (0.6 = 36 px/s: noticeable, never faster than walking). */
  beltSpeed: 0.6,

  // --- bombs ---
  startBombs: 1,
  maxBombs: 8,
  startRange: 2,
  maxRange: 8,
  fuseTicks: 150,
  /** Flames set off another bomb this many ticks after touching it. */
  chainDelay: 6,
  flameTicks: 30,
  /** Kicked bomb speed in px/tick (240 px/s). */
  kickSpeed: 4,
  /** Kicked bombs move this much faster on ice. */
  iceKickFactor: 1.5,

  // --- power-ups ---
  /** Weights for the hidden power-up kind. */
  powerupWeights: { bomb: 30, range: 30, speed: 15, kick: 12, shield: 13 } as Record<string, number>,
  /** Share of soft blocks that hide a power-up, by the "powerups" setting. */
  powerupRates: { low: 0.2, normal: 0.35, high: 0.5 } as Record<string, number>,
  /** Lava crack: ticks between eruptions, warning glow length, first eruption (+ per ring of distance). */
  lavaCycle: 420,
  lavaWarn: 75,
  lavaFirst: 330,
  lavaStagger: 40,
  /** Explosive drum blast range (it goes off when its crate-like body finishes crumbling). */
  drumRange: 2,
  /** Soft block density on eligible floor. */
  softDensity: 0.75,
  shieldTicks: 20 * 60,
  // --- round flow ---
  /** Freeze before round 1 (the MatchScene countdown already ran). */
  firstRoundFreeze: 0,
  /** Freeze before later rounds ("ROUND 2" card). */
  roundFreeze: 60,
  /** Pause after a round is decided (~2 s). Together with roundFreeze = 3 s between rounds. */
  roundEndPause: 120,
  /** Hurry-up starts with this many ticks left. */
  hurryTicks: 30 * 60,
  /** Sudden death drops one steel block every N ticks. */
  suddenDeathInterval: 24,
} as const;

export type Tuning = typeof TUNING;
