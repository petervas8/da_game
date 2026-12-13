/** John McPain — medium all-rounder: pistol zoning, a crawl under shots, an explosive office chair. */
import { buildKit, dash, hit, proj, rec, trap } from './templates';

export const mcpain = buildKit({
  id: 'mcpain',
  name: 'John McPain',
  weightClass: 'M',
  speed: 3,
  normals: { power: 1.08, reach: 4, lag: 1 },
  heavy: {
    name: 'Bad Day Haymaker', startup: 9, active: 4, recovery: 20, lunge: 2.5,
    box: { x: 8, y: -50, w: 46, h: 30 }, damage: 17, kbBase: 38, kbGrowth: 98, angle: 40,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'mcpain_haymaker' },
  },
  nspec: proj({
    name: 'Taped Backup', startup: 8, recovery: 14, cooldown: 70, cue: 'mcpain_pistol', sfx: 'shoot',
    sprite: 'arena_proj_bullet', w: 12, h: 6, speed: 7, life: 60, shots: 3, interval: 8, maxPerOwner: 3,
    hit: hit(3, 14, 22, 20, { hitstop: 3 }),
  }),
  sspec: dash({
    name: 'Vent Crawl', startup: 6, recovery: 10, ticks: 24, speed: 5.5, low: true, cooldown: 60, cue: 'mcpain_crawl',
    finisher: { ticks: 6, vel: { x: 2, y: -3 }, box: { x: 4, y: -56, w: 34, h: 50 }, hit: hit(8, 32, 60, 70) },
  }),
  uspec: rec({
    name: 'Fire Hose Swing', style: 'tether', startup: 5, recovery: 18, ticks: 22, range: 190, speed: 11,
    fallback: { x: 2, y: -12 }, hit: hit(6, 26, 50, 70), box: { x: -10, y: -60, w: 44, h: 50 }, cue: 'mcpain_hose',
  }),
  dspec: trap({
    name: 'Office Chair Express', startup: 12, recovery: 16, cooldown: 240, cue: 'mcpain_chair',
    sprite: 'arena_trap_chair', effect: 'roller', w: 28, h: 28, life: 150, delay: 6, once: true,
    vel: { x: 5, y: 0 }, offset: { x: 26, y: -16 },
    hit: hit(4, 20, 20, 50),
    explode: { sprite: 'arena_fx_explosion_small', w: 72, h: 64, hit: hit(13, 40, 75, 55) },
  }),
  botHints: { nspec: 'far', sspec: 'mid', dspec: 'mid' },
  botUse: { nspec: 'zone', sspec: 'approach', dspec: 'zone' },
});
