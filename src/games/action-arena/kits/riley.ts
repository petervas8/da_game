/**
 * Ripsaw Riley (v2) — medium grappler mechanic. Close range is her game: blowtorch, an armoured
 * forklift grab, an airlock that sucks foes in. R1 fires the loader arm as a rocket punch that flies out
 * and comes back. Hard Hat armour on her big swings. Super: a full-throttle loader run. Finisher: a cargo crate.
 */
import { boom, cone, grab, hit, pull, rec } from './templates';
import { buildKitV2, superRush } from './v2';

export const riley = buildKitV2({
  id: 'riley',
  name: 'Ripsaw Riley',
  weightClass: 'M',
  speed: 3,
  normals: {
    power: 1.24, reach: 5, lag: 1.0,
    names: { lp: 'Wrench Jab', hp: 'Hydraulic Cross', hk: 'Steel Toe', cr_hp: 'Crane Uppercut', cr_hk: 'Cable Trip' },
  },
  signature: {
    name: 'Loader Lariat', startup: 10, active: 6, recovery: 21, lunge: 2,
    box: { x: 0, y: -54, w: 80, h: 30 }, damage: 17, kbBase: 39, kbGrowth: 99, angle: 38,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'riley_lariat' },
  },
  strings: [
    { name: 'Shift Change', buttons: ['lp', 'lp', 'hp'] },
    { name: 'Overtime', buttons: ['lp', 'hp'], ender: {
      name: 'Pallet Shove', startup: 9, active: 4, recovery: 18, lunge: 3, box: { x: 4, y: -54, w: 56, h: 40 },
      hit: hit(9, 34, 60, 38, { hitstop: 6 }), pose: ['special_0', 'attack_1'], cue: { cue: 'riley_lariat' },
    } },
    { name: 'Clock Out', buttons: ['lk', 'hk'] },
  ],
  specials: [
    {
      // back, forward + punch: short flame burst that sets foes alight
      built: cone({
        name: 'Blowtorch', startup: 10, recovery: 14, cooldown: 100, cue: 'riley_torch',
        ticks: 34, box: { x: 8, y: -46, w: 66, h: 32 }, damage: 2.1, rehit: 6, push: 5,
        status: { kind: 'burn', ticks: 60 },
      }),
      motion: 'bf', button: 'p', easy: 'f', botUse: 'close',
    },
    {
      // down, back + punch: airlock. Pulls everyone nearby in, then a blast.
      built: pull({
        name: 'Airlock', startup: 12, recovery: 24, cooldown: 240, cue: 'riley_airlock',
        ticks: 36, radius: 150, strength: 1.8, blastBox: { x: -50, y: -60, w: 100, h: 64 },
        blast: hit(12, 40, 70, 60, { dir: 'position' }),
      }),
      motion: 'db', button: 'p', easy: 'b', botUse: 'punish',
    },
    {
      // down, forward + kick: armoured charge, grab, toss
      built: grab({
        name: 'Forklift', startup: 10, active: 14, whiff: 24, cooldown: 100, cue: 'riley_forklift', lunge: 5, armor: 6,
        tags: ['grab', 'armor'], reachBox: { x: 6, y: -52, w: 40, h: 46 }, hold: { x: 34, y: -26 },
        throwName: 'Toss', throwDelay: 14, throwHit: hit(14, 42, 76, 42), throwRecovery: 18,
      }),
      motion: 'df', button: 'k', easy: 'd', botUse: 'approach',
    },
  ],
  recovery: rec({
    name: 'Thruster Pack', style: 'thrust', startup: 6, recovery: 16, ticks: 34, speed: 5, accel: 0.45, cue: 'riley_thrusters',
    hit: hit(4, 20, 30, 80), box: { x: -18, y: -60, w: 36, h: 60 },
  }),
  weapon: {
    // Loader Punch: the arm flies out, hits, and returns. Slow, heavy and it can hit twice.
    built: boom({
      name: 'Loader Punch', startup: 10, recovery: 14, cooldown: 28, cue: 'riley_loader_punch', sfx: 'whoosh',
      sprite: 'arena_proj_loader_fist', w: 26, h: 22, speed: 7, outTicks: 14, returnSpeed: 8, life: 70,
      hit: hit(10, 30, 60, 35, { hitstop: 5 }),
    }),
    ammo: 5, refill: 70, botUse: 'close',
  },
  ability: { type: 'heavyArmor', name: 'Hard Hat', value: 7 },
  super: superRush({
    name: 'Full Throttle Loader', cue: 'riley_super', speed: 7, ticks: 22, armor: true,
    hits: hit(5, 8, 6, 20, { rehit: 6, hitstop: 3, chip: 1 }),
    last: { hit: hit(17, 46, 66, 50, { hitstop: 10, chip: 3 }), box: { x: 0, y: -66, w: 64, h: 66 } },
  }),
  finisher: {
    name: 'Cargo Secured', motion: 'bf', button: 'hk', caption: 'arena.gag.riley',
    steps: [
      { ticks: 24, winner: 'throw_0', loser: 'hurt_0', sfx: 'whoosh' },
      { ticks: 28, winner: 'special_1', loser: 'hurt_0', prop: 'arena_prop_crate', propAt: 'above', sfx: 'alarm' },
      { ticks: 30, winner: 'action_0', loser: 'hidden', prop: 'arena_prop_crate', propAt: 'loser', fx: 'dust', sfx: 'break', shake: true },
      { ticks: 50, winner: 'victory_1', loser: 'hidden', prop: 'arena_prop_crate', propAt: 'loser', fx: 'sparkle', sfx: 'cheer' },
    ],
  },
  throwName: 'Cargo Drop',
});
