import type { MinigameDef } from '@/core/contracts';
import { MAZE_LADDER } from './data/ladder';

/**
 * Static description of Maze Mayhem. Pure data, safe to import anywhere.
 * Setting ids and values are read by createMazeSim(): levels (number), difficulty, theme.
 */
export const mazeMayhemDef: MinigameDef = {
  id: 'maze-mayhem',
  title: 'Maze Mayhem',
  tagline: 'Stamp every path. Escape!',
  description:
    'Sneak through five guarded buildings, floor by floor, and stamp every corridor with your boot prints. Fool, lure, scare or block the guards, then run for the exit.',
  rules: [
    'Walk every path to stamp it. Most tracks wins.',
    'Guards catch you: back to your pen. You cannot fight them.',
    'Box: hide. Donuts: lure. Air horn: scare. Crates: block.',
    'All paths stamped? The exit opens. Walk out!',
  ],
  controls: [
    { button: 'move', label: 'Walk' },
    { button: 'a', label: 'Skip score card' },
    { button: 'start', label: 'Pause' },
  ],
  howTo: {
    goal: 'Stamp every path with your boot prints, then run for the exit.',
    do: [
      { icon: 'pg:footprints', text: 'Walk every path to stamp it. Most tracks wins' },
      { icon: 'mm_box_p1_mini', fallback: 'pg:crate', text: 'Hide in the box so guards lose you' },
      { icon: 'pg:donut', text: 'Donuts lure the guards away' },
      { icon: 'pg:horn', text: 'The air horn scares guards off' },
    ],
    dont: [
      { icon: 'mm_bulldog_mini_0', fallback: 'pg:question', text: 'Guards catch you: back to your pen' },
      { icon: 'mm_ambusher_mini_0', fallback: 'pg:question', text: 'The ambusher waits ahead of you' },
      { icon: 'mm_hawk_mini_0', fallback: 'pg:question', text: 'Hawk-Eye dives on your spot. Keep moving' },
    ],
  },
  minPlayers: 1,
  maxPlayers: 4,
  kind: 'versus/co-op',
  settings: [
    {
      id: 'levels',
      label: 'Levels',
      choices: [
        { value: 1, label: '1' },
        { value: 3, label: '3' },
        { value: 5, label: '5' },
      ],
      default: 3,
      help: 'Versus: levels in a row. Solo keeps going until your lives run out.',
    },
    {
      id: 'difficulty',
      label: 'Difficulty',
      choices: [
        { value: 'easy', label: 'Easy' },
        { value: 'normal', label: 'Normal' },
        { value: 'hard', label: 'Hard' },
      ],
      default: 'normal',
      help: 'How fast and how long the guards hunt.',
    },
    {
      id: 'theme',
      label: 'Set',
      choices: [
        { value: 'ladder', label: 'By level' },
        { value: 'random', label: 'Random' },
        { value: 'nakatomato', label: 'Nakatomato Plaza' },
        { value: 'doomas_manor', label: 'Le Doomas Manor' },
        { value: 'nostromop', label: 'Freighter Nostromop' },
        { value: 'incontinental', label: 'The Incontinental' },
        { value: 'tropic_blunder', label: 'Tropic Blunder' },
      ],
      default: 'ladder',
      help: 'The look of the building. By level: each floor keeps its own.',
    },
  ],
  sceneKey: 'MazeMayhem',
  previewKey: 'preview_maze_mayhem',
  musicKey: 'maze',
  supportsBots: true,
  ladder: [...MAZE_LADDER],
};
