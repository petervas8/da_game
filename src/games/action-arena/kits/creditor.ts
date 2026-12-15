/**
 * The Creditor (v2) — cold alien debt collector. R1 fires the shoulder stapler. Soft landings. Specials:
 * a rooting net, a growing beacon and a shield-beating "Seize Assets" grab.
 */
import { grab, hit, proj, rec, trap } from './templates';
import { buildKitV2, superRush } from './v2';

export const creditor = buildKitV2({
  id: 'creditor',
  name: 'The Creditor',
  weightClass: 'M',
  speed: 3,
  normals: { power: 1.06, reach: 4, lag: 1, names: { hp: 'Invoice Cross', hk: 'Late Fee Kick', cr_hp: 'Rate Hike' } },
  signature: {
    name: 'Final Notice', startup: 10, active: 5, recovery: 22,
    box: { x: 4, y: -82, w: 46, h: 78 }, damage: 17, kbBase: 39, kbGrowth: 99, angle: 75,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'creditor_uppercut' },
  },
  strings: [
    { name: 'Late Payment', buttons: ['lp', 'lp', 'hp'] },
    { name: 'Collections', buttons: ['lk', 'hp'], ender: {
      name: 'Briefcase Swing', startup: 9, active: 4, recovery: 18, box: { x: 6, y: -56, w: 56, h: 34 },
      hit: hit(8, 30, 52, 38, { hitstop: 5 }), pose: ['special_0', 'attack_1'], cue: { cue: 'creditor_uppercut' },
    } },
    { name: 'Write-Off', buttons: ['lp', 'lk', 'hk'] },
  ],
  specials: [
    {
      // back, forward + punch: slow net that roots the target a moment
      built: proj({
        name: 'Repo Net', startup: 14, recovery: 18, cooldown: 120, cue: 'creditor_net', sfx: 'whoosh',
        sprite: 'arena_proj_net', w: 30, h: 26, speed: 5.5, life: 60, maxPerOwner: 1,
        hit: hit(3, 8, 0, 30, { status: { kind: 'root', ticks: 30 } }),
      }),
      motion: 'bf', button: 'p', easy: 'f', botUse: 'zone',
    },
    {
      // down, back + kick: the beacon grows while it waits
      built: trap({
        name: 'Compound Interest', startup: 11, recovery: 15, cooldown: 260, cue: 'creditor_beacon',
        sprite: 'arena_trap_beacon', effect: 'beacon', w: 28, h: 28, life: 240, delay: 20, growth: 1.5, maxPerOwner: 1,
        offset: { x: 36, y: -14 }, hit: hit(3, 14, 20, 60),
        explode: { sprite: 'arena_fx_beacon_blast', w: 96, h: 84, hit: hit(8, 34, 60, 60) },
      }),
      motion: 'db', button: 'k', easy: 'b', botUse: 'defend',
    },
    {
      // down, forward + punch: command grab, beats shields. A miss is a long, costly whiff.
      built: grab({
        name: 'Seize Assets', startup: 12, active: 8, whiff: 28, cooldown: 90, cue: 'creditor_seize', lunge: 2.5,
        reachBox: { x: 4, y: -56, w: 44, h: 50 }, hold: { x: 32, y: -28 },
        throwName: 'Repossessed', throwDelay: 14, throwHit: hit(12, 38, 74, 40), throwRecovery: 20,
      }),
      motion: 'df', button: 'p', easy: 'd', botUse: 'close',
    },
  ],
  recovery: rec({
    name: 'Cloak Leap', style: 'burst', startup: 5, recovery: 16, ticks: 16, vel: { x: 4.2, y: -12.5 }, cue: 'creditor_cloak',
  }),
  weapon: {
    // Shoulder stapler: a two-staple tap. Long on ammo, short on damage.
    built: proj({
      name: 'Shoulder Stapler', startup: 8, recovery: 12, cooldown: 18, cue: 'creditor_stapler', sfx: 'shoot',
      sprite: 'arena_proj_staple', w: 14, h: 6, speed: 10, life: 60, shots: 2, interval: 5, maxPerOwner: 3,
      hit: hit(4, 14, 14, 25, { hitstop: 3 }),
    }),
    ammo: 8, refill: 45, botUse: 'zone',
  },
  ability: { type: 'lightLanding', name: 'Soft Landing Fee', value: 0.4 },
  super: superRush({
    name: 'Total Liquidation', cue: 'creditor_super', speed: 8, ticks: 22,
    hits: hit(5, 8, 6, 25, { rehit: 6, hitstop: 3, chip: 1 }),
    last: { hit: hit(16, 45, 62, 60, { hitstop: 10, chip: 3 }), box: { x: 0, y: -76, w: 52, h: 76 } },
  }),
  finisher: {
    name: 'Repossessed', motion: 'db', button: 'hk', caption: 'arena.gag.creditor',
    steps: [
      { ticks: 26, winner: 'throw_0', loser: 'hurt_0', sfx: 'whoosh' },
      { ticks: 30, winner: 'special_1', loser: 'hurt_0', prop: 'arena_prop_stamp_big', propAt: 'above', sfx: 'whoosh' },
      { ticks: 34, winner: 'action_0', loser: 'hidden', prop: 'arena_prop_stamp_big', propAt: 'loser', fx: 'dust', sfx: 'break', shake: true },
      { ticks: 50, winner: 'victory_1', loser: 'hidden', fx: 'sparkle', sfx: 'cheer' },
    ],
  },
  throwName: 'Hostile Handoff',
});
