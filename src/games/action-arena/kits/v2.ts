/**
 * Kit schema v2 (ARENA_V2.md): Mortal Kombat-style normals, combo strings, three motion specials, a
 * signature weapon with ammo, one passive ability, a super and a comic finisher, all as data.
 *
 * `buildKitV2(spec)` compiles a `KitV2Spec` into the runtime `KitDef` the engine reads.
 * `deriveV2(v1spec)` turns an old v1 kit (`buildKit` in templates.ts) into a playable v2 kit until a
 * content agent rewrites it. See KIT_AUTHORING.md for the field-by-field guide.
 */
import type { HeroFrame } from '@/core/contracts';
import type {
  AbilityDef, AbilityMods, AnimName, AttackButton, Box, ComboStringDef, CueDef, EntityDef, FinisherDef, HitDef,
  HitLevel, KitDef, KitStats, MotionButton, Motion, MoveDef, MoveKind, NormalSlot, PhaseDef, SpecialDef, BotUse,
} from '../sim/types';
import { NORMAL_SLOTS } from '../sim/types';
import { blastEnt, hit, proj, statsFor, type Built, type HeavySpec, type KitSpec, type NormalsSpec } from './templates';

// ---------------------------------------------------------------------------
// Spec (what a kit file writes)
// ---------------------------------------------------------------------------

export interface SpecialSpec {
  /** A move from the templates (proj, dash, slam, trap, counter, grab, cone, tele, boom, pull, reflect, arc). */
  built: Built;
  motion: Motion;
  button: MotionButton;
  /** Easy specials direction (+ R1). The three specials must use f, b and d once each. */
  easy: 'f' | 'b' | 'd';
  botUse: BotUse;
}

export interface WeaponSpec {
  /** Usually proj(), arc(), boom() or cone(). Its cooldown is the fire rate. */
  built: Built;
  ammo: number;
  /** Ticks to refill one shot. */
  refill: number;
  botUse?: BotUse;
}

export interface StringSpec {
  name: string;
  /** Button presses, e.g. ['lp', 'lp', 'hp']. Each step uses that button's standing normal ... */
  buttons: AttackButton[];
  /** ... except the last step when `ender` is given: the string's own finishing strike. */
  ender?: StrikeSpec;
}

/** A single melee strike (string enders, custom normals). */
export interface StrikeSpec {
  name: string;
  startup: number;
  active: number;
  recovery: number;
  box: Box;
  hit: HitDef;
  /** Wind-up and strike frames (combat frames fall back to base frames when not drawn yet). */
  pose?: [HeroFrame, HeroFrame];
  lunge?: number;
  cue?: CueDef;
}

export interface KitV2Spec {
  id: string;
  name: string;
  weightClass: 'L' | 'M' | 'H';
  speed: number;
  stats?: Partial<KitStats>;
  /** Shared normals by weight class, flavoured: damage `power`, extra `reach` px, recovery `lag`. */
  normals: NormalsSpec & { names?: Partial<Record<NormalSlot, string>> };
  /** Forward + heavy punch: the hero's slow overhead signature hit (crushes a guard). */
  signature: HeavySpec;
  /** 2-3 named combo strings. */
  strings: StringSpec[];
  /** Exactly three. */
  specials: [SpecialSpec, SpecialSpec, SpecialSpec];
  /** Up in the air with no jumps left. Use rec(). */
  recovery: Built;
  weapon: WeaponSpec;
  ability: AbilityDef;
  /** L2 with a full meter. A big move from any template (see superRush, superBarrage). */
  super: Built;
  finisher: FinisherDef;
  /** Throw flavour name (L1). */
  throwName?: string;
}

// ---------------------------------------------------------------------------
// Ability types -> numbers (data; the engine reads only AbilityMods)
// ---------------------------------------------------------------------------

