/** Lone Wolfgang — medium one-man army: exploding arrows, a fencing lunge, a metronome mine. */
import { buildKit, dash, hit, proj, rec, trap } from './templates';

export const wolfgang = buildKit({
  id: 'wolfgang',
  name: 'Lone Wolfgang',
  weightClass: 'M',
  speed: 3,
  normals: { power: 1.03, reach: 6, lag: 1 },
  heavy: {
    name: 'Crescendo', startup: 9, active: 5, recovery: 21,
    box: { x: 6, y: -72, w: 58, h: 70 }, damage: 17, kbBase: 38, kbGrowth: 98, angle: 55,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'wolfgang_violin_smash' },
  },
  // One slow-ish arrow that bursts on whatever it touches: a zoning tool you can read.
  nspec: proj({
    name: 'Explosive Sonata', startup: 14, recovery: 16, cooldown: 90, cue: 'wolfgang_sonata', sfx: 'shoot',
    sprite: 'arena_proj_bowarrow', w: 20, h: 8, speed: 7.5, life: 60, maxPerOwner: 2, offset: { x: 30, y: -38 },
    hit: hit(3, 14, 22, 25, { hitstop: 3 }),
    explode: { sprite: 'arena_fx_sonata_blast', w: 56, h: 52, hit: hit(7, 30, 55, 50) },
  }),
  sspec: dash({
    name: 'Allegro', startup: 7, recovery: 14, ticks: 10, speed: 10, cooldown: 70, cue: 'wolfgang_allegro',
    box: { x: 6, y: -46, w: 56, h: 16 }, hit: hit(8, 28, 50, 35),
  }),
  uspec: rec({
    name: 'High C', style: 'burst', startup: 6, recovery: 18, ticks: 16, vel: { x: 1, y: -14 }, cue: 'wolfgang_high_c',
    blast: { sprite: 'arena_fx_high_c', w: 56, h: 40, hit: hit(5, 26, 40, 80) },
  }),
  // A mine that ticks for a while, then blasts on its own if nobody steps on it.
  dspec: trap({
    name: 'Encore', startup: 12, recovery: 16, cooldown: 220, cue: 'wolfgang_encore',
    sprite: 'arena_trap_metronome', effect: 'mine', w: 20, h: 26, life: 170, delay: 36, once: true, maxPerOwner: 2,
    offset: { x: 34, y: -13 }, hit: hit(3, 12, 15, 60),
    explode: { sprite: 'arena_fx_metronome_blast', w: 76, h: 60, hit: hit(12, 38, 68, 60) },
  }),
  botHints: { nspec: 'far', sspec: 'mid', dspec: 'near' },
  botUse: { nspec: 'zone', sspec: 'approach', dspec: 'zone' },
});
