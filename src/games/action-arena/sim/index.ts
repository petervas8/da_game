/** Public API of the Action Arena engine (pure, no Phaser). */
export { createArenaSim, hashState, resolveSettings } from './arenaSim';
export type { ArenaPlayerConfig, ArenaSim, ArenaSimConfig } from './arenaSim';
export { arenaBot } from './bot';
export { knockback, hitstunFor } from './combat';
export * from './constants';
export type * from './types';
export { ANIM_NAMES, MOVE_SLOTS, SPECIAL_SLOTS, STATUS_KINDS, ITEM_KINDS } from './types';
