/**
 * Action Arena — data shapes for kits, arenas, runtime state and events.
 *
 * Conventions (see README.md):
 *  - Pixels and ticks. +x right, +y DOWN. 960x540 view, origin top-left.
 *  - A fighter's (x, y) is the centre of its FEET. Its hurtbox spans x±w/2, y-h..y.
 *  - Move data is authored facing RIGHT. A `Box` offset is the top-left corner relative to the feet;
 *    the engine mirrors it when the fighter faces left.
 *  - Angles are degrees in "facing space": 0 = straight forward, 90 = straight up, -90 = straight down.
 */
import type { HeroFrame, VoiceEvent } from '@/core/contracts';

// ---------------------------------------------------------------------------
// Basic shapes
// ---------------------------------------------------------------------------

export interface Vec { x: number; y: number }
export interface Rect { x: number; y: number; w: number; h: number }
/** A rectangle relative to a fighter's feet, authored facing right. */
export type Box = Rect;

/** Animation names a fighter may show. They match CHARACTER_ANIMS in contracts.ts. */
export type AnimName =
  | 'idle' | 'run' | 'jump' | 'fall' | 'attack' | 'special'
  | 'hurt' | 'guard' | 'ko' | 'victory' | 'action';

export const ANIM_NAMES: readonly AnimName[] = [
  'idle', 'run', 'jump', 'fall', 'attack', 'special', 'hurt', 'guard', 'ko', 'victory', 'action',
];

/** The universal moveset. Every kit must define all of these. */
export type MoveSlot =
  | 'jab1' | 'jab2' | 'jab3' | 'launcher' | 'nair' | 'dive' | 'heavy'
  | 'nspec' | 'sspec' | 'uspec' | 'dspec';

export const MOVE_SLOTS: readonly MoveSlot[] = [
  'jab1', 'jab2', 'jab3', 'launcher', 'nair', 'dive', 'heavy', 'nspec', 'sspec', 'uspec', 'dspec',
];
export const SPECIAL_SLOTS: readonly MoveSlot[] = ['nspec', 'sspec', 'uspec', 'dspec'];

/** Move template tags from CHARACTERS.md, plus 'basic' for universal normals. */
export type MoveTag =
  | 'basic' | 'heavy'
  | 'proj' | 'arc' | 'dash' | 'slam' | 'armor' | 'counter' | 'trap' | 'grab'
  | 'cone' | 'tele' | 'boom' | 'pull' | 'reflect' | 'rec';

export type StatusKind = 'slow' | 'freeze' | 'burn' | 'root' | 'slip' | 'silence' | 'stun';
export const STATUS_KINDS: readonly StatusKind[] = ['slow', 'freeze', 'burn', 'root', 'slip', 'silence', 'stun'];

// ---------------------------------------------------------------------------
// Hits and moves (kit data)
// ---------------------------------------------------------------------------

export interface StatusDef {
  kind: StatusKind;
  /** Duration in ticks. Capped by STATUS_CAPS. */
  ticks: number;
}

/** Everything that happens when something hits a fighter. */
export interface HitDef {
  damage: number;
  /** Knockback = (kbBase + kbGrowth * percent / 100) * 200 / (weight + 100). */
  kbBase: number;
  kbGrowth: number;
  /** Launch angle in facing space (0 forward, 90 up). */
  angle: number;
  /** 'facing' (default for melee): forward is the attacker's facing / projectile's travel.
   *  'position': forward is away from the hitbox centre (explosions, waves, hazards). */
  dir?: 'facing' | 'position';
  /** Freeze ticks on contact. Default: 3 + damage/3, clamped to 3..8. */
  hitstop?: number;
  /** Shield damage. Default: damage * 1.2 + 2. */
  shieldDmg?: number;
  /** Empties any shield it touches (charged Heavies). */
  breaksShield?: boolean;
  /** Multi-hit: ticks before the same target can be hit again by this move/entity. */
  rehit?: number;
  status?: StatusDef;
  /** Knockback that ignores percent (wind, pushes). Still divided by weight. */
  fixedKb?: number;
  /** v2 block rules: 'mid' (default) is blocked standing or crouching, 'low' only crouching,
   *  'overhead' only standing, 'unblockable' never. Throws are grabs and ignore block anyway. */
  level?: HitLevel;
  /** Grounded victims go straight into a knockdown (sweeps, throws). */
  knockdown?: boolean;
  /** Damage taken through a block. Default: 0 for normals, 20% for specials, weapons, supers and entities. */
  chip?: number;
  /** Optional scene hints. */
  sfx?: string;
  fx?: string;
}

