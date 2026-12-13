/** Tuxinator — heavy, slow, open-source muscle. Armour and a shockwave instead of projectiles. */
import { armor, buildKit, dash, hit, rec, slam } from './templates';

export const tuxinator = buildKit({
  id: 'tuxinator',
  name: 'Tuxinator',
  weightClass: 'H',
  speed: 2,
  normals: { power: 1.07, reach: 4, lag: 1.15 },
  heavy: {
    name: 'Sudo Punch', startup: 10, active: 4, recovery: 22, lunge: 3,
    box: { x: 8, y: -50, w: 50, h: 30 }, damage: 18, kbBase: 40, kbGrowth: 100, angle: 35,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'tux_sudo_punch' },
  },
  // Root Access: short super armour. His answer to projectiles and jab spam.
  nspec: armor({ name: 'Root Access', startup: 10, recovery: 10, ticks: 180, power: 12, cooldown: 600, cue: 'tux_root_access' }),
  sspec: dash({
    name: 'Penguin Slide', startup: 7, recovery: 14, ticks: 22, speed: 8, low: true, cooldown: 60,
    box: { x: -4, y: -24, w: 44, h: 24 }, hit: hit(8, 32, 55, 30), cue: 'tux_slide',
  }),
  uspec: rec({
    name: 'Reboot', style: 'burst', startup: 4, recovery: 20, ticks: 16, vel: { x: 2, y: -14.5 },
    hit: hit(8, 30, 60, 80), box: { x: -22, y: -66, w: 44, h: 66 }, cue: 'tux_reboot',
  }),
  dspec: slam({
    name: 'Kernel Panic', startup: 16, recovery: 22, cooldown: 220, cue: 'tux_kernel_panic',
    impact: hit(12, 40, 80, 70, { dir: 'position' }), impactBox: { x: -40, y: -36, w: 80, h: 38 },
    wave: { sprite: 'arena_wave_kernel', w: 28, h: 20, speed: 6, life: 40, hit: hit(7, 30, 50, 65) },
  }),
  botHints: { nspec: 'near', sspec: 'mid', dspec: 'mid' },
  botUse: { nspec: 'approach', sspec: 'approach', dspec: 'punish' },
});
