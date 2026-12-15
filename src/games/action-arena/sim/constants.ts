/**
 * Engine tuning shared by every kit. Kit-specific numbers live in the kit files.
 * Units: pixels and ticks (60 per second).
 */
import type { StatusKind } from './types';

/** Forgiving inputs (GAME_DESIGN 6.2). */
export const JUMP_BUFFER = 6;
export const COYOTE_TICKS = 5;
export const ATTACK_BUFFER = 6;
export const DODGE_BUFFER = 4;

/** Hold X this long (from the press) to turn a jab into the charged Heavy. */
export const HEAVY_HOLD = 12;
/** Charge ticks for Heavy charge levels 2 and 3. */
export const CHARGE_LEVEL2 = 18;
export const CHARGE_LEVEL3 = 36;
export const CHARGE_DAMAGE_MUL = [1, 1, 1.25, 1.5];
export const CHARGE_KB_MUL = [1, 1, 1.12, 1.25];

/** Variable jump: releasing A while rising cuts the rise to this fraction. */
export const SHORT_HOP_CUT = 0.5;
/** Hold down this many ticks on a thin platform to drop through it. */
export const DROP_HOLD = 6;
export const DROP_TICKS = 10;
export const LAND_LAG = 3;
export const AIR_DODGE_LAND_LAG = 9;
export const STICK_DIR = 0.5;

/** Knockback: launch speed (px/tick) = kb * KB_SPEED; launch speed decays by KB_DECAY per tick. */
export const KB_SPEED = 0.195;
export const KB_DECAY = 0.42;
export const HITSTUN_FACTOR = 0.4;
export const HITSTUN_CAP = 45;
/** kb above this makes the victim tumble and get knocked down on landing. */
export const TUMBLE_KB = 55;
export const DI_MAX_DEG = 12;
/** Deathmatch uses fixed knockback as at this percent. */
export const DM_FIXED_PERCENT = 60;
export const DM_FALL_DAMAGE = 25;
/** Combo decay: hit-stun multiplier per extra hit in one combo. */
export const COMBO_DECAY = 0.14;
export const COMBO_DECAY_MIN = 0.35;
/** The same move on the same victim may chain this many times before its stun collapses. */
export const SAME_MOVE_CHAIN = 2;

/** Shield. */
export const SHIELD_MAX = 60;
export const SHIELD_MIN_RAISE = 6;
export const SHIELD_DRAIN = 0.14;
export const SHIELD_REGEN = 0.22;
export const SHIELD_BREAK_TICKS = 110;
export const SHIELD_AFTER_BREAK = 30;
export const SHIELD_RADIUS_MIN = 16;
export const SHIELD_RADIUS_MAX = 38;

/** Dodges. */
export const ROLL_TICKS = 24;
export const ROLL_INVULN: [number, number] = [3, 17];
export const ROLL_DIST = 110;
export const ROLL_COOLDOWN = 24;
export const AIR_DODGE_TICKS = 22;
export const AIR_DODGE_INVULN: [number, number] = [2, 16];
export const AIR_DODGE_SPEED = 7;

/** Knockdown and get-up (GAME_DESIGN: getting up is safe for 20 ticks). */
export const KNOCKDOWN_MIN = 12;
export const KNOCKDOWN_MAX = 40;
export const GETUP_TICKS = 20;

/** KO and respawn. */
export const KO_TICKS = 60;
export const RESPAWN_HOVER_MAX = 150;
export const RESPAWN_INVULN = 120;
export const ENTRANCE_TICKS = 30;
export const SUDDEN_DEATH_INTRO = 180;
/** Hard cap so sudden death always ends. */
export const SUDDEN_DEATH_MAX = 60 * 60;
export const SUDDEN_DEATH_PERCENT = 300;

/** Status caps (fair-play rule: all short). */
export const STATUS_CAPS: Record<StatusKind, number> = {
  slow: 180,
  freeze: 36,
  burn: 180,
  root: 60,
  slip: 30,
  silence: 120,
  stun: 45,
};
/** Disabling statuses (freeze, stun, slip) chain at most this often before the victim acts. */
export const STUN_CHAIN_MAX = 2;
export const BURN_INTERVAL = 30;
export const BURN_DAMAGE = 2;
export const SLOW_MUL = 0.6;

