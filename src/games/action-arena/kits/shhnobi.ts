/** Shhnobi — very fast, light: quick shuriken, blink behind the foe, paper crane, silence wave. */
import { buildKit, hit, proj, rec, slam, tele } from './templates';

export const shhnobi = buildKit({
  id: 'shhnobi',
  name: 'Shhnobi',
  weightClass: 'L',
  speed: 5,
  normals: { power: 1.04, reach: 2, lag: 0.85 },
  heavy: {
    name: 'Hardcover', startup: 9, active: 4, recovery: 19,
    box: { x: 6, y: -54, w: 52, h: 40 }, damage: 17, kbBase: 39, kbGrowth: 99, angle: 40,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'shhnobi_hardcover' },
  },
  nspec: proj({
    name: 'Bookmarks', startup: 8, recovery: 10, cooldown: 45, cue: 'shhnobi_bookmarks', sfx: 'shoot',
    sprite: 'arena_proj_bookmark', w: 12, h: 8, speed: 9.5, life: 38, shots: 3, interval: 5, maxPerOwner: 3,
    hit: hit(5, 14, 22, 20, { hitstop: 2 }),
  }),
  // Vanish and reappear behind the nearest foe (or 120 px ahead if nobody is close).
  sspec: tele({
    name: 'Silent Step', startup: 6, recovery: 12, dist: 120, delay: 0, behindTarget: 260, cooldown: 70, cue: 'shhnobi_silent_step',
    sprite: 'arena_fx_silent_step',
    strike: { startup: 3, ticks: 3, box: { x: 4, y: -48, w: 40, h: 36 }, hit: hit(12, 38, 74, 35) },
  }),
  uspec: rec({
    name: 'Paper Crane', style: 'thrust', startup: 5, recovery: 14, ticks: 40, speed: 4, accel: 0.35, cue: 'shhnobi_crane',
  }),
  // A quiet shockwave both ways: a short stun on the shove, silence on the wave.
  dspec: slam({
    name: 'SHHH!', startup: 14, recovery: 20, cooldown: 200, cue: 'shhnobi_shhh', both: true,
    impact: hit(6, 18, 24, 60, { dir: 'position', status: { kind: 'stun', ticks: 18 } }), impactBox: { x: -34, y: -40, w: 68, h: 42 },
    wave: { sprite: 'arena_wave_shhh', w: 24, h: 18, speed: 6.5, life: 40, hit: hit(2, 10, 10, 60, { status: { kind: 'silence', ticks: 90 } }) },
  }),
  botHints: { nspec: 'mid', sspec: 'mid', dspec: 'near' },
  botUse: { nspec: 'zone', sspec: 'approach', dspec: 'close' },
});
