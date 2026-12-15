/**
 * Runaway Bride (v2) — fast medium rushdown fighter. Thorn volleys from her bouquet belt keep foes
 * honest, then a flying kick, a lobbed bouquet and a frosting-splash cake slam. Wall-jump (she has
 * escaped plenty of aisles). Super: a candelabra rush. Finisher: a very large wedding cake.
 */
import { arc, dash, hit, proj, rec, slam } from './templates';
import { buildKitV2, superRush } from './v2';

export const bride = buildKitV2({
  id: 'bride',
  name: 'Runaway Bride',
  weightClass: 'M',
  speed: 4,
  normals: {
    power: 1.2, reach: 6, lag: 0.92,
    names: { lp: 'Bouquet Jab', hp: 'Maid of Honour Cross', lk: 'Heel Flick', hk: 'Stiletto Kick', cr_hp: 'Veil Uppercut' },
  },
  signature: {
    name: 'Something Borrowed', startup: 8, active: 6, recovery: 19,
    box: { x: -6, y: -74, w: 64, h: 66 }, damage: 17, kbBase: 39, kbGrowth: 98, angle: 42,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'bride_candelabra' },
  },
  strings: [
    { name: 'Bridesmaid Brawl', buttons: ['lp', 'lp', 'hp'] },
    { name: 'Something Blue', buttons: ['lp', 'lk', 'hk'], ender: {
      name: 'Garter Spin', startup: 8, active: 6, recovery: 16, box: { x: -22, y: -50, w: 66, h: 34 },
      hit: hit(7, 28, 50, 45, { rehit: 5 }), pose: ['kick_0', 'kick_1'], cue: { cue: 'bride_candelabra' },
    } },
    { name: 'Here Comes the Boot', buttons: ['lk', 'lk', 'hk'] },
  ],
  specials: [
    {
      // back, forward + punch: lobbed bouquet that bursts into a patch of thorns
      built: arc({
        name: 'Bouquet Toss', startup: 10, recovery: 14, cooldown: 80, cue: 'bride_bouquet',
        sprite: 'arena_proj_bouquet', w: 18, h: 18, vel: { x: 5, y: -7 }, gravity: 0.35, fuse: 90,
        blast: { sprite: 'arena_fx_thorns', w: 56, h: 48, life: 20, hit: hit(4, 16, 25, 60, { rehit: 8 }) },
      }),
      motion: 'bf', button: 'p', easy: 'f', botUse: 'zone',
    },
    {
      // down, back + punch: slams a wedding cake; a frosting wave slows whoever it catches
      built: slam({
        name: 'Cake Cutter', startup: 15, recovery: 22, cooldown: 180, cue: 'bride_cake',
        impact: hit(12, 38, 74, 60, { dir: 'position' }), impactBox: { x: -10, y: -34, w: 60, h: 36 },
        wave: { sprite: 'arena_wave_cake', w: 30, h: 18, speed: 5, life: 45, hit: hit(8, 28, 44, 50, { status: { kind: 'slow', ticks: 90 } }) },
      }),
      motion: 'db', button: 'p', easy: 'b', botUse: 'punish',
    },
    {
      // down, forward + kick: sprint into a flying kick
      built: dash({
        name: 'Cold Feet', startup: 8, recovery: 16, ticks: 12, speed: 7, cooldown: 55, cue: 'bride_cold_feet',
        finisher: { ticks: 10, vel: { x: 8.5, y: -3 }, box: { x: 2, y: -50, w: 42, h: 36 }, hit: hit(12, 42, 78, 35) },
      }),
      motion: 'df', button: 'k', easy: 'd', botUse: 'approach',
    },
  ],
  recovery: rec({
    name: 'Veil Glide', style: 'glide', startup: 4, recovery: 12, leap: { x: 1.5, y: -12.5 }, leapTicks: 14,
    glideTicks: 90, steer: 3.6, fall: 1.6, hit: hit(5, 25, 40, 80), box: { x: -18, y: -64, w: 36, h: 60 }, cue: 'bride_glide',
  }),
  weapon: {
    // Thorn Spray: quick, short-range volleys from the bouquet belt. Fire it as she closes in.
    built: proj({
      name: 'Thorn Spray', startup: 6, recovery: 9, cooldown: 18, cue: 'bride_thorns', sfx: 'shoot',
      sprite: 'arena_proj_petal', w: 14, h: 8, speed: 8, life: 30, shots: 2, interval: 3, maxPerOwner: 4,
      offset: { x: 26, y: -40 }, hit: hit(3, 12, 10, 20, { hitstop: 2 }),
    }),
    ammo: 8, refill: 42, botUse: 'zone',
  },
  ability: { type: 'wallJump', name: 'Cling to the Aisle' },
  super: superRush({
    name: 'Reception Rush', cue: 'bride_super', speed: 9, ticks: 20,
    hits: hit(4, 6, 4, 20, { rehit: 6, hitstop: 3, chip: 1 }),
    last: { hit: hit(16, 46, 62, 60, { hitstop: 10, chip: 3 }), box: { x: -4, y: -80, w: 62, h: 80 } },
  }),
  finisher: {
    name: 'Seven-Tier Surprise', motion: 'df', button: 'hk', caption: 'arena.gag.bride',
    steps: [
      { ticks: 24, winner: 'throw_0', loser: 'hurt_0', sfx: 'whoosh' },
      { ticks: 28, winner: 'special_1', loser: 'hurt_0', prop: 'arena_prop_cake', propAt: 'above', sfx: 'whoosh' },
      { ticks: 30, winner: 'action_0', loser: 'hidden', prop: 'arena_prop_cake', propAt: 'loser', fx: 'dust', sfx: 'bounce', shake: true },
      { ticks: 50, winner: 'victory_1', loser: 'hidden', prop: 'arena_prop_cake', propAt: 'loser', fx: 'confetti', sfx: 'cheer' },
    ],
  },
  throwName: 'Bouquet Catch',
});