const NO_MODS: AbilityMods = {
  extraAirJumps: 0, wallJump: false, glideFall: 0, airDashMul: 1, meterMul: 1, ammoMul: 1, refillMul: 1, regen: 0,
  landLagMul: 1,
};

/** Default strength per ability type. `heavyArmor` value = armour per hit on heavy normals. */
export const ABILITY_DEFAULTS: Record<AbilityDef['type'], number> = {
  none: 0, tripleJump: 1, wallJump: 1, glide: 2.2, airDash: 1.7, heavyArmor: 9, meterGain: 1.3, extraAmmo: 1.5,
  regen: 1, lightLanding: 0.4,
};

export function abilityMods(a: AbilityDef): AbilityMods {
  const v = a.value ?? ABILITY_DEFAULTS[a.type];
  switch (a.type) {
    case 'tripleJump': return { ...NO_MODS, extraAirJumps: Math.max(1, Math.round(v)) };
    case 'wallJump': return { ...NO_MODS, wallJump: true };
    case 'glide': return { ...NO_MODS, glideFall: v };
    case 'airDash': return { ...NO_MODS, airDashMul: v };
    case 'meterGain': return { ...NO_MODS, meterMul: v };
    case 'extraAmmo': return { ...NO_MODS, ammoMul: v, refillMul: 1 / v };
    case 'regen': return { ...NO_MODS, regen: v };
    case 'lightLanding': return { ...NO_MODS, landLagMul: v };
    default: return { ...NO_MODS };
  }
}

// ---------------------------------------------------------------------------
// Shared normals by weight class
// ---------------------------------------------------------------------------

const ph = (ticks: number, anim: AnimName, extra: Partial<PhaseDef> = {}): PhaseDef => ({ ticks, anim, ...extra });

interface NormalRow {
  name: string;
  startup: number;
  active: number;
  recovery: number;
  box: Box;
  dmg: number;
  kb: [number, number, number];
  level: HitLevel;
  pose: [HeroFrame, HeroFrame];
  anim: AnimName;
  air?: boolean;
  crouch?: boolean;
  extra?: Partial<HitDef>;
  lunge?: number;
}

