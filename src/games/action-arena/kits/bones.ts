/**
 * Montana Bones (v2) — light, bendy skeleton and the longest reach in the arena. R1 is the bullwhip
 * (a tip-strong lash), so poking from far away is his game. Triple jump. Specials: the heavy Whip Crack,
 * Fall Apart (a bone pile that rebuilds into an uppercut) and a rolling boulder. Finisher: a very big rock.
 */
import { counter, hit, proj, rec, trap } from './templates';
import { buildKitV2, superRush } from './v2';

export const bones = buildKitV2({
  id: 'bones',
  name: 'Montana Bones',
  weightClass: 'L',
  speed: 4,
  normals: {
    power: 1.07, reach: 8, lag: 0.95,
    names: { lp: 'Knuckle Rattle', hp: 'Lecture Cross', lk: 'Shin Rattle', hk: 'Pointer Kick', cr_hp: 'Skull Cracker', cr_hk: 'Satchel Sweep' },
  },
  signature: {
    name: 'Bone to Pick', startup: 8, active: 5, recovery: 21,
    box: { x: 6, y: -70, w: 60, h: 66 }, damage: 16, kbBase: 38, kbGrowth: 97, angle: 50,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'bones_femur' },
  },
  strings: [
    { name: 'Class Dismissed', buttons: ['lp', 'lp', 'hp'] },
    { name: 'Pop Quiz', buttons: ['lp', 'lk', 'hp'], ender: {
      name: 'Femur Flick', startup: 8, active: 4, recovery: 17, box: { x: 8, y: -62, w: 66, h: 26 },
      hit: hit(8, 30, 52, 40, { hitstop: 5 }), pose: ['special_0', 'attack_1'], cue: { cue: 'bones_femur' },
    } },
    { name: 'Field Trip', buttons: ['lk', 'lk', 'hk'] },
  ],
  specials: [
    {
      // back, forward + punch: the heavy lash. Slow, huge reach, strongest at the tip.
      built: proj({
        name: 'Whip Crack', startup: 14, recovery: 18, cooldown: 70, cue: 'bones_whip_crack', sfx: 'whoosh',
        sprite: 'arena_proj_whip', w: 44, h: 12, speed: 10, life: 10, maxPerOwner: 1, offset: { x: 30, y: -42 },
        hit: hit(10, 34, 60, 35, { hitstop: 7 }),
      }),
      motion: 'bf', button: 'p', easy: 'f', botUse: 'zone',
    },
    {
      // down, back + kick: falls apart; if struck he rebuilds with a rising uppercut
      built: counter({
        name: 'Fall Apart', startup: 3, window: 14, whiff: 26, teleport: 'none', cooldown: 170, cue: 'bones_fall_apart',
        retaliation: { name: 'Rebuild', startup: 4, box: { x: -4, y: -84, w: 46, h: 84 }, hit: hit(11, 36, 75, 80), recovery: 15, vel: { y: -3 } },
      }),
      motion: 'db', button: 'k', easy: 'b', botUse: 'defend',
    },
    {
      // back, forward + punch: a rolling boulder that bursts into rubble on the first foe
      built: trap({
        name: 'Boulder Dash', startup: 14, recovery: 16, cooldown: 160, cue: 'bones_boulder', tags: ['proj'],
        sprite: 'arena_proj_boulder', effect: 'roller', w: 30, h: 30, life: 130, delay: 4, once: true,
        vel: { x: 4.8, y: 0 }, offset: { x: 28, y: -16 }, hit: hit(6, 28, 50, 40),
        explode: { sprite: 'arena_fx_rubble', w: 52, h: 44, hit: hit(3, 20, 30, 60) },
      }),
      motion: 'df', button: 'p', easy: 'd', botUse: 'zone',
    },
  ],
  recovery: rec({
    name: 'Grapple Whip', style: 'tether', startup: 5, recovery: 16, ticks: 22, range: 200, speed: 11,
    fallback: { x: 2, y: -12 }, cue: 'bones_grapple',
  }),
  weapon: {
    // The Bullwhip: very long reach, one clean hit at the tip, no wasted ammo. Whip from afar.
    built: proj({
      name: 'Bullwhip', startup: 7, recovery: 10, cooldown: 20, cue: 'bones_whip', sfx: 'whoosh',
      sprite: 'arena_proj_whip', w: 34, h: 10, speed: 9.5, life: 9, maxPerOwner: 1, offset: { x: 30, y: -42 },
      hit: hit(4, 20, 30, 30, { hitstop: 4 }),
    }),
    ammo: 8, refill: 40, botUse: 'zone',
  },
  ability: { type: 'tripleJump', name: 'Loose Joints', value: 1 },
  super: superRush({
    name: 'Temple Run', cue: 'bones_super', speed: 9.5, ticks: 22,
    hits: hit(4, 6, 4, 25, { rehit: 5, hitstop: 3, chip: 1 }),
    last: { hit: hit(15, 44, 62, 70, { hitstop: 10, chip: 3 }), box: { x: -4, y: -84, w: 56, h: 84 } },
  }),
  finisher: {
    name: 'Rock Lesson', motion: 'db', button: 'hk', caption: 'arena.gag.bones',
    steps: [
      { ticks: 24, winner: 'throw_0', loser: 'hurt_0', sfx: 'whoosh' },
      { ticks: 28, winner: 'special_1', loser: 'hurt_0', prop: 'arena_prop_boulder_big', propAt: 'above', sfx: 'whoosh' },
      { ticks: 30, winner: 'action_0', loser: 'hidden', prop: 'arena_prop_boulder_big', propAt: 'loser', fx: 'dust', sfx: 'break', shake: true },
      { ticks: 50, winner: 'victory_1', loser: 'hidden', fx: 'confetti', sfx: 'cheer' },
    ],
  },
  throwName: 'Satchel Swing',
});
