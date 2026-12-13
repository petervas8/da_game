/** The Germinator — slow, heavy cleaner: pushing spray, slippery puddle, a bubble that pops. */
import { buildKit, cone, dash, hit, rec, reflect } from './templates';

export const germinator = buildKit({
  id: 'germinator',
  name: 'The Germinator',
  weightClass: 'H',
  speed: 2,
  normals: { power: 1.2, reach: 4, lag: 1.0 },
  heavy: {
    name: 'Deep Clean', startup: 11, active: 6, recovery: 24,
    box: { x: 6, y: -60, w: 74, h: 58 }, damage: 19, kbBase: 42, kbGrowth: 100, angle: 38,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'germ_mop' },
  },
  nspec: cone({
    name: 'Sanitizer Spray', startup: 10, recovery: 14, cooldown: 90, cue: 'germ_spray',
    ticks: 28, box: { x: 6, y: -48, w: 78, h: 36 }, damage: 2.9, rehit: 7, push: 6,
  }),
  // The slide hits once; the puddle it leaves behind makes foes slip.
  sspec: dash({
    name: 'Wet Floor', startup: 9, recovery: 16, ticks: 20, speed: 8, low: true, cooldown: 120, cue: 'germ_wet_floor',
    tags: ['dash', 'trap'], box: { x: -4, y: -24, w: 44, h: 24 }, hit: hit(9, 36, 62, 40),
    trail: {
      kind: 'trap', sprite: 'arena_trap_puddle', w: 46, h: 8, offset: { x: -16, y: -4 }, life: 300, delay: 12,
      gravity: 0.6, maxFall: 10, ground: 'stop', reflectable: false, maxPerOwner: 1,
      hit: hit(1, 0, 0, 80, { fixedKb: 10, status: { kind: 'slip', ticks: 24 }, rehit: 50 }),
      trap: { effect: 'slip' },
    },
  }),
  uspec: rec({
    name: 'Steam Jet', style: 'burst', startup: 6, recovery: 18, ticks: 16, vel: { x: 1, y: -14.5 }, cue: 'germ_steam',
    blast: { sprite: 'arena_fx_steam', w: 44, h: 44, hit: hit(4, 20, 30, 85) },
  }),
  // Armoured bubble that returns shots, then pops with a small shove.
  dspec: reflect({
    name: 'Quarantine', startup: 8, recovery: 20, ticks: 40, cooldown: 360, cue: 'germ_quarantine',
    tags: ['armor', 'reflect'], armor: 8, box: { x: -36, y: -66, w: 72, h: 70 }, speedMul: 1.0,
    pop: { ticks: 4, box: { x: -44, y: -74, w: 88, h: 78 }, hit: hit(10, 38, 68, 45, { dir: 'position' }) },
  }),
  botHints: { nspec: 'near', sspec: 'mid', dspec: 'react' },
  botUse: { nspec: 'approach', sspec: 'approach', dspec: 'defend' },
});