/** Medium-weight base table. kb = [base, growth, angle]. Boxes facing right from the feet. */
const BASE: Record<Exclude<NormalSlot, 'f_hp'>, NormalRow> = {
  lp: { name: 'Jab', startup: 4, active: 2, recovery: 8, box: { x: 8, y: -46, w: 28, h: 16 }, dmg: 3, kb: [12, 4, 20], level: 'mid', pose: ['attack_0', 'attack_1'], anim: 'attack' },
  hp: { name: 'Cross', startup: 7, active: 3, recovery: 14, box: { x: 8, y: -50, w: 34, h: 22 }, dmg: 7, kb: [24, 28, 30], level: 'mid', pose: ['special_0', 'attack_1'], anim: 'attack', lunge: 1.5 },
  lk: { name: 'Front Kick', startup: 5, active: 3, recovery: 10, box: { x: 6, y: -32, w: 34, h: 16 }, dmg: 4, kb: [14, 6, 15], level: 'mid', pose: ['attack_0', 'kick_0'], anim: 'attack' },
  hk: { name: 'High Kick', startup: 9, active: 3, recovery: 16, box: { x: 6, y: -54, w: 38, h: 26 }, dmg: 8, kb: [30, 42, 35], level: 'mid', pose: ['kick_0', 'kick_1'], anim: 'attack' },
  b_hk: { name: 'Roundhouse', startup: 12, active: 4, recovery: 18, box: { x: 6, y: -58, w: 42, h: 30 }, dmg: 10, kb: [34, 66, 40], level: 'mid', pose: ['kick_0', 'kick_1'], anim: 'attack' },
  cr_lp: { name: 'Low Jab', startup: 4, active: 2, recovery: 8, box: { x: 8, y: -30, w: 26, h: 14 }, dmg: 3, kb: [10, 4, 10], level: 'mid', pose: ['crouch_0', 'low_0'], anim: 'attack', crouch: true },
  cr_hp: { name: 'Uppercut', startup: 8, active: 4, recovery: 22, box: { x: -2, y: -84, w: 36, h: 62 }, dmg: 10, kb: [40, 60, 88], level: 'mid', pose: ['crouch_0', 'uppercut_0'], anim: 'special' },
  cr_lk: { name: 'Shin Kick', startup: 5, active: 3, recovery: 10, box: { x: 6, y: -16, w: 36, h: 14 }, dmg: 3, kb: [10, 4, 10], level: 'low', pose: ['crouch_0', 'low_0'], anim: 'attack', crouch: true },
  cr_hk: { name: 'Sweep', startup: 10, active: 4, recovery: 20, box: { x: 4, y: -16, w: 46, h: 14 }, dmg: 7, kb: [20, 10, 10], level: 'low', pose: ['crouch_0', 'low_0'], anim: 'attack', crouch: true, extra: { knockdown: true } },
  j_lp: { name: 'Air Jab', startup: 4, active: 6, recovery: 8, box: { x: 4, y: -48, w: 30, h: 22 }, dmg: 4, kb: [14, 18, 30], level: 'overhead', pose: ['attack_0', 'attack_1'], anim: 'attack', air: true },
  j_hp: { name: 'Air Hammer', startup: 7, active: 5, recovery: 12, box: { x: 0, y: -52, w: 38, h: 34 }, dmg: 8, kb: [26, 48, -40], level: 'overhead', pose: ['special_0', 'attack_1'], anim: 'attack', air: true },
  j_lk: { name: 'Air Kick', startup: 4, active: 8, recovery: 8, box: { x: 2, y: -34, w: 34, h: 24 }, dmg: 5, kb: [16, 24, 25], level: 'overhead', pose: ['kick_0', 'kick_0'], anim: 'attack', air: true },
  j_hk: { name: 'Flying Kick', startup: 7, active: 6, recovery: 12, box: { x: 4, y: -40, w: 40, h: 28 }, dmg: 9, kb: [30, 52, 30], level: 'overhead', pose: ['kick_0', 'kick_1'], anim: 'attack', air: true },
};

const CLASS = {
  L: { startup: -1, dmg: 0.92, rec: 0.9, reach: -2 },
  M: { startup: 0, dmg: 1, rec: 1, reach: 0 },
  H: { startup: 1, dmg: 1.12, rec: 1.1, reach: 3 },
};

const round1 = (n: number): number => Math.round(n * 10) / 10;

/** A melee strike move: wind-up, active hitbox, recovery, with a cancel window over the back half. */
export function strike(id: string, s: StrikeSpec, kind: MoveKind = 'normal', extra: Partial<MoveDef> = {}): MoveDef {
  const pose = s.pose ?? ['attack_0', 'attack_1'];
  const end = s.startup + s.active + s.recovery;
  return {
    id, name: s.name, tags: ['basic'], kind, endOnLand: extra.endOnLand,
    cancel: { from: s.startup, to: end },
    phases: [
      ph(s.startup, 'attack', { frame: 0, pose: pose[0], cue: s.cue }),
      ph(s.active, 'attack', { frame: 1, pose: pose[1], vel: s.lunge ? { x: s.lunge } : undefined, hitboxes: [{ ...s.box, hit: s.hit }] }),
      ph(s.recovery, 'attack', { frame: 1, pose: pose[1] }),
    ],
    ...extra,
  };
}

