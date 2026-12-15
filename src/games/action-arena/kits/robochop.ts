/**
 * RoboChop (v2) — slow heavy lawman. R1 is a three-round service pistol burst. Regenerates a little
 * HP when left alone. Specials: stunning taser dart, lunging chop, riot wall.
 */
import { dash, hit, proj, rec, trap } from './templates';
import { buildKitV2, superRush } from './v2';

export const robochop = buildKitV2({
  id: 'robochop',
  name: 'RoboChop',
  weightClass: 'H',
  speed: 2,
  normals: { power: 1.13, reach: 5, lag: 1.2, names: { hp: 'Flat Hand', hk: 'Steel Toe', cr_hp: 'Rising Statute' } },
  signature: {
    name: "Citizen's Arrest", startup: 11, active: 5, recovery: 23,
    box: { x: 10, y: -82, w: 50, h: 80 }, damage: 18, kbBase: 38, kbGrowth: 99, angle: 70,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'robochop_overhead' },
  },
  strings: [
    { name: 'Read Your Rights', buttons: ['lp', 'lp', 'hp'] },
    { name: 'Warning Shot', buttons: ['lk', 'hk'] },
    { name: 'Hold It Right There', buttons: ['lp', 'lk', 'hp'], ender: {
      name: 'Cuff Slam', startup: 9, active: 4, recovery: 20, box: { x: 6, y: -60, w: 52, h: 44 },
      hit: hit(9, 30, 58, 45, { hitstop: 5 }), pose: ['special_0', 'attack_1'], cue: { cue: 'robochop_overhead' },
    } },
  ],
  specials: [
    {
      // back, forward + punch: a dart that stuns for a moment
      built: proj({
        name: 'Taser Dart', startup: 12, recovery: 14, cooldown: 120, cue: 'robochop_taser', sfx: 'shoot',
        sprite: 'arena_proj_dart', w: 14, h: 8, speed: 7.5, life: 60, maxPerOwner: 1,
        hit: hit(3, 6, 10, 20, { status: { kind: 'stun', ticks: 24 } }),
      }),
      motion: 'bf', button: 'p', easy: 'f', botUse: 'zone',
    },
    {
      // down, back + punch: a wall that stops shots and shoves foes
      built: trap({
        name: 'Riot Wall', startup: 12, recovery: 16, cooldown: 240, cue: 'robochop_riot_wall',
        sprite: 'arena_trap_riotwall', effect: 'wall', w: 16, h: 70, life: 240, delay: 0, offset: { x: 44, y: -35 }, maxPerOwner: 1,
        blocksProjectiles: true, hit: hit(3, 12, 0, 70, { fixedKb: 14, rehit: 20 }),
      }),
      motion: 'db', button: 'p', easy: 'b', botUse: 'defend',
    },
    {
      // down, forward + kick: a lunging chop
      built: dash({
        name: 'Board Breaker', startup: 12, recovery: 20, ticks: 14, speed: 6, cooldown: 90, cue: 'robochop_board_breaker',
        box: { x: 6, y: -62, w: 54, h: 50 }, hit: hit(11, 36, 70, 50),
      }),
      motion: 'df', button: 'k', easy: 'd', botUse: 'approach',
    },
  ],
  recovery: rec({
    name: 'Jet Boots', style: 'thrust', startup: 6, recovery: 16, ticks: 22, speed: 6, accel: 0.5, cue: 'robochop_jets',
    hit: hit(3, 14, 20, 85), box: { x: -18, y: -30, w: 36, h: 40 },
  }),
  weapon: {
    // Service pistol: three tight rounds per press, steady and honest.
    built: proj({
      name: 'Service Pistol', startup: 7, recovery: 12, cooldown: 18, cue: 'robochop_pistol', sfx: 'shoot',
      sprite: 'arena_proj_bullet', w: 12, h: 6, speed: 8.5, life: 55, shots: 3, interval: 4, maxPerOwner: 4,
      hit: hit(3, 10, 8, 15, { hitstop: 2 }),
    }),
    ammo: 5, refill: 60, botUse: 'zone',
  },
  ability: { type: 'regen', name: 'Self-Repair', value: 1 },
  super: superRush({
    name: 'Karate Cascade', cue: 'robochop_super', speed: 6, ticks: 24,
    hits: hit(5, 8, 6, 25, { rehit: 6, hitstop: 3, chip: 1 }),
    last: { hit: hit(16, 45, 62, 55, { hitstop: 10, chip: 3 }), box: { x: 0, y: -76, w: 56, h: 76 } },
  }),
  finisher: {
    name: 'Parking Ticket', motion: 'bf', button: 'hk', caption: 'arena.gag.robochop',
    steps: [
      { ticks: 26, winner: 'throw_0', loser: 'hurt_0', sfx: 'whoosh' },
      { ticks: 30, winner: 'special_1', loser: 'hurt_0', prop: 'arena_prop_ticket_big', propAt: 'above', sfx: 'whoosh' },
      { ticks: 34, winner: 'action_0', loser: 'hidden', prop: 'arena_prop_ticket_big', propAt: 'loser', fx: 'dust', sfx: 'break', shake: true },
      { ticks: 50, winner: 'victory_0', loser: 'hidden', fx: 'confetti', sfx: 'cheer' },
    ],
  },
  throwName: 'Cuff and Toss',
});