export interface HitboxDef extends Box {
  hit: HitDef;
  /** Active ticks within the phase: from (inclusive) .. to (exclusive). Default: whole phase. */
  from?: number;
  to?: number;
  /** Command grab: ignores shields; on contact the move switches to `MoveDef.onGrab`. */
  grab?: boolean;
}

/** Scene hints fired when a phase starts. */
export interface CueDef {
  sfx?: string;
  fx?: string;
  voice?: VoiceEvent;
  /** Free-form special cue name (e.g. 'tux_root_access'), for bespoke FX in the scene. */
  cue?: string;
}

export interface SpawnDef {
  /** Tick within the phase. Default 0. */
  at?: number;
  /** Key in KitDef.entities. */
  entity: string;
}

export interface PhaseDef {
  ticks: number;
  anim: AnimName;
  /** Exact hero frame for this phase (v2 combat frames like 'kick_1'). The scene asks for it through
   *  resolveCharacterFrame, so heroes without the combat sheet fall back to a base frame. */
  pose?: HeroFrame;
  /** Turn around at phase start (back throws). */
  turn?: boolean;
  /** Optional frame hint (0 = wind-up pose, 1 = release pose). */
  frame?: 0 | 1;
  hitboxes?: HitboxDef[];
  /** Allows targets already hit by this move to be hit again from this phase on. */
  resetHits?: boolean;
  /** Self-movement applied at phase start (mode 'set', default) or every tick (mode 'add').
   *  x is in facing space. Omitted axes keep their velocity. */
  vel?: { x?: number; y?: number; mode?: 'set' | 'add' };
  /** Steerable movement: velocity eases toward stick * steer every tick (glide / thrust). */
  steer?: { speed: number; accel: number; vertical?: boolean; defaultUp?: boolean };
  /** Gravity multiplier during this phase (default 1). */
  gravity?: number;
  /** Max fall speed during this phase. */
  maxFall?: number;
  /** Super armour: hits up to this damage cause no knockback or stun. */
  armor?: number;
  invuln?: boolean;
  /** Low profile: the hurtbox is half height (crawls and slides duck under shots). */
  low?: boolean;
  spawn?: SpawnDef[];
  cue?: CueDef;
  /** Charge phase: lasts `ticks` at least, holds while X is held up to `max` ticks. */
  charge?: { max: number };
  /** Counter window: being hit here negates the hit and starts `move`. */
  counter?: { move: string; teleport?: 'behind' | 'none' };
  /** Reflector box: enemy reflectable entities that touch it fly back. */
  reflect?: Box & { speedMul: number };
  /** Vacuum: enemies inside radius are pulled toward the user each tick. */
  pull?: { radius: number; strength: number };
  /** Blink at phase start. x in facing space. `behindTarget` blinks behind the nearest foe in range. */
  teleport?: { x: number; y: number; behindTarget?: number };
  /** Tether recovery: fly toward the nearest ledge corner in range. */
  tether?: { range: number; speed: number };
  /** Timed buff applied at phase start. */
  buff?: { kind: 'armor'; ticks: number; power: number };
  /** Throws a grabbed victim at phase start. */
  release?: HitDef;
  /** Where a grabbed victim is held during this phase (facing space, feet to feet). */
  hold?: Vec;
  /** Move ends immediately when landing during this phase. */
  endOnLand?: boolean;
}

export interface MoveDef {
  id: string;
  name: string;
  tags: MoveTag[];
  phases: PhaseDef[];
  /** Ticks before this move can be used again (specials). */
  cooldown?: number;
  /** Ticks of lag when landing while this move runs in the air. */
  landLag?: number;
  /** Default true for moves started in the air: the move ends on landing. */
  endOnLand?: boolean;
  /** Pressing X after move tick `from` starts `move` (jab chains). */
  chain?: { move: string; from: number };
  /** Move started when a grab hitbox connects. */
  onGrab?: string;
  /** Can be used only once per airtime (side specials, recoveries). */
  airOnce?: boolean;
  /** The hero's one recovery move: refreshed on landing or when hit. */
  recovery?: boolean;
  /** v2: what kind of move this is (chip damage, meter, damage scaling, bot reads). Default 'special'. */
  kind?: MoveKind;
  /** v2 cancel window (move ticks, from inclusive .. to exclusive): the next string step may start here,
   *  and a special may cancel it here when the move made contact (hit or block). */
  cancel?: { from: number; to: number };
  /** Move started instead of `onGrab` when the grabber holds back (back throw). */
  onGrabBack?: string;
  /** Throws: a grabbed victim who presses Throw within this many ticks of the grab breaks free. */
  breakable?: number;
}

