/**
 * The Bridge Brawl ladder (UPDATE_2 section 1): 12 levels from a plain wall to the finale.
 * Pure data. `def.ladder` is this table without the sim fields.
 *
 * The rule of the ladder: level 1 has no stone, no bumpers, no drone, no TNT and wide shields.
 * Every later level adds ONE new thing (its `intro` says which): big bricks, multipliers, normal
 * shields, Twin/Wide bricks, stone, Jinx, bumpers, sliding bricks, TNT, the drone. The last level
 * adds nothing new and puts it all together. A unit test reads the layouts and holds them to this.
 */
import type { LadderLevel } from '@/core/contracts';
import type { ArenaId } from './types';

export interface BridgeLadderLevel extends LadderLevel {
  location: ArenaId;
  /** Layout id in `data/layouts.ts`. */
  layout: string;
  /** Shields start wide (108 px) all level long. Gentle levels only. */
  wideShields: boolean;
}

export const BRIDGE_LADDER: readonly BridgeLadderLevel[] = [
  {
    id: 'bb_01', name: 'Plank Practice', location: 'canyon', stars: 1, layout: 'bb_plain', wideShields: true,
    intro: 'Break plank bricks to build your bridge. Wide shields help you.',
  },
  {
    id: 'bb_02', name: 'Marble Hall', location: 'mansion', stars: 1, layout: 'bb_mansion_big', wideShields: true,
    intro: 'New: big bricks. They take two hits.',
  },
  {
    id: 'bb_03', name: 'Roof Garden', location: 'rooftop', stars: 1, layout: 'bb_rooftop_mult', wideShields: true,
    intro: 'New: x2 and x3 bricks multiply your block points.',
  },
  {
    id: 'bb_04', name: 'Tower Gap', location: 'nakatomato', stars: 2, layout: 'nakatomato_roofs', wideShields: false,
    intro: 'New: normal-size shields. Glass panes are big bricks.',
  },
  {
    id: 'bb_05', name: 'Plank Alley', location: 'canyon', stars: 2, layout: 'canyon_alley', wideShields: false,
    intro: 'New: Twin bricks (a second ball) and Wide bricks (a longer shield).',
  },
  {
    id: 'bb_06', name: 'Stone Parlour', location: 'mansion', stars: 2, layout: 'bb_mansion_stone', wideShields: false,
    intro: 'New: stone. It never breaks, so bounce around it.',
  },
  {
    id: 'bb_07', name: 'Airlock Gangway', location: 'nostromop', stars: 3, layout: 'nostromop_gangway', wideShields: false,
    intro: 'New: Jinx bricks reset your multiplier. Stone rails guard the planks.',
  },
  {
    id: 'bb_08', name: 'Rail Yard', location: 'rooftop', stars: 3, layout: 'bb_rooftop_rails', wideShields: false,
    intro: 'New: bumpers slide on rails and kick the ball away.',
  },
  {
    id: 'bb_09', name: 'Elevator Shaft', location: 'nakatomato', stars: 3, layout: 'nakatomato_elevator', wideShields: false,
    intro: 'New: bricks that slide. Wait for the gap.',
  },
  {
    id: 'bb_10', name: 'Oil Drum Alley', location: 'thunderdump', stars: 4, layout: 'thunderdump_drums', wideShields: false,
    intro: 'New: TNT oil drums. One blast can chain into the next.',
  },
  {
    id: 'bb_11', name: 'Laser Floor', location: 'volcano_lair', stars: 4, layout: 'volcano_drone', wideShields: false,
    intro: 'New: the security drone. It bounces every ball it meets.',
  },
  {
    id: 'bb_12', name: 'Reactor Core', location: 'volcano_lair', stars: 5, layout: 'volcano_core', wideShields: false,
    intro: 'The finale: drone, sliding bricks, lava rocks and TNT together.',
  },
];

export function ladderLevelById(id: string): BridgeLadderLevel | undefined {
  return BRIDGE_LADDER.find((l) => l.id === id);
}