/** Ledge assist: walking/rising into a solid side this close to its top pops you on top. */
export const LEDGE_POP = 18;
/** Max distance per physics sub-step (anti-tunnelling). */
export const SUBSTEP = 6;

/** Items. */
export const ITEM_SIZE = 20;
export const ITEM_LIFE = 60 * 14;
export const BOMB_FUSE = 60 * 5;
export const DRINK_TICKS = 60 * 8;
export const DRINK_SPEED = 1.25;
export const DRINK_JUMP = 1.12;
export const BURGER_HEAL = 25;
export const ITEM_INTERVAL: Record<'low' | 'high', [number, number]> = {
  low: [60 * 14, 60 * 20],
  high: [60 * 6, 60 * 10],
};
export const ITEM_FIRST: Record<'low' | 'high', number> = { low: 60 * 10, high: 60 * 5 };
export const ITEM_MAX: Record<'low' | 'high', number> = { low: 1, high: 3 };
export const CRANE_SPEED = 4;

/** Clash: two melee hitboxes overlapping with damage within this margin cancel. */
export const CLASH_MARGIN = 4;
/** Near-miss voice hint distance. */
export const NEAR_MISS_PX = 14;
/** A hit is "strong" for wind-up and near-miss rules at this base knockback or damage. */
export const STRONG_DAMAGE = 13;
export const STRONG_KB_BASE = 45;
export const WINDUP_MIN = 14;

// ---------------------------------------------------------------------------
// v2 (Mortal Kombat-style controls, ARENA_V2.md)
// ---------------------------------------------------------------------------

/** Stick history kept for motions (ticks). */
export const MOTION_HIST = 24;
/** A two-direction motion must start within this many ticks of the button press. */
export const MOTION_WINDOW = 18;
/** The second direction of a motion must have been held within this many ticks of the press. */
export const MOTION_GRACE = 10;
/** Attack, throw, weapon and super presses are buffered this long. */
export const BUTTON_BUFFER = 6;
/** Down twice within this many ticks drops through a thin platform. */
export const DOUBLE_TAP = 14;
/** Crouching hurtbox height factor. */
export const CROUCH_HEIGHT = 0.62;
/** Walking backward (away from the facing rival) is slower. */
export const BACK_WALK = 0.85;
/** Ground fighters turn toward the nearest rival when they are this far apart or more. */
export const FACE_DEADZONE = 6;

/** Damage scaling in combos: hits 1-2 full, then minus this per hit, never below SCALE_MIN. */
export const COMBO_SCALE_STEP = 0.09;
export const COMBO_SCALE_MIN = 0.4;
/** Airborne hits allowed in one combo before the victim can no longer be hit until it lands. */
export const JUGGLE_MAX = 5;

/** Block. Chip damage by move kind and a short stun when a strong overhead crushes the guard. */
export const CHIP_SPECIAL = 0.2;
export const GUARD_CRUSH_TICKS = 40;
export const BLOCKSTUN_BASE = 4;
export const BLOCKSTUN_PER_DMG = 0.7;

/** Throws: the grab window and how long the victim has to break it with Throw. */
export const THROW_BREAK_TICKS = 14;
export const THROW_BREAK_PUSH = 5;

/** Super meter. */
export const SUPER_MAX = 100;
export const METER_DEALT = 1;
export const METER_TAKEN = 0.6;
/** Freeze-frame when a super starts (portrait slide). */
export const SUPER_FREEZE = 40;

/** Health mode finisher window ("FINISH 'EM!"). */
export const FINISH_WINDOW = 180;

/** Health regen ability: delay after the last hit and the cap (fraction of max HP). */
export const REGEN_DELAY = 180;
export const REGEN_CAP = 0.6;
/** Grounded melee normals stun at least this long, so a string's next step can connect. */
export const NORMAL_HITSTUN_MIN = 12;
