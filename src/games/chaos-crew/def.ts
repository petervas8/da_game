import type { MinigameDef } from '@/core/contracts';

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
      help: 'Total of all levels decides the winner. Every third level is a bonus round.',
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
        { value: 'random', label: 'Random' },
        { value: 'wedding_hall', label: 'Wedding Hall' },
        { value: 'rooftop_party', label: 'Rooftop Party' },
        { value: 'street_parade', label: 'Street Parade' },
      ],
      default: 'random',
      help: 'Random picks a new arena every level.',
    },
  ],
  sceneKey: 'ChaosCrew',
  previewKey: 'preview_chaos_crew',
  musicKey: 'chaos',
  supportsBots: true,
};