/** The 13 shared normals for a weight class, flavoured by power / reach / lag (f_hp is the signature). */
export function normalsV2(cls: 'L' | 'M' | 'H', s: NormalsSpec & { names?: Partial<Record<NormalSlot, string>> }): Record<Exclude<NormalSlot, 'f_hp'>, MoveDef> {
  const c = CLASS[cls];
  const out = {} as Record<Exclude<NormalSlot, 'f_hp'>, MoveDef>;
  for (const slot of Object.keys(BASE) as (keyof typeof BASE)[]) {
    const r = BASE[slot];
    const reach = Math.max(0, s.reach + c.reach);
    const fwd = r.box.x >= 0 ? reach : Math.round(reach / 2);
    const box = { ...r.box, w: r.box.w + fwd };
    const h: HitDef = hit(round1(r.dmg * c.dmg * s.power), r.kb[0], r.kb[1], r.kb[2], { level: r.level, ...r.extra });
    const recovery = Math.max(4, Math.round(r.recovery * c.rec * s.lag));
    const m = strike(slot, {
      name: s.names?.[slot] ?? r.name, startup: Math.max(3, r.startup + c.startup), active: r.active, recovery, box, hit: h,
      pose: r.pose, lunge: r.lunge,
    }, 'normal');
    if (r.anim !== 'attack') for (const p of m.phases) p.anim = r.anim;
    if (r.crouch || slot === 'cr_hp') for (const p of m.phases) p.low = true;
    if (slot === 'cr_hp') m.phases[2].low = false;
    if (r.air) {
      m.endOnLand = true;
      m.landLag = 7;
      for (const p of m.phases) p.anim = p === m.phases[0] ? 'jump' : 'attack';
    }
    out[slot] = m;
  }
  return out;
}

/** Forward + heavy punch: the old Heavy, no charge, an overhead that crushes a guard. */
export function signatureMove(s: HeavySpec): MoveDef {
  const windup = 6 + s.startup;
  return {
    id: 'f_hp', name: s.name, tags: ['heavy'], kind: 'signature',
    cancel: { from: windup + s.active, to: windup + s.active + s.recovery },
    phases: [
      ph(windup, 'special', { frame: 0, pose: 'special_0', cue: { sfx: 'charge', voice: 'grunt' } }),
      ph(s.active, 'attack', {
        frame: 1, pose: 'attack_1', vel: s.lunge ? { x: s.lunge } : undefined, cue: s.cue ?? { sfx: 'whoosh', voice: 'attack' },
        hitboxes: [{ ...s.box, hit: hit(s.damage, s.kbBase, s.kbGrowth, s.angle, { breaksShield: true, hitstop: 8, sfx: 'hit_heavy', level: 'overhead' }) }],
      }),
      ph(s.recovery, 'attack', { frame: 1, pose: 'attack_1' }),
    ],
  };
}

// ---------------------------------------------------------------------------
// Shared throw (L1): close grab, beats block, breakable
// ---------------------------------------------------------------------------

export function throwMoves(cls: 'L' | 'M' | 'H', name = 'Throw'): Record<string, MoveDef> {
  const dmg = cls === 'H' ? 13 : cls === 'L' ? 10 : 12;
  const release = (angle: number): HitDef => hit(dmg, 30, 40, angle, { knockdown: true, hitstop: 6, sfx: 'hit_heavy', level: 'unblockable' });
  const thrown = (id: string, back: boolean): MoveDef => ({
    id, name, tags: ['grab'], kind: 'throw', endOnLand: false, breakable: 14,
    phases: [
      ph(14, 'action', { pose: 'throw_0', hold: { x: 30, y: 0 }, invuln: true, vel: { x: 0 } }),
      ph(3, 'special', { frame: 1, pose: 'throw_0', turn: back, release: release(back ? 35 : 30), cue: { sfx: 'whoosh', voice: 'battlecry' } }),
      ph(16, 'special', { frame: 1, pose: 'throw_0' }),
    ],
  });
  return {
    throw: {
      id: 'throw', name, tags: ['grab'], kind: 'throw', onGrab: 'throw_f', onGrabBack: 'throw_b', endOnLand: false,
      phases: [
        ph(5, 'action', { pose: 'throw_0', frame: 0 }),
        ph(3, 'action', { pose: 'throw_0', hitboxes: [{ x: 4, y: -54, w: 30, h: 50, grab: true, hit: hit(0, 0, 0, 0) }] }),
        ph(20, 'guard', { pose: 'throw_0' }),
      ],
    },
    throw_f: thrown('throw_f', false),
    throw_b: thrown('throw_b', true),
  };
}

