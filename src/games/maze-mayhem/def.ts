import type { MinigameDef } from '@/core/contracts';

/**
 * Static description of Maze Mayhem. Pure data, safe to import anywhere.
 * Setting ids and values are read by createMazeSim(): levels (number), difficulty, theme.
 */
export const mazeMayhemDef: MinigameDef = {
  id: 'maze-mayhem',
  title: 'Maze Mayhem',
  tagline: 'Stamp every path. Escape!',
  description:
    'Sneak through a guarded film set and stamp every corridor with your boot prints. Fool, lure, scare or block the guards, then run for the exit.',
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
      help: 'Each level is a bigger maze with more tools.',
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
        { value: 'random', label: 'Random' },
        { value: 'jungle', label: 'Jungle Camp' },
        { value: 'ruins', label: 'Ancient Ruins' },
        { value: 'snow', label: 'Snow Station' },
      ],
      default: 'random',
      help: 'Which film set the mazes are built on.',
    },
  ],
  sceneKey: 'MazeMayhem',
  previewKey: 'preview_maze_mayhem',
  musicKey: 'maze',
  supportsBots: true,
};
