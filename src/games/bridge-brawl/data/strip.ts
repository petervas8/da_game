/**
 * Geometry of the bridge strip (the top 80 px of the screen). Pure numbers for the scene.
 *
 * Every plank is 36 px wide, so 6, 8 and 10 steps always use whole pixels. The trophy rock sits in
 * the middle (x 456..504). The first plank of each racer starts `36 * steps` px away from the rock;
 * everything further out is cliff. A racer that has made `s` steps stands on plank s (or on the
 * cliff edge when s = 0).
 */
export const STRIP = {
  width: 960,
  height: 80,
  /** y of the walking surface (hero feet). Planks are drawn from here down to the field edge. */
  deckY: 72,
  plankW: 36,
  plankH: 8,
  /** Trophy rock: x range and the trophy's centre x. */
  rockL: 456,
  rockR: 504,
  trophyX: 480,
} as const;

/** Left edge x where this side's bridge starts (the cliff ends here). side 0 = left racer. */
export function bridgeStartX(side: number, steps: number): number {
  const startLeft = STRIP.rockL - STRIP.plankW * steps;
  return side === 0 ? startLeft : STRIP.width - startLeft;
}

/** Left x of plank k (0-based, k < steps) of the given side. */
export function plankX(side: number, k: number, steps: number): number {
  const a = STRIP.rockL - STRIP.plankW * steps + STRIP.plankW * k;
  return side === 0 ? a : STRIP.width - a - STRIP.plankW;
}

/** Feet-centre x of the racer after `done` steps (0 = on the cliff edge, `steps` = at the rock). */
export function racerX(side: number, done: number, steps: number): number {
  const a = STRIP.rockL - STRIP.plankW * steps + STRIP.plankW * done - STRIP.plankW / 2;
  return side === 0 ? a : STRIP.width - a;
}