// ---------------------------------------------------------------------------
// Supers and the default weapon / finisher
// ---------------------------------------------------------------------------

/** A super that rushes forward with a run of hits and a big last blow. Invulnerable start. */
export function superRush(s: {
  name: string; cue?: string; ticks?: number; speed?: number; hits?: HitDef; box?: Box;
  last?: { hit: HitDef; box: Box; vel?: { x: number; y: number } }; armor?: boolean;
}): Built {
  const ticks = s.ticks ?? 20;
  return {
    move: {
      id: 'super', name: s.name, tags: ['dash'], kind: 'super', endOnLand: false,
      phases: [
        ph(10, 'special', { frame: 0, pose: 'special_0', invuln: true, vel: { x: 0, y: 0 }, gravity: 0, cue: { cue: s.cue, voice: 'battlecry', sfx: 'powerup' } }),
        ph(ticks, 'special', {
          frame: 1, pose: 'special_1', vel: { x: s.speed ?? 8, y: 0 }, gravity: 0, invuln: true,
          hitboxes: [{ ...(s.box ?? { x: -4, y: -56, w: 54, h: 54 }), hit: s.hits ?? hit(4, 6, 4, 20, { rehit: 6, hitstop: 3, chip: 1 }) }],
        }),
        ph(8, 'attack', {
          frame: 1, pose: 'uppercut_0', vel: s.last?.vel ?? { x: 1, y: -2 }, resetHits: true,
          hitboxes: [{ ...(s.last?.box ?? { x: 0, y: -76, w: 50, h: 76 }), hit: s.last?.hit ?? hit(14, 45, 60, 60, { hitstop: 10, chip: 3 }) }],
        }),
        ph(26, 'fall', { pose: 'special_1' }),
      ],
    },
  };
}

/** A super that fires a volley of big shots. */
export function superBarrage(s: {
  name: string; cue?: string; sprite: string; w: number; h: number; speed: number; shots: number; interval: number; hit: HitDef;
}): Built {
  const b = proj({
    name: s.name, startup: 12, recovery: 22, cooldown: 0, sprite: s.sprite, w: s.w, h: s.h, speed: s.speed, life: 90,
    shots: s.shots, interval: s.interval, maxPerOwner: s.shots + 1, hit: { chip: 1.5, ...s.hit }, cue: s.cue, sfx: 'shoot',
  });
  b.move.id = 'super';
  b.move.kind = 'super';
  b.move.phases[0].invuln = true;
  b.move.phases[0].pose = 'special_0';
  b.move.phases[1].pose = 'special_1';
  return b;
}

/** Weapon every derived kit gets: a plain sidearm. */
export function defaultWeapon(): WeaponSpec {
  return {
    built: proj({
      name: 'Sidearm', startup: 6, recovery: 10, cooldown: 16, sprite: 'arena_proj_shot', w: 12, h: 8, speed: 7.5, life: 70,
      maxPerOwner: 3, hit: hit(4, 12, 10, 15, { hitstop: 3 }), sfx: 'shoot',
    }),
    ammo: 6, refill: 75, botUse: 'zone',
  };
}

/** Finisher every derived kit gets until its content agent writes one. */
export function defaultFinisher(): FinisherDef {
  return {
    name: 'Curtain Call', motion: 'df', button: 'hp', caption: 'arena.gag.default',
    steps: [
      { ticks: 30, winner: 'victory_0', loser: 'hurt_0', sfx: 'drumroll' },
      { ticks: 24, winner: 'victory_0', loser: 'hurt_0', prop: 'arena_prop_anvil', propAt: 'above', sfx: 'whoosh' },
      { ticks: 40, winner: 'victory_1', loser: 'ko_0', prop: 'arena_prop_anvil', propAt: 'loser', fx: 'dust', sfx: 'hit_heavy', shake: true },
      { ticks: 50, winner: 'victory_1', loser: 'ko_0', prop: 'arena_prop_anvil', propAt: 'loser', fx: 'confetti', sfx: 'cheer' },
    ],
  };
}

