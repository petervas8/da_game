/**
 * The Action Arena ladder (UPDATE_2 section 1): ten levels, one stage each.
 * A level = a stage + whether its hazard runs + how many items the crane drops + how often the hazard
 * comes. Level 1 is a plain roof with nothing else; every level adds one thing; the last is the hardest.
 * Pure data. `def.ts` shows the framework part; the sim reads the rest from here by level number.
 */
import type { LadderLevel } from '@/core/contracts';

export interface ArenaLadderLevel extends LadderLevel {
  /** Does the stage's hazard run? */
  hazards: boolean;
  items: 'off' | 'low' | 'high';
  /** Multiplier on the wait between hazards: 1 = normal, 0.7 = a third more often. */
  hazardTempo: number;
}

export const ARENA_LADDER: readonly ArenaLadderLevel[] = [
  {
    id: 'arena_01', name: 'Roof Rehearsal', location: 'rooftop', stars: 1,
    intro: 'A plain roof. No hazards, no items. Just fight.',
    hazards: false, items: 'off', hazardTempo: 1,
  },
  {
    id: 'arena_02', name: 'Crane Day', location: 'rooftop', stars: 1,
    intro: 'New: the studio crane drops items. Grab them first.',
    hazards: false, items: 'low', hazardTempo: 1,
  },
  {
    id: 'arena_03', name: 'Lost Temple', location: 'temple', stars: 2,
    intro: 'New stage: stone steps and ledges that crumble when you stand on them.',
    hazards: false, items: 'low', hazardTempo: 1,
  },
  {
    id: 'arena_04', name: 'Blimp Night', location: 'rooftop', stars: 2,
    intro: 'New: a hazard. A billboard blimp drifts across the roof. Watch the warning.',
    hazards: true, items: 'low', hazardTempo: 1,
  },
  {
    id: 'arena_05', name: 'Le Doomas Manor', location: 'doomas_manor', stars: 3,
    intro: 'New stage: stairs and a dumbwaiter lift. A goat charges through the hall.',
    hazards: true, items: 'low', hazardTempo: 1,
  },
  {
    id: 'arena_06', name: 'Jungle Canopy', location: 'jungle', stars: 3,
    intro: 'New stage: one rope bridge in the middle. A heavy log swings through it.',
    hazards: true, items: 'low', hazardTempo: 1,
  },
  {
    id: 'arena_07', name: 'Freighter Nostromop', location: 'nostromop', stars: 3,
    intro: 'New stage: a cargo cage that rides sideways. Steam jets burst from the floor grilles.',
    hazards: true, items: 'low', hazardTempo: 0.85,
  },
  {
    id: 'arena_08', name: 'Incontinental Lobby', location: 'incontinental', stars: 4,
    intro: 'New stage: two winch chandeliers trade places. Gold coins pour from the ceiling.',
    hazards: true, items: 'low', hazardTempo: 0.85,
  },
  {
    id: 'arena_09', name: 'Thunderdump', location: 'thunderdump', stars: 4,
    intro: 'New: a flatbed trailer drives across, a concert truck charges through, and more items drop.',
    hazards: true, items: 'high', hazardTempo: 0.85,
  },
  {
    id: 'arena_10', name: 'Server Showdown', location: 'server', stars: 5,
    intro: 'The hardest: a laser sweeps the floor more often and the crane drops a lot.',
    hazards: true, items: 'high', hazardTempo: 0.7,
  },
];

export const ARENA_LADDER_IDS: readonly string[] = ARENA_LADDER.map((l) => l.id);
