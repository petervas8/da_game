/** DeadFool — light, very fast trickster: boomerang chicken, banana peel, rocket jump, counter. */
import { boom, buildKit, counter, dash, hit, rec } from './templates';

export const deadfool = buildKit({
  id: 'deadfool',
  name: 'DeadFool',
  weightClass: 'L',
  speed: 5,
  normals: { power: 1.06, reach: 3, lag: 0.95 },
  heavy: {
    name: 'Punchline', startup: 8, active: 5, recovery: 22,
    box: { x: 16, y: -50, w: 74, h: 28 }, damage: 16, kbBase: 37, kbGrowth: 96, angle: 38,
    cue: { sfx: 'bounce', voice: 'attack', cue: 'deadfool_spring_glove' },
  },
  nspec: boom({
    name: 'Rubber Chicken', startup: 8, recovery: 12, cooldown: 30, cue: 'deadfool_chicken', sfx: 'whoosh',
    sprite: 'arena_proj_chicken', w: 22, h: 16, speed: 7, outTicks: 26, returnSpeed: 8, life: 140,
    hit: hit(6, 22, 42, 40),
  }),
  sspec: dash({
    name: 'Pratfall', startup: 6, recovery: 14, ticks: 18, speed: 7.5, low: true, cooldown: 120, cue: 'deadfool_pratfall',
    tags: ['dash', 'trap'], box: { x: -4, y: -24, w: 40, h: 24 }, hit: hit(7, 30, 50, 75),
    trail: {
      kind: 'trap', sprite: 'arena_trap_peel', w: 22, h: 10, offset: { x: -10, y: -5 }, life: 360, delay: 20,
      gravity: 0.6, maxFall: 10, ground: 'stop', reflectable: false, maxPerOwner: 2,
      hit: hit(2, 0, 0, 80, { fixedKb: 20, status: { kind: 'slip', ticks: 26 } }),
      trap: { effect: 'slip', once: true },
    },
  }),
  uspec: rec({
    name: 'Confetti Cannon', style: 'burst', startup: 5, recovery: 18, ticks: 16, vel: { x: 1.5, y: -15 }, cue: 'deadfool_confetti',
    blast: { sprite: 'arena_fx_confetti', w: 64, h: 40, hit: hit(6, 30, 40, 60) },
  }),
  dspec: counter({
    name: 'Plot Armor', startup: 3, window: 16, whiff: 28, teleport: 'behind', cooldown: 180, cue: 'deadfool_plot_armor',
    retaliation: { name: 'Bonk', startup: 4, box: { x: 4, y: -54, w: 46, h: 44 }, hit: hit(9, 36, 70, 45), recovery: 14 },
  }),
  botHints: { nspec: 'mid', sspec: 'mid', dspec: 'react' },
  botUse: { nspec: 'zone', sspec: 'approach', dspec: 'defend' },
});
