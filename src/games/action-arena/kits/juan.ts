/** The Chosen Juan — light glitch hacker: skipping cube, blink-through dash, blink upward, matrix counter. */
import { buildKit, counter, hit, proj, tele } from './templates';

export const juan = buildKit({
  id: 'juan',
  name: 'The Chosen Juan',
  weightClass: 'L',
  speed: 4,
  normals: { power: 1.05, reach: 3, lag: 0.9 },
  heavy: {
    name: 'Deja Vu', startup: 8, active: 5, recovery: 20,
    box: { x: 8, y: -52, w: 46, h: 34 }, damage: 16, kbBase: 38, kbGrowth: 97, angle: 40,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'juan_double_palm' },
  },
  // The cube clips through the first foe it hits ("glitch"), so it can tag two players in a line.
  nspec: proj({
    name: 'Glitch Shot', startup: 11, recovery: 14, cooldown: 80, cue: 'juan_glitch', sfx: 'shoot',
    sprite: 'arena_proj_pixelcube', w: 16, h: 16, speed: 6, life: 70, pierce: 1, maxPerOwner: 2,
    hit: hit(5, 18, 32, 30),
  }),
  // Blink through the foe; the hit lands late along the path.
  sspec: tele({
    name: 'Lag Dash', startup: 8, recovery: 14, dist: 130, delay: 12, cooldown: 100, cue: 'juan_lag_dash',
    sprite: 'arena_fx_lag', hit: hit(9, 32, 60, 40),
  }),
  uspec: tele({
    name: 'Upload', startup: 6, recovery: 14, dist: 30, dy: -150, delay: 0, cue: 'juan_upload',
    sprite: 'arena_fx_upload', asRecovery: true,
  }),
  dspec: counter({
    name: 'Lean Back', startup: 4, window: 20, whiff: 28, teleport: 'none', cooldown: 170, cue: 'juan_lean_back',
    retaliation: { name: 'Matrix Kick', startup: 4, box: { x: 0, y: -50, w: 56, h: 30 }, hit: hit(10, 34, 65, 40), recovery: 16 },
  }),
  botHints: { nspec: 'far', sspec: 'mid', dspec: 'react' },
  botUse: { nspec: 'zone', sspec: 'approach', dspec: 'defend' },
});