// ---------------------------------------------------------------------------
// Compile
// ---------------------------------------------------------------------------

/** Adds a Built under `id`, prefixing its entity keys and extra move ids with the id. */
function addBuilt(moves: Record<string, MoveDef>, entities: Record<string, EntityDef>, id: string, b: Built, kind: MoveKind): MoveDef {
  const rename = (k: string): string => `${id}_${k}`;
  const fix = (m: MoveDef): MoveDef => ({
    ...m,
    onGrab: m.onGrab ? rename(m.onGrab) : undefined,
    onGrabBack: m.onGrabBack ? rename(m.onGrabBack) : undefined,
    phases: m.phases.map((p) => ({
      ...p,
      spawn: p.spawn?.map((sp) => ({ ...sp, entity: rename(sp.entity) })),
      counter: p.counter ? { ...p.counter, move: rename(p.counter.move) } : undefined,
    })),
  });
  const main: MoveDef = { ...fix(b.move), id, kind: b.move.kind ?? kind };
  moves[id] = main;
  for (const ex of b.extra ?? []) moves[rename(ex.id)] = { ...fix(ex), id: rename(ex.id), kind: ex.kind ?? kind };
  for (const [k, e] of Object.entries(b.entities ?? {})) entities[rename(k)] = { ...e, explode: e.explode ? rename(e.explode) : undefined };
  return main;
}

const HEAVY_SLOTS: readonly string[] = ['hp', 'hk', 'b_hk', 'f_hp', 'cr_hp'];

export function buildKitV2(s: KitV2Spec, derived = false): KitDef {
  const moves: Record<string, MoveDef> = {};
  const entities: Record<string, EntityDef> = {};
  Object.assign(moves, normalsV2(s.weightClass, s.normals));
  moves.f_hp = signatureMove(s.signature);
  Object.assign(moves, throwMoves(s.weightClass, s.throwName));
  const mods = abilityMods(s.ability);
  if (s.ability.type === 'heavyArmor') {
    const power = s.ability.value ?? ABILITY_DEFAULTS.heavyArmor;
    for (const id of HEAVY_SLOTS) moves[id].phases[0] = { ...moves[id].phases[0], armor: power };
  }

  const strings: ComboStringDef[] = s.strings.map((st, i) => ({
    name: st.name,
    steps: st.buttons.map((button, k) => {
      if (k === st.buttons.length - 1 && st.ender) {
        const id = `str${i + 1}`;
        moves[id] = strike(id, st.ender, 'normal');
        return { button, move: id };
      }
      return { button, move: button };
    }),
  }));

  const specials: SpecialDef[] = s.specials.map((sp, i) => {
    const id = `sp${i + 1}`;
    const m = addBuilt(moves, entities, id, sp.built, 'special');
    return { move: id, name: m.name, motion: sp.motion, button: sp.button, easy: sp.easy, botUse: sp.botUse };
  });
  const rec = addBuilt(moves, entities, 'rec', s.recovery, 'recovery');
  rec.recovery = true;
  rec.airOnce = true;
  const wm = addBuilt(moves, entities, 'weapon', s.weapon.built, 'weapon');
  wm.cooldown = wm.cooldown ?? 16;
  const sm = addBuilt(moves, entities, 'super', s.super, 'super');
  sm.cooldown = undefined;

  const stats = statsFor(s.weightClass, s.speed, s.stats);
  return {
    id: s.id, name: s.name, weightClass: s.weightClass, speed: s.speed, stats, moves, entities,
    normals: Object.fromEntries(NORMAL_SLOTS.map((n) => [n, n])) as Record<NormalSlot, string>,
    strings, specials, recovery: 'rec', throwMove: 'throw',
    weapon: { move: 'weapon', name: wm.name, ammo: s.weapon.ammo, refill: s.weapon.refill, botUse: s.weapon.botUse ?? 'zone' },
    ability: s.ability, mods, superMove: { move: 'super', name: sm.name }, finisher: s.finisher, derived,
    botUse: Object.fromEntries(specials.map((sp) => [sp.move, sp.botUse])),
  };
}

