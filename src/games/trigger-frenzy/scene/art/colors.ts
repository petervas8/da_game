/** Resurrect 64 colours used by Trigger Frenzy's code-drawn art (ART_BIBLE 3). */
export const C = {
  ink: 0x18141f,
  g0: 0x2e222f, g1: 0x3e3546, g2: 0x625565, g3: 0x966c6c, g4: 0xab947a, g5: 0x694f62, g6: 0x7f708a, g7: 0x9babb2, g8: 0xc7dcd0, white: 0xffffff,
  redDark: 0x6e2727, red1: 0xb33831, red2: 0xea4f36, orange1: 0xf57d4a, crimson: 0xae2334, red: 0xe83b3b, orange: 0xfb6b1d, amber: 0xf79617, yellow: 0xf9c22b,
  br0: 0x7a3045, br1: 0x9e4539, br2: 0xcd683d, br3: 0xe6904e, br4: 0xfbb954,
  ol0: 0x4c3e24, ol1: 0x676633, ol2: 0xa2a947, ol3: 0xd5e04b, ol4: 0xfbff86,
  gr0: 0x165a4c, gr1: 0x239063, gr2: 0x1ebc73, gr3: 0x91db69, gr4: 0xcddf6c,
  mo0: 0x313638, mo1: 0x374e4a, mo2: 0x547e64, mo3: 0x92a984, mo4: 0xb2ba90,
  te0: 0x0b5e65, te1: 0x0b8a8f, te2: 0x0eaf9b, te3: 0x30e1b9, te4: 0x8ff8e2,
  bl0: 0x323353, bl1: 0x484a77, bl2: 0x4d65b4, bl3: 0x4d9be6, bl4: 0x8fd3ff,
  pu0: 0x45293f, pu1: 0x6b3e75, pu2: 0x905ea9, pu3: 0xa884f3, pu4: 0xeaaded,
  pk0: 0x753c54, pk1: 0xa24b6f, pk2: 0xcf657f, pk3: 0xed8099, pk4: 0x831c5d, pk5: 0xc32454, pk6: 0xf04f78, pk7: 0xf68181, pk8: 0xfca790, pk9: 0xfdcbb0,
} as const;

/** Shadow / base / light triples for target materials. */
export const RAMP = {
  red: [C.crimson, C.red, C.pk7],
  blue: [C.bl2, C.bl3, C.bl4],
  green: [C.gr1, C.gr2, C.gr3],
  white: [C.g8, C.white, C.white],
  gold: [C.amber, C.yellow, C.ol4],
  grey: [C.g2, C.g6, C.g7],
  metal: [C.g1, C.g2, C.g6],
  wood: [C.br1, C.br2, C.br3],
} as const satisfies Record<string, readonly [number, number, number]>;

/** Deterministic 0..1 noise for art (no Math.random, so textures are the same every boot). */
export function hash01(a: number, b = 0, c = 0): number {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
