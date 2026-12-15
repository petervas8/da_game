/**
 * Bridge Brawl tuning table. All numbers the rules use live here (pixels, ticks, px/s).
 * The sim space is the 960x540 screen: the top 80 px strip is only the bridge/canyon track
 * (presentation), the play field is below it.
 */
export const TUNING = {
  /** Ball movement is split into this many sub-steps per tick (no tunnelling at max speed). */
  substeps: 4,

  field: { left: 0, right: 960, top: 80, bottom: 540 },

  /** Brick grid: 24 columns x 22 rows of 24x20 px cells, centred between the paddles. */
  grid: { cols: 24, rows: 22, cellW: 24, cellH: 20, x0: 192, y0: 90 },

  paddle: {
    w: 12,
    h: 72,
    wideH: 108,
    leftX: 24,
    rightX: 936,
    startY: 310,
    maxSpeed: 420,
    accel: 3400,
    brake: 5200,
    dashSpeed: 780,
    dashTicks: 7,
    dashCooldown: 20,
  },

  ball: {
    radius: 6,
    baseSpeed: 300,
    /** Speed grows by this factor on every paddle hit, up to speedCap. Reset on relaunch. */
    speedUp: 1.04,
    speedCap: 540,
    /** Bounce angle at the very edge of the paddle (centre = 0). */
    maxBounceDeg: 60,
    /** Hard limit after spin is added. */
    maxSpinAngleDeg: 68,
    /** Added to the ball's vy: paddle vy * spin. */
    spin: 0.2,
    /** |vx| is never below this fraction of the speed (no endless vertical sliding). */
    minHFrac: 0.32,
    autoLaunchTicks: 120,
    returnTicks: 60,
    launchMaxDeg: 35,
    launchJitterDeg: 10,
    /** A ball whose x moved less than stallPx in stallTicks gets an anti-stall nudge. */
    stallTicks: 240,
    stallPx: 30,
  },

  scoring: {
    color: 20,
    big: 50,
    plank: 30,
    special: 20,
    goal: 100,
    lostBall: 75,
    trophy: 500,
    timeoutLead: 250,
  },

  timing: {
    safetyTicks: 150 * 60,
    twinTicks: 10 * 60,
    wideTicks: 10 * 60,
    /** Freeze after the level ends, before the score card. */
    levelEndTicks: 90,
    /** The card can be closed with A after this many ticks, and closes itself after cardAutoTicks. */
    cardMinTicks: 45,
    cardAutoTicks: 600,
    tntFuse: 6,
    tntChainFuse: 8,
    respawnCheckTicks: 30,
  },

  bumper: { radius: 10 },

  /** The security drone (Update 2). Patrol limits keep it away from the shields. */
  drone: { radius: 12, minX: 110, maxX: 850, maxSpeed: 300 },

  /** A sliding band waits while a ball is inside it, but never longer than this many ticks. */
  moverMaxWait: 60,

  /** Settings limits. */
  steps: { min: 4, max: 10, default: 8 },
  levels: { min: 1, max: 9, default: 3 },
} as const;

export type Tuning = typeof TUNING;
