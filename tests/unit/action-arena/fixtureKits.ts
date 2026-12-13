/** Test fixture kits that exercise the templates the five shipped heroes do not use (grab, cone, tele, pull, reflect, wall/fire/beacon traps, thrust and pillar recoveries). */
import { buildKit, cone, grab, hit, pull, rec, reflect, tele, trap } from '@/games/action-arena/kits/templates';

const heavy = {
  name: 'Lab Heavy', startup: 9, active: 4, recovery: 20, box: { x: 8, y: -52, w: 46, h: 32 },
  damage: 16, kbBase: 38, kbGrowth: 96, angle: 40,
};

export const labA = buildKit({
  id: 'labA', name: 'Lab A', weightClass: 'M', speed: 3, normals: { power: 1, reach: 2, lag: 1 }, heavy,
  nspec: cone({ name: 'Freeze Spray', startup: 6, recovery: 10, ticks: 30, box: { x: 10, y: -50, w: 60, h: 36 }, damage: 1.5, rehit: 6, push: 10, status: { kind: 'freeze', ticks: 999 } }),
  sspec: grab({ name: 'Grab', startup: 6, recovery: 0, reachBox: { x: 6, y: -50, w: 34, h: 40 }, active: 6, whiff: 18, hold: { x: 30, y: 0 }, throwName: 'Toss', throwDelay: 10, throwHit: hit(9, 40, 70, 45), throwRecovery: 10 }),
  uspec: rec({ name: 'Thrust', style: 'thrust', startup: 4, recovery: 10, ticks: 40, speed: 8, accel: 1 }),
  dspec: pull({ name: 'Vacuum', startup: 6, recovery: 12, ticks: 30, radius: 200, strength: 3, blastBox: { x: -40, y: -60, w: 80, h: 60 }, blast: hit(8, 40, 60, 60, { dir: 'position' }) }),
});

export const labB = buildKit({
  id: 'labB', name: 'Lab B', weightClass: 'M', speed: 3, normals: { power: 1, reach: 2, lag: 1 }, heavy,
  nspec: reflect({ name: 'Mirror', startup: 2, recovery: 10, ticks: 20, box: { x: -10, y: -64, w: 50, h: 64 } }),
  sspec: tele({ name: 'Blink', startup: 4, recovery: 10, dist: 140, delay: 12, sprite: 'lab_trail', hit: hit(8, 30, 50, 40) }),
  uspec: rec({ name: 'Pillar', style: 'pillar', startup: 4, recovery: 10, ticks: 14, vel: { x: 0, y: -12 }, pillar: { sprite: 'lab_pillar', w: 60, h: 120, life: 120 } }),
  dspec: trap({ name: 'Beacon', startup: 6, recovery: 10, sprite: 'lab_beacon', effect: 'beacon', w: 20, h: 20, life: 200, growth: 1, delay: 10, hit: hit(6, 30, 60, 60, { dir: 'position' }) }),
});

export const labC = buildKit({
  id: 'labC', name: 'Lab C', weightClass: 'M', speed: 3, normals: { power: 1, reach: 2, lag: 1 }, heavy,
  nspec: trap({ name: 'Wall', startup: 6, recovery: 10, sprite: 'lab_wall', effect: 'wall', w: 16, h: 70, life: 300, blocksProjectiles: true, delay: 0 }),
  sspec: trap({ name: 'Fire', startup: 6, recovery: 10, sprite: 'lab_fire', effect: 'burn', w: 50, h: 16, life: 300, delay: 0, hit: hit(1, 0, 0, 80, { fixedKb: 8, rehit: 30, status: { kind: 'burn', ticks: 999 } }) }),
  uspec: rec({ name: 'Burst', style: 'burst', startup: 4, recovery: 10, ticks: 14, vel: { x: 0, y: -14 } }),
  dspec: cone({ name: 'Stun Ray', startup: 4, recovery: 10, ticks: 40, box: { x: 10, y: -50, w: 60, h: 36 }, damage: 1, rehit: 4, push: 4, status: { kind: 'stun', ticks: 30 } }),
});
