/** RoboChop — slow heavy lawman: taser dart, lunging chop, jet boots, a wall that blocks shots. */
import { buildKit, dash, hit, proj, rec, trap } from './templates';

export const robochop = buildKit({
  id: 'robochop',
  name: 'RoboChop',
  weightClass: 'H',
  speed: 2,
  normals: { power: 1.13, reach: 5, lag: 1.2 },
  heavy: {
    name: "Citizen's Arrest", startup: 11, active: 5, recovery: 23,
    box: { x: 10, y: -82, w: 50, h: 80 }, damage: 18, kbBase: 38, kbGrowth: 99, angle: 70,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'robochop_overhead' },
  },
  nspec: proj({
    name: 'Taser Dart', startup: 12, recovery: 14, cooldown: 120, cue: 'robochop_taser', sfx: 'shoot',
    sprite: 'arena_proj_dart', w: 14, h: 8, speed: 7.5, life: 60, maxPerOwner: 1,
    hit: hit(3, 6, 10, 20, { status: { kind: 'stun', ticks: 24 } }),
  }),
  sspec: dash({
    name: 'Board Breaker', startup: 12, recovery: 20, ticks: 14, speed: 6, cooldown: 90, cue: 'robochop_board_breaker',
    box: { x: 6, y: -62, w: 54, h: 50 }, hit: hit(11, 36, 70, 50),
  }),
  uspec: rec({
    name: 'Jet Boots', style: 'thrust', startup: 6, recovery: 16, ticks: 22, speed: 6, accel: 0.5, cue: 'robochop_jets',
    hit: hit(3, 14, 20, 85), box: { x: -18, y: -30, w: 36, h: 40 },
  }),
  // Walls stop shots and shove foes who walk into them.
  dspec: trap({
    name: 'Riot Wall', startup: 12, recovery: 16, cooldown: 240, cue: 'robochop_riot_wall',
    sprite: 'arena_trap_riotwall', effect: 'wall', w: 16, h: 70, life: 240, delay: 0, offset: { x: 44, y: -35 }, maxPerOwner: 1,
    blocksProjectiles: true, hit: hit(3, 12, 0, 70, { fixedKb: 14, rehit: 20 }),
  }),
  botHints: { nspec: 'far', sspec: 'mid', dspec: 'near' },
  botUse: { nspec: 'zone', sspec: 'approach', dspec: 'defend' },
});
