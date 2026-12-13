/** Montana Bones — light skeleton: whip reach, rolling boulder, grapple, a bone pile that rebuilds into an uppercut. */
import { buildKit, counter, hit, proj, rec, trap } from './templates';

export const bones = buildKit({
  id: 'bones',
  name: 'Montana Bones',
  weightClass: 'L',
  speed: 4,
  normals: { power: 1.07, reach: 8, lag: 0.95 },
  heavy: {
    name: 'Bone to Pick', startup: 8, active: 5, recovery: 21,
    box: { x: 6, y: -70, w: 60, h: 66 }, damage: 16, kbBase: 38, kbGrowth: 97, angle: 50,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'bones_femur' },
  },
  // A very short-lived, fast "projectile" is the whip: long reach, one clean hit at the tip.
  nspec: proj({
    name: 'Whip Crack', startup: 9, recovery: 12, cooldown: 50, cue: 'bones_whip', sfx: 'whoosh',
    sprite: 'arena_proj_whip', w: 28, h: 10, speed: 9.5, life: 9, maxPerOwner: 1, offset: { x: 30, y: -42 },
    hit: hit(7, 26, 46, 30, { hitstop: 5 }),
  }),
  // The boulder is a rolling entity. It bursts into rubble on the first foe.
  sspec: trap({
    name: 'Boulder Dash', startup: 14, recovery: 16, cooldown: 160, cue: 'bones_boulder', tags: ['proj'],
    sprite: 'arena_proj_boulder', effect: 'roller', w: 30, h: 30, life: 130, delay: 4, once: true,
    vel: { x: 4.8, y: 0 }, offset: { x: 28, y: -16 }, hit: hit(8, 28, 50, 40),
    explode: { sprite: 'arena_fx_rubble', w: 52, h: 44, hit: hit(4, 20, 30, 60) },
  }),
  uspec: rec({
    name: 'Grapple Whip', style: 'tether', startup: 5, recovery: 16, ticks: 22, range: 200, speed: 11,
    fallback: { x: 2, y: -12 }, cue: 'bones_grapple',
  }),
  dspec: counter({
    name: 'Fall Apart', startup: 3, window: 14, whiff: 26, teleport: 'none', cooldown: 170, cue: 'bones_fall_apart',
    retaliation: { name: 'Rebuild', startup: 4, box: { x: -4, y: -84, w: 46, h: 84 }, hit: hit(11, 36, 75, 80), recovery: 15, vel: { y: -3 } },
  }),
  botHints: { nspec: 'mid', sspec: 'far', dspec: 'react' },
  botUse: { nspec: 'approach', sspec: 'zone', dspec: 'defend' },
});
