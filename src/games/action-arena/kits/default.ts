/** Default kit: plain, honest moves. Any hero without a bespoke kit uses this. */
import { buildKit, dash, hit, proj, rec, slam } from './templates';

export const defaultKit = buildKit({
  id: 'default',
  name: 'Hero',
  weightClass: 'M',
  speed: 3,
  normals: { power: 1.05, reach: 4, lag: 1 },
  heavy: {
    name: 'Heavy Hit', startup: 9, active: 4, recovery: 20, lunge: 2,
    box: { x: 8, y: -52, w: 48, h: 34 }, damage: 17, kbBase: 39, kbGrowth: 97, angle: 40,
  },
  nspec: proj({
    name: 'Shot', startup: 10, recovery: 14, cooldown: 60, sprite: 'arena_proj_shot', w: 14, h: 10,
    speed: 6, life: 70, maxPerOwner: 2, hit: hit(5, 20, 35, 25), sfx: 'shoot',
  }),
  sspec: dash({
    name: 'Dash Strike', startup: 8, recovery: 14, ticks: 16, speed: 7, cooldown: 60,
    box: { x: 0, y: -50, w: 42, h: 44 }, hit: hit(10, 36, 64, 35),
  }),
  uspec: rec({
    name: 'Leap', style: 'burst', startup: 4, recovery: 18, ticks: 16, vel: { x: 2, y: -14.5 },
    hit: hit(6, 28, 50, 80), box: { x: -20, y: -62, w: 40, h: 62 },
  }),
  dspec: slam({
    name: 'Ground Pound', startup: 15, recovery: 22, cooldown: 180,
    impact: hit(10, 36, 70, 70, { dir: 'position' }), impactBox: { x: -36, y: -34, w: 72, h: 36 },
    wave: { sprite: 'arena_wave_dust', w: 26, h: 18, speed: 5, life: 36, hit: hit(6, 26, 40, 60) },
  }),
  botHints: { nspec: 'far', sspec: 'mid', dspec: 'mid' },
  botUse: { nspec: 'zone', sspec: 'approach', dspec: 'punish' },
});
