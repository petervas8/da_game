/**
 * John McPain (v2 pilot) — medium all-rounder on his worst day. Pistol weapon with lots of ammo, a
 * crawl under shots, a rolling office chair, a glass-stomp ground wave; gains meter fast when things
 * go badly; super: a whole lot of office furniture at once.
 */
import { dash, hit, proj, rec, slam, trap } from './templates';
import { buildKitV2, superRush } from './v2';

export const mcpain = buildKitV2({
  id: 'mcpain',
  name: 'John McPain',
  weightClass: 'M',
  speed: 3,
  normals: { power: 1.12, reach: 4, lag: 0.95, names: { hp: 'Tired Cross', hk: 'Barefoot Kick', cr_hp: 'Rooftop Uppercut' } },
  // forward + heavy punch: slow overhead haymaker that crushes a guard
  signature: {
    name: 'Bad Day Haymaker', startup: 9, active: 4, recovery: 20, lunge: 2.5,
    box: { x: 8, y: -50, w: 46, h: 30 }, damage: 15, kbBase: 38, kbGrowth: 90, angle: 40,
    cue: { sfx: 'hit_heavy', voice: 'attack', cue: 'mcpain_haymaker' },
  },
  strings: [
    { name: 'Wrong Building', buttons: ['lp', 'lp', 'hp'] },
    { name: 'Duct Tape Special', buttons: ['lp', 'lk', 'hk'], ender: {
      name: 'Tape Whip', startup: 8, active: 4, recovery: 16, box: { x: 6, y: -54, w: 48, h: 28 },
      hit: hit(8, 30, 50, 35, { level: 'mid' }), pose: ['kick_0', 'kick_1'], cue: { cue: 'mcpain_haymaker' },
    } },
    { name: 'Shoeless Stomp', buttons: ['lk', 'lk', 'hk'], ender: {
      name: 'Glass Floor Stomp', startup: 9, active: 4, recovery: 18, box: { x: 4, y: -18, w: 44, h: 18 },
      hit: hit(7, 20, 10, 10, { level: 'low', knockdown: true }), pose: ['crouch_0', 'low_0'],
    } },
  ],
  specials: [
    {
      // back, forward + kick: crawl under shots, rising elbow
      built: dash({
        name: 'Vent Crawl', startup: 6, recovery: 10, ticks: 24, speed: 5.5, low: true, cooldown: 60, cue: 'mcpain_crawl',
        finisher: { ticks: 6, vel: { x: 2, y: -3 }, box: { x: 4, y: -56, w: 34, h: 50 }, hit: hit(8, 32, 60, 70) },
      }),
      motion: 'bf', button: 'k', easy: 'f', botUse: 'approach',
    },
    {
      // down, back + kick: a rolling office chair that blows up on the first rival
      built: trap({
        name: 'Office Chair Express', startup: 12, recovery: 16, cooldown: 240, cue: 'mcpain_chair',
        sprite: 'arena_trap_chair', effect: 'roller', w: 28, h: 28, life: 150, delay: 6, once: true,
        vel: { x: 5, y: 0 }, offset: { x: 26, y: -16 }, hit: hit(4, 20, 20, 50),
        explode: { sprite: 'arena_fx_explosion_small', w: 72, h: 64, hit: hit(12, 40, 70, 55) },
      }),
      motion: 'db', button: 'k', easy: 'b', botUse: 'zone',
    },
    {
      // down, forward + punch: stomps the floor, glass shards slide both ways
      built: slam({
        name: 'Broken Glass Stomp', startup: 14, recovery: 22, cooldown: 180, cue: 'mcpain_glass',
        impact: hit(9, 34, 60, 65, { dir: 'position' }), impactBox: { x: -34, y: -30, w: 68, h: 32 },
        wave: { sprite: 'arena_wave_glass', w: 22, h: 14, speed: 5, life: 30, hit: hit(5, 20, 30, 50, { level: 'low' }) },
      }),
      motion: 'df', button: 'p', easy: 'd', botUse: 'close',
    },
  ],
  recovery: rec({
    name: 'Fire Hose Swing', style: 'tether', startup: 5, recovery: 18, ticks: 22, range: 190, speed: 11,
    fallback: { x: 2, y: -12 }, hit: hit(6, 26, 50, 70), box: { x: -10, y: -60, w: 44, h: 50 }, cue: 'mcpain_hose',
  }),
  weapon: {
    built: proj({
      name: 'Taped Backup', startup: 6, recovery: 10, cooldown: 14, cue: 'mcpain_pistol', sfx: 'shoot',
      sprite: 'arena_proj_bullet', w: 12, h: 6, speed: 8, life: 60, maxPerOwner: 3, hit: hit(4, 12, 12, 15, { hitstop: 3 }),
    }),
    ammo: 9, refill: 60, botUse: 'zone',
  },
  ability: { type: 'meterGain', name: 'Worst Day Ever', value: 1.3 },
  super: superRush({
    name: 'Office Party Crasher', cue: 'mcpain_super', speed: 8.5,
    hits: hit(5, 6, 4, 20, { rehit: 6, hitstop: 3, chip: 1 }),
    last: { hit: hit(16, 45, 60, 55, { hitstop: 10, chip: 3 }), box: { x: 0, y: -70, w: 52, h: 70 } },
  }),
  finisher: {
    name: 'Express Elevator', motion: 'df', button: 'hp', caption: 'arena.gag.mcpain',
    steps: [
      { ticks: 26, winner: 'throw_0', loser: 'hurt_0', sfx: 'whoosh' },
      { ticks: 30, winner: 'throw_0', loser: 'hurt_0', prop: 'arena_prop_elevator', propAt: 'loser', sfx: 'alarm' },
      { ticks: 34, winner: 'victory_0', loser: 'hidden', prop: 'arena_prop_elevator', propAt: 'loser', fx: 'dust', sfx: 'break', shake: true },
      { ticks: 50, winner: 'victory_1', loser: 'hidden', fx: 'confetti', sfx: 'cheer' },
    ],
  },
  throwName: 'Over the Desk',
});
