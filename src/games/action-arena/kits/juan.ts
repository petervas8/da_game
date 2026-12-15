/**
 * The Chosen Juan (v2) — light glitch hacker. R1 is a burst of green code cubes; specials skip a cube
 * through two foes, blink through a rival, and lean back into a kick. Air dash. Super: a code storm.
 */
import { counter, hit, proj, tele } from './templates';
import { buildKitV2, superBarrage } from './v2';

export const juan = buildKitV2({
  id: 'juan',
  name: 'The Chosen Juan',
  weightClass: 'L',
  speed: 4,
  normals: { power: 0.96, reach: 3, lag: 1.0, names: { hp: 'Double Palm', hk: 'Rewind Kick', cr_hp: 'Uppercase', b_hk: 'Backspace Kick' } },
  signature: {
    name: 'Deja Vu', startup: 8, active: 5, recovery: 20,
    box: { x: 8, y: -52, w: 46, h: 34 }, damage: 14, kbBase: 36, kbGrowth: 97, angle: 40,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'juan_double_palm' },
  },
  strings: [
    { name: 'Copy Paste', buttons: ['lp', 'lp', 'hp'] },
    { name: 'Ctrl Alt Kick', buttons: ['lk', 'lp', 'hk'], ender: {
      name: 'Delete Key', startup: 8, active: 4, recovery: 17, box: { x: 6, y: -54, w: 52, h: 30 },
      hit: hit(8, 30, 52, 38, { hitstop: 4 }), pose: ['kick_0', 'kick_1'], cue: { cue: 'juan_double_palm' },
    } },
    { name: 'Refactor', buttons: ['lp', 'lk', 'hp'] },
  ],
  specials: [
    {
      // back, forward + punch: a cube that clips through the first foe, so it can tag two in a line
      built: proj({
        name: 'Glitch Shot', startup: 11, recovery: 14, cooldown: 110, cue: 'juan_glitch', sfx: 'shoot',
        sprite: 'arena_proj_pixelcube', w: 16, h: 16, speed: 6, life: 70, maxPerOwner: 2,
        hit: hit(4, 16, 28, 30),
      }),
      motion: 'bf', button: 'p', easy: 'f', botUse: 'zone',
    },
    {
      // down, forward + kick: blink through the foe; the hit lands late along the path
      built: tele({
        name: 'Lag Dash', startup: 8, recovery: 14, dist: 130, delay: 12, cooldown: 160, cue: 'juan_lag_dash',
        sprite: 'arena_fx_lag', hit: hit(8, 30, 54, 40),
      }),
      motion: 'df', button: 'k', easy: 'd', botUse: 'approach',
    },
    {
      // down, back + kick: lean back from a hit, then kick
      built: counter({
        name: 'Lean Back', startup: 4, window: 20, whiff: 28, teleport: 'none', cooldown: 170, cue: 'juan_lean_back',
        retaliation: { name: 'Rewind Kick', startup: 4, box: { x: 0, y: -50, w: 56, h: 30 }, hit: hit(10, 34, 65, 40), recovery: 16 },
      }),
      motion: 'db', button: 'k', easy: 'b', botUse: 'defend',
    },
  ],
  recovery: tele({
    name: 'Upload', startup: 6, recovery: 14, dist: 30, dy: -150, delay: 0, cue: 'juan_upload',
    sprite: 'arena_fx_upload', asRecovery: true,
  }),
  weapon: {
    // Green Code Cubes: a quick three-cube burst. Small hits, good for poking and keeping pressure.
    built: proj({
      name: 'Code Cubes', startup: 6, recovery: 10, cooldown: 22, cue: 'juan_cubes', sfx: 'shoot',
      sprite: 'arena_proj_codecube', w: 10, h: 10, speed: 8, life: 44, shots: 3, interval: 4, maxPerOwner: 4,
      hit: hit(2, 8, 6, 20, { hitstop: 2 }),
    }),
    ammo: 4, refill: 90, botUse: 'zone',
  },
  ability: { type: 'airDash', name: 'Bullet Time Lite', value: 1.4 },
  super: superBarrage({
    name: 'Code Storm', cue: 'juan_super', sprite: 'arena_proj_codecube_big', w: 18, h: 18, speed: 9, shots: 6, interval: 5,
    hit: hit(6, 20, 30, 25, { hitstop: 3 }),
  }),
  finisher: {
    name: 'Blue Screen', motion: 'db', button: 'hp', caption: 'arena.gag.juan',
    steps: [
      { ticks: 26, winner: 'special_0', loser: 'hurt_0', sfx: 'powerup' },
      { ticks: 34, winner: 'special_1', loser: 'hurt_0', prop: 'arena_prop_bluescreen', propAt: 'loser', fx: 'sparkle', sfx: 'alarm' },
      { ticks: 36, winner: 'victory_0', loser: 'hidden', prop: 'arena_prop_bluescreen', propAt: 'loser', fx: 'smoke', sfx: 'break', shake: true },
      { ticks: 50, winner: 'victory_1', loser: 'hidden', fx: 'confetti', sfx: 'cheer' },
    ],
  },
  throwName: 'Stack Overflow',
});
