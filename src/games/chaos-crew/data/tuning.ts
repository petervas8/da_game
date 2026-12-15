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
  /**
   * UPDATE_3 (mini sprites, objects 2/3 the size): was 165. The body is 2/3 the size but the
   * speed drops by only 0.73, so a hero still crosses about 3 body lengths a second and steering
   * stays lively while the floor is about twice as roomy.
   */
  baseSpeed: 120,
  /**
   * Turn rate (rad/s) for small stick corrections. Big stick changes turn faster (`snapTurnRate`),
   * so a U-turn takes ~0.35 s instead of the old 0.87 s, but the head still draws a short arc:
   * a hard reverse never drives the head straight back into its own line.
   */
  turnRate: 5.6,
  /** Turn rate when the stick asks for 90 degrees or more. Blends down to `turnRate` near the target. */
  snapTurnRate: 11,
  /** Below this heading error (rad) only `turnRate` applies. */
  snapFrom: 0.35,
  /** Turn rate follows speed a bit (rate *= 1 + (mult-1) * this) so Hot Sauce is still steerable. */
  turnRateSpeedCoupling: 0.6,
  /** Stick shorter than this keeps the current heading. */
  steerDeadZone: 0.2,
  /** Was 8 (mini hero, 2/3 size). */
  headR: 5,
  /**
   * Follower hit radius against heads (was 11). Guests are drawn at hero scale, mini size. Must
   * stay above spacing / 2 - headR, or a head could slip between two followers.
   */
  bodyHitR: 6,
  /** Follower spacing along the leader's path, in px of arc length (was 30; mini guests overlap a little). */
  spacing: 21,
  /** The first N followers behind the head can never be hit by their own head. */
  selfGrace: 3,
  hotSauceMult: 1.45,
  syrupMult: 0.62,
  effectTicks: 6 * SEC,
  freezeTicks: 6 * SEC,

  // ---- crashes -----------------------------------------------------------------------------
  invulnTicks: Math.round(1.5 * SEC),
  /** After an obstacle / wall / leader bounce, steering is locked this long (the "recoil"). */
  recoilTicks: 10,
  obstacleLoss: 2,
  leaderLoss: 1,
  /** Fraction of the line kept when running into somebody else's line. */
  lineKeep: 1 / 3,
  /** How far ahead (px) the bounce picks a clear heading, and the margin it keeps from hazards. */
  escapeLook: 190,
  escapeMargin: 6,
  /** Pushed this far clear of the surface after a bounce so the next tick cannot re-collide. */
  pushOut: 2,

  // ---- free dancers ------------------------------------------------------------------------
  /** Was 12, catch radius was 26 (mini guests). */
  dancerR: 8,
  catchR: 17,
  wanderSpeed: [15, 24] as const,
  speedySpeed: [57, 69] as const,
  enterSpeedBoost: 1.6,
  dancerTurnRate: 1.5,
  speedyTurnRate: 3.0,
  steerTimerSec: [1.2, 3.2] as const,
  dancerLifeSec: [26, 48] as const,
  dazedTicks: 30,
  /** Scatter speed of dancers freed by a crash, decays quickly. */
  scatterSpeed: 68,
  scatterDamp: 0.9,
  obstacleAvoidMargin: 24,
  wallAvoidMargin: 30,
  stuckCheckTicks: 90,
  stuckMinMove: 6,
  /** Wandering guests stop to do their own dance now and then (chance per new heading, seconds). */
  grooveChance: 0.45,
  grooveSec: [1.2, 2.8] as const,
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
  needRange: 195,
  needCooldown: 90,
  spawnAwayFromLeader: 90,
  edgeSpawnOutside: 14,

  // ---- power-ups ---------------------------------------------------------------------------
  pickupR: 16,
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

  // ---- bouncer (late ladder levels) ------------------------------------------------------
  bouncerR: 10,
  bouncerSpeed: 33,
  /** A follower this close to the bouncer's centre is cut. */
  bouncerCutR: 16,
  bouncerCooldown: 50,
  bouncerRetargetSec: [4, 7] as const,
  /** Bouncers start this far from every spawn. */
  bouncerAwayFromSpawns: 170,

  // ---- story mechanics ---------------------------------------------------------------------
  /** Elevator groups wait while the floor holds this share of the population target. */
  elevatorFullShare: 1.4,
  spotlightDanceSec: [5, 8] as const,
} as const;

export type Tuning = typeof TUNING;
