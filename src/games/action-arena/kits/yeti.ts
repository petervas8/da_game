/**
 * Baba Yeti (v2) — slow heavy hitman. R1 throws a giant pencil (few shots, big poke). Heavy armour on
 * his wind-ups. Specials: slowing snowball, freezing stare, armoured avalanche roll.
 */
import { cone, dash, hit, proj, rec } from './templates';
import { buildKitV2, superRush } from './v2';

export const yeti = buildKitV2({
  id: 'yeti',
  name: 'Baba Yeti',
  weightClass: 'H',
  speed: 2,
  normals: { power: 1.0, reach: 4, lag: 1.2, names: { hp: 'Fur Cross', hk: 'Snow Boot', cr_hp: 'Sharpener' } },
  signature: {
    name: 'Pencil Pusher', startup: 11, active: 5, recovery: 24,
    box: { x: 10, y: -50, w: 84, h: 20 }, damage: 18, kbBase: 40, kbGrowth: 99, angle: 35,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'yeti_pencil' },
  },
  strings: [
    { name: 'Paperwork', buttons: ['lp', 'hp'] },
    { name: 'Hand Shake', buttons: ['lp', 'lp', 'hp'] },
    { name: 'Hit List', buttons: ['lk', 'lp', 'hk'], ender: {
      name: 'Puppy Walk Stomp', startup: 10, active: 4, recovery: 20, box: { x: 4, y: -20, w: 50, h: 20 },
      hit: hit(8, 24, 20, 12, { level: 'low', knockdown: true }), pose: ['crouch_0', 'low_0'],
    } },
  ],
  specials: [
    {
      // back, forward + punch: a heavy snowball that slows
      built: proj({
        name: 'Snowball Contract', startup: 14, recovery: 16, cooldown: 110, cue: 'yeti_snowball', sfx: 'shoot',
        sprite: 'arena_proj_snowball', w: 28, h: 28, speed: 4.2, life: 80, maxPerOwner: 1,
        hit: hit(6, 22, 44, 35, { status: { kind: 'slow', ticks: 70 } }),
      }),
      motion: 'bf', button: 'p', easy: 'f', botUse: 'zone',
    },
    {
      // down, back + punch: freezing breath, short and slow
      built: cone({
        name: 'Cold Stare', startup: 14, recovery: 20, cooldown: 220, cue: 'yeti_cold_stare',
        ticks: 24, box: { x: 8, y: -50, w: 90, h: 34 }, damage: 1, rehit: 30, push: 4,
        status: { kind: 'freeze', ticks: 30 },
      }),
      motion: 'db', button: 'p', easy: 'b', botUse: 'punish',
    },
    {
      // down, forward + kick: a rolling snowball with armour, many small hits
      built: dash({
        name: 'Avalanche', startup: 12, recovery: 20, ticks: 26, speed: 5.5, armor: 8, cooldown: 170, cue: 'yeti_avalanche',
        tags: ['dash', 'armor'], box: { x: -6, y: -50, w: 52, h: 48 }, hit: hit(4, 12, 20, 55, { rehit: 10 }),
      }),
      motion: 'df', button: 'k', easy: 'd', botUse: 'approach',
    },
  ],
  recovery: rec({
    name: 'Ice Pillar', style: 'pillar', startup: 6, recovery: 18, ticks: 14, vel: { x: 1, y: -13 }, cue: 'yeti_pillar',
    pillar: { sprite: 'arena_trap_icepillar', w: 36, h: 80, life: 150, hit: hit(5, 24, 40, 85) },
  }),
  weapon: {
    // The giant pencil: a long thin spear. Slow, only five throws, but it reaches far.
    built: proj({
      name: 'Giant Pencil', startup: 10, recovery: 14, cooldown: 24, cue: 'yeti_pencil_throw', sfx: 'whoosh',
      sprite: 'arena_proj_pencil', w: 34, h: 6, speed: 7.5, life: 46, maxPerOwner: 2,
      hit: hit(6, 22, 36, 25, { hitstop: 4 }),
    }),
    ammo: 3, refill: 100, botUse: 'zone',
  },
  ability: { type: 'heavyArmor', name: 'Thick Fur', value: 8 },
  super: superRush({
    name: 'Contract Fulfilled', cue: 'yeti_super', speed: 5.5, ticks: 26,
    hits: hit(5, 8, 6, 30, { rehit: 6, hitstop: 3, chip: 1 }),
    last: { hit: hit(16, 45, 62, 60, { hitstop: 10, chip: 3 }), box: { x: -4, y: -80, w: 64, h: 80 } },
  }),
  finisher: {
    name: 'Snowman Contract', motion: 'df', button: 'hk', caption: 'arena.gag.yeti',
    steps: [
      { ticks: 26, winner: 'throw_0', loser: 'hurt_0', sfx: 'whoosh' },
      { ticks: 30, winner: 'throw_0', loser: 'hurt_0', prop: 'arena_prop_snowball_big', propAt: 'above', sfx: 'whoosh' },
      { ticks: 34, winner: 'action_0', loser: 'hidden', prop: 'arena_prop_snowball_big', propAt: 'loser', fx: 'dust', sfx: 'break', shake: true },
      { ticks: 50, winner: 'victory_1', loser: 'hidden', fx: 'sparkle', sfx: 'cheer' },
    ],
  },
  throwName: 'Fur Toss',
});
