import { describe, expect, it } from 'vitest';
import { STRIP, bridgeStartX, plankX, racerX } from '@/games/bridge-brawl/data/strip';

describe('bridge strip geometry', () => {
  for (const steps of [6, 8, 10]) {
    it(`${steps} steps: whole pixels, planks tile the bridge and end at the rock`, () => {
      for (const side of [0, 1]) {
        for (let k = 0; k < steps; k++) {
          expect(Number.isInteger(plankX(side, k, steps))).toBe(true);
          if (k > 0) expect(Math.abs(plankX(side, k, steps) - plankX(side, k - 1, steps))).toBe(STRIP.plankW);
        }
        for (let s = 0; s <= steps; s++) expect(Number.isInteger(racerX(side, s, steps))).toBe(true);
      }
      expect(plankX(0, steps - 1, steps) + STRIP.plankW).toBe(STRIP.rockL);
      expect(plankX(1, steps - 1, steps)).toBe(STRIP.rockR);
      expect(racerX(0, steps, steps)).toBe(STRIP.rockL - 18);
      expect(racerX(1, steps, steps)).toBe(STRIP.rockR + 18);
    });

    it(`${steps} steps: the two sides mirror each other and the cliff stays on screen`, () => {
      for (let s = 0; s <= steps; s++) expect(racerX(0, s, steps) + racerX(1, s, steps)).toBe(STRIP.width);
      expect(bridgeStartX(0, steps)).toBeGreaterThanOrEqual(96);
      expect(bridgeStartX(0, steps) + bridgeStartX(1, steps)).toBe(STRIP.width);
      expect(racerX(0, 0, steps)).toBe(bridgeStartX(0, steps) - 18);
    });
  }
  it('the racer is standing on the plank that was just laid', () => {
    const steps = 8;
    for (let s = 1; s <= steps; s++) {
      const x = racerX(0, s, steps);
      const p = plankX(0, s - 1, steps);
      expect(x).toBeGreaterThan(p);
      expect(x).toBeLessThan(p + STRIP.plankW);
    }
  });
});