export type MoveKind = 'normal' | 'special' | 'weapon' | 'super' | 'throw' | 'signature' | 'recovery';
export type HitLevel = 'mid' | 'low' | 'overhead' | 'unblockable';

// ---------------------------------------------------------------------------
// v2 kit data (Mortal Kombat-style controls; see KIT_AUTHORING.md)
// ---------------------------------------------------------------------------

/** The four attack buttons: X punch, Y heavy punch, A kick, B heavy kick. */
export type AttackButton = 'lp' | 'hp' | 'lk' | 'hk';
export const ATTACK_BUTTONS: readonly AttackButton[] = ['lp', 'hp', 'lk', 'hk'];

/** Shared normals: standing, crouching (cr_hp = uppercut, cr_hk = sweep), air, plus two directional ones. */
export type NormalSlot =
  | 'lp' | 'hp' | 'lk' | 'hk'
  | 'cr_lp' | 'cr_hp' | 'cr_lk' | 'cr_hk'
  | 'j_lp' | 'j_hp' | 'j_lk' | 'j_hk'
  | 'f_hp' | 'b_hk';
export const NORMAL_SLOTS: readonly NormalSlot[] = [
  'lp', 'hp', 'lk', 'hk', 'cr_lp', 'cr_hp', 'cr_lk', 'cr_hk', 'j_lp', 'j_hp', 'j_lk', 'j_hk', 'f_hp', 'b_hk',
];

/** Two-direction motions, relative to facing: back-forward, down-back, down-forward. */
export type Motion = 'bf' | 'db' | 'df';
export const MOTIONS: readonly Motion[] = ['bf', 'db', 'df'];
/** Which attack buttons finish a motion: any punch, any kick, any button, or one exact button. */
export type MotionButton = 'p' | 'k' | 'any' | AttackButton;

export interface ComboStringDef {
  name: string;
  /** Button presses in order; each step names the move it starts. Step 0 is the standing normal. */
  steps: { button: AttackButton; move: string }[];
}

export interface SpecialDef {
  /** Move id in `moves`. */
  move: string;
  name: string;
  motion: Motion;
  button: MotionButton;
  /** Easy specials: forward / back / down + R1. */
  easy: 'f' | 'b' | 'd';
  /** How the CPU uses it (see BotUse). */
  botUse: BotUse;
}

export interface WeaponDef {
  move: string;
  name: string;
  /** Shots when full. */
  ammo: number;
  /** Ticks to refill one shot. */
  refill: number;
  botUse: BotUse;
}

/** Passive ability types. Engine code reads only the resolved `AbilityMods`, never the hero. */
export type AbilityType =
  | 'none' | 'tripleJump' | 'wallJump' | 'glide' | 'airDash' | 'heavyArmor' | 'meterGain' | 'extraAmmo'
  | 'regen' | 'lightLanding';
export const ABILITY_TYPES: readonly AbilityType[] = [
  'none', 'tripleJump', 'wallJump', 'glide', 'airDash', 'heavyArmor', 'meterGain', 'extraAmmo', 'regen', 'lightLanding',
];

export interface AbilityDef {
  type: AbilityType;
  name: string;
  /** Strength, meaning per type (see KIT_AUTHORING.md). Omit for the default. */
  value?: number;
}

/** What an ability does, as plain numbers and switches. */
export interface AbilityMods {
  extraAirJumps: number;
  wallJump: boolean;
  /** Max fall speed while gliding (hold up while falling with no jumps left), 0 = no glide. */
  glideFall: number;
  /** Air dodge speed multiplier with a direction (air dash). */
  airDashMul: number;
  meterMul: number;
  ammoMul: number;
  refillMul: number;
  /** HP per second after 3 s without being hit, up to 60% of max HP (Health mode). */
  regen: number;
  landLagMul: number;
}

/** One beat of a comic finisher. Plain scene hints: the sim only times the steps. */
export interface FinisherStep {
  ticks: number;
  /** Frame of the winner during this step. */
  winner?: HeroFrame;
  /** Frame of the loser, or 'hidden' (stuffed in a sack, flattened under a safe...). */
  loser?: HeroFrame | 'hidden';
  /** Prop sprite drawn over the loser (code-drawn stand-in until art exists). */
  prop?: string;
  /** Where the prop sits: on the loser, over the winner's hand, or dropping from above. */
  propAt?: 'loser' | 'winner' | 'above';
  /** Generic FX burst preset ('confetti', 'smoke', 'sparkle', 'dust', 'explosion') at the loser. */
  fx?: string;
  sfx?: string;
  shake?: boolean;
  /** Loser slides by this offset (px, facing space) over the step. */
  loserMove?: Vec;
}

