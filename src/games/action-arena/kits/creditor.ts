/** The Creditor — medium hunter: telegraphed stapler shot, rooting net, cloak leap, growing beacon. */
import { buildKit, hit, proj, rec, trap } from './templates';

export const creditor = buildKit({
  id: 'creditor',
  name: 'The Creditor',
  weightClass: 'M',
  speed: 3,
  normals: { power: 1.2, reach: 4, lag: 1 },
  heavy: {
    name: 'Final Notice', startup: 10, active: 5, recovery: 22,
    box: { x: 4, y: -82, w: 46, h: 78 }, damage: 17, kbBase: 39, kbGrowth: 99, angle: 75,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'creditor_uppercut' },
  },
  // Long wind-up with laser dots on the target (the cue), then one fast shot.
  nspec: proj({
    name: 'Stapler Cannon', startup: 18, recovery: 18, cooldown: 120, cue: 'creditor_stapler', sfx: 'shoot',
    sprite: 'arena_proj_staple', w: 14, h: 6, speed: 9.5, life: 50, maxPerOwner: 1,
    hit: hit(10, 32, 54, 25, { hitstop: 4 }),
  }),
  // Slow net: roots the target (short) so the follow-up lands.
  sspec: proj({
    name: 'Repo Net', startup: 14, recovery: 18, cooldown: 160, cue: 'creditor_net', sfx: 'whoosh',
    sprite: 'arena_proj_net', w: 30, h: 26, speed: 5.5, life: 60, maxPerOwner: 1,
    hit: hit(3, 8, 0, 30, { status: { kind: 'root', ticks: 45 } }),
  }),
  uspec: rec({
    name: 'Cloak Leap', style: 'burst', startup: 5, recovery: 16, ticks: 16, vel: { x: 4.2, y: -12.5 }, cue: 'creditor_cloak',
  }),
  // The beacon grows while it waits: touch it early and it is weak, wait and it is a big blast.
  dspec: trap({
    name: 'Compound Interest', startup: 11, recovery: 15, cooldown: 260, cue: 'creditor_beacon',
    sprite: 'arena_trap_beacon', effect: 'beacon', w: 28, h: 28, life: 240, delay: 20, growth: 1.5, maxPerOwner: 1,
    offset: { x: 36, y: -14 }, hit: hit(3, 14, 20, 60),
    explode: { sprite: 'arena_fx_beacon_blast', w: 96, h: 84, hit: hit(8, 34, 60, 60) },
  }),
  botHints: { nspec: 'far', sspec: 'mid', dspec: 'near' },
  botUse: { nspec: 'zone', sspec: 'approach', dspec: 'zone' },
});
