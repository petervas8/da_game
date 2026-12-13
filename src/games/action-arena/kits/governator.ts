/** Jungle Governator — heavy, slow tank: minigun stream, armoured charge, mud counter. */
import { buildKit, counter, dash, hit, proj, rec } from './templates';

export const governator = buildKit({
  id: 'governator',
  name: 'Jungle Governator',
  weightClass: 'H',
  speed: 2,
  normals: { power: 1.0, reach: 4, lag: 1.2 },
  heavy: {
    name: 'Veto Slam', startup: 11, active: 5, recovery: 24,
    box: { x: 0, y: -70, w: 58, h: 72 }, damage: 19, kbBase: 42, kbGrowth: 98, angle: 60,
    cue: { sfx: 'explosion', voice: 'attack', cue: 'gov_veto_slam' },
  },
  // Filibuster: a long spin-up, then a weak stream. Each bullet dies on shields.
  nspec: proj({
    name: 'Filibuster', startup: 18, recovery: 16, cooldown: 200, cue: 'gov_minigun', sfx: 'shoot',
    sprite: 'arena_proj_minigun', w: 10, h: 6, speed: 9, life: 45, shots: 6, interval: 4, maxPerOwner: 10,
    hit: hit(2, 6, 10, 10, { hitstop: 2, rehit: 0 }), offset: { x: 30, y: -38 },
  }),
  sspec: dash({
    name: 'Campaign Charge', startup: 13, recovery: 22, ticks: 20, speed: 6.5, armor: 10, cooldown: 180, cue: 'gov_charge',
    tags: ['dash', 'armor'], box: { x: 0, y: -54, w: 44, h: 50 }, hit: hit(9, 34, 58, 35),
  }),
  uspec: rec({
    name: 'Rope Ladder', style: 'tether', startup: 6, recovery: 20, ticks: 24, range: 170, speed: 9.5,
    fallback: { x: 1.5, y: -12.5 }, cue: 'gov_ladder',
  }),
  dspec: counter({
    name: 'Mud Camo', startup: 4, window: 18, whiff: 30, teleport: 'none', cooldown: 180, cue: 'gov_mud_camo',
    retaliation: { name: 'Pop-up Punch', startup: 5, box: { x: 0, y: -80, w: 50, h: 80 }, hit: hit(10, 38, 75, 75), recovery: 16, vel: { y: -4 } },
  }),
  botHints: { nspec: 'far', sspec: 'mid', dspec: 'react' },
  botUse: { nspec: 'zone', sspec: 'approach', dspec: 'defend' },
});