export interface FinisherDef {
  name: string;
  motion: Motion;
  button: MotionButton;
  /** i18n key of the caption shown at the end ("arena.gag.<hero>"). */
  caption: string;
  steps: FinisherStep[];
}

export type EntityKind = 'proj' | 'arc' | 'wave' | 'boom' | 'trap' | 'blast';
export type TrapEffect = 'mine' | 'slip' | 'burn' | 'cloud' | 'wall' | 'beacon' | 'roller' | 'platform';

export interface EntityDef {
  kind: EntityKind;
  /** Texture / animation key the scene uses. */
  sprite: string;
  w: number;
  h: number;
  /** Spawn position of the entity CENTRE relative to the owner's feet, facing space. */
  offset: Vec;
  /** Initial velocity, x in facing space. */
  vel?: Vec;
  gravity?: number;
  maxFall?: number;
  /** Lifetime in ticks. */
  life: number;
  /** Ticks before the entity can hit (arming time, delayed hits). */
  delay?: number;
  hit?: HitDef;
  /** Extra targets a projectile passes through. */
  pierce?: number;
  /** Per owner cap; the oldest is removed when exceeded. */
  maxPerOwner?: number;
  /** Default true for proj/arc/boom. */
  reflectable?: boolean;
  /** Entity key spawned at this entity's centre when it ends early (contact, fuse, ground). */
  explode?: string;
  /** Explode when the life runs out (fuses). */
  explodeOnExpire?: boolean;
  /** What happens on touching the floor: stop (default for trap), slide, bounce, explode, die. */
  ground?: 'stop' | 'slide' | 'bounce' | 'explode' | 'die' | 'pass';
  /** Boomerang: travel out for `outTicks`, then home back to the owner. */
  boom?: { outTicks: number; returnSpeed: number };
  /** Trap behaviour flavour (mostly for the scene; 'mine'/'roller' explode on contact, 'beacon' grows). */
  trap?: { effect: TrapEffect; once?: boolean; growth?: number };
  /** Blocks enemy projectiles (walls). */
  blocksProjectiles?: boolean;
  /** Acts as a thin platform fighters can stand on (pillars). */
  platform?: boolean;
  /** Attached to the owner's position (clouds around the user, pillars under them). */
  followOwner?: boolean;
  /** Event cue names. */
  cue?: string;
}

export interface KitStats {
  /** 85 light, 100 medium, 118 heavy. */
  weight: number;
  runSpeed: number;
  groundAccel: number;
  friction: number;
  airSpeed: number;
  airAccel: number;
  airFriction: number;
  jumpVel: number;
  doubleJumpVel: number;
  gravity: number;
  maxFall: number;
  fastFall: number;
  /** Extra jumps in the air (1 = double jump). */
  airJumps: number;
  width: number;
  height: number;
}

/**
 * When the CPU reaches for a special.
 * approach: foe is 90-300 px away on the ground (dashes, blinks, nets). zone: foe is mid or far away
 * (shots, boomerangs, traps). punish: foe is close and helpless (stunned, shield broken, recovering,
 * knocked down). defend: used as an answer to an incoming attack or shot (counters, reflects, walls,
 * armour, wind). antiair: foe is above. close: foe is within about 100 px on the same level, helpless or
 * not (ground slams, close blasts).
 */
export type BotUse = 'approach' | 'zone' | 'punish' | 'defend' | 'antiair' | 'close';

export interface KitDef {
  id: string;
  name: string;
  weightClass: 'L' | 'M' | 'H';
  /** Speed column from CHARACTERS.md, 1..5. */
  speed: number;
  stats: KitStats;
  /** Must contain every MoveSlot; may contain extra moves (counter follow-ups, throws). */
  moves: Record<string, MoveDef>;
  entities: Record<string, EntityDef>;
  /** Hint for bots: preferred range for each special ('near' | 'mid' | 'far'). */
  /** 'react' = use as a reaction to an incoming attack (counters, reflectors). */
  botHints?: Partial<Record<MoveSlot, 'near' | 'mid' | 'far' | 'react' | 'never'>>;
  /** What the CPU uses each special FOR (see BotUse). Without it the bot falls back to the range hint. */
  botUse?: Partial<Record<MoveSlot, BotUse>>;

