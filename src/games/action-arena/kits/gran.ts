/** Gran Hellsing — light-ish monster hunter: needle bolts, rocking chair, bat lift, stinky garlic. */
import { arc, buildKit, dash, hit, proj, rec } from './templates';

export const gran = buildKit({
  id: 'gran',
  name: 'Gran Hellsing',
  weightClass: 'L',
  speed: 3,
  normals: { power: 1.05, reach: 4, lag: 1 },
  heavy: {
    name: 'Handbag of Holding', startup: 10, active: 5, recovery: 22,
    box: { x: 6, y: -58, w: 60, h: 56 }, damage: 17, kbBase: 39, kbGrowth: 98, angle: 42,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'gran_handbag' },
  },
  nspec: proj({
    name: 'Knitting Needles', startup: 11, recovery: 14, cooldown: 60, cue: 'gran_needles', sfx: 'shoot',
    sprite: 'arena_proj_needle', w: 16, h: 5, speed: 9, life: 50, shots: 2, interval: 10, maxPerOwner: 3,
    hit: hit(6, 18, 32, 20),
  }),
  sspec: dash({
    name: 'Rocking Chair', startup: 9, recovery: 16, ticks: 28, speed: 5.6, cooldown: 100, cue: 'gran_rocking_chair',
    box: { x: -6, y: -40, w: 46, h: 40 }, hit: hit(11, 36, 64, 38),
  }),
  uspec: rec({
    name: 'Bat Lift', style: 'thrust', startup: 6, recovery: 16, ticks: 44, speed: 3.2, accel: 0.25, cue: 'gran_bats',
    hit: hit(2, 10, 10, 85), box: { x: -20, y: -66, w: 40, h: 50 },
  }),
  // Lobbed jar: bursts, then leaves a stinky cloud that slows.
  dspec: arc({
    name: 'Garlic Bomb', startup: 12, recovery: 16, cooldown: 220, cue: 'gran_garlic', tags: ['arc', 'trap'],
    sprite: 'arena_proj_garlic', w: 16, h: 16, vel: { x: 5, y: -6 }, gravity: 0.4, fuse: 80,
    blast: { sprite: 'arena_fx_garlic_pop', w: 44, h: 40, hit: hit(4, 16, 25, 60) },
    linger: {
      kind: 'trap', sprite: 'arena_trap_stink', w: 76, h: 60, offset: { x: 0, y: 0 }, life: 200, delay: 0, gravity: 0,
      ground: 'pass', reflectable: false, maxPerOwner: 2, trap: { effect: 'cloud' },
      hit: hit(1, 0, 0, 85, { fixedKb: 3, rehit: 16, status: { kind: 'slow', ticks: 90 } }),
    },
  }),
  botHints: { nspec: 'far', sspec: 'mid', dspec: 'mid' },
  botUse: { nspec: 'zone', sspec: 'approach', dspec: 'zone' },
});
