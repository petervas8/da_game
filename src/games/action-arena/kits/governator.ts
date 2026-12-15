/**
 * Jungle Governator (v2) — heavy, slow tank who wins by firepower. "The Veto" is a shoulder minigun
 * (short, fast bursts at head height); the Filibuster special is the opposite: a long hip-level
 * stream you must crouch-block. Armoured campaign charge, mud counter, bottomless ammo belt.
 * Super: a full-auto mandate. Finisher: stamped "VETOED".
 */
import { counter, dash, hit, proj, rec } from './templates';
import { buildKitV2, superBarrage } from './v2';

export const governator = buildKitV2({
  id: 'governator',
  name: 'Jungle Governator',
  weightClass: 'H',
  speed: 2,
  normals: {
    power: 1.05, reach: 4, lag: 1.1,
    names: { lp: 'Ham Fist', hp: 'Executive Cross', hk: 'Boot of Approval', cr_hp: 'Upper Chamber', cr_hk: 'Filibuster Sweep' },
  },
  signature: {
    name: 'Veto Slam', startup: 11, active: 5, recovery: 24,
    box: { x: 0, y: -70, w: 58, h: 72 }, damage: 19, kbBase: 42, kbGrowth: 98, angle: 60,
    cue: { sfx: 'explosion', voice: 'attack', cue: 'gov_veto_slam' },
  },
  strings: [
    { name: 'Executive Order', buttons: ['lp', 'lp', 'hp'] },
    { name: 'Rubber Stamp', buttons: ['lp', 'hp', 'hk'], ender: {
      name: 'Rubber Stamp', startup: 10, active: 4, recovery: 20, box: { x: 6, y: -62, w: 56, h: 44 },
      hit: hit(10, 36, 60, 42, { hitstop: 6 }), pose: ['special_0', 'attack_1'], cue: { cue: 'gov_veto_slam' },
    } },
    { name: 'Term Limit', buttons: ['lk', 'hk'] },
  ],
  specials: [
    {
      // back, forward + punch: a long, weak stream from the hip. Low, so it must be crouch-blocked.
      built: proj({
        name: 'Filibuster', startup: 18, recovery: 16, cooldown: 170, cue: 'gov_minigun', sfx: 'shoot',
        sprite: 'arena_proj_minigun', w: 10, h: 6, speed: 9, life: 45, shots: 7, interval: 4, maxPerOwner: 8,
        hit: hit(2, 6, 10, 10, { hitstop: 2, level: 'low' }), offset: { x: 30, y: -22 },
      }),
      motion: 'bf', button: 'p', easy: 'f', botUse: 'zone',
    },
    {
      // down, back + kick: sinks into the mud; if hit, pops up with an uppercut
      built: counter({
        name: 'Mud Camo', startup: 4, window: 18, whiff: 30, teleport: 'none', cooldown: 180, cue: 'gov_mud_camo',
        retaliation: { name: 'Pop-up Punch', startup: 5, box: { x: 0, y: -80, w: 50, h: 80 }, hit: hit(10, 38, 75, 75), recovery: 16, vel: { y: -4 } },
      }),
      motion: 'db', button: 'k', easy: 'b', botUse: 'defend',
    },
    {
      // down, forward + kick: armoured shoulder charge ending in a heave
      built: dash({
        name: 'Campaign Charge', startup: 13, recovery: 22, ticks: 20, speed: 6.5, armor: 10, cooldown: 150, cue: 'gov_charge',
        tags: ['dash', 'armor'], box: { x: 0, y: -54, w: 44, h: 50 }, hit: hit(5, 14, 20, 35),
        finisher: { ticks: 5, vel: { x: 1.5, y: -3 }, box: { x: 6, y: -62, w: 50, h: 62 }, hit: hit(10, 38, 70, 55) },
      }),
      motion: 'df', button: 'k', easy: 'd', botUse: 'approach',
    },
  ],
  recovery: rec({
    name: 'Rope Ladder', style: 'tether', startup: 6, recovery: 20, ticks: 24, range: 170, speed: 9.5,
    fallback: { x: 1.5, y: -12.5 }, cue: 'gov_ladder',
  }),
  weapon: {
    // The Veto: slow spin-up, then a tight three-round burst at shoulder height
    built: proj({
      name: 'The Veto', startup: 14, recovery: 12, cooldown: 30, cue: 'gov_veto_gun', sfx: 'shoot',
      sprite: 'arena_proj_minigun', w: 12, h: 6, speed: 10, life: 40, shots: 3, interval: 3, maxPerOwner: 4,
      offset: { x: 30, y: -52 }, hit: hit(4, 12, 14, 12, { hitstop: 3 }),
    }),
    ammo: 3, refill: 110, botUse: 'zone',
  },
  ability: { type: 'extraAmmo', name: 'Belt of Plenty', value: 1.5 },
  super: superBarrage({
    name: 'Full Mandate', cue: 'gov_super', sprite: 'arena_proj_minigun', w: 14, h: 8, speed: 10, shots: 9, interval: 4,
    hit: hit(4, 10, 8, 15, { hitstop: 2 }),
  }),
  finisher: {
    name: 'Vetoed', motion: 'bf', button: 'hk', caption: 'arena.gag.governator',
    steps: [
      { ticks: 24, winner: 'throw_0', loser: 'hurt_0', sfx: 'whoosh' },
      { ticks: 26, winner: 'special_1', loser: 'hurt_0', prop: 'arena_prop_stamp', propAt: 'above', sfx: 'whoosh' },
      { ticks: 30, winner: 'action_0', loser: 'ko_0', prop: 'arena_prop_stamp', propAt: 'loser', fx: 'dust', sfx: 'hit_heavy', shake: true },
      { ticks: 50, winner: 'victory_1', loser: 'ko_0', prop: 'arena_prop_stamp', propAt: 'loser', fx: 'confetti', sfx: 'cheer' },
    ],
  },
  throwName: 'Executive Toss',
});
