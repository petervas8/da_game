/**
 * Agent Double-Oh-No (v2) — medium gadget spy whose gadgets half-work. Exploding pen lob, ejector seat
 * dash, oil slick. R1 is a dart-firing umbrella: slow, careful shots that gum up a runner. The umbrella
 * also lets him glide. Super: every gadget at once. Finisher: a revoked licence (and a very large stamp).
 */
import { arc, dash, hit, proj, rec, trap } from './templates';
import { buildKitV2, superBarrage } from './v2';

export const ohno = buildKitV2({
  id: 'ohno',
  name: 'Agent Double-Oh-No',
  weightClass: 'M',
  speed: 3,
  normals: {
    power: 1.1, reach: 6, lag: 1,
    names: { lp: 'Cufflink Jab', hp: 'Martini Cross', lk: 'Loafer Tap', hk: 'Tuxedo Kick', cr_hp: 'Brolly Uppercut', cr_hk: 'Shaken Sweep' },
  },
  signature: {
    name: 'Shaken AND Stirred', startup: 9, active: 7, recovery: 20,
    box: { x: -34, y: -66, w: 80, h: 60 }, damage: 17, kbBase: 38, kbGrowth: 98, angle: 50,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'ohno_umbrella_spin' },
  },
  strings: [
    { name: 'Smooth Operator', buttons: ['lp', 'lp', 'hp'] },
    { name: 'Spilled Drink', buttons: ['lp', 'hp'], ender: {
      name: 'Cocktail Splash', startup: 9, active: 5, recovery: 18, box: { x: 6, y: -64, w: 58, h: 40 },
      hit: hit(8, 28, 50, 45, { hitstop: 5, status: { kind: 'slow', ticks: 40 } }), pose: ['special_0', 'attack_1'],
      cue: { cue: 'ohno_umbrella_spin' },
    } },
    { name: 'Tuxedo Twirl', buttons: ['lk', 'lk', 'hk'] },
  ],
  specials: [
    {
      // back, forward + punch: lobbed pen, beeps then pops
      built: arc({
        name: 'Exploding Pen', startup: 10, recovery: 14, cooldown: 80, cue: 'ohno_pen',
        sprite: 'arena_proj_pen', w: 14, h: 14, vel: { x: 5.5, y: -5 }, gravity: 0.4, fuse: 70,
        blast: { sprite: 'arena_fx_pen_blast', w: 52, h: 48, hit: hit(12, 40, 70, 50) },
      }),
      motion: 'bf', button: 'p', easy: 'f', botUse: 'zone',
    },
    {
      // down, back + punch: oil slick on the floor, foes slip
      built: trap({
        name: 'Oil Slick', startup: 10, recovery: 14, cooldown: 200, cue: 'ohno_oil',
        sprite: 'arena_trap_oil', effect: 'slip', w: 60, h: 8, life: 420, delay: 10, offset: { x: 40, y: -4 }, maxPerOwner: 1,
        hit: hit(1, 0, 0, 80, { fixedKb: 10, status: { kind: 'slip', ticks: 28 }, rehit: 60 }),
      }),
      motion: 'db', button: 'p', easy: 'b', botUse: 'defend',
    },
    {
      // down, forward + kick: sits in the ejector seat and is fired at the foe
      built: dash({
        name: 'Ejector Seat', startup: 9, recovery: 16, ticks: 18, speed: 8, vy: -1.5, cooldown: 100, cue: 'ohno_ejector',
        box: { x: -4, y: -44, w: 46, h: 44 }, hit: hit(12, 40, 70, 38),
      }),
      motion: 'df', button: 'k', easy: 'd', botUse: 'approach',
    },
  ],
  recovery: rec({
    name: 'Umbrella Copter', style: 'glide', startup: 5, recovery: 12, leap: { x: 1, y: -9.5 }, leapTicks: 12,
    glideTicks: 80, steer: 3.2, fall: 1.0, cue: 'ohno_copter',
  }),
  weapon: {
    // Dart Umbrella: one fast, accurate dart that slows. Few darts, so each one is aimed.
    built: proj({
      name: 'Dart Umbrella', startup: 7, recovery: 10, cooldown: 24, cue: 'ohno_dart', sfx: 'shoot',
      sprite: 'arena_proj_dart', w: 14, h: 5, speed: 10, life: 60, maxPerOwner: 3, offset: { x: 28, y: -46 },
      hit: hit(5, 16, 16, 20, { hitstop: 3, status: { kind: 'slow', ticks: 36 } }),
    }),
    ammo: 6, refill: 55, botUse: 'zone',
  },
  ability: { type: 'glide', name: 'Mary Poppins Clause', value: 2.2 },
  super: superBarrage({
    name: 'Gadget Overload', cue: 'ohno_super', sprite: 'arena_proj_pen', w: 14, h: 14, speed: 9, shots: 6, interval: 5,
    hit: hit(7, 20, 24, 40, { hitstop: 3 }),
  }),
  finisher: {
    name: 'Licence Revoked', motion: 'df', button: 'hp', caption: 'arena.gag.ohno',
    steps: [
      { ticks: 24, winner: 'throw_0', loser: 'hurt_0', sfx: 'whoosh' },
      { ticks: 28, winner: 'special_1', loser: 'hurt_0', prop: 'arena_prop_stamp', propAt: 'above', sfx: 'whoosh' },
      { ticks: 30, winner: 'action_0', loser: 'ko_0', prop: 'arena_prop_stamp', propAt: 'loser', fx: 'dust', sfx: 'hit_heavy', shake: true },
      { ticks: 50, winner: 'victory_1', loser: 'ko_0', fx: 'confetti', sfx: 'cheer' },
    ],
  },
  throwName: 'Cocktail Toss',
});
