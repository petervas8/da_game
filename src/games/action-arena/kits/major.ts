/**
 * Major Malfunction (v2) — medium drill sergeant with a sparking robot arm. R1 fires loose bolts from
 * the arm. Big ammo pool. Specials: whistle blast, rocket fist, armoured drill charge.
 */
import { boom, cone, dash, hit, proj, rec } from './templates';
import { buildKitV2, superRush } from './v2';

export const major = buildKitV2({
  id: 'major',
  name: 'Major Malfunction',
  weightClass: 'M',
  speed: 3,
  normals: { power: 1.0, reach: 4, lag: 1.08, names: { hp: 'Robot Jab', hk: 'Boot Camp Kick', cr_hp: 'Hydraulic Rise' } },
  signature: {
    name: 'Attitude Adjustment', startup: 10, active: 4, recovery: 22, lunge: 3,
    box: { x: 8, y: -52, w: 56, h: 32 }, damage: 19, kbBase: 41, kbGrowth: 100, angle: 32,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'major_robot_punch' },
  },
  strings: [
    { name: 'Drop and Give Me', buttons: ['lp', 'lp', 'hp'] },
    { name: 'Left Right Left', buttons: ['lk', 'lp', 'hk'] },
    { name: 'About Face', buttons: ['lp', 'hk'], ender: {
      name: 'Spark Spin', startup: 9, active: 4, recovery: 18, box: { x: -10, y: -56, w: 72, h: 36 },
      hit: hit(8, 30, 52, 40, { hitstop: 5 }), pose: ['kick_0', 'kick_1'], cue: { cue: 'major_robot_punch' },
    } },
  ],
  specials: [
    {
      // back, forward + punch: one loud blast that shoves and dazes
      built: cone({
        name: 'Give Me Twenty!', startup: 12, recovery: 16, cooldown: 120, cue: 'major_whistle',
        ticks: 14, box: { x: 6, y: -58, w: 80, h: 60 }, damage: 6, rehit: 40, push: 18,
        status: { kind: 'stun', ticks: 14 },
      }),
      motion: 'bf', button: 'p', easy: 'f', botUse: 'close',
    },
    {
      // down, back + kick: the arm flies out and comes back
      built: boom({
        name: 'Rocket Fist', startup: 12, recovery: 14, cooldown: 60, cue: 'major_rocket_fist', sfx: 'whoosh',
        sprite: 'arena_proj_fist', w: 26, h: 22, speed: 9, outTicks: 16, returnSpeed: 9, life: 100,
        hit: hit(12, 34, 58, 30),
      }),
      motion: 'db', button: 'k', easy: 'b', botUse: 'zone',
    },
    {
      // down, forward + punch: a shoulder-down charge with armour, shots will not stop her
      built: dash({
        name: 'Drill Charge', startup: 12, recovery: 20, ticks: 18, speed: 6, armor: 10, cooldown: 120, cue: 'major_field_strip',
        tags: ['dash', 'armor'], box: { x: -4, y: -56, w: 54, h: 50 }, hit: hit(9, 34, 62, 50),
      }),
      motion: 'df', button: 'p', easy: 'd', botUse: 'approach',
    },
  ],
  recovery: rec({
    name: 'Malfunction', style: 'thrust', startup: 6, recovery: 16, ticks: 40, speed: 3.8, accel: 0.3, cue: 'major_helicopter',
    hit: hit(3, 14, 20, 85, { rehit: 12 }), box: { x: -40, y: -66, w: 80, h: 30 },
  }),
  weapon: {
    // Loose bolts from the robot arm: fast three-round bursts, lots of ammo.
    built: proj({
      name: 'Loose Bolts', startup: 6, recovery: 10, cooldown: 16, cue: 'major_bolts', sfx: 'shoot',
      sprite: 'arena_proj_bolt', w: 12, h: 8, speed: 8.5, life: 50, shots: 3, interval: 4, maxPerOwner: 4,
      hit: hit(3, 10, 8, 20, { hitstop: 2 }),
    }),
    ammo: 6, refill: 50, botUse: 'zone',
  },
  ability: { type: 'extraAmmo', name: 'Spare Parts Bin', value: 1.6 },
  super: superRush({
    name: 'Full Inspection', cue: 'major_super', speed: 7.5, ticks: 22,
    hits: hit(5, 8, 6, 25, { rehit: 6, hitstop: 3, chip: 1 }),
    last: { hit: hit(16, 45, 62, 55, { hitstop: 10, chip: 3 }), box: { x: 0, y: -76, w: 56, h: 76 } },
  }),
  finisher: {
    name: 'Twenty Push-Ups', motion: 'bf', button: 'hk', caption: 'arena.gag.major',
    steps: [
      { ticks: 26, winner: 'special_0', loser: 'hurt_0', sfx: 'alarm' },
      { ticks: 30, winner: 'special_1', loser: 'hurt_0', prop: 'arena_prop_whistle_big', propAt: 'above', sfx: 'whoosh' },
      { ticks: 34, winner: 'action_0', loser: 'hidden', prop: 'arena_prop_whistle_big', propAt: 'loser', fx: 'smoke', sfx: 'break', shake: true },
      { ticks: 50, winner: 'victory_1', loser: 'hidden', fx: 'confetti', sfx: 'cheer' },
    ],
  },
  throwName: 'Parade Toss',
});
