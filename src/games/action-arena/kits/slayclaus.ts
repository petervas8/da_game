/**
 * Slay Claus (v2 pilot) — heavy burned-out Santa. Coal lumps as his weapon, a sleigh dash, a chimney
 * ground pound, a "naughty list" command grab; belly armour on his heavy normals; super: the whole
 * reindeer team; finisher: into the sack.
 */
import { dash, grab, hit, proj, rec, slam } from './templates';
import { buildKitV2, superRush } from './v2';

export const slayclaus = buildKitV2({
  id: 'slayclaus',
  name: 'Slay Claus',
  weightClass: 'H',
  speed: 3,
  normals: { power: 1.08, reach: 6, lag: 1.08, names: { hp: 'Mitten Hook', hk: 'Boot to the Chimney', cr_hp: 'Ho-Ho-Uppercut' } },
  // The Naughty Stick, straight down on your head: tall, slow, an overhead that crushes guards.
  signature: {
    name: 'The Naughty Stick', startup: 12, active: 5, recovery: 26, lunge: 1,
    box: { x: 8, y: -84, w: 60, h: 86 }, damage: 16, kbBase: 41, kbGrowth: 90, angle: 70,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'slayclaus_naughty_stick' },
  },
  strings: [
    { name: 'Coal Delivery', buttons: ['lp', 'hp', 'hp'], ender: {
      name: 'Stick Check', startup: 10, active: 4, recovery: 20, box: { x: 6, y: -60, w: 52, h: 40 },
      hit: hit(9, 36, 55, 40), pose: ['special_0', 'attack_1'], cue: { cue: 'slayclaus_naughty_stick' },
    } },
    { name: 'Jingle Boots', buttons: ['lk', 'lk', 'hk'] },
  ],
  specials: [
    {
      // back, forward + kick: sleigh dash, a run of small hits and the bell
      built: dash({
        name: 'Sleigh Dash', startup: 11, recovery: 20, ticks: 22, speed: 7.2, cooldown: 120, cue: 'slayclaus_sleigh',
        box: { x: -6, y: -48, w: 62, h: 46 }, hit: hit(4, 14, 22, 40), rehit: 9,
        finisher: { ticks: 6, vel: { x: 1.5, y: -3 }, box: { x: 6, y: -62, w: 50, h: 62 }, hit: hit(9, 38, 68, 60) },
      }),
      motion: 'bf', button: 'k', easy: 'f', botUse: 'approach',
    },
    {
      // down, back + punch: chimney drop, soot waves both ways
      built: slam({
        name: 'Chimney Drop', startup: 15, recovery: 24, cooldown: 200, cue: 'slayclaus_chimney', both: true,
        impact: hit(11, 38, 70, 65, { dir: 'position' }), impactBox: { x: -42, y: -40, w: 84, h: 44 },
        wave: { sprite: 'arena_wave_soot', w: 24, h: 16, speed: 5.5, life: 30, hit: hit(5, 22, 36, 55, { level: 'low' }) },
      }),
      motion: 'db', button: 'p', easy: 'b', botUse: 'close',
    },
    {
      // down, forward + punch: checks the list, grabs, slams (beats block, cannot be broken)
      built: grab({
        name: 'Naughty List', startup: 9, cooldown: 150, cue: 'slayclaus_list', reachBox: { x: 4, y: -58, w: 40, h: 56 },
        lunge: 3, active: 6, whiff: 24, hold: { x: 30, y: -10 }, throwName: 'Naughty List', throwDelay: 16,
        throwHit: hit(13, 40, 60, 70, { knockdown: true }), throwRecovery: 18,
      }),
      motion: 'df', button: 'p', easy: 'd', botUse: 'punish',
    },
  ],
  recovery: rec({
    name: 'Reindeer Lift', style: 'glide', startup: 6, recovery: 14, leap: { x: 1.2, y: -10.5 }, leapTicks: 12,
    glideTicks: 70, steer: 3, fall: 0.9, hit: hit(4, 18, 30, 80), box: { x: -16, y: -62, w: 44, h: 50 }, cue: 'slayclaus_reindeer',
  }),
  weapon: {
    built: proj({
      name: 'Lump of Coal', startup: 10, recovery: 12, cooldown: 24, cue: 'slayclaus_coal', sfx: 'shoot',
      sprite: 'arena_proj_coal', w: 14, h: 14, speed: 5.4, vy: -2.2, gravity: 0.16, life: 70, maxPerOwner: 2,
      offset: { x: 26, y: -48 }, hit: hit(6, 22, 40, 45, { status: { kind: 'burn', ticks: 60 } }),
    }),
    ammo: 5, refill: 100, botUse: 'zone',
  },
  ability: { type: 'heavyArmor', name: 'Belly Armour', value: 9 },
  super: superRush({
    name: 'Reindeer Stampede', cue: 'slayclaus_super', speed: 9, ticks: 22,
    hits: hit(5, 8, 4, 25, { rehit: 6, hitstop: 3, chip: 1 }), box: { x: -10, y: -64, w: 70, h: 64 },
    last: { hit: hit(16, 48, 60, 65, { hitstop: 10, chip: 3 }), box: { x: 0, y: -80, w: 58, h: 80 } },
  }),
  finisher: {
    name: 'Into the Sack', motion: 'db', button: 'hk', caption: 'arena.gag.slayclaus',
    steps: [
      { ticks: 24, winner: 'throw_0', loser: 'hurt_0', prop: 'arena_prop_sack', propAt: 'winner', sfx: 'whoosh' },
      { ticks: 30, winner: 'action_0', loser: 'hidden', prop: 'arena_prop_sack', propAt: 'loser', fx: 'dust', sfx: 'bounce', shake: true },
      { ticks: 30, winner: 'victory_0', loser: 'hidden', prop: 'arena_prop_sack', propAt: 'loser', sfx: 'step', fx: 'sparkle' },
      { ticks: 50, winner: 'victory_1', loser: 'hidden', prop: 'arena_prop_sack', propAt: 'winner', fx: 'confetti', sfx: 'cheer' },
    ],
  },
  throwName: 'Present Wrap',
});
