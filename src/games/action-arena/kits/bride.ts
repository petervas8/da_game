/** Runaway Bride — fast medium bruiser: lobbed bouquet, flying kick, glide, cake splash wave. */
import { arc, buildKit, dash, hit, rec, slam } from './templates';

export const bride = buildKit({
  id: 'bride',
  name: 'Runaway Bride',
  weightClass: 'M',
  speed: 4,
  normals: { power: 1.16, reach: 6, lag: 0.95 },
  heavy: {
    name: 'Something Borrowed', startup: 8, active: 6, recovery: 19,
    box: { x: -6, y: -74, w: 64, h: 66 }, damage: 17, kbBase: 39, kbGrowth: 98, angle: 42,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'bride_candelabra' },
  },
  nspec: arc({
    name: 'Bouquet Toss', startup: 10, recovery: 14, cooldown: 80, cue: 'bride_bouquet',
    sprite: 'arena_proj_bouquet', w: 18, h: 18, vel: { x: 5, y: -7 }, gravity: 0.35, fuse: 90,
    blast: { sprite: 'arena_fx_thorns', w: 56, h: 48, life: 20, hit: hit(3, 16, 25, 60, { rehit: 8 }) },
  }),
  sspec: dash({
    name: 'Cold Feet', startup: 8, recovery: 16, ticks: 12, speed: 7, cooldown: 70, cue: 'bride_cold_feet',
    finisher: { ticks: 10, vel: { x: 8.5, y: -3 }, box: { x: 2, y: -50, w: 42, h: 36 }, hit: hit(12, 42, 78, 35) },
  }),
  uspec: rec({
    name: 'Veil Glide', style: 'glide', startup: 4, recovery: 12, leap: { x: 1.5, y: -12.5 }, leapTicks: 14,
    glideTicks: 90, steer: 3.6, fall: 1.6, hit: hit(5, 25, 40, 80), box: { x: -18, y: -64, w: 36, h: 60 }, cue: 'bride_glide',
  }),
  dspec: slam({
    name: 'Cake Cutter', startup: 15, recovery: 22, cooldown: 180, cue: 'bride_cake',
    impact: hit(12, 38, 74, 60, { dir: 'position' }), impactBox: { x: -10, y: -34, w: 60, h: 36 },
    wave: { sprite: 'arena_wave_cake', w: 30, h: 18, speed: 5, life: 45, hit: hit(8, 28, 44, 50, { status: { kind: 'slow', ticks: 90 } }) },
  }),
  botHints: { nspec: 'far', sspec: 'mid', dspec: 'mid' },
  botUse: { nspec: 'zone', sspec: 'approach', dspec: 'punish' },
});
