/**
 * The Germinator (v2) — slow, heavy cleaner who controls space instead of racing. A pushing spray, a
 * slippery wet floor, an armoured reflecting bubble. R1 is a foam cannon: a long arc of slowing foam.
 * Slowly heals when left alone ("Self-Cleaning"). Super: a full wash cycle. Finisher: a giant bucket.
 */
import { cone, dash, hit, proj, rec, reflect } from './templates';
import { buildKitV2, superRush } from './v2';

export const germinator = buildKitV2({
  id: 'germinator',
  name: 'The Germinator',
  weightClass: 'H',
  speed: 2,
  normals: {
    power: 1.2, reach: 4, lag: 1.0,
    names: { lp: 'Sponge Jab', hp: 'Mop Cross', hk: 'Scrub Boot', cr_hp: 'Bucket Uppercut', cr_hk: 'Mop Sweep' },
  },
  signature: {
    name: 'Deep Clean', startup: 11, active: 6, recovery: 24,
    box: { x: 6, y: -60, w: 74, h: 58 }, damage: 19, kbBase: 42, kbGrowth: 100, angle: 38,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'germ_mop' },
  },
  strings: [
    { name: 'Wipe Down', buttons: ['lp', 'lp', 'hp'] },
    { name: 'Spin Cycle', buttons: ['lp', 'hp'], ender: {
      name: 'Mop Spin', startup: 9, active: 6, recovery: 18, box: { x: -30, y: -50, w: 80, h: 40 },
      hit: hit(7, 28, 50, 45, { rehit: 5 }), pose: ['kick_0', 'kick_1'], cue: { cue: 'germ_mop' },
    } },
    { name: 'Boot Wash', buttons: ['lk', 'lk', 'hk'] },
  ],
  specials: [
    {
      // back, forward + punch: a pushing spray. Walls foes off, builds no damage fast.
      built: cone({
        name: 'Sanitizer Spray', startup: 10, recovery: 14, cooldown: 90, cue: 'germ_spray',
        ticks: 28, box: { x: 6, y: -48, w: 78, h: 36 }, damage: 2.9, rehit: 7, push: 6,
      }),
      motion: 'bf', button: 'p', easy: 'f', botUse: 'close',
    },
    {
      // down, back + kick: armoured bubble that returns shots and pops with a shove
      built: reflect({
        name: 'Quarantine', startup: 8, recovery: 20, ticks: 40, cooldown: 360, cue: 'germ_quarantine',
        tags: ['armor', 'reflect'], armor: 8, box: { x: -36, y: -66, w: 72, h: 70 }, speedMul: 1.0,
        pop: { ticks: 4, box: { x: -44, y: -74, w: 88, h: 78 }, hit: hit(10, 38, 68, 45, { dir: 'position' }) },
      }),
      motion: 'db', button: 'k', easy: 'b', botUse: 'defend',
    },
    {
      // down, forward + kick: slide that leaves a puddle behind
      built: dash({
        name: 'Wet Floor', startup: 9, recovery: 16, ticks: 20, speed: 8, low: true, cooldown: 120, cue: 'germ_wet_floor',
        tags: ['dash', 'trap'], box: { x: -4, y: -24, w: 44, h: 24 }, hit: hit(9, 36, 62, 40),
        trail: {
          kind: 'trap', sprite: 'arena_trap_puddle', w: 46, h: 8, offset: { x: -16, y: -4 }, life: 300, delay: 12,
          gravity: 0.6, maxFall: 10, ground: 'stop', reflectable: false, maxPerOwner: 1,
          hit: hit(1, 0, 0, 80, { fixedKb: 10, status: { kind: 'slip', ticks: 24 }, rehit: 50 }),
          trap: { effect: 'slip' },
        },
      }),
      motion: 'df', button: 'k', easy: 'd', botUse: 'approach',
    },
  ],
  recovery: rec({
    name: 'Steam Jet', style: 'burst', startup: 6, recovery: 18, ticks: 16, vel: { x: 1, y: -14.5 }, cue: 'germ_steam',
    blast: { sprite: 'arena_fx_steam', w: 44, h: 44, hit: hit(4, 20, 30, 85) },
  }),
  weapon: {
    // Foam Cannon: a short stream of foam balls on a low arc. Weak hits, but each one slows.
    built: proj({
      name: 'Foam Cannon', startup: 8, recovery: 12, cooldown: 26, cue: 'germ_foam', sfx: 'shoot',
      sprite: 'arena_proj_foam', w: 14, h: 12, speed: 6.5, vy: -1.2, gravity: 0.08, life: 50, shots: 3, interval: 3, maxPerOwner: 4,
      offset: { x: 30, y: -44 }, hit: hit(2, 8, 8, 25, { hitstop: 2, status: { kind: 'slow', ticks: 30 } }),
    }),
    ammo: 5, refill: 70, botUse: 'zone',
  },
  ability: { type: 'regen', name: 'Self-Cleaning', value: 1 },
  super: superRush({
    name: 'Full Wash Cycle', cue: 'germ_super', speed: 5, ticks: 26,
    box: { x: -10, y: -64, w: 80, h: 64 },
    hits: hit(4, 6, 4, 25, { rehit: 6, hitstop: 3, chip: 1 }),
    last: { hit: hit(16, 44, 66, 60, { hitstop: 10, chip: 3 }), box: { x: -6, y: -80, w: 66, h: 80 } },
  }),
  finisher: {
    name: 'Rinse and Repeat', motion: 'df', button: 'hk', caption: 'arena.gag.germinator',
    steps: [
      { ticks: 24, winner: 'throw_0', loser: 'hurt_0', sfx: 'whoosh' },
      { ticks: 28, winner: 'special_1', loser: 'hurt_0', prop: 'arena_prop_bucket', propAt: 'above', sfx: 'whoosh' },
      { ticks: 30, winner: 'action_0', loser: 'hidden', prop: 'arena_prop_bucket', propAt: 'loser', fx: 'dust', sfx: 'bounce', shake: true },
      { ticks: 50, winner: 'victory_1', loser: 'hidden', fx: 'sparkle', sfx: 'cheer' },
    ],
  },
  throwName: 'Mop Toss',
});
