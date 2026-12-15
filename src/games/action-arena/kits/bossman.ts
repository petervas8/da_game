/**
 * Les Bossman (v2) — heavy studio boss. R1 flings money stacks (bills, two at a time). Heavy armour on
 * his wind-ups. Specials: speakerphone scream (silences), a lobbed cash stack, "You're Fired" grab.
 */
import { arc, cone, grab, hit, proj, rec } from './templates';
import { buildKitV2, superBarrage } from './v2';

export const bossman = buildKitV2({
  id: 'bossman',
  name: 'Les Bossman',
  weightClass: 'H',
  speed: 2,
  normals: { power: 1.22, reach: 7, lag: 1.0, names: { hp: 'Contract Cross', hk: 'Loafer Kick', cr_hp: 'Raise Denied', cr_hk: 'Pleated Sweep' } },
  // The dance break: a long spin that hits on both sides. Slow to recover.
  signature: {
    name: 'Dance Break', startup: 10, active: 9, recovery: 25,
    box: { x: -52, y: -68, w: 108, h: 66 }, damage: 19, kbBase: 41, kbGrowth: 100, angle: 52,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'bossman_dance_break' },
  },
  strings: [
    { name: 'Notes on Your Notes', buttons: ['lp', 'lp', 'hp'] },
    { name: 'Take a Meeting', buttons: ['lk', 'hp'] },
    { name: 'Budget Cut', buttons: ['lp', 'lk', 'hk'], ender: {
      name: 'Pink Slip Slash', startup: 9, active: 5, recovery: 20, box: { x: 6, y: -56, w: 66, h: 36 },
      hit: hit(9, 30, 56, 40, { hitstop: 5 }), pose: ['kick_0', 'kick_1'], cue: { cue: 'bossman_dance_break' },
    } },
  ],
  specials: [
    {
      // back, forward + punch: short range, shoves foes and shuts their specials for a moment
      built: cone({
        name: 'Speakerphone Scream', startup: 12, recovery: 16, cooldown: 100, cue: 'bossman_scream',
        ticks: 24, box: { x: 6, y: -66, w: 106, h: 62 }, damage: 2, rehit: 8, push: 9,
        status: { kind: 'silence', ticks: 40 },
      }),
      motion: 'bf', button: 'p', easy: 'f', botUse: 'close',
    },
    {
      // down, back + kick: command grab, charges in with armour, beats shields, whiff leaves him open
      built: grab({
        name: "You're Fired", startup: 12, active: 10, whiff: 26, cooldown: 90, cue: 'bossman_fired', lunge: 3, armor: 8, tags: ['grab', 'armor'],
        reachBox: { x: 6, y: -56, w: 46, h: 50 }, hold: { x: 34, y: -28 },
        throwName: 'Fired!', throwDelay: 16, throwHit: hit(14, 44, 84, 35), throwRecovery: 20,
      }),
      motion: 'db', button: 'k', easy: 'b', botUse: 'approach',
    },
    {
      // down, forward + punch: a lobbed stack of cash that bursts into bills
      built: arc({
        name: 'Cash Stack', startup: 9, recovery: 14, cooldown: 70, cue: 'bossman_cash',
        sprite: 'arena_proj_cash', w: 18, h: 14, vel: { x: 6, y: -4.6 }, gravity: 0.4, fuse: 60,
        contact: hit(3, 10, 20, 40),
        blast: { sprite: 'arena_fx_cash_burst', w: 56, h: 44, hit: hit(12, 38, 72, 55) },
      }),
      motion: 'df', button: 'p', easy: 'd', botUse: 'zone',
    },
  ],
  recovery: rec({
    name: 'Helicopter Call', style: 'burst', startup: 5, recovery: 18, ticks: 18, vel: { x: 1.8, y: -15.5 }, cue: 'bossman_chopper',
    blast: { sprite: 'arena_fx_rotor', w: 64, h: 36, hit: hit(5, 26, 40, 80) },
  }),
  weapon: {
    // Money stacks: two flat bundles per press, thrown hard. Heavier hits than most weapons, slower refill.
    built: proj({
      name: 'Money Stacks', startup: 8, recovery: 14, cooldown: 22, cue: 'bossman_money', sfx: 'shoot',
      sprite: 'arena_proj_cash_bundle', w: 16, h: 10, speed: 7, life: 44, shots: 2, interval: 6, maxPerOwner: 3,
      hit: hit(4, 14, 14, 25, { hitstop: 3 }),
    }),
    ammo: 6, refill: 60, botUse: 'zone',
  },
  ability: { type: 'heavyArmor', name: 'Thick Skin, Thicker Wallet', value: 9 },
  super: superBarrage({
    name: 'Hostile Takeover', cue: 'bossman_super', sprite: 'arena_proj_cash_bundle_big', w: 22, h: 14, speed: 8, shots: 6, interval: 5,
    hit: hit(6, 22, 34, 30, { hitstop: 3 }),
  }),
  finisher: {
    name: "You're Fired! (Also Promoted)", motion: 'bf', button: 'hp', caption: 'arena.gag.bossman',
    steps: [
      { ticks: 26, winner: 'special_0', loser: 'hurt_0', sfx: 'alarm' },
      { ticks: 30, winner: 'special_1', loser: 'hurt_0', prop: 'arena_prop_pink_slip', propAt: 'above', sfx: 'whoosh' },
      { ticks: 34, winner: 'action_0', loser: 'hidden', prop: 'arena_prop_pink_slip', propAt: 'loser', fx: 'smoke', sfx: 'break', shake: true },
      { ticks: 50, winner: 'victory_0', loser: 'hidden', fx: 'confetti', sfx: 'cheer' },
    ],
  },
  throwName: 'Escorted Out',
});