  // ---- v2 (every kit in the registry is v2; see kits/v2.ts) ----
  /** Move id per normal slot. */
  normals: Record<NormalSlot, string>;
  strings: ComboStringDef[];
  /** Exactly three. */
  specials: SpecialDef[];
  /** Move id of the recovery (Up in the air when no jumps are left). */
  recovery: string;
  /** Move id of the throw attempt (L1). */
  throwMove: string;
  weapon: WeaponDef;
  ability: AbilityDef;
  mods: AbilityMods;
  superMove: { move: string; name: string };
  finisher: FinisherDef;
  /** True while the kit is an automatic conversion of a v1 kit (content agents replace these). */
  derived: boolean;
}

// ---------------------------------------------------------------------------
// Arenas (data)
// ---------------------------------------------------------------------------

export type PlatformMotion =
  | { kind: 'path'; points: Vec[]; period: number }
  | { kind: 'swing'; pivot: Vec; length: number; amplitude: number; period: number };

export interface PlatformDef {
  id: string;
  /** solid: blocks from every side. thin: stand on top, jump up through, drop down through. */
  kind: 'solid' | 'thin';
  x: number;
  y: number;
  w: number;
  h: number;
  /** Moving platforms (thin only: they carry, they never push). x,y become the motion offset origin. */
  motion?: PlatformMotion;
  /** Crumbling: stand `stand` ticks -> shakes `shake` ticks -> gone `gone` ticks -> regrows. */
  crumble?: { stand: number; shake: number; gone: number };
  /** Sprite key for the scene. */
  sprite?: string;
}

export type HazardDef =
  | {
      /** A box that travels from -> to (blimp, laser sweep). `mirror` randomly flips the x axis. */
      kind: 'mover'; id: string; interval: [number, number]; warn: number; duration: number;
      w: number; h: number; from: Vec; to: Vec; mirror?: boolean; hit: HitDef; sprite: string;
    }
  | {
      /** A body with gravity that rolls along floors from one of the spawn doors (boulder). */
      kind: 'roller'; id: string; interval: [number, number]; warn: number; maxTicks: number;
      w: number; h: number; spawns: { x: number; y: number; vx: number }[]; hit: HitDef; sprite: string;
    }
  | {
      /** A box hanging from a pivot that swings for `duration` ticks (log, chandelier smash). */
      kind: 'swing'; id: string; interval: [number, number]; warn: number; duration: number;
      w: number; h: number; pivot: Vec; length: number; amplitude: number; period: number;
      hit: HitDef; sprite: string;
    }
  | {
      /** A volley of projectiles from an origin (cork volley). */
      kind: 'volley'; id: string; interval: [number, number]; warn: number; duration: number;
      origins: Vec[]; count: number; speed: number; angles: [number, number]; w: number; h: number;
      gravity: number; hit: HitDef; sprite: string;
    }
  | {
      /**
       * A steam jet: a fixed column that erupts from one vent (chosen at random) for `duration` ticks.
       * `vents` are floor points (x = centre, y = bottom of the column). Nostromop steam pipes.
       */
      kind: 'jet'; id: string; interval: [number, number]; warn: number; duration: number;
      w: number; h: number; vents: Vec[]; hit: HitDef; sprite: string;
    };

export interface ArenaDef {
  id: string;
  name: string;
  /** Background folder under public/assets/env/. */
  envKey: string;
  platforms: PlatformDef[];
  /** Fighters leaving this rectangle are KO'd. */
  blast: Rect;
  spawns: Vec[];
  respawns: Vec[];
  /** Crane drop range for items (x) and the crane rail height (y). */
  itemZone: { minX: number; maxX: number; y: number };
  hazard?: HazardDef;
}

// ---------------------------------------------------------------------------
// Runtime state (plain data; scenes read, never write)
// ---------------------------------------------------------------------------

export type FighterAct =
  | 'entrance' | 'idle' | 'run' | 'land' | 'air' | 'attack'
  | 'shield' | 'shieldbreak' | 'roll' | 'airdodge'
  | 'hitstun' | 'tumble' | 'knockdown' | 'getup' | 'stunned' | 'grabbed'
  | 'respawn' | 'ko' | 'out'
  | 'crouch' | 'dazed' | 'finisher';

export interface FighterStats {
  kos: number;
  falls: number;
  damageDealt: number;
  damageTaken: number;
  longestCombo: number;
  selfDestructs: number;
}

