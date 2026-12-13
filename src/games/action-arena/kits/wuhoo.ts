/** Master Wu-Hoo — tiny, fast master: slow chi ball, a flurry of slaps, a hop kick, a beard that returns shots. */
import { buildKit, dash, hit, proj, rec, reflect } from './templates';

export const wuhoo = buildKit({
  id: 'wuhoo',
  name: 'Master Wu-Hoo',
  weightClass: 'L',
  speed: 4,
  normals: { power: 1.05, reach: 2, lag: 0.9 },
  heavy: {
    name: 'One-Inch Ouch', startup: 8, active: 4, recovery: 20,
    box: { x: 4, y: -48, w: 30, h: 26 }, damage: 16, kbBase: 40, kbGrowth: 100, angle: 30,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'wuhoo_ouch' },
  },
  // Slow, big, easy to dodge, but it stays on screen and zones.
  nspec: proj({
    name: 'Chi-Yah!', startup: 14, recovery: 14, cooldown: 80, cue: 'wuhoo_chi', sfx: 'shoot',
    sprite: 'arena_proj_chi', w: 24, h: 24, speed: 3.4, life: 110, maxPerOwner: 1,
    hit: hit(7, 22, 42, 30),
  }),
  sspec: dash({
    name: 'Hundred Slaps', startup: 7, recovery: 14, ticks: 24, speed: 3.4, cooldown: 100, cue: 'wuhoo_slaps',
    box: { x: 0, y: -44, w: 40, h: 32 }, hit: hit(2, 8, 5, 30, { hitstop: 1, rehit: 5 }),
    finisher: { ticks: 5, vel: { x: 2, y: -1 }, box: { x: 2, y: -46, w: 40, h: 34 }, hit: hit(5, 30, 62, 40) },
  }),
  uspec: rec({
    name: 'Crane Hop', style: 'burst', startup: 5, recovery: 18, ticks: 16, vel: { x: 2.5, y: -14 }, cue: 'wuhoo_crane',
    hit: hit(7, 28, 60, 85), box: { x: -16, y: -70, w: 36, h: 70 },
  }),
  dspec: reflect({
    name: 'Beard Whirl', startup: 5, recovery: 16, ticks: 28, cooldown: 100, cue: 'wuhoo_beard',
    box: { x: -34, y: -62, w: 68, h: 60 }, speedMul: 1.4, hit: hit(3, 18, 25, 60, { rehit: 8 }),
  }),
  botHints: { nspec: 'far', sspec: 'near', dspec: 'react' },
  botUse: { nspec: 'zone', sspec: 'approach', dspec: 'defend' },
});
