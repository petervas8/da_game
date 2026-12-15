/**
 * Gran Hellsing (v2) — light, sweet, sudden menace. R1 is the holy-water spritzer (a short fast spray).
 * Glides down like a drifting umbrella. Specials: knitting-needle bolts, rocking-chair ride, garlic bomb.
 */
import { arc, dash, hit, proj, rec } from './templates';
import { buildKitV2, superBarrage } from './v2';

export const gran = buildKitV2({
  id: 'gran',
  name: 'Gran Hellsing',
  weightClass: 'L',
  speed: 3,
  normals: { power: 1.05, reach: 4, lag: 1, names: { hp: 'Purse Swing', hk: 'Slipper Slap', cr_hp: 'Cane Hook', cr_hk: 'Shin Tap' } },
  signature: {
    name: 'Handbag of Holding', startup: 10, active: 5, recovery: 22,
    box: { x: 6, y: -58, w: 60, h: 56 }, damage: 17, kbBase: 39, kbGrowth: 98, angle: 42,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'gran_handbag' },
  },
  strings: [
    { name: 'Tea Time', buttons: ['lp', 'lp', 'hp'] },
    { name: 'Cane Combo', buttons: ['lk', 'hp'] },
    { name: 'Sensible Shoes', buttons: ['lk', 'lk', 'hk'], ender: {
      name: 'Bunion Stomp', startup: 9, active: 4, recovery: 18, box: { x: 4, y: -18, w: 44, h: 18 },
      hit: hit(7, 20, 10, 10, { level: 'low', knockdown: true }), pose: ['crouch_0', 'low_0'],
    } },
  ],
  specials: [
    {
      // back, forward + punch: two quick knitting-needle bolts
      built: proj({
        name: 'Knitting Needles', startup: 11, recovery: 14, cooldown: 70, cue: 'gran_needles', sfx: 'shoot',
        sprite: 'arena_proj_needle', w: 16, h: 5, speed: 9, life: 50, shots: 2, interval: 10, maxPerOwner: 3,
        hit: hit(6, 18, 32, 20),
      }),
      motion: 'bf', button: 'p', easy: 'f', botUse: 'zone',
    },
    {
      // down, back + punch: a lobbed jar that bursts into a slowing garlic cloud
      built: arc({
        name: 'Garlic Bomb', startup: 12, recovery: 16, cooldown: 220, cue: 'gran_garlic', tags: ['arc', 'trap'],
        sprite: 'arena_proj_garlic', w: 16, h: 16, vel: { x: 5, y: -6 }, gravity: 0.4, fuse: 80,
        blast: { sprite: 'arena_fx_garlic_pop', w: 44, h: 40, hit: hit(4, 16, 25, 60) },
        linger: {
          kind: 'trap', sprite: 'arena_trap_stink', w: 76, h: 60, offset: { x: 0, y: 0 }, life: 200, delay: 0, gravity: 0,
          ground: 'pass', reflectable: false, maxPerOwner: 2, trap: { effect: 'cloud' },
          hit: hit(1, 0, 0, 85, { fixedKb: 3, rehit: 16, status: { kind: 'slow', ticks: 90 } }),
        },
      }),
      motion: 'db', button: 'p', easy: 'b', botUse: 'zone',
    },
    {
      // down, forward + kick: rides her rocking chair straight through
      built: dash({
        name: 'Rocking Chair', startup: 9, recovery: 16, ticks: 28, speed: 5.6, cooldown: 100, cue: 'gran_rocking_chair',
        box: { x: -6, y: -40, w: 46, h: 40 }, hit: hit(11, 36, 64, 38),
      }),
      motion: 'df', button: 'k', easy: 'd', botUse: 'approach',
    },
  ],
  recovery: rec({
    name: 'Bat Lift', style: 'thrust', startup: 6, recovery: 16, ticks: 44, speed: 3.2, accel: 0.25, cue: 'gran_bats',
    hit: hit(2, 10, 10, 85), box: { x: -20, y: -66, w: 40, h: 50 },
  }),
  weapon: {
    // Holy-water spritzer: a short, fast, three-squirt spray. Tiny hits, great for chip and nudging.
    built: proj({
      name: 'Holy Water Spritzer', startup: 6, recovery: 10, cooldown: 14, cue: 'gran_spritzer', sfx: 'shoot',
      sprite: 'arena_proj_holywater', w: 10, h: 10, speed: 7, life: 26, shots: 3, interval: 3, maxPerOwner: 4,
      hit: hit(2, 8, 6, 25, { hitstop: 2 }),
    }),
    ammo: 7, refill: 50, botUse: 'close',
  },
  ability: { type: 'glide', name: 'Umbrella Drift', value: 2.0 },
  super: superBarrage({
    name: 'Sunday Blessing', cue: 'gran_super', sprite: 'arena_proj_holywater_big', w: 22, h: 22, speed: 8, shots: 6, interval: 5,
    hit: hit(6, 20, 30, 30, { hitstop: 3 }),
  }),
  finisher: {
    name: 'Back Before Dinner', motion: 'db', button: 'hp', caption: 'arena.gag.gran',
    steps: [
      { ticks: 26, winner: 'special_0', loser: 'hurt_0', sfx: 'whoosh' },
      { ticks: 30, winner: 'special_1', loser: 'hurt_0', prop: 'arena_prop_handbag_big', propAt: 'above', sfx: 'whoosh' },
      { ticks: 34, winner: 'action_0', loser: 'hidden', prop: 'arena_prop_handbag_big', propAt: 'loser', fx: 'dust', sfx: 'break', shake: true },
      { ticks: 50, winner: 'victory_0', loser: 'hidden', fx: 'confetti', sfx: 'cheer' },
    ],
  },
  throwName: 'Knit One',
});
