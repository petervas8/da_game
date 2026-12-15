/**
 * DeadFool (v2) — light, very fast trickster. A returning rubber chicken, banana-peel traps, a
 * teleporting counter, a confetti pop-gun that slows. Air-dash lets him change his mind mid-jump.
 * Super: breaks the fourth wall (blinks behind you and bonks). Finisher: a very large chicken.
 */
import { boom, counter, dash, hit, proj, rec, tele } from './templates';
import { buildKitV2 } from './v2';

const superMove = tele({
  name: 'Fourth Wall Break', startup: 8, recovery: 22, dist: 150, delay: 10, sprite: 'arena_fx_confetti', behindTarget: 260,
  hit: hit(10, 24, 30, 50, { hitstop: 4 }),
  strike: { startup: 6, ticks: 6, box: { x: 4, y: -60, w: 54, h: 56 }, hit: hit(16, 46, 70, 55, { hitstop: 10, chip: 3 }) },
});

export const deadfool = buildKitV2({
  id: 'deadfool',
  name: 'DeadFool',
  weightClass: 'L',
  speed: 5,
  normals: {
    power: 1.0, reach: 3, lag: 1.0,
    names: { lp: 'Cheap Shot', hp: 'Squeaky Cross', lk: 'Punt', hk: 'Showboat Kick', cr_hk: 'Banana Sweep' },
  },
  signature: {
    name: 'Punchline', startup: 8, active: 5, recovery: 22,
    box: { x: 16, y: -50, w: 74, h: 28 }, damage: 16, kbBase: 37, kbGrowth: 96, angle: 38,
    cue: { sfx: 'bounce', voice: 'attack', cue: 'deadfool_spring_glove' },
  },
  strings: [
    { name: 'Setup, Setup, Punchline', buttons: ['lp', 'lp', 'hp'] },
    { name: 'Mallet Time', buttons: ['lk', 'hp'], ender: {
      name: 'Squeaky Mallet', startup: 9, active: 4, recovery: 18, box: { x: 8, y: -62, w: 46, h: 42 },
      hit: hit(9, 34, 60, 60, { hitstop: 6, level: 'overhead' }), pose: ['special_0', 'attack_1'], cue: { cue: 'deadfool_spring_glove' },
    } },
    { name: 'Cartwheel Kick', buttons: ['lk', 'lk', 'hk'], ender: {
      name: 'Cartwheel', startup: 7, active: 6, recovery: 15, box: { x: -18, y: -52, w: 58, h: 36 },
      hit: hit(7, 26, 46, 45, { rehit: 6 }), pose: ['kick_0', 'kick_1'],
    } },
  ],
  specials: [
    {
      // back, forward + punch: a rubber chicken that flies out and comes back
      built: boom({
        name: 'Rubber Chicken', startup: 9, recovery: 14, cooldown: 100, cue: 'deadfool_chicken', sfx: 'whoosh',
        sprite: 'arena_proj_chicken', w: 22, h: 16, speed: 7, outTicks: 26, returnSpeed: 8, life: 140,
        hit: hit(4, 22, 42, 40),
      }),
      motion: 'bf', button: 'p', easy: 'f', botUse: 'zone',
    },
    {
      // down, back + kick: if hit, he appears behind the attacker and bonks
      built: counter({
        name: 'Plot Armor', startup: 3, window: 16, whiff: 28, teleport: 'behind', cooldown: 260, cue: 'deadfool_plot_armor',
        retaliation: { name: 'Bonk', startup: 4, box: { x: 4, y: -54, w: 46, h: 44 }, hit: hit(9, 36, 70, 45), recovery: 14 },
      }),
      motion: 'db', button: 'k', easy: 'b', botUse: 'defend',
    },
    {
      // down, forward + kick: a banana slide that leaves the peel behind
      built: dash({
        name: 'Pratfall', startup: 6, recovery: 14, ticks: 18, speed: 7.5, low: true, cooldown: 170, cue: 'deadfool_pratfall',
        tags: ['dash', 'trap'], box: { x: -4, y: -24, w: 40, h: 24 }, hit: hit(7, 30, 50, 75),
        trail: {
          kind: 'trap', sprite: 'arena_trap_peel', w: 22, h: 10, offset: { x: -10, y: -5 }, life: 240, delay: 24,
          gravity: 0.6, maxFall: 10, ground: 'stop', reflectable: false, maxPerOwner: 1,
          hit: hit(2, 0, 0, 80, { fixedKb: 20, status: { kind: 'slip', ticks: 26 } }),
          trap: { effect: 'slip', once: true },
        },
      }),
      motion: 'df', button: 'k', easy: 'd', botUse: 'approach',
    },
  ],
  recovery: rec({
    name: 'Confetti Cannon', style: 'burst', startup: 5, recovery: 18, ticks: 16, vel: { x: 1.5, y: -15 }, cue: 'deadfool_confetti',
    blast: { sprite: 'arena_fx_confetti', w: 64, h: 40, hit: hit(6, 30, 40, 60) },
  }),
  weapon: {
    // Pop-gun: two quick confetti pellets that gum up a runner (short slow). Plenty of ammo.
    built: proj({
      name: 'Confetti Pop-Gun', startup: 6, recovery: 10, cooldown: 30, cue: 'deadfool_popgun', sfx: 'shoot',
      sprite: 'arena_proj_confetti', w: 12, h: 10, speed: 8, vy: -0.8, gravity: 0.05, life: 55, shots: 2, interval: 4, maxPerOwner: 4,
      hit: hit(2, 10, 8, 25, { hitstop: 2, status: { kind: 'slow', ticks: 10 } }),
    }),
    ammo: 5, refill: 80, botUse: 'zone',
  },
  ability: { type: 'airDash', name: 'Cartoon Physics', value: 1.7 },
  super: superMove,
  finisher: {
    name: 'Please Clap', motion: 'db', button: 'hp', caption: 'arena.gag.deadfool',
    steps: [
      { ticks: 24, winner: 'throw_0', loser: 'hurt_0', sfx: 'whoosh' },
      { ticks: 26, winner: 'special_1', loser: 'hurt_0', prop: 'arena_prop_chicken_big', propAt: 'above', sfx: 'whoosh' },
      { ticks: 32, winner: 'action_0', loser: 'ko_0', prop: 'arena_prop_chicken_big', propAt: 'loser', fx: 'dust', sfx: 'bounce', shake: true },
      { ticks: 50, winner: 'victory_1', loser: 'ko_0', prop: 'arena_prop_chicken_big', propAt: 'loser', fx: 'confetti', sfx: 'cheer' },
    ],
  },
  throwName: 'Wedgie Toss',
});
