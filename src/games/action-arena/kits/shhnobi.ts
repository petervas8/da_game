/**
 * Shhnobi (v2) — very fast, light librarian ninja. R1 throws bookmarks. Wall jump. Specials: blink behind
 * the foe, a quiet shockwave, and a book shield that sends shots back. Tuned lighter than the old kit:
 * it won too much against the reference set.
 */
import { hit, proj, rec, reflect, slam, tele } from './templates';
import { buildKitV2, superBarrage } from './v2';

export const shhnobi = buildKitV2({
  id: 'shhnobi',
  name: 'Shhnobi',
  weightClass: 'L',
  speed: 5,
  normals: { power: 1.03, reach: 3, lag: 0.9, names: { hp: 'Paperback Cross', hk: 'Slipper Kick', cr_hp: 'Dust Jacket Rise' } },
  signature: {
    name: 'Hardcover', startup: 9, active: 4, recovery: 20,
    box: { x: 6, y: -54, w: 52, h: 40 }, damage: 16, kbBase: 38, kbGrowth: 97, angle: 40,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'shhnobi_hardcover' },
  },
  strings: [
    { name: 'Quiet Please', buttons: ['lp', 'lp', 'hp'] },
    { name: 'Late Fees', buttons: ['lk', 'lk', 'hk'] },
    { name: 'Index Finger', buttons: ['lp', 'hk'], ender: {
      name: 'Shush Chop', startup: 8, active: 4, recovery: 18, box: { x: 6, y: -56, w: 44, h: 26 },
      hit: hit(7, 28, 46, 40), pose: ['kick_0', 'kick_1'], cue: { cue: 'shhnobi_hardcover' },
    } },
  ],
  specials: [
    {
      // back, forward + kick: vanish and cut from behind the nearest foe
      built: tele({
        name: 'Silent Step', startup: 7, recovery: 14, dist: 120, delay: 0, behindTarget: 260, cooldown: 130, cue: 'shhnobi_silent_step',
        sprite: 'arena_fx_silent_step',
        strike: { startup: 4, ticks: 3, box: { x: 4, y: -48, w: 40, h: 36 }, hit: hit(8, 34, 62, 35) },
      }),
      motion: 'bf', button: 'k', easy: 'f', botUse: 'approach',
    },
    {
      // down, back + punch: a quiet shockwave both ways; stun on the shove, silence on the wave
      built: slam({
        name: 'SHHH!', startup: 14, recovery: 20, cooldown: 200, cue: 'shhnobi_shhh', both: true,
        impact: hit(8, 22, 34, 60, { dir: 'position', status: { kind: 'stun', ticks: 18 } }), impactBox: { x: -34, y: -40, w: 68, h: 42 },
        wave: { sprite: 'arena_wave_shhh', w: 24, h: 18, speed: 6.5, life: 40, hit: hit(2, 10, 10, 60, { status: { kind: 'silence', ticks: 90 } }) },
      }),
      motion: 'db', button: 'p', easy: 'b', botUse: 'close',
    },
    {
      // down, forward + kick: hold a hardcover up; shots bounce back
      built: reflect({
        name: 'Dust Jacket', startup: 5, ticks: 22, recovery: 16, cooldown: 100, cue: 'shhnobi_jacket', speedMul: 1.2,
        box: { x: 4, y: -66, w: 42, h: 64 },
      }),
      motion: 'df', button: 'k', easy: 'd', botUse: 'defend',
    },
  ],
  recovery: rec({
    name: 'Paper Crane', style: 'thrust', startup: 5, recovery: 14, ticks: 40, speed: 4, accel: 0.35, cue: 'shhnobi_crane',
  }),
  weapon: {
    // Throwing bookmarks: two quick flicks per press. Weak hits, fast fire.
    built: proj({
      name: 'Bookmarks', startup: 7, recovery: 10, cooldown: 24, cue: 'shhnobi_bookmarks', sfx: 'shoot',
      sprite: 'arena_proj_bookmark', w: 12, h: 8, speed: 9.5, life: 36, shots: 2, interval: 5, maxPerOwner: 3,
      hit: hit(4, 12, 14, 20, { hitstop: 2 }),
    }),
    ammo: 6, refill: 50, botUse: 'zone',
  },
  ability: { type: 'wallJump', name: 'Shelf Climber' },
  super: superBarrage({
    name: 'Overdue Avalanche', cue: 'shhnobi_super', sprite: 'arena_proj_bookstack', w: 20, h: 14, speed: 9, shots: 6, interval: 4,
    hit: hit(5, 18, 28, 25, { hitstop: 3 }),
  }),
  finisher: {
    name: 'Filed Away', motion: 'bf', button: 'hp', caption: 'arena.gag.shhnobi',
    steps: [
      { ticks: 26, winner: 'throw_0', loser: 'hurt_0', sfx: 'whoosh' },
      { ticks: 30, winner: 'special_1', loser: 'hurt_0', prop: 'arena_prop_bookshelf', propAt: 'above', sfx: 'whoosh' },
      { ticks: 34, winner: 'action_0', loser: 'hidden', prop: 'arena_prop_bookshelf', propAt: 'loser', fx: 'dust', sfx: 'break', shake: true },
      { ticks: 50, winner: 'victory_1', loser: 'hidden', fx: 'sparkle', sfx: 'cheer' },
    ],
  },
  throwName: 'Return Slip',
});
