/**
 * Chaos Crew tuning table. Every number that shapes how the game feels lives here, so balance work
 * never touches rule code. Distances are logical pixels, speeds px/s, times in ticks (60 per second)
 * unless the name ends in `Sec`.
 */

const SEC = 60;

/** Playable rectangle (the HUD strip sits above it, y 0..48). Screen edges are walls. */
export const FIELD = { x: 24, y: 48, w: 912, h: 480 } as const;
export const FIELD_RIGHT = FIELD.x + FIELD.w; // 936
export const FIELD_BOTTOM = FIELD.y + FIELD.h; // 528

export const TUNING = {
  // ---- leader ------------------------------------------------------------------------------
  baseSpeed: 150,
  /** Max turn rate at base speed. Turn radius = speed / rate = ~42 px, U-turn takes ~0.87 s. */
  turnRate: 3.6,
  /** Turn rate follows speed a bit (rate *= 1 + (mult-1) * this) so Hot Sauce is still steerable. */
  turnRateSpeedCoupling: 0.6,
  /** Stick shorter than this keeps the current heading. */
  steerDeadZone: 0.2,
  headR: 8,
  /** Leader body hit radius against lines. Slightly smaller than the sprite: forgiving. */
  bodyHitR: 7,
  /** Follower spacing along the leader's path, in px of arc length. */
  spacing: 22,
  /** The first N followers behind the head can never be hit by their own head. */
  selfGrace: 3,
  hotSauceMult: 1.45,
  syrupMult: 0.62,
  effectTicks: 6 * SEC,
  freezeTicks: 6 * SEC,

  // ---- crashes -----------------------------------------------------------------------------
  invulnTicks: Math.round(1.5 * SEC),
  /** After an obstacle / wall / leader bounce, steering is locked this long (the "recoil"). */
  recoilTicks: 14,
  obstacleLoss: 2,
  leaderLoss: 1,
  /** Fraction of the line kept when running into somebody else's line. */
  lineKeep: 1 / 3,
  /** How far ahead (px) the bounce picks a clear heading, and the margin it keeps from hazards. */
  escapeLook: 260,
  escapeMargin: 8,
  /** Pushed this far clear of the surface after a bounce so the next tick cannot re-collide. */
  pushOut: 3,

  // ---- free dancers ------------------------------------------------------------------------
  dancerR: 9,
  catchR: 19,
  wanderSpeed: [20, 32] as const,
  speedySpeed: [76, 92] as const,
  enterSpeedBoost: 1.6,
  dancerTurnRate: 1.5,
  speedyTurnRate: 3.0,
  steerTimerSec: [1.2, 3.2] as const,
  dancerLifeSec: [26, 48] as const,
  dazedTicks: 30,
  /** Scatter speed of dancers freed by a crash, decays quickly. */
  scatterSpeed: 90,
  scatterDamp: 0.9,
  obstacleAvoidMargin: 34,
  wallAvoidMargin: 44,
  stuckCheckTicks: 90,
  stuckMinMove: 6,
  speedyChance: 0.1,
  dancingChance: 0.12,
  bonusSpecialChance: 0.04,
  /** In a bonus round this share of new dancers is the flood type. */
  floodShare: 0.88,
  vipBoost: 1.3,
  /** Bonus rounds spawn this many times faster. */
  bonusSpawnFactor: 2.2,
  directorEvery: 12,
  /** Base gap between two edge spawns; divided by the player count. */
  directorCooldown: 90,
  /** Each leader wants at least this many catchable dancers within `needRange` px. */
  needCount: 2,
  needRange: 260,
  needCooldown: 90,
  spawnAwayFromLeader: 120,
  edgeSpawnOutside: 14,

  // ---- power-ups ---------------------------------------------------------------------------
  pickupR: 18,
  pickupFirstSec: [6, 10] as const,
  pickupGapSec: [8, 13] as const,
  pickupLifeSec: 14,
  pickupMax: 2,

  // ---- level flow --------------------------------------------------------------------------
  introTicks: Math.round(3.4 * SEC),
  timeupTicks: Math.round(1.2 * SEC),
  cardMinTicks: Math.round(1.5 * SEC),
  cardMaxTicks: 9 * SEC,
  intermissionTicks: Math.round(2.4 * SEC),
  heartTicks: 2 * SEC,

  // ---- scoring -----------------------------------------------------------------------------
  pointsPerDancer: 25,
  pointsSpeedy: 100,
  pointsDancing: 25,
  pointsVip: 25,
  pointsPerRunDancer: 25,
  runMin: 3,
} as const;

export type Tuning = typeof TUNING;