export interface FighterState {
  index: number;
  kitId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Launch velocity from knockback. Decays separately from vx/vy. */
  lvx: number;
  lvy: number;
  facing: 1 | -1;
  grounded: boolean;
  /** Index into state.stage.platforms of the floor, or -1. */
  groundId: number;
  act: FighterAct;
  actT: number;
  /** What the scene should play. */
  anim: AnimName;
  /** Frame hint inside anim (0/1) for attack/special poses. */
  animFrame: number;
  // move runtime
  moveId: string;
  phaseIdx: number;
  phaseT: number;
  moveT: number;
  chargeT: number;
  chargeLevel: number;
  /** Phase/tick whose hitboxes are live this tick, -1 when none. */
  hbPhase: number;
  hbTick: number;
  /** Per victim: tick from which this move may hit them again (0 = free). */
  hitLog: number[];
  moveHit: boolean;
  // movement runtime
  jumpsLeft: number;
  airDodgeUsed: boolean;
  recUsed: boolean;
  airOnceUsed: string[];
  coyote: number;
  fastFall: boolean;
  dropT: number;
  downHeldT: number;
  landLag: number;
  prevMoveX: number;
  // buffers
  jumpBuf: number;
  atkBuf: number;
  spcBuf: number;
  dodgeBuf: number;
  xHeldT: number;
  xHoldUsed: boolean;
  // combat runtime
  damage: number;
  hp: number;
  maxHp: number;
  lives: number;
  shieldHp: number;
  shieldStun: number;
  hitstun: number;
  hitstop: number;
  /** Knockback waiting for hit-stop to end. */
  pend: { speed: number; angle: number; hitstun: number; tumble: boolean; knockdown?: boolean } | null;
  tumbleKb: boolean;
  invulnT: number;
  /** Respawn / get-up protection that makes the sprite blink. */
  blink: boolean;
  armorT: number;
  armorPower: number;
  bubble: boolean;
  drinkT: number;
  flashT: number;
  status: Record<StatusKind, number>;
  burnAcc: number;
  stunChain: number;
  cooldowns: Record<string, number>;
  comboCount: number;
  comboBy: number;
  sameMoveKey: string;
  sameMoveCount: number;
  lastHitBy: number;
  lastHitTick: number;
  grabbedBy: number;
  grabbing: number;
  heldItem: number;
  respawnT: number;
  eliminated: boolean;
  /** Elimination order (1 = first out), 0 while alive. */
  outOrder: number;
  stats: FighterStats;
  /** Current combo this fighter is landing (for longestCombo). */
  comboOut: number;
  comboOutVictim: number;
  /** Strong-move whiff tracking for near-miss voice hints: closest enemy gap seen, and who. */
  nearMissGap: number;
  nearMissWho: number;
  shortHopOk: boolean;
  /** The current move was started in the air. */
  moveAir: boolean;
  /** Tether target (ledge corner), NaN when none. */
  tetherX: number;
  tetherY: number;
  rollCd: number;
  /** Tick of elimination (Infinity while in). */
  outTick: number;
  /** Standing at time-up for fighters ranked by time-up (higher is better). */
  standing: number;

  // ---- v2 runtime ----
  /** Exact frame hint for the scene ('' = use anim / animFrame). Ask through resolveCharacterFrame. */
  pose: HeroFrame | '';
  /** Crouching (down on the ground). Also set while crouch-blocking. */
  crouching: boolean;
  /** Last MOTION_HIST stick directions in numpad notation relative to facing (6 = forward), newest last. */
  dirHist: number[];
  upPrev: boolean;
  downPrev: boolean;
  /** Ticks left to complete a down double-tap (drop through thin platforms). */
  downTapT: number;
  /** Buffered attack button ('' = none) and its ticks left. */
  btnBuf: AttackButton | '';
  btnBufT: number;
  /** Throw (L1), weapon (R1), super (L2) buffers. */
  throwBuf: number;
  weaponBuf: number;
  /** Easy specials direction held when R1 was pressed ('' = the weapon). */
  weaponEasy: 'f' | 'b' | 'd' | '';
  superBuf: number;
  /** Combo string in progress: index into kit.strings and the step reached (-1 = none). */
  strIdx: number;
  strStep: number;
  /** Super meter 0..SUPER_MAX. */
  meter: number;
  ammo: number;
  ammoT: number;
  /** Airborne hits taken in the current combo (juggle limit). */
  juggle: number;
  /** Juggle limit reached: cannot be hit again until landing or recovering. */
  juggleLock: boolean;
  /** Wall contact this tick: -1 left wall, 1 right wall, 0 none (wall cling ability). */
  wallSide: number;
  wallT: number;
  /** Combo string name the fighter just landed (for the HUD), '' when none. */
  lastString: string;
  /** Ticks the fighter has held a throw victim (break window). */
  grabT: number;
}

