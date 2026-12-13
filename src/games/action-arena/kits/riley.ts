/** Ripsaw Riley — medium mechanic: blowtorch, armoured forklift grab, thruster pack, vacuum airlock. */
import { buildKit, cone, grab, hit, pull, rec } from './templates';

export const riley = buildKit({
  id: 'riley',
  name: 'Ripsaw Riley',
  weightClass: 'M',
  speed: 3,
  normals: { power: 1.18, reach: 5, lag: 1.0 },
  heavy: {
    name: 'Loader Lariat', startup: 10, active: 6, recovery: 21, lunge: 2,
    box: { x: 0, y: -54, w: 80, h: 30 }, damage: 17, kbBase: 39, kbGrowth: 99, angle: 38,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'riley_lariat' },
  },
  nspec: cone({
    name: 'Blowtorch', startup: 10, recovery: 14, cooldown: 100, cue: 'riley_torch',
    ticks: 34, box: { x: 8, y: -46, w: 66, h: 32 }, damage: 1.7, rehit: 6, push: 5,
    status: { kind: 'burn', ticks: 60 },
  }),
  // Charges with armour (her answer to shots), grabs, then tosses.
  sspec: grab({
    name: 'Forklift', startup: 10, active: 14, whiff: 24, cooldown: 130, cue: 'riley_forklift', lunge: 5, armor: 6,
    tags: ['grab', 'armor'], reachBox: { x: 6, y: -52, w: 40, h: 46 }, hold: { x: 34, y: -26 },
    throwName: 'Toss', throwDelay: 14, throwHit: hit(13, 40, 74, 42), throwRecovery: 18,
  }),
  uspec: rec({
    name: 'Thruster Pack', style: 'thrust', startup: 6, recovery: 16, ticks: 34, speed: 5, accel: 0.45, cue: 'riley_thrusters',
    hit: hit(4, 20, 30, 80), box: { x: -18, y: -60, w: 36, h: 60 },
  }),
  dspec: pull({
    name: 'Airlock', startup: 12, recovery: 24, cooldown: 240, cue: 'riley_airlock',
    ticks: 36, radius: 150, strength: 1.8, blastBox: { x: -50, y: -60, w: 100, h: 64 },
    blast: hit(12, 40, 70, 60, { dir: 'position' }),
  }),
  botHints: { nspec: 'near', sspec: 'mid', dspec: 'mid' },
  botUse: { nspec: 'approach', sspec: 'approach', dspec: 'punish' },
});
