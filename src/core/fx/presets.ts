/**
 * Particle presets (ART_BIBLE 8). Hard-edged pixel shapes, 2-6 palette colours each, big effects
 * gone within ~400 ms. Data only: `Fx` turns these into pooled emitters.
 */
export type BurstPreset =
  | 'hit' | 'spark' | 'dust' | 'smoke' | 'explosion' | 'confetti' | 'sparkle' | 'splash' | 'debris';

export const BURST_PRESETS: readonly BurstPreset[] = [
  'hit', 'spark', 'dust', 'smoke', 'explosion', 'confetti', 'sparkle', 'splash', 'debris',
];

/** Frame names inside the runtime particle texture `aa_fx`. */
export type FxFrame =
  | 'sq1' | 'sq2' | 'sq3' | 'sq4' | 'plus' | 'plus5' | 'streak' | 'puff' | 'puff7' | 'confetti' | 'confettiH' | 'star';

export interface PresetDef {
  frames: FxFrame[];
  /** Colour ramp over the particle's life (WebGL). */
  ramp?: number[];
  /** Random pick per particle (used when there is no ramp). */
  tints?: number[];
  count: number;
  speed: [number, number];
  /** Emit angle range in degrees (270 = up). Default full circle. */
  angle?: [number, number];
  /** Spread around `opts.angle` when a direction is given. */
  spread?: number;
  lifespan: [number, number];
  gravityY?: number;
  /** Fade out over life. */
  fade?: boolean;
  /** Extra preset fired together with this one. */
  with?: { preset: BurstPreset; count: number };
}

export const PRESETS: Record<BurstPreset, PresetDef> = {
  hit: {
    frames: ['plus', 'sq2', 'sq2'],
    ramp: [0xffffff, 0xfbff86, 0xf79617],
    count: 8, speed: [70, 170], lifespan: [120, 200], spread: 50,
  },
  spark: {
    frames: ['streak', 'sq1', 'sq2'],
    ramp: [0xffffff, 0xf9c22b, 0xf79617],
    count: 6, speed: [110, 230], lifespan: [150, 260], gravityY: 320, spread: 35,
  },
  dust: {
    frames: ['puff', 'sq3', 'sq2'],
    ramp: [0xc7dcd0, 0x9babb2],
    count: 4, speed: [15, 45], angle: [200, 340], lifespan: [250, 400], fade: true, spread: 40,
  },
  smoke: {
    frames: ['puff7', 'puff'],
    ramp: [0x9babb2, 0x625565],
    count: 6, speed: [10, 40], angle: [235, 305], lifespan: [450, 750], gravityY: -25, fade: true,
  },
  explosion: {
    frames: ['sq4', 'sq3', 'plus5', 'sq2'],
    ramp: [0xffffff, 0xfbff86, 0xf79617, 0xea4f36, 0x625565],
    count: 18, speed: [60, 230], lifespan: [220, 400],
    with: { preset: 'smoke', count: 6 },
  },
  confetti: {
    frames: ['confetti', 'confettiH', 'sq2'],
    tints: [0xe83b3b, 0x4d9be6, 0xf9c22b, 0x1ebc73, 0xa884f3, 0xffffff],
    count: 24, speed: [90, 230], angle: [215, 325], lifespan: [900, 1400], gravityY: 300, fade: true,
  },
  sparkle: {
    frames: ['star', 'sq1'],
    tints: [0xffffff, 0xfbff86],
    count: 6, speed: [10, 40], lifespan: [300, 500], fade: true,
  },
  splash: {
    frames: ['sq2', 'sq1', 'sq2'],
    ramp: [0xffffff, 0x8fd3ff, 0x4d9be6],
    count: 10, speed: [60, 150], angle: [215, 325], lifespan: [300, 480], gravityY: 420, spread: 50,
  },
  debris: {
    frames: ['sq3', 'sq2', 'sq2'],
    tints: [0x9e4539, 0x625565, 0xab947a, 0x7a3045],
    count: 8, speed: [80, 210], angle: [200, 340], lifespan: [400, 650], gravityY: 520,
  },
};
