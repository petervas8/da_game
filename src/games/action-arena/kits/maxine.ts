/** Mad Maxine — medium brawler: hubcap, monowheel, nitro rocket leg, burning fuel. */
import { boom, buildKit, dash, hit, rec, trap } from './templates';

export const maxine = buildKit({
  id: 'maxine',
  name: 'Mad Maxine',
  weightClass: 'M',
  speed: 4,
  normals: { power: 1.15, reach: 7, lag: 1 },
  heavy: {
    name: 'Tyre Iron Tornado', startup: 10, active: 8, recovery: 22,
    box: { x: -40, y: -62, w: 84, h: 58 }, damage: 16, kbBase: 36, kbGrowth: 97, angle: 40,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'maxine_tornado' },
  },
  nspec: boom({
    name: 'Hubcap', startup: 9, recovery: 12, cooldown: 40, cue: 'maxine_hubcap', sfx: 'whoosh',
    sprite: 'arena_proj_hubcap', w: 20, h: 20, speed: 8, outTicks: 22, returnSpeed: 9, life: 120,
    hit: hit(6, 22, 40, 35),
  }),
  sspec: dash({
    name: 'Road Rage', startup: 9, recovery: 16, ticks: 30, speed: 6.5, cooldown: 100, cue: 'maxine_road_rage',
    box: { x: -4, y: -40, w: 46, h: 40 }, hit: hit(3, 10, 10, 40, { hitstop: 1, rehit: 8 }),
    finisher: { ticks: 5, vel: { x: 2, y: -2 }, box: { x: 2, y: -46, w: 44, h: 40 }, hit: hit(7, 34, 62, 38) },
  }),
  uspec: rec({
    name: 'Nitro Boost', style: 'burst', startup: 5, recovery: 18, ticks: 16, vel: { x: 5.5, y: -12 }, cue: 'maxine_nitro',
    hit: hit(6, 26, 45, 70), box: { x: -20, y: -50, w: 50, h: 50 },
  }),
  // A puddle that ignites after a short delay and burns anyone standing in it.
  dspec: trap({
    name: 'Fuel Dump', startup: 11, recovery: 15, cooldown: 240, cue: 'maxine_fuel',
    sprite: 'arena_trap_fuel', effect: 'burn', w: 70, h: 10, life: 300, delay: 40, offset: { x: 44, y: -5 }, maxPerOwner: 1,
    hit: hit(2, 10, 10, 80, { fixedKb: 6, rehit: 16, status: { kind: 'burn', ticks: 60 } }),
  }),
  botHints: { nspec: 'mid', sspec: 'mid', dspec: 'mid' },
  botUse: { nspec: 'zone', sspec: 'approach', dspec: 'zone' },
});