/** Training mode switches (another agent builds the mode on these; see README "Training hook"). */
export interface ArenaRules {
  /** Fighters whose HP / damage refills after every combo (by sim index). */
  refillHealth: boolean[];
  /** Fighters whose meter is always full. */
  meterFull: boolean[];
  /** Fighters with unlimited ammo. */
  infiniteAmmo: boolean[];
  /** No finisher window (training, tests). */
  noFinisher: boolean;
}

export interface FinishState {
  /** 'window': "FINISH 'EM!" waiting for the input; 'gag': the finisher plays. */
  phase: 'none' | 'window' | 'gag';
  winner: number;
  victim: number;
  /** Ticks left in the window, or ticks into the gag. */
  t: number;
  step: number;
  stepT: number;
}

export interface PlatformState {
  id: string;
  kind: 'solid' | 'thin';
  x: number;
  y: number;
  w: number;
  h: number;
  /** Movement this tick (carried fighters move with it). */
  dx: number;
  dy: number;
  active: boolean;
  /** Crumble phase: '' (none), 'idle', 'shake', 'gone'. */
  crumble: '' | 'idle' | 'shake' | 'gone';
  crumbleT: number;
  /** Entity id for platforms made by entities (pillars), -1 for stage pieces. */
  entity: number;
  sprite: string;
}

export interface EntityState {
  id: number;
  kitId: string;
  /** Key in the owner's KitDef.entities. */
  def: string;
  kind: EntityKind;
  sprite: string;
  owner: number;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  age: number;
  life: number;
  grounded: boolean;
  returning: boolean;
  pierceLeft: number;
  hitLog: number[];
  /** 1 normally; beacons grow. */
  scale: number;
  dead: boolean;
}

export type ItemKind = 'burger' | 'bomb' | 'drink' | 'bubble';
export const ITEM_KINDS: readonly ItemKind[] = ['burger', 'bomb', 'drink', 'bubble'];

export interface ItemState {
  id: number;
  kind: ItemKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  grounded: boolean;
  age: number;
  heldBy: number;
  thrownBy: number;
  /** Ticks until a lit bomb explodes (-1 = not lit). */
  fuse: number;
  dead: boolean;
}

export interface CraneState {
  active: boolean;
  x: number;
  targetX: number;
  y: number;
  kind: ItemKind;
  /** Ticks until the next drop starts. */
  nextT: number;
}

export interface HazardState {
  id: string;
  kind: HazardDef['kind'];
  phase: 'idle' | 'warn' | 'active';
  t: number;
  nextT: number;
  /** Box of the dangerous part (centre x,y). */
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  /** Rotation hint for swings (radians). */
  rot: number;
  /** Mirror flag or chosen spawn door. */
  variant: number;
  hitLog: number[];
  sprite: string;
}

export interface ArenaSettings {
  mode: 'knockout' | 'deathmatch';
  lives: number;
  health: number;
  /** Seconds, 0 = off. */
  timeLimit: number;
  arena: string;
  items: 'off' | 'low' | 'high';
  hazards: boolean;
  /** 1-based ladder level this match plays, 0 when the arena was picked by hand (not "By level"). */
  ladderLevel: number;
  /** Ladder level id ('' when not played from the ladder). */
  ladderId: string;
  /** Multiplier on the wait between hazards (1 = normal, below 1 = more often). */
  hazardTempo: number;
  /** Easy specials: forward / back / down + R1 fire the three specials. */
  easySpecials: boolean;
}

export interface ArenaState {
  tick: number;
  seed: number;
  rngState: number;
  settings: ArenaSettings;
  arenaId: string;
  phase: 'entrance' | 'playing' | 'suddenDeathIntro' | 'suddenDeath' | 'finish' | 'over';
  phaseT: number;
  /** Ticks left, -1 when there is no time limit. */
  timeLeft: number;
  stage: { platforms: PlatformState[]; blast: Rect };
  fighters: FighterState[];
  entities: EntityState[];
  items: ItemState[];
  crane: CraneState;
  hazard: HazardState | null;
  nextId: number;
  outCount: number;
  winner: number;
  endReason: '' | 'last-standing' | 'time' | 'sudden-death' | 'finisher';
  /** Super freeze-frame: ticks left while the whole sim waits, and who triggered it. */
  freezeT: number;
  freezeBy: number;
  finish: FinishState;
  rules: ArenaRules;
}

