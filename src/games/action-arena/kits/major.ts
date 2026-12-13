/** Major Malfunction — medium drill sergeant: stunning shout, rocket fist, helicopter arm, quake pound. */
import { boom, buildKit, cone, hit, rec, slam } from './templates';

export const major = buildKit({
  id: 'major',
  name: 'Major Malfunction',
  weightClass: 'M',
  speed: 3,
  normals: { power: 1.2, reach: 4, lag: 1.05 },
  heavy: {
    name: 'Attitude Adjustment', startup: 10, active: 4, recovery: 22, lunge: 3,
    box: { x: 8, y: -52, w: 56, h: 32 }, damage: 19, kbBase: 41, kbGrowth: 100, angle: 32,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'major_robot_punch' },
  },
  // One short, loud blast: a single hit that shoves and dazes. Not a spray.
  nspec: cone({
    name: 'Give Me Twenty!', startup: 12, recovery: 16, cooldown: 120, cue: 'major_whistle',
    ticks: 14, box: { x: 6, y: -58, w: 80, h: 60 }, damage: 8, rehit: 40, push: 18,
    status: { kind: 'stun', ticks: 20 },
  }),
  sspec: boom({
    name: 'Rocket Fist', startup: 12, recovery: 14, cooldown: 55, cue: 'major_rocket_fist', sfx: 'whoosh',
    sprite: 'arena_proj_fist', w: 26, h: 22, speed: 9, outTicks: 16, returnSpeed: 9, life: 100,
    hit: hit(12, 36, 62, 30),
  }),
  uspec: rec({
    name: 'Malfunction', style: 'thrust', startup: 6, recovery: 16, ticks: 40, speed: 3.8, accel: 0.3, cue: 'major_helicopter',
    hit: hit(3, 14, 20, 85, { rehit: 12 }), box: { x: -40, y: -66, w: 80, h: 30 },
  }),
  dspec: slam({
    name: 'Field Strip', startup: 16, recovery: 22, cooldown: 190, cue: 'major_field_strip', both: true,
    impact: hit(11, 38, 70, 65, { dir: 'position' }), impactBox: { x: -44, y: -38, w: 88, h: 40 },
    wave: { sprite: 'arena_wave_spark', w: 20, h: 14, speed: 5, life: 28, hit: hit(5, 22, 35, 55) },
  }),
  botHints: { nspec: 'near', sspec: 'mid', dspec: 'near' },
  botUse: { nspec: 'punish', sspec: 'approach', dspec: 'close' },
});
