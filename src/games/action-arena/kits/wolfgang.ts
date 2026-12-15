/**
 * Lone Wolfgang (v2) — medium one-man orchestra and the arena's sniper. Slow explosive arrows
 * (Sonata), a violin crossbow on R1 with quick small bolts, a fencing lunge and a ticking metronome
 * mine. Builds super meter faster the longer a fight goes ("Crescendo"). Finisher: a grand piano.
 */
import { dash, hit, proj, rec, trap } from './templates';
import { buildKitV2, superBarrage } from './v2';

export const wolfgang = buildKitV2({
  id: 'wolfgang',
  name: 'Lone Wolfgang',
  weightClass: 'M',
  speed: 3,
  normals: {
    power: 1.03, reach: 6, lag: 1,
    names: { lp: 'Bow Jab', hp: 'Violin Smash', lk: 'Pedal Tap', hk: 'Allegro Kick', cr_hp: 'Rising Scale', cr_hk: 'Staccato Sweep' },
  },
  signature: {
    name: 'Crescendo', startup: 9, active: 5, recovery: 21,
    box: { x: 6, y: -72, w: 58, h: 70 }, damage: 17, kbBase: 38, kbGrowth: 98, angle: 55,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'wolfgang_violin_smash' },
  },
  strings: [
    { name: 'Three-Four Time', buttons: ['lp', 'lp', 'hp'] },
    { name: 'Fencing Flourish', buttons: ['lp', 'lk', 'hp'], ender: {
      name: 'Bow Thrust', startup: 8, active: 4, recovery: 17, lunge: 3, box: { x: 10, y: -50, w: 64, h: 18 },
      hit: hit(8, 30, 52, 35, { hitstop: 5 }), pose: ['special_0', 'attack_1'], cue: { cue: 'wolfgang_violin_smash' },
    } },
    { name: 'Dance Step', buttons: ['lk', 'hk'] },
  ],
  specials: [
    {
      // back, forward + punch: slow arrow that bursts on whatever it touches
      built: proj({
        name: 'Explosive Sonata', startup: 14, recovery: 16, cooldown: 90, cue: 'wolfgang_sonata', sfx: 'shoot',
        sprite: 'arena_proj_bowarrow', w: 20, h: 8, speed: 7.5, life: 60, maxPerOwner: 2, offset: { x: 30, y: -38 },
        hit: hit(3, 14, 22, 25, { hitstop: 3 }),
        explode: { sprite: 'arena_fx_sonata_blast', w: 56, h: 52, hit: hit(7, 30, 55, 50) },
      }),
      motion: 'bf', button: 'p', easy: 'f', botUse: 'zone',
    },
    {
      // down, back + punch: a metronome mine. Ticks, then blasts by itself.
      built: trap({
        name: 'Encore', startup: 12, recovery: 16, cooldown: 220, cue: 'wolfgang_encore',
        sprite: 'arena_trap_metronome', effect: 'mine', w: 20, h: 26, life: 170, delay: 36, once: true, maxPerOwner: 2,
        offset: { x: 34, y: -13 }, hit: hit(3, 12, 15, 60),
        explode: { sprite: 'arena_fx_metronome_blast', w: 76, h: 60, hit: hit(12, 40, 68, 60) },
      }),
      motion: 'db', button: 'p', easy: 'b', botUse: 'close',
    },
    {
      // down, forward + kick: fencing lunge across the stage
      built: dash({
        name: 'Allegro', startup: 7, recovery: 14, ticks: 10, speed: 10, cooldown: 70, cue: 'wolfgang_allegro',
        box: { x: 6, y: -46, w: 56, h: 16 }, hit: hit(8, 28, 50, 35),
      }),
      motion: 'df', button: 'k', easy: 'd', botUse: 'approach',
    },
  ],
  recovery: rec({
    name: 'High C', style: 'burst', startup: 6, recovery: 18, ticks: 16, vel: { x: 1, y: -14 }, cue: 'wolfgang_high_c',
    blast: { sprite: 'arena_fx_high_c', w: 56, h: 40, hit: hit(5, 26, 40, 80) },
  }),
  weapon: {
    // Violin Crossbow: two quick small bolts, a high fire rate and a decent clip. Chip damage while he repositions.
    built: proj({
      name: 'Violin Crossbow', startup: 6, recovery: 9, cooldown: 14, cue: 'wolfgang_crossbow', sfx: 'shoot',
      sprite: 'arena_proj_bolt', w: 14, h: 6, speed: 10, life: 55, shots: 2, interval: 3, maxPerOwner: 4,
      offset: { x: 30, y: -42 }, hit: hit(3, 10, 10, 18, { hitstop: 2 }),
    }),
    ammo: 8, refill: 55, botUse: 'zone',
  },
  ability: { type: 'meterGain', name: 'Slow Build', value: 1.25 },
  super: superBarrage({
    name: 'Symphony of Arrows', cue: 'wolfgang_super', sprite: 'arena_proj_bowarrow', w: 20, h: 8, speed: 10, shots: 8, interval: 4,
    hit: hit(5, 14, 14, 18, { hitstop: 3 }),
  }),
  finisher: {
    name: 'Final Movement', motion: 'db', button: 'hk', caption: 'arena.gag.wolfgang',
    steps: [
      { ticks: 24, winner: 'throw_0', loser: 'hurt_0', sfx: 'whoosh' },
      { ticks: 28, winner: 'special_1', loser: 'hurt_0', prop: 'arena_prop_piano', propAt: 'above', sfx: 'whoosh' },
      { ticks: 32, winner: 'action_0', loser: 'hidden', prop: 'arena_prop_piano', propAt: 'loser', fx: 'dust', sfx: 'break', shake: true },
      { ticks: 50, winner: 'victory_1', loser: 'hidden', prop: 'arena_prop_piano', propAt: 'loser', fx: 'sparkle', sfx: 'cheer' },
    ],
  },
  throwName: 'Page Turn',
});
