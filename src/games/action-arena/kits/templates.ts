/**
 * Move templates. Each function turns a few readable numbers into plain MoveDef / EntityDef data,
 * one per tag in CHARACTERS.md. Kits call these; the engine only ever sees the resulting data.
 *
 * All offsets are facing right, relative to the fighter's feet (y negative = up).
 */
import type {
  AnimName, Box, CueDef, EntityDef, HitboxDef, HitDef, KitDef, KitStats, MoveDef, MoveSlot, MoveTag, PhaseDef,
  StatusDef, TrapEffect,
} from '../sim/types';

/** A move plus the entities it spawns. */
export interface Built {
  move: MoveDef;
  entities?: Record<string, EntityDef>;
  extra?: MoveDef[];
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

export function hit(damage: number, kbBase: number, kbGrowth: number, angle: number, extra: Partial<HitDef> = {}): HitDef {
  return { damage, kbBase, kbGrowth, angle, ...extra };
}

export function hb(x: number, y: number, w: number, h: number, h2: HitDef, extra: Partial<HitboxDef> = {}): HitboxDef {
  return { x, y, w, h, hit: h2, ...extra };
}

function ph(ticks: number, anim: AnimName, extra: Partial<PhaseDef> = {}): PhaseDef {
  return { ticks, anim, ...extra };
}

/** Stats from the weight and speed columns of CHARACTERS.md. Override per kit if needed. */
export function statsFor(weightClass: 'L' | 'M' | 'H', speed: number, over: Partial<KitStats> = {}): KitStats {
  const w = weightClass === 'L' ? 0 : weightClass === 'M' ? 1 : 2;
  const gravity = [0.55, 0.6, 0.65][w];
  const jumpVel = [11.2, 11.4, 11.6][w];
  return {
    weight: [85, 100, 118][w],
    runSpeed: 2.6 + 0.5 * speed,
    groundAccel: 0.5 + 0.08 * speed,
    friction: 0.5,
    airSpeed: 2.4 + 0.35 * speed,
    airAccel: 0.28 + 0.04 * speed,
    airFriction: 0.06,
    jumpVel,
    doubleJumpVel: jumpVel * 0.95,
    gravity,
    maxFall: [8.5, 9, 9.5][w],
    fastFall: [13, 13.5, 14][w],
    airJumps: 1,
    width: [32, 36, 40][w],
    height: [52, 56, 60][w],
    ...over,
  };
}

// ---------------------------------------------------------------------------
// Universal normals (jab chain, launcher, air attack, dive) and the Heavy
// ---------------------------------------------------------------------------

export interface NormalsSpec {
  /** Damage multiplier (1 = medium). */
  power: number;
  /** Extra reach in px added to forward hitboxes. */
  reach: number;
  /** Recovery multiplier (heavies are slower to recover). */
  lag: number;
}

const r = (n: number, m: number): number => Math.max(1, Math.round(n * m));

export function normals(s: NormalsSpec): Record<'jab1' | 'jab2' | 'jab3' | 'launcher' | 'nair' | 'dive', MoveDef> {
  const p = s.power;
  const d = (n: number): number => Math.round(n * p * 10) / 10;
  return {
    jab1: {
      id: 'jab1', name: 'Jab', tags: ['basic'],
      chain: { move: 'jab2', from: 5 },
      phases: [
        ph(3, 'attack', { frame: 0 }),
        ph(2, 'attack', { frame: 1, hitboxes: [hb(8, -42, 26 + s.reach, 18, hit(d(3), 14, 6, 25, { hitstop: 3 }))] }),
        ph(r(9, s.lag), 'attack', { frame: 1 }),
      ],
    },
    jab2: {
      id: 'jab2', name: 'Jab 2', tags: ['basic'],
      chain: { move: 'jab3', from: 5 },
      phases: [
        ph(3, 'attack', { frame: 0 }),
        ph(2, 'attack', { frame: 1, hitboxes: [hb(8, -42, 28 + s.reach, 18, hit(d(3), 15, 6, 25, { hitstop: 3 }))] }),
        ph(r(9, s.lag), 'attack', { frame: 1 }),
      ],
    },
    jab3: {
      id: 'jab3', name: 'Jab Finisher', tags: ['basic'],
      phases: [
        ph(5, 'attack', { frame: 0 }),
        ph(3, 'attack', { frame: 1, vel: { x: 2 }, hitboxes: [hb(6, -46, 32 + s.reach, 26, hit(d(6), 30, 55, 40))] }),
        ph(r(16, s.lag), 'attack', { frame: 1 }),
      ],
    },
    launcher: {
      id: 'launcher', name: 'Launcher', tags: ['basic'],
      phases: [
        ph(6, 'attack', { frame: 0 }),
        ph(4, 'attack', { frame: 1, hitboxes: [hb(-10, -78, 40 + s.reach / 2, 46, hit(d(8), 32, 80, 88))] }),
        ph(r(15, s.lag), 'attack', { frame: 1 }),
      ],
    },
    nair: {
      id: 'nair', name: 'Air Attack', tags: ['basic'], landLag: 7,
      phases: [
        ph(4, 'attack', { frame: 0 }),
        ph(8, 'attack', { frame: 1, hitboxes: [hb(-22, -50, 44 + s.reach, 44, hit(d(7), 22, 65, 45))] }),
        ph(r(10, s.lag), 'fall'),
      ],
    },
    dive: {
      id: 'dive', name: 'Dive', tags: ['basic'], landLag: 14,
      phases: [
        ph(8, 'attack', { frame: 0, vel: { x: 0, y: -2 }, gravity: 0.2 }),
        ph(30, 'attack', { frame: 1, vel: { y: 11, mode: 'set' }, gravity: 0, maxFall: 11,
          hitboxes: [hb(-14, -26, 28 + s.reach / 2, 30, hit(d(9), 26, 55, -55))], endOnLand: true }),
        ph(r(12, s.lag), 'fall'),
      ],
    },
  };
}

export interface HeavySpec {
  name: string;
  /** Wind-up ticks after the charge phase (charge min is 6, so total wind-up = 6 + startup). */
  startup: number;
  active: number;
  recovery: number;
  box: Box;
  damage: number;
  kbBase: number;
  kbGrowth: number;
  angle: number;
  /** Forward lunge speed during the active phase. */
  lunge?: number;
  cue?: CueDef;
}

/** Charged Heavy: hold X. 3 charge levels, breaks shields. */
export function heavy(s: HeavySpec): MoveDef {
  return {
    id: 'heavy', name: s.name, tags: ['heavy'],
    phases: [
      ph(6, 'special', { frame: 0, charge: { max: 60 }, cue: { sfx: 'charge', voice: 'grunt' } }),
      ph(s.startup, 'special', { frame: 0 }),
      ph(s.active, 'attack', {
        frame: 1, vel: s.lunge ? { x: s.lunge } : undefined, cue: s.cue ?? { sfx: 'whoosh', voice: 'attack' },
        hitboxes: [{ ...s.box, hit: hit(s.damage, s.kbBase, s.kbGrowth, s.angle, { breaksShield: true, hitstop: 8, sfx: 'hit_heavy' }) }],
      }),
      ph(s.recovery, 'attack', { frame: 1 }),
    ],
  };
}

// ---------------------------------------------------------------------------
// Special templates (one per tag)
// ---------------------------------------------------------------------------

interface BaseSpec {
  id?: string;
  name: string;
  startup: number;
  recovery: number;
  cooldown?: number;
  cue?: string;
  sfx?: string;
}

const cueOf = (b: Omit<BaseSpec, 'recovery'>, voice: CueDef['voice'] = 'special'): CueDef => ({ cue: b.cue, sfx: b.sfx, voice });

/** proj — straight projectile(s). */
export function proj(s: BaseSpec & {
  sprite: string; w: number; h: number; speed: number; life: number; hit: HitDef;
  shots?: number; interval?: number; gravity?: number; pierce?: number; maxPerOwner?: number;
  offset?: { x: number; y: number }; vy?: number; spread?: number; explode?: { sprite: string; w: number; h: number; hit: HitDef };
}): Built {
  const shots = s.shots ?? 1;
  const interval = s.interval ?? 6;
  const ent: EntityDef = {
    kind: 'proj', sprite: s.sprite, w: s.w, h: s.h, offset: s.offset ?? { x: 26, y: -34 },
    vel: { x: s.speed, y: s.vy ?? 0 }, gravity: s.gravity ?? 0, life: s.life, hit: s.hit,
    pierce: s.pierce ?? 0, maxPerOwner: s.maxPerOwner ?? shots + 1, ground: s.gravity ? 'die' : 'pass',
  };
  const entities: Record<string, EntityDef> = { [s.sprite]: ent };
  if (s.explode) {
    const key = `${s.sprite}_blast`;
    entities[key] = blastEnt(s.explode.sprite, s.explode.w, s.explode.h, s.explode.hit);
    ent.explode = key;
  }
  const spawn = Array.from({ length: shots }, (_, i) => ({ at: i * interval, entity: s.sprite }));
  return {
    move: {
      id: s.id ?? 'proj', name: s.name, tags: ['proj'], cooldown: s.cooldown ?? 60, endOnLand: false,
      phases: [
        ph(s.startup, 'special', { frame: 0, cue: cueOf(s) }),
        ph((shots - 1) * interval + 2, 'action', { spawn, gravity: 0.6 }),
        ph(s.recovery, 'action'),
      ],
    },
    entities,
  };
}

export function blastEnt(sprite: string, w: number, h: number, h2: HitDef, life = 8, delay = 0): EntityDef {
  return {
    kind: 'blast', sprite, w, h, offset: { x: 0, y: 0 }, life, delay, ground: 'pass', reflectable: false,
    hit: { dir: 'position', ...h2 },
  };
}

/** arc — lobbed object that explodes on contact, on landing or on its fuse. */
export function arc(s: BaseSpec & {
  sprite: string; w: number; h: number; vel: { x: number; y: number }; gravity: number; fuse: number;
  contact?: HitDef; blast: { sprite: string; w: number; h: number; hit: HitDef; life?: number };
  /** Optional lingering trap left by the blast (garlic cloud). */
  linger?: EntityDef; maxPerOwner?: number; tags?: MoveTag[];
}): Built {
  const blastKey = `${s.sprite}_blast`;
  const blast = blastEnt(s.blast.sprite, s.blast.w, s.blast.h, s.blast.hit, s.blast.life ?? 8);
  const entities: Record<string, EntityDef> = {
    [s.sprite]: {
      kind: 'arc', sprite: s.sprite, w: s.w, h: s.h, offset: { x: 18, y: -46 }, vel: s.vel, gravity: s.gravity,
      maxFall: 9, life: s.fuse, hit: s.contact, explode: blastKey, explodeOnExpire: true, ground: 'explode',
      maxPerOwner: s.maxPerOwner ?? 1,
    },
    [blastKey]: blast,
  };
  if (s.linger) {
    const lk = `${s.sprite}_linger`;
    entities[lk] = s.linger;
    blast.explode = lk;
    blast.explodeOnExpire = true;
  }
  return {
    move: {
      id: s.id ?? 'arc', name: s.name, tags: s.tags ?? ['arc'], cooldown: s.cooldown ?? 90, endOnLand: false,
      phases: [
        ph(s.startup, 'special', { frame: 0, cue: cueOf(s) }),
        ph(4, 'action', { spawn: [{ entity: s.sprite }] }),
        ph(s.recovery, 'action'),
      ],
    },
    entities,
  };
}

/** dash — moving strike. Optional armour (`armor` tag), low profile, trailing trap, finishing hit. */
export function dash(s: BaseSpec & {
  ticks: number; speed: number; vy?: number; hit?: HitDef; box?: Box; armor?: number; low?: boolean;
  /** A finishing strike after the dash (flying kick, uppercut). */
  finisher?: { ticks: number; vel: { x: number; y: number }; box: Box; hit: HitDef };
  trail?: EntityDef; tags?: MoveTag[]; rehit?: number;
}): Built {
  const phases: PhaseDef[] = [ph(s.startup, 'special', { frame: 0, cue: cueOf(s) })];
  const box = s.box ?? { x: 0, y: -44, w: 40, h: 40 };
  phases.push(ph(s.ticks, s.low ? 'guard' : 'special', {
    frame: 1, vel: { x: s.speed, y: s.vy ?? 0 }, gravity: s.vy !== undefined ? 0.3 : 1,
    armor: s.armor, low: s.low,
    hitboxes: s.hit ? [{ ...box, hit: s.rehit ? { ...s.hit, rehit: s.rehit } : s.hit }] : undefined,
    spawn: s.trail ? [{ entity: 'trail' }] : undefined,
  } as Partial<PhaseDef>));
  if (s.finisher) {
    phases.push(ph(s.finisher.ticks, 'attack', {
      frame: 1, vel: s.finisher.vel, resetHits: true, hitboxes: [{ ...s.finisher.box, hit: s.finisher.hit }],
    }));
  }
  phases.push(ph(s.recovery, 'fall', { vel: { x: s.speed * 0.25 } }));
  return {
    move: {
      id: s.id ?? 'dash', name: s.name, tags: s.tags ?? ['dash'], cooldown: s.cooldown ?? 60, airOnce: true,
      endOnLand: false, landLag: 8, phases,
    },
    entities: s.trail ? { trail: s.trail } : undefined,
  };
}

/** slam — ground pound with shockwaves that travel along the floor. */
export function slam(s: BaseSpec & {
  impact: HitDef; impactBox: Box; wave: { sprite: string; w: number; h: number; speed: number; life: number; hit: HitDef };
  both?: boolean;
}): Built {
  const wave = (dir: 1 | -1): EntityDef => ({
    kind: 'wave', sprite: s.wave.sprite, w: s.wave.w, h: s.wave.h, offset: { x: dir * 24, y: -s.wave.h / 2 },
    vel: { x: dir * s.wave.speed, y: 0 }, gravity: 0.8, maxFall: 12, life: s.wave.life, ground: 'slide',
    hit: { dir: 'facing', ...s.wave.hit }, reflectable: false, maxPerOwner: 2,
  });
  const entities: Record<string, EntityDef> = { wave_f: wave(1) };
  const spawn = [{ entity: 'wave_f' }];
  if (s.both !== false) { entities.wave_b = wave(-1); spawn.push({ entity: 'wave_b' }); }
  return {
    move: {
      id: s.id ?? 'slam', name: s.name, tags: ['slam'], cooldown: s.cooldown ?? 150, endOnLand: false,
      phases: [
        ph(s.startup, 'special', { frame: 0, cue: cueOf(s), vel: { x: 0 }, gravity: 1.4 }),
        ph(5, 'special', { frame: 1, spawn, hitboxes: [{ ...s.impactBox, hit: s.impact }], cue: { sfx: 'explosion', fx: 'quake' } }),
        ph(s.recovery, 'special', { frame: 1 }),
      ],
    },
    entities,
  };
}

/** armor — timed super-armour buff. */
export function armor(s: BaseSpec & { ticks: number; power: number }): Built {
  return {
    move: {
      id: s.id ?? 'armor', name: s.name, tags: ['armor'], cooldown: s.cooldown ?? 600, endOnLand: false,
      phases: [
        ph(s.startup, 'special', { frame: 0, cue: cueOf(s) }),
        ph(4, 'special', { frame: 1, buff: { kind: 'armor', ticks: s.ticks, power: s.power }, cue: { sfx: 'powerup', fx: 'armor_on' } }),
        ph(s.recovery, 'special', { frame: 1 }),
      ],
    },
  };
}

/** counter — window; if hit, a scripted retaliation (optionally from behind the attacker). */
export function counter(s: Omit<BaseSpec, 'recovery'> & {
  window: number; teleport?: 'behind' | 'none'; whiff: number;
  retaliation: { name: string; startup: number; box: Box; hit: HitDef; recovery: number; vel?: { x?: number; y?: number } };
}): Built {
  const id = s.id ?? 'counter';
  const rid = `${id}_hit`;
  return {
    move: {
      id, name: s.name, tags: ['counter'], cooldown: s.cooldown ?? 120, endOnLand: false,
      phases: [
        ph(s.startup, 'guard', { cue: cueOf(s, 'taunt') }),
        ph(s.window, 'guard', { counter: { move: rid, teleport: s.teleport ?? 'none' } }),
        ph(s.whiff, 'hurt'),
      ],
    },
    extra: [{
      id: rid, name: s.retaliation.name, tags: ['counter'], endOnLand: false,
      phases: [
        ph(s.retaliation.startup, 'special', { frame: 0, invuln: true, cue: { voice: 'laugh', fx: 'counter' } }),
        ph(5, 'attack', { frame: 1, invuln: true, vel: s.retaliation.vel, hitboxes: [{ ...s.retaliation.box, hit: s.retaliation.hit }] }),
        ph(s.retaliation.recovery, 'attack', { frame: 1 }),
      ],
    }],
  };
}

/** trap — places an entity (mine, puddle, fire, cloud, wall, beacon, rolling bomb). */
export function trap(s: BaseSpec & {
  sprite: string; effect: TrapEffect; w: number; h: number; life: number; hit?: HitDef; once?: boolean;
  delay?: number; offset?: { x: number; y: number }; vel?: { x: number; y: number }; gravity?: number;
  explode?: { sprite: string; w: number; h: number; hit: HitDef }; maxPerOwner?: number; growth?: number;
  blocksProjectiles?: boolean; ground?: EntityDef['ground']; tags?: MoveTag[];
}): Built {
  const ent: EntityDef = {
    kind: 'trap', sprite: s.sprite, w: s.w, h: s.h, offset: s.offset ?? { x: 30, y: -s.h / 2 },
    vel: s.vel, gravity: s.gravity ?? 0.6, maxFall: 10, life: s.life, delay: s.delay ?? 20, hit: s.hit,
    trap: { effect: s.effect, once: s.once, growth: s.growth }, maxPerOwner: s.maxPerOwner ?? 1,
    ground: s.ground ?? (s.vel ? 'slide' : 'stop'), reflectable: false, blocksProjectiles: s.blocksProjectiles,
    cue: s.cue,
  };
  const entities: Record<string, EntityDef> = { [s.sprite]: ent };
  if (s.explode) {
    const key = `${s.sprite}_blast`;
    entities[key] = blastEnt(s.explode.sprite, s.explode.w, s.explode.h, s.explode.hit);
    ent.explode = key;
    ent.explodeOnExpire = true;
  }
  return {
    move: {
      id: s.id ?? 'trap', name: s.name, tags: s.tags ?? ['trap'], cooldown: s.cooldown ?? 180, endOnLand: false,
      phases: [
        ph(s.startup, 'special', { frame: 0, cue: cueOf(s) }),
        ph(4, 'action', { spawn: [{ entity: s.sprite }] }),
        ph(s.recovery, 'action'),
      ],
    },
    entities,
  };
}

/** grab — command grab (beats shields) and a throw. */
export function grab(s: Omit<BaseSpec, 'recovery'> & { recovery?: number } & {
  reachBox: Box; lunge?: number; active: number; whiff: number; hold: { x: number; y: number };
  throwName: string; throwDelay: number; throwHit: HitDef; throwRecovery: number;
  /** Super armour during the wind-up and the lunge (a charging forklift shrugs off shots). */
  armor?: number; tags?: MoveTag[];
}): Built {
  const id = s.id ?? 'grab';
  const tid = `${id}_throw`;
  return {
    move: {
      id, name: s.name, tags: s.tags ?? ['grab'], cooldown: s.cooldown ?? 90, onGrab: tid, endOnLand: false,
      phases: [
        ph(s.startup, 'special', { frame: 0, cue: cueOf(s), armor: s.armor }),
        ph(s.active, 'action', {
          armor: s.armor,
          vel: s.lunge ? { x: s.lunge } : undefined,
          hitboxes: [{ ...s.reachBox, grab: true, hit: hit(0, 0, 0, 0) }],
        }),
        ph(s.whiff, 'guard'),
      ],
    },
    extra: [{
      id: tid, name: s.throwName, tags: ['grab'], endOnLand: false,
      phases: [
        ph(s.throwDelay, 'special', { frame: 0, hold: s.hold, invuln: true, vel: { x: 0 } }),
        ph(3, 'special', { frame: 1, release: s.throwHit, cue: { sfx: 'whoosh', voice: 'battlecry' } }),
        ph(s.throwRecovery, 'special', { frame: 1 }),
      ],
    }],
  };
}

/** cone — short multi-hit spray in front, with push / freeze / burn. */
export function cone(s: BaseSpec & {
  ticks: number; box: Box; damage: number; rehit: number; push?: number; angle?: number; status?: StatusDef;
}): Built {
  const h2 = hit(s.damage, 0, 0, s.angle ?? 10, { fixedKb: s.push ?? 14, rehit: s.rehit, hitstop: 2, status: s.status, shieldDmg: s.damage + 1 });
  return {
    move: {
      id: s.id ?? 'cone', name: s.name, tags: ['cone'], cooldown: s.cooldown ?? 120, endOnLand: false,
      phases: [
        ph(s.startup, 'special', { frame: 0, cue: cueOf(s) }),
        ph(s.ticks, 'action', { gravity: 0.4, maxFall: 3, hitboxes: [{ ...s.box, hit: h2 }] }),
        ph(s.recovery, 'action'),
      ],
    },
  };
}

/** tele — blink forward; the hit lands late along the path. */
export function tele(s: BaseSpec & {
  dist: number; dy?: number; delay: number; hit?: HitDef; sprite: string; behindTarget?: number; tags?: MoveTag[];
  /** Make this the hero's one recovery (tags become tele + rec, usable once per airtime). */
  asRecovery?: boolean;
  /** A quick stab right after arriving (Silent Step: reappear behind the foe and cut). */
  strike?: { startup: number; ticks: number; box: Box; hit: HitDef };
}): Built {
  const entities: Record<string, EntityDef> = {};
  const spawn = [];
  if (s.hit) {
    entities.trail = {
      kind: 'blast', sprite: s.sprite, w: Math.max(40, Math.abs(s.dist)), h: 48,
      offset: { x: -s.dist / 2, y: -28 - (s.dy ?? 0) / 2 }, life: s.delay + 6, delay: s.delay, ground: 'pass',
      reflectable: false, hit: s.hit,
    };
    spawn.push({ entity: 'trail' });
  }
  return {
    move: {
      id: s.id ?? 'tele', name: s.name, tags: s.tags ?? (s.asRecovery ? ['tele', 'rec'] : ['tele']),
      cooldown: s.asRecovery ? 0 : s.cooldown ?? 90, endOnLand: false, airOnce: true,
      ...(s.asRecovery ? { recovery: true, landLag: 10 } : {}),
      phases: [
        ph(s.startup, 'guard', { invuln: true, cue: cueOf(s) }),
        ph(2, 'guard', { invuln: true, teleport: { x: s.dist, y: s.dy ?? 0, behindTarget: s.behindTarget }, spawn, vel: { x: 0, y: 0 } }),
        ...(s.strike ? [
          ph(s.strike.startup, 'special', { frame: 0, vel: { x: 0, y: 0 } }),
          ph(s.strike.ticks, 'attack', { frame: 1, hitboxes: [{ ...s.strike.box, hit: s.strike.hit }] }),
        ] : []),
        ph(s.recovery, 'fall'),
      ],
    },
    entities,
  };
}

/** boom — boomerang that returns to its owner. */
export function boom(s: BaseSpec & {
  sprite: string; w: number; h: number; speed: number; outTicks: number; returnSpeed: number; life: number; hit: HitDef;
}): Built {
  return {
    move: {
      id: s.id ?? 'boom', name: s.name, tags: ['boom'], cooldown: s.cooldown ?? 30, endOnLand: false,
      phases: [
        ph(s.startup, 'special', { frame: 0, cue: cueOf(s) }),
        ph(4, 'action', { spawn: [{ entity: s.sprite }] }),
        ph(s.recovery, 'action'),
      ],
    },
    entities: {
      [s.sprite]: {
        kind: 'boom', sprite: s.sprite, w: s.w, h: s.h, offset: { x: 24, y: -36 }, vel: { x: s.speed, y: 0 },
        life: s.life, hit: s.hit, pierce: 9, maxPerOwner: 1, ground: 'pass',
        boom: { outTicks: s.outTicks, returnSpeed: s.returnSpeed },
      },
    },
  };
}

/** pull — vacuum toward the user, then a blast. */
export function pull(s: BaseSpec & { ticks: number; radius: number; strength: number; blastBox: Box; blast: HitDef }): Built {
  return {
    move: {
      id: s.id ?? 'pull', name: s.name, tags: ['pull'], cooldown: s.cooldown ?? 180, endOnLand: false,
      phases: [
        ph(s.startup, 'special', { frame: 0, cue: cueOf(s) }),
        ph(s.ticks, 'special', { frame: 0, pull: { radius: s.radius, strength: s.strength }, gravity: 0.3, maxFall: 2 }),
        ph(5, 'special', { frame: 1, hitboxes: [{ ...s.blastBox, hit: s.blast }], cue: { sfx: 'explosion', fx: 'blast' } }),
        ph(s.recovery, 'special', { frame: 1 }),
      ],
    },
  };
}

/** reflect — returns enemy projectiles; optional spin hitbox. */
export function reflect(s: BaseSpec & {
  ticks: number; box: Box; speedMul?: number; hit?: HitDef; tags?: MoveTag[];
  /** Super armour while the reflector is up (bubble shield). */
  armor?: number;
  /** A last burst when the bubble pops. */
  pop?: { ticks: number; box: Box; hit: HitDef };
}): Built {
  const phases: PhaseDef[] = [
    ph(s.startup, 'guard', { cue: cueOf(s), armor: s.armor }),
    ph(s.ticks, 'special', {
      frame: 1, gravity: 0.3, maxFall: 2, armor: s.armor,
      reflect: { ...s.box, speedMul: s.speedMul ?? 1.3 },
      hitboxes: s.hit ? [{ ...s.box, hit: s.hit }] : undefined,
    }),
  ];
  if (s.pop) phases.push(ph(s.pop.ticks, 'attack', { frame: 1, hitboxes: [{ ...s.pop.box, hit: s.pop.hit }], cue: { sfx: 'explosion', fx: 'blast' } }));
  phases.push(ph(s.recovery, 'special', { frame: 1 }));
  return {
    move: {
      id: s.id ?? 'reflect', name: s.name, tags: s.tags ?? ['reflect'], cooldown: s.cooldown ?? 90, endOnLand: false,
      phases: [
        ...phases,
      ],
    },
  };
}

/** rec — recovery. One per hero, usable once per airtime. */
export type RecSpec = BaseSpec & (
  | { style: 'burst'; vel: { x: number; y: number }; ticks: number; hit?: HitDef; box?: Box; blast?: { sprite: string; w: number; h: number; hit: HitDef } }
  | { style: 'tether'; range: number; speed: number; ticks: number; fallback: { x: number; y: number }; hit?: HitDef; box?: Box }
  | { style: 'glide'; leap: { x: number; y: number }; leapTicks: number; glideTicks: number; steer: number; fall: number; hit?: HitDef; box?: Box }
  | { style: 'thrust'; ticks: number; speed: number; accel: number; hit?: HitDef; box?: Box }
  | { style: 'pillar'; vel: { x: number; y: number }; ticks: number; pillar: { sprite: string; w: number; h: number; life: number; hit?: HitDef } }
);

export function rec(s: RecSpec): Built {
  const base = { id: s.id ?? 'rec', name: s.name, tags: ['rec'] as MoveTag[], cooldown: s.cooldown ?? 0, recovery: true, airOnce: true, landLag: 10 };
  const start = ph(s.startup, 'special', { frame: 0, cue: cueOf(s), gravity: 0.2, maxFall: 2 });
  const end = ph(s.recovery, 'fall', { endOnLand: true });
  const hbs = (h2?: HitDef, box?: Box): HitboxDef[] | undefined => h2 ? [{ ...(box ?? { x: -20, y: -60, w: 40, h: 60 }), hit: h2 }] : undefined;
  switch (s.style) {
    case 'burst': {
      const entities: Record<string, EntityDef> = {};
      const spawn = [];
      if (s.blast) {
        entities.blast = { ...blastEnt(s.blast.sprite, s.blast.w, s.blast.h, s.blast.hit), offset: { x: 0, y: 4 } };
        spawn.push({ entity: 'blast' });
      }
      return {
        move: { ...base, phases: [start, ph(s.ticks, 'jump', { vel: { ...s.vel }, gravity: 0.35, spawn, hitboxes: hbs(s.hit, s.box) }), end] },
        entities,
      };
    }
    case 'tether':
      return {
        move: { ...base, phases: [start, ph(s.ticks, 'action', { tether: { range: s.range, speed: s.speed }, vel: { ...s.fallback }, gravity: 0.3, hitboxes: hbs(s.hit, s.box) }), end] },
      };
    case 'glide':
      return {
        move: {
          ...base, phases: [
            start,
            ph(s.leapTicks, 'jump', { vel: { ...s.leap }, gravity: 0.5, hitboxes: hbs(s.hit, s.box) }),
            ph(s.glideTicks, 'fall', { steer: { speed: s.steer, accel: 0.25 }, gravity: 0.15, maxFall: s.fall, endOnLand: true }),
            end,
          ],
        },
      };
    case 'thrust':
      return {
        move: { ...base, phases: [start, ph(s.ticks, 'jump', { steer: { speed: s.speed, accel: s.accel, vertical: true, defaultUp: true }, gravity: 0, hitboxes: hbs(s.hit, s.box) }), end] },
      };
    case 'pillar':
      return {
        move: { ...base, phases: [start, ph(s.ticks, 'jump', { vel: { ...s.vel }, gravity: 0.3, spawn: [{ entity: 'pillar' }] }), end] },
        entities: {
          pillar: {
            kind: 'trap', sprite: s.pillar.sprite, w: s.pillar.w, h: s.pillar.h, offset: { x: 0, y: s.pillar.h / 2 },
            life: s.pillar.life, gravity: 0, ground: 'pass', hit: s.pillar.hit, delay: 0, platform: true,
            trap: { effect: 'platform' }, reflectable: false, maxPerOwner: 1,
          },
        },
      };
  }
}

// ---------------------------------------------------------------------------
// Kit assembly
// ---------------------------------------------------------------------------

export interface KitSpec {
  id: string;
  name: string;
  weightClass: 'L' | 'M' | 'H';
  speed: number;
  stats?: Partial<KitStats>;
  normals: NormalsSpec;
  heavy: HeavySpec;
  nspec: Built;
  sspec: Built;
  uspec: Built;
  dspec: Built;
  botHints?: KitDef['botHints'];
  botUse?: KitDef['botUse'];
}

/** Puts the pieces together, giving each special its slot id and namespacing entity keys. */
export function buildKit(s: KitSpec): KitDef {
  const moves: Record<string, MoveDef> = { ...normals(s.normals), heavy: heavy(s.heavy) };
  const entities: Record<string, EntityDef> = {};
  const slots: [MoveSlot, Built][] = [['nspec', s.nspec], ['sspec', s.sspec], ['uspec', s.uspec], ['dspec', s.dspec]];
  for (const [slot, b] of slots) {
    const rename = (k: string): string => `${slot}_${k}`;
    const fixPhases = (m: MoveDef): MoveDef => ({
      ...m,
      onGrab: m.onGrab ? `${slot}_${m.onGrab}` : undefined,
      phases: m.phases.map((p) => ({
        ...p,
        spawn: p.spawn?.map((sp) => ({ ...sp, entity: rename(sp.entity) })),
        counter: p.counter ? { ...p.counter, move: `${slot}_${p.counter.move}` } : undefined,
      })),
    });
    moves[slot] = { ...fixPhases(b.move), id: slot };
    for (const ex of b.extra ?? []) moves[`${slot}_${ex.id}`] = { ...fixPhases(ex), id: `${slot}_${ex.id}` };
    for (const [k, e] of Object.entries(b.entities ?? {})) {
      entities[rename(k)] = { ...e, explode: e.explode ? rename(e.explode) : undefined };
    }
  }
  return {
    id: s.id, name: s.name, weightClass: s.weightClass, speed: s.speed,
    stats: statsFor(s.weightClass, s.speed, s.stats), moves, entities, botHints: s.botHints, botUse: s.botUse,
  };
}
