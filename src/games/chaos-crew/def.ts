import type { MinigameDef } from '@/core/contracts';
import { CHAOS_LADDER } from './data/levels';

/** Static description of Chaos Crew. Pure data. */
export const chaosCrewDef: MinigameDef = {
  id: 'chaos-crew',
  title: 'Chaos Crew',
  tagline: 'Dance. Grab guests. Do not crash.',
  description:
    'Lead a conga line through a wild wedding party. Touch free guests to add them to your line. ' +
    'The longest, best-matched line wins.',
  rules: [
    'Your leader never stops. Steer to grab guests.',
    'Do not hit walls, props or lines. Crashes cut your line.',
    'Match guest types and grab the VIP for bonus points.',
    'Hearts are the clock. When they run out, the line is scored.',
  ],
  controls: [
    { button: 'move', label: 'Steer' },
    { button: 'start', label: 'Pause' },
  ],
  howTo: {
    goal: 'Lead the longest, best-matched conga line before the hearts run out.',
    do: [
      { icon: 'guests', frame: 'waiter_dance_0', fallback: 'pg:question', text: 'Touch free guests to add them to your line' },
      { icon: 'guests', frame: 'granny_dance_0', fallback: 'pg:question', text: 'Match guest types for extra points' },
      { icon: 'guests', frame: 'dj_pose_0', fallback: 'pg:trophy', text: 'Grab the VIP guest for a big bonus' },
    ],
    dont: [
      { icon: 'obs_wedding', frame: 'obs_table_round', fallback: 'pg:wall', text: "Don't hit walls or props" },
      { icon: 'pg:crash', text: "Don't crash into lines: a crash cuts your line" },
    ],
  },
  minPlayers: 1,
  maxPlayers: 4,
  kind: 'versus',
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
      help: 'How many levels in a row, from the start level. The total of all levels decides the winner.',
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
      help: 'Changes time, solo quota and how many guests are on the floor.',
    },
    {
      id: 'arena',
      label: 'Arena',
      choices: [
        { value: 'ladder', label: 'By level' },
        { value: 'random', label: 'Random' },
        { value: 'wedding_hall', label: 'Wedding Hall' },
        { value: 'rooftop_party', label: 'Rooftop Party' },
        { value: 'street_parade', label: 'Street Parade' },
        { value: 'doomas_manor', label: 'Le Doomas Manor' },
        { value: 'nakatomato', label: 'Nakatomato Plaza' },
        { value: 'incontinental', label: 'The Incontinental' },
        { value: 'volcano_lair', label: 'Volcano Lair' },
      ],
      default: 'ladder',
      help: 'By level: each level has its own place. Random picks a new arena every level.',
    },
  ],
  ladder: CHAOS_LADDER,
  sceneKey: 'ChaosCrew',
  previewKey: 'preview_chaos_crew',
  musicKey: 'chaos',
  supportsBots: true,
};
