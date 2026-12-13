/**
 * Maze Mayhem tuning. Times are in ticks (60 per second) unless the name says Sec.
 * Speeds are in pixels per tick. Change numbers here, not in the sim.
 */
export const TILE = 48;
export const COLS = 19;
export const ROWS = 11;
export const FIELD_W = TILE * COLS; // 912
export const FIELD_H = TILE * ROWS; // 528

export type Difficulty = 'easy' | 'normal' | 'hard';

export const TUNING = {
  /** 150 px/s. */
  heroSpeed: 150 / 60,
  /** A pressed direction is remembered this long, so early turns still happen. */
  turnBufferTicks: 8,
  /** How far off a lane centre (px) a turn may start. The hero is nudged onto the lane. */
  cornerAssistPx: 14,

  /** Ground guard speed as a share of hero speed, per difficulty. */
  guardSpeed: { easy: 0.85, normal: 0.95, hard: 1.03 } as Record<Difficulty, number>,
  /** Drone speed as a share of hero speed while sweeping. */
  droneSpeed: 0.7,
  /** Each later level adds this share of hero speed to every chaser ... */
  levelSpeedStep: 0.02,
  /** ... up to this many steps. */
  levelSpeedMaxSteps: 4,
  /**
   * Ground guards hunt for a while, then take a short break (walk to a spot away from the
   * heroes). This rhythm is what makes a pair of path-finding guards fair to escape.
   */
  guardChaseTicks: { easy: 360, normal: 480, hard: 840 } as Record<Difficulty, number>,
  guardBreakTicks: { easy: 360, normal: 270, hard: 150 } as Record<Difficulty, number>,
  /**
   * Ground guards hunt only heroes within this walking distance (tiles); otherwise they roam.
   * This is what keeps two path-finding guards beatable in a 1-tile-wide maze.
   */
  guardSightTiles: { easy: 5, normal: 7, hard: 11 } as Record<Difficulty, number>,
  /** Ambusher looks this many tiles ahead of its target. */
  ambushLookAhead: 3,
  /** Ambusher goes straight for the hero once this close (tiles, path distance). */
  ambushCloseTiles: 2,
  /** Extra path cost for the Ambusher to step onto the Bulldog's tile (keeps them apart). */
  ambushAvoidPenalty: 4,
  /** Drone: hover time between sweeps (its rest beat), longest sweep. */
  droneHoverTicks: { easy: 120, normal: 90, hard: 60 } as Record<Difficulty, number>,
  droneSweepMaxTicks: 240,
  /** Hard: the drone aims this many tiles ahead of a moving hero (along its lane, never past a wall). */
  droneLeadTiles: { easy: 0, normal: 0, hard: 2 } as Record<Difficulty, number>,
  /** Chasers leave the spawn one after another. */
  releaseTicks: [60, 240, 360] as number[],

  /** Contact distances (px, centre to centre). */
  captureRadius: 28,
  droneCaptureRadius: 24,
  /** "Fooled" counts when a chaser passes within this distance of a disguised hero. */
  fooledRadius: 48,

  /** Caught: time in the pen, then invulnerable grace after leaving the pen. */
  caughtWaitTicks: 90,
  graceTicks: 90,
  /** Guards that hang around a pen mouth too long get sent on patrol (anti-camping leash). */
  penLeashTiles: 2,
  penLeashTicks: 180,
  patrolTicks: 240,

  /** Tools. */
  disguiseTicks: 300,
  lureEatTicks: 240,
  /** A lured guard that has not reached the cart after this long gives up. */
  lureWalkMaxTicks: 600,
  cartRefillTicks: 900,
  scareTicks: 300,
  /** Scared chasers move a bit faster than normal. */
  scareSpeedMul: 1.1,
  /** Box and horn come back this long after being picked up. */
  pickupRespawnTicks: 1200,
  crateSlideTicks: 10,
  /** Ticks between two pushes by the same hero. */
  pushCooldownTicks: 8,

  /** Scoring. */
  trackPoints: 10,
  toolBonus: 100,
  cantCatchBase: 300,
  cantCatchPerCapture: 100,
  exitBonus: 150,
  soloLives: 3,

  /** Level and match flow. */
  readyTicks: 60,
  /** The match scene already runs a 3-2-1 countdown before level 1. */
  firstReadyTicks: 0,
  /** Versus: the level ends this long after the gate opens. */
  gateCloseTicks: 600,
  intermissionTicks: 360,
  /** Intermission can be skipped with A after this long. */
  intermissionSkipTicks: 90,
};

export type Tuning = typeof TUNING;