// ---------------------------------------------------------------------------
// v1 -> v2 (automatic, for kits the content agents have not rewritten yet)
// ---------------------------------------------------------------------------

const V1_ORDER: { slot: 'nspec' | 'dspec' | 'sspec'; motion: Motion; button: MotionButton; easy: 'f' | 'b' | 'd' }[] = [
  { slot: 'nspec', motion: 'bf', button: 'p', easy: 'f' },
  { slot: 'dspec', motion: 'db', button: 'k', easy: 'b' },
  { slot: 'sspec', motion: 'df', button: 'k', easy: 'd' },
];

const FALLBACK_USE: Record<string, BotUse> = { nspec: 'zone', sspec: 'approach', dspec: 'close' };

/** Cooldown ticks per point of shot damage a special throws out (derived kits only). */
export const ZONING_CD_PER_DAMAGE = 9;

/**
 * v1 shots were tuned for Knockout, where chip damage barely matters. In Health mode, with the new
 * weapon on top, cheap special shots won every match, so a derived special that fires shots waits
 * at least `damage per use * ZONING_CD_PER_DAMAGE` ticks. Hand-made v2 kits set their own cooldowns.
 */
function zoningCooldown(b: Built): Built {
  const shot = new Set(['proj', 'arc', 'boom']);
  let dmg = 0;
  for (const p of b.move.phases) {
    for (const sp of p.spawn ?? []) {
      const e = b.entities?.[sp.entity];
      if (e && shot.has(e.kind)) dmg += (e.hit?.damage ?? 0) + (e.explode ? b.entities?.[e.explode]?.hit?.damage ?? 0 : 0);
    }
  }
  const cd = Math.round(dmg * ZONING_CD_PER_DAMAGE);
  if (cd <= (b.move.cooldown ?? 0)) return b;
  return { ...b, move: { ...b.move, cooldown: cd } };
}

/**
 * A v1 kit as a v2 kit: neutral, down and side specials become the three motion specials (bf+P,
 * db+K, df+K), the up special becomes the recovery, the Heavy becomes the forward + heavy punch
 * signature, plus the shared normals, two generic strings, the default weapon, no ability, a
 * generic super and the default finisher.
 */
export function deriveV2(v1: KitSpec): KitDef {
  const specials = V1_ORDER.map((o) => {
    const use = v1.botUse?.[o.slot] ?? (v1.botHints?.[o.slot] === 'react' ? 'defend' : FALLBACK_USE[o.slot]);
    return { built: zoningCooldown(v1[o.slot]), motion: o.motion, button: o.button, easy: o.easy, botUse: use } satisfies SpecialSpec;
  }) as [SpecialSpec, SpecialSpec, SpecialSpec];
  return buildKitV2({
    id: v1.id, name: v1.name, weightClass: v1.weightClass, speed: v1.speed, stats: v1.stats,
    normals: v1.normals,
    signature: v1.heavy,
    strings: [
      { name: 'One-Two-Three', buttons: ['lp', 'lp', 'hp'] },
      { name: 'Kick Combo', buttons: ['lk', 'hk'] },
    ],
    specials,
    recovery: v1.uspec,
    weapon: defaultWeapon(),
    ability: { type: 'none', name: '' },
    super: superRush({ name: 'Big Finale' }),
    finisher: defaultFinisher(),
  }, true);
}

/** Entity helper re-exported for kit files. */
export { blastEnt };
