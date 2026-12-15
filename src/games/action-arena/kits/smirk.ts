/**
 * Smirk Lazarus (v2) — medium method actor. R1 throws the golden award statuette on a short arc (few
 * shots, strong hit). Triple jump (stunt double). Specials: slow-mo dive, stay-in-character counter,
 * a prop-department bomb.
 */
import { arc, counter, dash, hit, proj, rec } from './templates';
import { buildKitV2, superRush } from './v2';

export const smirk = buildKitV2({
  id: 'smirk',
  name: 'Smirk Lazarus',
  weightClass: 'M',
  speed: 3,
  normals: { power: 1.04, reach: 5, lag: 1.0, names: { hp: 'Dramatic Cross', hk: 'Method Kick', cr_hp: 'Curtain Rise' } },
  signature: {
    name: 'Take Two', startup: 11, active: 6, recovery: 24, lunge: 1.5,
    box: { x: -18, y: -64, w: 84, h: 62 }, damage: 18, kbBase: 40, kbGrowth: 99, angle: 52,
    cue: { sfx: 'explosion', voice: 'attack', cue: 'smirk_take_two' },
  },
  strings: [
    { name: 'Three Takes', buttons: ['lp', 'lp', 'hp'] },
    { name: 'Stage Combat', buttons: ['lk', 'lk', 'hk'] },
    { name: 'Big Scene', buttons: ['lp', 'hp'], ender: {
      name: 'Scenery Chew', startup: 9, active: 5, recovery: 18, box: { x: 4, y: -58, w: 58, h: 40 },
      hit: hit(9, 30, 56, 42, { hitstop: 5 }), pose: ['special_0', 'attack_1'], cue: { cue: 'smirk_take_two' },
    } },
  ],
  specials: [
    {
      // back, forward + kick: long dramatic pause (the wind-up), then a slow-motion dive
      built: dash({
        name: 'Slow-Mo Dive', startup: 17, recovery: 22, ticks: 18, speed: 6.4, vy: 0.9, cooldown: 110, cue: 'smirk_dive',
        box: { x: -2, y: -42, w: 48, h: 42 }, hit: hit(9, 30, 56, 32),
      }),
      motion: 'bf', button: 'k', easy: 'f', botUse: 'approach',
    },
    {
      // down, back + kick: stay in character; a read gets a big monologue
      built: counter({
        name: 'Stay in Character', startup: 5, window: 22, whiff: 32, teleport: 'none', cooldown: 190, cue: 'smirk_in_character',
        retaliation: { name: 'Big Monologue', startup: 6, box: { x: -6, y: -62, w: 64, h: 58 }, hit: hit(11, 40, 78, 55), recovery: 16 },
      }),
      motion: 'db', button: 'k', easy: 'b', botUse: 'defend',
    },
    {
      // down, forward + punch: a lobbed prop-department bomb
      built: arc({
        name: 'Prop Department', startup: 12, recovery: 16, cooldown: 150, cue: 'smirk_prop_bomb',
        sprite: 'arena_proj_prop_bomb', w: 18, h: 18, vel: { x: 5.5, y: -5 }, gravity: 0.4, fuse: 60,
        contact: hit(3, 10, 20, 40),
        blast: { sprite: 'arena_fx_explosion_small', w: 70, h: 60, hit: hit(11, 36, 62, 55) },
      }),
      motion: 'df', button: 'p', easy: 'd', botUse: 'zone',
    },
  ],
  recovery: rec({
    name: 'Stunt Wire', style: 'tether', startup: 5, recovery: 18, ticks: 24, range: 200, speed: 10.5,
    fallback: { x: 2, y: -12.5 }, hit: hit(5, 22, 40, 75), box: { x: -12, y: -62, w: 46, h: 52 }, cue: 'smirk_wire',
  }),
  weapon: {
    // The award statuette: a heavy golden toss on a short arc. Few throws, each one counts.
    built: proj({
      name: 'Award Statuette', startup: 10, recovery: 14, cooldown: 28, cue: 'smirk_statuette', sfx: 'shoot',
      sprite: 'arena_proj_statuette', w: 14, h: 22, speed: 6.5, vy: -1.4, gravity: 0.1, life: 62, maxPerOwner: 2,
      offset: { x: 24, y: -44 }, hit: hit(7, 24, 44, 40, { hitstop: 4 }),
    }),
    ammo: 4, refill: 85, botUse: 'zone',
  },
  ability: { type: 'tripleJump', name: 'Stunt Double' },
  super: superRush({
    name: 'Final Cut', cue: 'smirk_super', speed: 8, ticks: 22,
    hits: hit(5, 8, 6, 25, { rehit: 6, hitstop: 3, chip: 1 }),
    last: { hit: hit(16, 45, 62, 55, { hitstop: 10, chip: 3 }), box: { x: 0, y: -76, w: 56, h: 76 } },
  }),
  finisher: {
    name: 'Cut! Print It!', motion: 'df', button: 'hk', caption: 'arena.gag.smirk',
    steps: [
      { ticks: 26, winner: 'special_0', loser: 'hurt_0', sfx: 'drumroll' },
      { ticks: 30, winner: 'special_1', loser: 'hurt_0', prop: 'arena_prop_clapper_big', propAt: 'above', sfx: 'whoosh' },
      { ticks: 34, winner: 'action_0', loser: 'hidden', prop: 'arena_prop_clapper_big', propAt: 'loser', fx: 'dust', sfx: 'break', shake: true },
      { ticks: 50, winner: 'victory_1', loser: 'hidden', fx: 'confetti', sfx: 'cheer' },
    ],
  },
  throwName: 'Plot Twist',
});
