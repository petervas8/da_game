/**
 * Ian the Barber-ian (v2) — big, proud, ginger. R1 snips a pair of flying scissors (short range, fast).
 * Specials: blow dry wind, spinning close shave, sticky hairspray. Meter builds fast when he shows off.
 */
import { cone, dash, hit, proj, rec, trap } from './templates';
import { buildKitV2, superRush } from './v2';

export const ian = buildKitV2({
  id: 'ian',
  name: 'Ian the Barber-ian',
  weightClass: 'H',
  speed: 3,
  normals: { power: 1.08, reach: 8, lag: 1.12, names: { hp: 'Comb Cross', hk: 'Clog Kick', cr_hp: 'Pompadour Rise', cr_hk: 'Floor Sweep' } },
  signature: {
    name: 'The Big Snip', startup: 11, active: 4, recovery: 24,
    box: { x: 8, y: -56, w: 76, h: 46 }, damage: 19, kbBase: 41, kbGrowth: 99, angle: 40,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'ian_big_snip' },
  },
  strings: [
    { name: 'Trim and Tidy', buttons: ['lp', 'lp', 'hp'] },
    { name: 'Shampoo Shuffle', buttons: ['lk', 'lp', 'hk'] },
    { name: 'Split Ends', buttons: ['lp', 'hp'], ender: {
      name: 'Double Snip', startup: 9, active: 5, recovery: 18, box: { x: 6, y: -56, w: 70, h: 40 },
      hit: hit(9, 30, 56, 40, { hitstop: 5 }), pose: ['special_0', 'attack_1'], cue: { cue: 'ian_big_snip' },
    } },
  ],
  specials: [
    {
      // back, forward + punch: pure wind, a lot of push
      built: cone({
        name: 'Blow Dry', startup: 12, recovery: 14, cooldown: 110, cue: 'ian_blow_dry',
        ticks: 40, box: { x: 4, y: -56, w: 90, h: 52 }, damage: 1, rehit: 6, push: 12, angle: 5,
      }),
      motion: 'bf', button: 'p', easy: 'f', botUse: 'defend',
    },
    {
      // down, back + kick: a sticky cloud that slows
      built: trap({
        name: 'Hairspray', startup: 10, recovery: 16, cooldown: 240, cue: 'ian_hairspray',
        sprite: 'arena_trap_hairspray', effect: 'cloud', w: 80, h: 70, life: 240, delay: 10, offset: { x: 46, y: -35 }, maxPerOwner: 1,
        ground: 'stop', gravity: 0.2, hit: hit(1, 0, 0, 85, { fixedKb: 4, rehit: 14, status: { kind: 'slow', ticks: 70 } }),
      }),
      motion: 'db', button: 'k', easy: 'b', botUse: 'zone',
    },
    {
      // down, forward + kick: spinning scissors with armour
      built: dash({
        name: 'Close Shave', startup: 11, recovery: 20, ticks: 22, speed: 6.2, armor: 8, cooldown: 120, cue: 'ian_close_shave',
        tags: ['dash', 'armor'], box: { x: -10, y: -56, w: 64, h: 52 }, hit: hit(3, 14, 20, 45, { rehit: 8 }),
        finisher: { ticks: 5, vel: { x: 2, y: 0 }, box: { x: 4, y: -54, w: 52, h: 48 }, hit: hit(6, 30, 56, 45) },
      }),
      motion: 'df', button: 'k', easy: 'd', botUse: 'approach',
    },
  ],
  recovery: rec({
    name: 'Barber Pole Vault', style: 'burst', startup: 6, recovery: 18, ticks: 16, vel: { x: 3.5, y: -14 }, cue: 'ian_pole_vault',
    hit: hit(6, 28, 55, 80), box: { x: -20, y: -66, w: 44, h: 66 },
  }),
  weapon: {
    // Scissor Snip: a pair of shears that fly a short way and bite once. Short range, quick and sharp.
    built: proj({
      name: 'Scissor Snip', startup: 7, recovery: 12, cooldown: 20, cue: 'ian_scissors', sfx: 'whoosh',
      sprite: 'arena_proj_scissors', w: 26, h: 18, speed: 8.5, life: 24, maxPerOwner: 2, offset: { x: 30, y: -38 },
      hit: hit(5, 18, 30, 30, { hitstop: 4 }),
    }),
    ammo: 5, refill: 65, botUse: 'close',
  },
  ability: { type: 'meterGain', name: 'Proud of My Work', value: 1.2 },
  super: superRush({
    name: 'Full Makeover', cue: 'ian_super', speed: 6.5, ticks: 24,
    hits: hit(5, 8, 6, 25, { rehit: 6, hitstop: 3, chip: 1 }),
    last: { hit: hit(16, 45, 62, 55, { hitstop: 10, chip: 3 }), box: { x: 0, y: -76, w: 60, h: 76 } },
  }),
  finisher: {
    name: 'A Little Off the Top', motion: 'df', button: 'hk', caption: 'arena.gag.ian',
    steps: [
      { ticks: 26, winner: 'throw_0', loser: 'hurt_0', sfx: 'whoosh' },
      { ticks: 30, winner: 'special_1', loser: 'hurt_0', prop: 'arena_prop_barber_chair', propAt: 'loser', fx: 'sparkle', sfx: 'whoosh' },
      { ticks: 34, winner: 'action_0', loser: 'hurt_0', prop: 'arena_prop_barber_chair', propAt: 'loser', fx: 'dust', sfx: 'break', shake: true },
      { ticks: 50, winner: 'victory_1', loser: 'ko_0', fx: 'confetti', sfx: 'cheer' },
    ],
  },
  throwName: 'Hair Toss',
});
