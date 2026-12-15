/**
 * Mad Maxine (v2) — medium, fast rushdown brawler. Everything is close and loud: a returning hubcap, a
 * monowheel that multi-hits, a fuel puddle that catches fire. R1 is a scrap shotgun (three short-range
 * pellets: great up close, nothing at range). Big clip. Super: a convoy run. Finisher: a very large tyre.
 */
import { boom, dash, hit, proj, rec, trap } from './templates';
import { buildKitV2, superRush } from './v2';

export const maxine = buildKitV2({
  id: 'maxine',
  name: 'Mad Maxine',
  weightClass: 'M',
  speed: 4,
  normals: {
    power: 1.15, reach: 7, lag: 1,
    names: { lp: 'Wrench Jab', hp: 'Spiked Shoulder', lk: 'Exhaust Kick', hk: 'Nitro Kick', cr_hp: 'Hood Ornament', cr_hk: 'Tyre Trip' },
  },
  signature: {
    name: 'Tyre Iron Tornado', startup: 10, active: 8, recovery: 22,
    box: { x: -40, y: -62, w: 84, h: 58 }, damage: 16, kbBase: 36, kbGrowth: 97, angle: 40,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'maxine_tornado' },
  },
  strings: [
    { name: 'Gearhead', buttons: ['lp', 'lp', 'hp'] },
    { name: 'Burnout', buttons: ['lk', 'lp', 'hk'], ender: {
      name: 'Exhaust Blast', startup: 8, active: 5, recovery: 17, box: { x: 4, y: -44, w: 62, h: 34 },
      hit: hit(8, 30, 52, 40, { hitstop: 5, status: { kind: 'burn', ticks: 30 } }), pose: ['kick_0', 'kick_1'], cue: { cue: 'maxine_tornado' },
    } },
    { name: 'Hard Shoulder', buttons: ['lk', 'hk'] },
  ],
  specials: [
    {
      // down, forward + punch: hubcap thrown out and back, hits both ways
      built: boom({
        name: 'Hubcap', startup: 9, recovery: 12, cooldown: 40, cue: 'maxine_hubcap', sfx: 'whoosh',
        sprite: 'arena_proj_hubcap', w: 20, h: 20, speed: 8, outTicks: 22, returnSpeed: 9, life: 120,
        hit: hit(6, 22, 40, 35),
      }),
      motion: 'bf', button: 'p', easy: 'f', botUse: 'close',
    },
    {
      // down, back + punch: a fuel puddle that ignites after a short delay
      built: trap({
        name: 'Fuel Dump', startup: 11, recovery: 15, cooldown: 240, cue: 'maxine_fuel',
        sprite: 'arena_trap_fuel', effect: 'burn', w: 70, h: 10, life: 300, delay: 40, offset: { x: 44, y: -5 }, maxPerOwner: 1,
        hit: hit(2, 10, 10, 80, { fixedKb: 6, rehit: 16, status: { kind: 'burn', ticks: 60 } }),
      }),
      motion: 'db', button: 'p', easy: 'b', botUse: 'zone',
    },
    {
      // back, forward + kick: monowheel, multi-hit with a kick at the end
      built: dash({
        name: 'Road Rage', startup: 9, recovery: 16, ticks: 30, speed: 6.5, cooldown: 100, cue: 'maxine_road_rage',
        box: { x: -4, y: -40, w: 46, h: 40 }, hit: hit(3, 10, 10, 40, { hitstop: 1, rehit: 8 }),
        finisher: { ticks: 5, vel: { x: 2, y: -2 }, box: { x: 2, y: -46, w: 44, h: 40 }, hit: hit(7, 34, 62, 38) },
      }),
      motion: 'df', button: 'k', easy: 'd', botUse: 'approach',
    },
  ],
  recovery: rec({
    name: 'Nitro Boost', style: 'burst', startup: 5, recovery: 18, ticks: 16, vel: { x: 5.5, y: -12 }, cue: 'maxine_nitro',
    hit: hit(6, 26, 45, 70), box: { x: -20, y: -50, w: 50, h: 50 },
  }),
  weapon: {
    // Scrap Shotgun: three fast pellets that die after a short flight. Brutal point blank, useless far away.
    built: proj({
      name: 'Scrap Shotgun', startup: 7, recovery: 14, cooldown: 28, cue: 'maxine_shotgun', sfx: 'shoot',
      sprite: 'arena_proj_scrap', w: 10, h: 8, speed: 9, life: 16, shots: 3, interval: 1, maxPerOwner: 4,
      offset: { x: 30, y: -40 }, hit: hit(3, 14, 18, 25, { hitstop: 2 }),
    }),
    ammo: 5, refill: 65, botUse: 'close',
  },
  ability: { type: 'extraAmmo', name: 'Spare Parts', value: 1.4 },
  super: superRush({
    name: 'Fury Convoy', cue: 'maxine_super', speed: 10, ticks: 20,
    hits: hit(5, 8, 6, 20, { rehit: 5, hitstop: 3, chip: 1 }),
    last: { hit: hit(16, 46, 66, 50, { hitstop: 10, chip: 3 }), box: { x: -2, y: -72, w: 60, h: 72 } },
  }),
  finisher: {
    name: 'Free Tyre Change', motion: 'bf', button: 'hk', caption: 'arena.gag.maxine',
    steps: [
      { ticks: 24, winner: 'throw_0', loser: 'hurt_0', sfx: 'whoosh' },
      { ticks: 28, winner: 'special_1', loser: 'hurt_0', prop: 'arena_prop_tyre', propAt: 'above', sfx: 'whoosh' },
      { ticks: 30, winner: 'action_0', loser: 'hidden', prop: 'arena_prop_tyre', propAt: 'loser', fx: 'dust', sfx: 'bounce', shake: true },
      { ticks: 50, winner: 'victory_1', loser: 'hidden', prop: 'arena_prop_tyre', propAt: 'loser', fx: 'smoke', sfx: 'cheer' },
    ],
  },
  throwName: 'Wrench Toss',
});