// ---------------------------------------------------------------------------
// Events (the scene maps them to FX, SFX and voices)
// ---------------------------------------------------------------------------

export type HitStrength = 'light' | 'medium' | 'heavy';
export type KoDir = 'left' | 'right' | 'top' | 'bottom';

export type ArenaEvent =
  | { type: 'hit'; attacker: number; victim: number; x: number; y: number; damage: number;
      strength: HitStrength; kb: number; angle: number; hitstop: number; move: string;
      entity: string; combo: number; armored: boolean }
  | { type: 'shieldHit'; attacker: number; victim: number; x: number; y: number; shieldHp: number }
  | { type: 'shieldBreak'; victim: number; x: number; y: number }
  | { type: 'clash'; a: number; b: number; x: number; y: number }
  | { type: 'bubblePop'; player: number; x: number; y: number }
  | { type: 'counter'; player: number; attacker: number; move: string; x: number; y: number }
  | { type: 'reflect'; player: number; entity: number; x: number; y: number }
  | { type: 'status'; player: number; kind: StatusKind; ticks: number }
  | { type: 'grab'; attacker: number; victim: number; x: number; y: number }
  | { type: 'ko'; victim: number; by: number; dir: KoDir; x: number; y: number; livesLeft: number; eliminated: boolean }
  | { type: 'eliminated'; player: number; place: number }
  | { type: 'respawn'; player: number; x: number; y: number }
  | { type: 'move'; player: number; move: string; name: string; slot: string; x: number; y: number }
  | { type: 'cue'; player: number; x: number; y: number; sfx: string; fx: string; cue: string }
  | { type: 'voice'; player: number; event: VoiceEvent }
  | { type: 'motion'; player: number; kind: 'jump' | 'doubleJump' | 'land' | 'roll' | 'airDodge' | 'getup' | 'knockdown' | 'drop'; x: number; y: number }
  | { type: 'entitySpawn'; id: number; owner: number; kind: EntityKind; def: string; sprite: string; x: number; y: number }
  | { type: 'entityEnd'; id: number; kind: EntityKind; sprite: string; reason: 'life' | 'hit' | 'shield' | 'wall' | 'ground' | 'caught' | 'clash' | 'blast'; x: number; y: number }
  | { type: 'trapPlaced'; id: number; owner: number; effect: TrapEffect; x: number; y: number }
  | { type: 'trapTriggered'; id: number; owner: number; effect: TrapEffect; victim: number; x: number; y: number }
  | { type: 'itemSpawn'; id: number; kind: ItemKind; x: number; y: number }
  | { type: 'craneStart'; kind: ItemKind; x: number; targetX: number }
  | { type: 'itemPickup'; id: number; kind: ItemKind; player: number }
  | { type: 'itemThrow'; id: number; player: number }
  | { type: 'itemExplode'; id: number; x: number; y: number }
  | { type: 'itemExpire'; id: number }
  | { type: 'hazardWarning'; id: string; x: number; y: number; ticks: number; variant: number }
  | { type: 'hazardActive'; id: string }
  | { type: 'hazardEnd'; id: string }
  | { type: 'platform'; id: string; state: 'shake' | 'gone' | 'back' }
  | { type: 'countdown'; n: number }
  | { type: 'timeWarning'; seconds: number }
  | { type: 'suddenDeath'; players: number[] }
  | { type: 'nearMiss'; attacker: number; victim: number }
  | { type: 'matchEnd'; winner: number; reason: 'last-standing' | 'time' | 'sudden-death' | 'finisher' }
  | { type: 'block'; attacker: number; victim: number; x: number; y: number; chip: number; crouching: boolean }
  | { type: 'guardCrush'; victim: number; x: number; y: number }
  | { type: 'throwBreak'; attacker: number; victim: number; x: number; y: number }
  | { type: 'string'; player: number; name: string; step: number }
  | { type: 'super'; player: number; name: string; x: number; y: number; ticks: number }
  | { type: 'meterFull'; player: number }
  | { type: 'weaponEmpty'; player: number }
  | { type: 'finishWindow'; winner: number; victim: number; ticks: number }
  | { type: 'finisher'; player: number; victim: number; name: string; caption: string }
  | { type: 'finisherStep'; player: number; victim: number; step: number }
  | { type: 'finisherMissed'; player: number; victim: number }
  | { type: 'noScratch'; player: number };
