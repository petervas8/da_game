/** Baba Yeti — slow heavy hitman: slowing snowball, armoured roll, ice pillar, freezing breath. */
import { buildKit, cone, dash, hit, proj, rec } from './templates';

export const yeti = buildKit({
  id: 'yeti',
  name: 'Baba Yeti',
  weightClass: 'H',
  speed: 2,
  normals: { power: 1.0, reach: 4, lag: 1.2 },
  heavy: {
    name: 'Pencil Pusher', startup: 11, active: 5, recovery: 24,
    box: { x: 10, y: -50, w: 84, h: 20 }, damage: 18, kbBase: 40, kbGrowth: 99, angle: 35,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'yeti_pencil' },
  },
  nspec: proj({
    name: 'Snowball Contract', startup: 14, recovery: 16, cooldown: 110, cue: 'yeti_snowball', sfx: 'shoot',
    sprite: 'arena_proj_snowball', w: 28, h: 28, speed: 4.2, life: 80, maxPerOwner: 1,
    hit: hit(8, 24, 50, 35, { status: { kind: 'slow', ticks: 90 } }),
  }),
  // A rolling snowball with armour: many small hits instead of one big one.
  sspec: dash({
    name: 'Avalanche', startup: 12, recovery: 20, ticks: 26, speed: 5.5, armor: 10, cooldown: 150, cue: 'yeti_avalanche',
    tags: ['dash', 'armor'], box: { x: -6, y: -50, w: 52, h: 48 }, hit: hit(4, 12, 20, 55, { rehit: 10 }),
  }),
  uspec: rec({
    name: 'Ice Pillar', style: 'pillar', startup: 6, recovery: 18, ticks: 14, vel: { x: 1, y: -13 }, cue: 'yeti_pillar',
    pillar: { sprite: 'arena_trap_icepillar', w: 36, h: 80, life: 150, hit: hit(5, 24, 40, 85) },
  }),
  dspec: cone({
    name: 'Cold Stare', startup: 14, recovery: 20, cooldown: 220, cue: 'yeti_cold_stare',
    ticks: 24, box: { x: 8, y: -50, w: 90, h: 34 }, damage: 1, rehit: 30, push: 4,
    status: { kind: 'freeze', ticks: 30 },
  }),
  botHints: { nspec: 'far', sspec: 'mid', dspec: 'near' },
  botUse: { nspec: 'zone', sspec: 'approach', dspec: 'punish' },
});
