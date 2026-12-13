/** Ian the Barber-ian — big and strong: pushing blow dry, spinning scissors, pole vault, sticky hairspray. */
import { buildKit, cone, dash, hit, rec, trap } from './templates';

export const ian = buildKit({
  id: 'ian',
  name: 'Ian the Barber-ian',
  weightClass: 'H',
  speed: 3,
  normals: { power: 1.1, reach: 8, lag: 1.15 },
  heavy: {
    name: 'The Big Snip', startup: 11, active: 4, recovery: 24,
    box: { x: 8, y: -56, w: 76, h: 46 }, damage: 19, kbBase: 41, kbGrowth: 99, angle: 40,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'ian_big_snip' },
  },
  // Pure wind: barely any damage, a lot of push. Keeps shots and rushers off him.
  nspec: cone({
    name: 'Blow Dry', startup: 12, recovery: 14, cooldown: 110, cue: 'ian_blow_dry',
    ticks: 40, box: { x: 4, y: -56, w: 90, h: 52 }, damage: 1, rehit: 6, push: 12, angle: 5,
  }),
  // Spinning scissors with armour: his answer to being shot.
  sspec: dash({
    name: 'Close Shave', startup: 11, recovery: 20, ticks: 22, speed: 6, armor: 8, cooldown: 130, cue: 'ian_close_shave',
    tags: ['dash', 'armor'], box: { x: -10, y: -56, w: 64, h: 52 }, hit: hit(3, 14, 20, 45, { rehit: 8 }),
    finisher: { ticks: 5, vel: { x: 2, y: 0 }, box: { x: 4, y: -54, w: 52, h: 48 }, hit: hit(6, 32, 60, 45) },
  }),
  uspec: rec({
    name: 'Barber Pole Vault', style: 'burst', startup: 6, recovery: 18, ticks: 16, vel: { x: 3.5, y: -14 }, cue: 'ian_pole_vault',
    hit: hit(6, 28, 55, 80), box: { x: -20, y: -66, w: 44, h: 66 },
  }),
  dspec: trap({
    name: 'Hairspray', startup: 10, recovery: 16, cooldown: 260, cue: 'ian_hairspray',
    sprite: 'arena_trap_hairspray', effect: 'cloud', w: 80, h: 70, life: 240, delay: 10, offset: { x: 46, y: -35 }, maxPerOwner: 1,
    ground: 'stop', gravity: 0.2, hit: hit(1, 0, 0, 85, { fixedKb: 4, rehit: 14, status: { kind: 'slow', ticks: 60 } }),
  }),
  botHints: { nspec: 'near', sspec: 'mid', dspec: 'near' },
  botUse: { nspec: 'defend', sspec: 'approach', dspec: 'zone' },
});
