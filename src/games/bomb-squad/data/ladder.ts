import type { ArenaId } from './arenas';

/**
 * The Bomb Squad ladder (UPDATE_2 section 1). A match is rounds: round r plays ladder level
 * `start + r - 1` (clamped at the last level), so the level sets the arena and its hazards.
 * Level 1 is a plain, open arena with no hazards. Each level adds one thing.
 * Ids are saved in the player's progress: keep them stable.
 */
export interface BombLevel {
  id: string;
  name: string;
  /** Arena (map + art) the level uses. */
  arena: ArenaId;
  stars: 1 | 2 | 3 | 4 | 5;
  intro: string;
  /** Share of free floor that gets a crate. Lower = a more open arena. Default TUNING.softDensity. */
  density?: number;
  /** False switches the lava cracks of the map off (they become plain floor). */
  lava?: boolean;
}

export const BOMB_LADDER: readonly BombLevel[] = [
  { id: 'bs_01', name: 'Open Floor', arena: 'bunker', stars: 1, density: 0.55, intro: 'A wide open arena. No hazards. Learn bombs and blasts.' },
  { id: 'bs_02', name: 'Mud Trail', arena: 'jungle_camp', stars: 1, intro: 'New: mud slows everyone down.' },
  { id: 'bs_03', name: 'Server Room', arena: 'server_farm', stars: 2, intro: 'New: teleport pads. Bombs warp too.' },
  { id: 'bs_04', name: 'Nakatomato Lifts', arena: 'nakatomato', stars: 2, intro: 'New: two lift shafts link four stops.' },
  { id: 'bs_05', name: 'Cold Storage', arena: 'ice_station', stars: 3, intro: 'New: ice. You and kicked bombs slide.' },
  { id: 'bs_06', name: 'Airlock Run', arena: 'nostromop', stars: 3, intro: 'New: air vents shove a bomb along.' },
  { id: 'bs_07', name: 'Scrapyard Kegs', arena: 'thunderdump', stars: 4, intro: 'New: oil slicks and drums that blow up.' },
  { id: 'bs_08', name: 'Belt Line', arena: 'volcano_lair', stars: 4, lava: false, intro: 'New: conveyor belts carry you around.' },
  { id: 'bs_09', name: 'Lava Run', arena: 'volcano_lair', stars: 5, intro: 'New: lava cracks erupt. Watch the glow.' },
  { id: 'bs_10', name: 'Doomsday Lair', arena: 'volcano_lair', stars: 5, density: 0.85, intro: 'Packed with crates, belts and lava. The hardest floor.' },
];
