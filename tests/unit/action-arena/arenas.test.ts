/**
 * Arena data rules. Action Arena uses a fixed 1.0 camera (ART_BIBLE 9), so everything a player
 * stands on, spawns at or picks up must be inside the 960x540 view, and blast zones lie outside it.
 */
import { describe, expect, it } from 'vitest';
import { GAME_H, GAME_W } from '@/core/contracts';
import { actionArenaDef } from '@/games/action-arena/def';
import { ARENA_IDS, ARENAS } from '@/games/action-arena/data/arenas';
import { createPlatforms, platformPos } from '@/games/action-arena/sim/stage';
import { findSupport } from '@/games/action-arena/sim/physics';

/** Blast zones must sit at least this far outside the view, so a KO always happens off screen. */
const BLAST_MARGIN = 100;

describe.each(ARENA_IDS.map((id) => [id, ARENAS[id]] as const))('arena %s', (_id, arena) => {
  it('every platform top stays inside the 960x540 view, also while it moves', () => {
    for (const p of arena.platforms) {
      const period = p.motion ? p.motion.period : 1;
      for (let t = 0; t < period; t += Math.max(1, Math.floor(period / 32))) {
        const pos = platformPos(p, t);
        expect(pos.x, `${p.id} left`).toBeGreaterThanOrEqual(0);
        expect(pos.x + p.w, `${p.id} right`).toBeLessThanOrEqual(GAME_W);
        expect(pos.y, `${p.id} top`).toBeGreaterThanOrEqual(40);
        expect(pos.y, `${p.id} top`).toBeLessThan(GAME_H);
      }
    }
  });

  it('blast zone surrounds the view with a margin', () => {
    const b = arena.blast;
    expect(b.x).toBeLessThanOrEqual(-BLAST_MARGIN);
    expect(b.y).toBeLessThanOrEqual(-BLAST_MARGIN);
    expect(b.x + b.w).toBeGreaterThanOrEqual(GAME_W + BLAST_MARGIN);
    expect(b.y + b.h).toBeGreaterThanOrEqual(GAME_H + BLAST_MARGIN);
  });

  it('spawns stand on a floor; respawn points and the item rail are on screen', () => {
    const plats = createPlatforms(arena);
    expect(arena.spawns.length).toBeGreaterThanOrEqual(4);
    for (const s of arena.spawns) expect(findSupport(plats, s.x, s.y, 40, false), `spawn ${s.x}`).toBeGreaterThanOrEqual(0);
    expect(arena.respawns.length).toBeGreaterThanOrEqual(2);
    for (const r of arena.respawns) {
      expect(r.x > 60 && r.x < GAME_W - 60 && r.y > 70 && r.y < GAME_H - 60, `respawn ${r.x},${r.y}`).toBe(true);
    }
    expect(arena.itemZone.minX).toBeGreaterThanOrEqual(0);
    expect(arena.itemZone.maxX).toBeLessThanOrEqual(GAME_W);
  });

  it('has one telegraphed hazard with a warning of at least one second', () => {
    expect(arena.hazard).toBeDefined();
    expect(arena.hazard!.warn).toBeGreaterThanOrEqual(60);
  });
});

it('the Arena setting lists By level first (the default), Random, then every arena', () => {
  const choices = actionArenaDef.settings.find((s) => s.id === 'arena')!.choices.map((c) => c.value);
  expect(choices).toEqual(['by_level', 'random', ...ARENA_IDS]);
  expect(actionArenaDef.settings.find((s) => s.id === 'arena')!.default).toBe('by_level');
});
