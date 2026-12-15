import type { GuestTrait, GuestType, PowerUpKind } from '../sim/types';

/** The five guest types. Order is stable: it is the sprite row order in the art sheet. */
export const GUEST_TYPES: readonly GuestType[] = ['waiter', 'granny', 'dj', 'flower_kid', 'dog'];

export interface GuestDef {
  id: GuestType;
  /** Strings key (registered by the scene module under the `chaos` namespace). */
  nameKey: string;
  /** Base weight when the director picks a type. */
  weight: number;
  /** Idle-sprite hint for the scene (walk speed multiplier of the animation). */
  walkAnimRate: number;
}

export const GUESTS: Record<GuestType, GuestDef> = {
  waiter: { id: 'waiter', nameKey: 'guest_waiter', weight: 1, walkAnimRate: 1 },
  granny: { id: 'granny', nameKey: 'guest_granny', weight: 1, walkAnimRate: 0.7 },
  dj: { id: 'dj', nameKey: 'guest_dj', weight: 1, walkAnimRate: 1 },
  flower_kid: { id: 'flower_kid', nameKey: 'guest_flower_kid', weight: 1, walkAnimRate: 1.3 },
  dog: { id: 'dog', nameKey: 'guest_dog', weight: 1, walkAnimRate: 1.5 },
};

/**
 * Each guest type has its own dance (UPDATE_2 section 6). The frames come from the `guests` atlas
 * (`<type>_dance_0..7`); these numbers add the body motion on top. Pixels, at 60 ticks per second.
 *  - fps: dance frames per second;
 *  - hop: height of a hop on every `hopEvery` frames (flower kid hops, DJ pumps);
 *  - sway: side-to-side pixels (granny's twist, the waiter's tray spin).
 * The spins themselves are drawn in the frames, so the scene never mirrors a dance mid-loop.
 */
export interface DanceDef {
  name: string;
  fps: number;
  hop: number;
  hopEvery: number;
  sway: number;
}

export const DANCES: Record<GuestType, DanceDef> = {
  waiter: { name: 'Tray spin', fps: 8, hop: 1, hopEvery: 4, sway: 2 },
  granny: { name: 'Twist', fps: 7, hop: 0, hopEvery: 2, sway: 3 },
  dj: { name: 'Headphone pump', fps: 9, hop: 3, hopEvery: 2, sway: 0 },
  flower_kid: { name: 'Hop and scatter petals', fps: 8, hop: 6, hopEvery: 4, sway: 1 },
  dog: { name: 'Spin on hind legs', fps: 10, hop: 2, hopEvery: 8, sway: 0 },
};

export const GUEST_TRAITS: readonly GuestTrait[] = ['normal', 'speedy', 'dancing'];

export interface PowerUpDef {
  id: PowerUpKind;
  nameKey: string;
  /** Spawn weight. */
  weight: number;
  /** Colour of the pickup glow (Resurrect 64 values) for the scene. */
  color: number;
}

export const POWER_UPS: Record<PowerUpKind, PowerUpDef> = {
  hot_sauce: { id: 'hot_sauce', nameKey: 'power_hot_sauce', weight: 1, color: 0xe83b3b },
  syrup: { id: 'syrup', nameKey: 'power_syrup', weight: 0.8, color: 0x4d9be6 },
  freeze_frame: { id: 'freeze_frame', nameKey: 'power_freeze_frame', weight: 1, color: 0xf9c22b },
};

export const POWER_UP_KINDS: readonly PowerUpKind[] = ['hot_sauce', 'syrup', 'freeze_frame'];

/**
 * English strings for this game, keys without namespace. The scene module calls
 * `registerStrings('chaos', chaosStrings)` and then `t('chaos.guest_waiter')` etc.
 */
export const chaosStrings: Record<string, string> = {
  guest_waiter: 'Waiter',
  guest_granny: 'Granny',
  guest_dj: 'DJ',
  guest_flower_kid: 'Flower Kid',
  guest_dog: 'Dog',
  power_hot_sauce: 'Hot Sauce',
  power_syrup: 'Syrup',
  power_freeze_frame: 'Freeze Frame',
  arena_wedding_hall: 'Wedding Hall',
  arena_rooftop_party: 'Rooftop Party',
  arena_street_parade: 'Street Parade',
  arena_doomas_manor: 'Le Doomas Manor',
  arena_nakatomato: 'Nakatomato Plaza',
  arena_incontinental: 'The Incontinental',
  arena_volcano_lair: "Dr. Nope's Volcano Lair",
  crash_bouncer: 'Bounced!',
  elevator: 'Ding! {n} guests',
  lights_out: 'Lights out!',
  spotlight: 'Spotlight!',
  level_n: 'Level {n}',
  level_bonus: 'Bonus Round!',
  vip_is: 'VIP: {guest}',
  vip_hint: 'Bonus for every {guest} in your line!',
  quota: 'Quota {n}',
  time_up: 'Time!',
  row_dancers: 'Dancers in line',
  row_speedy: 'Speedy guests',
  row_dancing: 'Dancing guests',
  row_vip: 'VIP guests',
  row_runs: 'Same-type runs',
  row_level: 'Level total',
  row_total: 'Running total',
  quota_pass: 'Quota reached!',
  quota_fail: 'Line too short. The party is over.',
  crash_self: 'Tied up!',
  crash_obstacle: 'Bonk!',
  crash_wall: 'Bonk!',
  crash_line: 'Line cut!',
  crash_leader: 'Collision!',
};
