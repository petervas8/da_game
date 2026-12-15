/**
 * Tuxinator (v2) — heavy open-source muscle. Plays like a wall: armour on his big hits, a 3-second
 * "Root Access" armour special, a low penguin slide and a shockwave. His weapon is a slow lobbed Fork
 * Bomb (few shots, big blast). Super: a full-system takeover. Finisher: the server rack of doom.
 */
import { arc, armor, dash, hit, rec, slam } from './templates';
import { buildKitV2, superRush } from './v2';

export const tuxinator = buildKitV2({
  id: 'tuxinator',
  name: 'Tuxinator',
  weightClass: 'H',
  speed: 2,
  normals: {
    power: 1.07, reach: 4, lag: 1.1,
    names: { lp: 'Cursor Jab', hp: 'Root Cross', hk: 'Boot Loader', cr_hp: 'Uptime Uppercut', cr_hk: 'Penguin Trip' },
  },
  signature: {
    name: 'Sudo Punch', startup: 10, active: 4, recovery: 22, lunge: 3,
    box: { x: 8, y: -50, w: 50, h: 30 }, damage: 18, kbBase: 40, kbGrowth: 100, angle: 35,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'tux_sudo_punch' },
  },
  strings: [
    { name: 'Open Source', buttons: ['lp', 'lp', 'hp'] },
    { name: 'Pipe and Grep', buttons: ['lp', 'hp'], ender: {
      name: 'Grep Hook', startup: 9, active: 4, recovery: 18, box: { x: 6, y: -56, w: 50, h: 34 },
      hit: hit(9, 34, 62, 40, { hitstop: 6 }), pose: ['special_0', 'attack_1'], cue: { cue: 'tux_sudo_punch' },
    } },
    { name: 'Waddle Kick', buttons: ['lk', 'hk'] },
  ],
  specials: [
    {
      // down, back + punch: short super armour. Shots and jabs just bounce off.
      built: armor({ name: 'Root Access', startup: 10, recovery: 10, ticks: 120, power: 12, cooldown: 480, cue: 'tux_root_access' }),
      motion: 'bf', button: 'p', easy: 'f', botUse: 'defend',
    },
    {
      // down, forward + punch: stomp and a shockwave along the floor
      built: slam({
        name: 'Kernel Panic', startup: 16, recovery: 22, cooldown: 220, cue: 'tux_kernel_panic',
        impact: hit(12, 40, 80, 70, { dir: 'position' }), impactBox: { x: -40, y: -36, w: 80, h: 38 },
        wave: { sprite: 'arena_wave_kernel', w: 28, h: 20, speed: 6, life: 40, hit: hit(7, 30, 50, 65) },
      }),
      motion: 'db', button: 'p', easy: 'b', botUse: 'punish',
    },
    {
      // back, forward + kick: low slide that ducks shots
      built: dash({
        name: 'Penguin Slide', startup: 7, recovery: 14, ticks: 22, speed: 8, low: true, cooldown: 60,
        box: { x: -4, y: -24, w: 44, h: 24 }, hit: hit(8, 32, 55, 30), cue: 'tux_slide',
      }),
      motion: 'df', button: 'k', easy: 'd', botUse: 'approach',
    },
  ],
  recovery: rec({
    name: 'Reboot', style: 'burst', startup: 4, recovery: 20, ticks: 16, vel: { x: 2, y: -14.5 },
    hit: hit(8, 30, 60, 80), box: { x: -22, y: -66, w: 44, h: 66 }, cue: 'tux_reboot',
  }),
  weapon: {
    // Fork Bomb: a slow lob that bursts. Only three in the clip and a long refill: place it, don't spam it.
    built: arc({
      name: 'Fork Bomb', startup: 12, recovery: 14, cooldown: 36, cue: 'tux_fork_bomb', sfx: 'shoot',
      sprite: 'arena_proj_forkbomb', w: 16, h: 16, vel: { x: 5, y: -4 }, gravity: 0.3, fuse: 55,
      blast: { sprite: 'arena_fx_explosion_small', w: 60, h: 52, hit: hit(8, 32, 60, 55) },
    }),
    ammo: 3, refill: 130, botUse: 'zone',
  },
  ability: { type: 'heavyArmor', name: 'Kernel Hardening', value: 9 },
  super: superRush({
    name: 'Full System Takeover', cue: 'tux_super', speed: 6, ticks: 24, armor: true,
    hits: hit(5, 8, 6, 20, { rehit: 6, hitstop: 3, chip: 1 }),
    last: { hit: hit(18, 48, 70, 55, { hitstop: 10, chip: 3 }), box: { x: 0, y: -74, w: 58, h: 74 } },
  }),
  finisher: {
    name: 'Access Denied', motion: 'bf', button: 'hp', caption: 'arena.gag.tuxinator',
    steps: [
      { ticks: 24, winner: 'throw_0', loser: 'hurt_0', sfx: 'whoosh' },
      { ticks: 28, winner: 'special_1', loser: 'hurt_0', prop: 'arena_prop_server_rack', propAt: 'above', sfx: 'alarm' },
      { ticks: 32, winner: 'action_0', loser: 'hidden', prop: 'arena_prop_server_rack', propAt: 'loser', fx: 'smoke', sfx: 'hit_heavy', shake: true },
      { ticks: 50, winner: 'victory_1', loser: 'hidden', fx: 'confetti', sfx: 'cheer' },
    ],
  },
  throwName: 'Pipe Dream Toss',
});
