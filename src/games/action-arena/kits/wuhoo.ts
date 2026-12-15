/**
 * Master Wu-Hoo (v2 pilot) — tiny, fast party master. Fortune cookies as his weapon, the slow chi
 * ball, a beard that returns shots, a flurry of slaps; triple jump; super: a thousand slaps;
 * finisher: a lesson in humility.
 */
import { dash, hit, proj, rec, reflect } from './templates';
import { buildKitV2, superRush } from './v2';

export const wuhoo = buildKitV2({
  id: 'wuhoo',
  name: 'Master Wu-Hoo',
  weightClass: 'L',
  speed: 4,
  normals: { power: 1.02, reach: 2, lag: 0.9, names: { lp: 'Finger Poke', hp: 'Palm Pop', lk: 'Sandal Flick', cr_hp: 'Rising Crane', cr_hk: 'Beard Sweep' } },
  signature: {
    name: 'One-Inch Ouch', startup: 8, active: 4, recovery: 20,
    box: { x: 4, y: -48, w: 30, h: 26 }, damage: 14, kbBase: 40, kbGrowth: 92, angle: 30,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'wuhoo_ouch' },
  },
  strings: [
    { name: 'Tea Ceremony', buttons: ['lp', 'lp', 'lk'] },
    { name: 'Party Hat Trick', buttons: ['lk', 'hp', 'hk'], ender: {
      name: 'Spinning Beard', startup: 7, active: 6, recovery: 14, box: { x: -20, y: -56, w: 60, h: 40 },
      hit: hit(7, 30, 52, 50, { rehit: 6 }), pose: ['special_0', 'special_1'], cue: { cue: 'wuhoo_beard' },
    } },
    { name: 'Hundred-Year Kick', buttons: ['hk', 'hk'], ender: {
      name: 'Grand Finale Kick', startup: 9, active: 4, recovery: 18, box: { x: 4, y: -62, w: 44, h: 36 },
      hit: hit(8, 34, 60, 45), pose: ['kick_0', 'kick_1'],
    } },
  ],
  specials: [
    {
      // back, forward + punch: the slow, big chi ball
      built: proj({
        name: 'Chi-Yah!', startup: 14, recovery: 14, cooldown: 80, cue: 'wuhoo_chi', sfx: 'shoot',
        sprite: 'arena_proj_chi', w: 24, h: 24, speed: 3.6, life: 110, maxPerOwner: 1, hit: hit(8, 22, 42, 30),
      }),
      motion: 'bf', button: 'p', easy: 'f', botUse: 'zone',
    },
    {
      // down, back + kick: beard whirl, sends shots back
      built: reflect({
        name: 'Beard Whirl', startup: 5, recovery: 16, ticks: 28, cooldown: 100, cue: 'wuhoo_beard',
        box: { x: -34, y: -62, w: 68, h: 60 }, speedMul: 1.4, hit: hit(3, 18, 25, 60, { rehit: 8 }),
      }),
      motion: 'db', button: 'k', easy: 'b', botUse: 'defend',
    },
    {
      // down, forward + kick: advancing flurry of slaps
      built: dash({
        name: 'Hundred Slaps', startup: 7, recovery: 14, ticks: 24, speed: 3.4, cooldown: 100, cue: 'wuhoo_slaps',
        box: { x: 0, y: -44, w: 40, h: 32 }, hit: hit(2, 8, 5, 30, { hitstop: 1, rehit: 5 }),
        finisher: { ticks: 5, vel: { x: 2, y: -1 }, box: { x: 2, y: -46, w: 40, h: 34 }, hit: hit(5, 30, 62, 40) },
      }),
      motion: 'df', button: 'k', easy: 'd', botUse: 'approach',
    },
  ],
  recovery: rec({
    name: 'Crane Hop', style: 'burst', startup: 5, recovery: 18, ticks: 16, vel: { x: 2.5, y: -14 }, cue: 'wuhoo_crane',
    hit: hit(7, 28, 60, 85), box: { x: -16, y: -70, w: 36, h: 70 },
  }),
  weapon: {
    built: proj({
      name: 'Fortune Cookie', startup: 5, recovery: 9, cooldown: 12, cue: 'wuhoo_cookie', sfx: 'shoot',
      sprite: 'arena_proj_cookie', w: 12, h: 10, speed: 7, vy: -1.2, gravity: 0.06, life: 70, maxPerOwner: 3,
      hit: hit(3, 10, 10, 20, { hitstop: 3 }),
    }),
    ammo: 8, refill: 55, botUse: 'zone',
  },
  ability: { type: 'tripleJump', name: 'Cloud Step' },
  super: superRush({
    name: 'Thousand Slaps', cue: 'wuhoo_super', speed: 6, ticks: 26,
    hits: hit(3, 4, 2, 20, { rehit: 4, hitstop: 2, chip: 0.6 }), box: { x: -4, y: -50, w: 48, h: 44 },
    last: { hit: hit(15, 46, 60, 50, { hitstop: 10, chip: 3 }), box: { x: 0, y: -60, w: 44, h: 50 } },
  }),
  finisher: {
    name: 'Lesson in Humility', motion: 'bf', button: 'lk', caption: 'arena.gag.wuhoo',
    steps: [
      { ticks: 24, winner: 'jump_0', loser: 'hurt_0', sfx: 'jump' },
      { ticks: 36, winner: 'special_1', loser: 'hurt_0', fx: 'sparkle', sfx: 'hit_light', shake: true },
      { ticks: 30, winner: 'action_0', loser: 'ko_0', prop: 'arena_prop_party_hat', propAt: 'loser', fx: 'confetti', sfx: 'bounce' },
      { ticks: 50, winner: 'victory_1', loser: 'ko_0', prop: 'arena_prop_party_hat', propAt: 'loser', sfx: 'cheer' },
    ],
  },
  throwName: 'Tiny Toss',
});
