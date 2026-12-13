/** Agent Double-Oh-No — medium gadgets: exploding pen, ejector seat, umbrella float, oil slick. */
import { arc, buildKit, dash, hit, rec, trap } from './templates';

export const ohno = buildKit({
  id: 'ohno',
  name: 'Agent Double-Oh-No',
  weightClass: 'M',
  speed: 3,
  normals: { power: 1.1, reach: 6, lag: 1 },
  heavy: {
    name: 'Shaken AND Stirred', startup: 9, active: 7, recovery: 20,
    box: { x: -34, y: -66, w: 80, h: 60 }, damage: 17, kbBase: 38, kbGrowth: 98, angle: 50,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'ohno_umbrella_spin' },
  },
  // Lobbed pen: bursts on a foe or the floor.
  nspec: arc({
    name: 'Exploding Pen', startup: 10, recovery: 14, cooldown: 80, cue: 'ohno_pen',
    sprite: 'arena_proj_pen', w: 14, h: 14, vel: { x: 5.5, y: -5 }, gravity: 0.4, fuse: 70,
    blast: { sprite: 'arena_fx_pen_blast', w: 52, h: 48, hit: hit(12, 40, 70, 50) },
  }),
  sspec: dash({
    name: 'Ejector Seat', startup: 9, recovery: 16, ticks: 18, speed: 8, vy: -1.5, cooldown: 100, cue: 'ohno_ejector',
    box: { x: -4, y: -44, w: 46, h: 44 }, hit: hit(12, 40, 70, 38),
  }),
  uspec: rec({
    name: 'Umbrella Copter', style: 'glide', startup: 5, recovery: 12, leap: { x: 1, y: -9.5 }, leapTicks: 12,
    glideTicks: 80, steer: 3.2, fall: 1.0, cue: 'ohno_copter',
  }),
  dspec: trap({
    name: 'Oil Slick', startup: 10, recovery: 14, cooldown: 200, cue: 'ohno_oil',
    sprite: 'arena_trap_oil', effect: 'slip', w: 60, h: 8, life: 420, delay: 10, offset: { x: 40, y: -4 }, maxPerOwner: 1,
    hit: hit(1, 0, 0, 80, { fixedKb: 10, status: { kind: 'slip', ticks: 28 }, rehit: 60 }),
  }),
  botHints: { nspec: 'mid', sspec: 'mid', dspec: 'mid' },
  botUse: { nspec: 'zone', sspec: 'approach', dspec: 'zone' },
});
