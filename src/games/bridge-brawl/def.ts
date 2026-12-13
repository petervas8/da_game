import type { MinigameDef } from '@/core/contracts';

/** Static description of Bridge Brawl. Pure data. */
export const bridgeBrawlDef: MinigameDef = {
  id: 'bridge-brawl',
  title: 'Bridge Brawl',
  tagline: 'Smash blocks, build your bridge',
  description:
    'Two heroes on two cliffs. Smash the prop wall between the shields with your ball. ' +
    'Every plank you break lays one step of your bridge. First to the trophy wins the level.',
  rules: [
    'Bounce your ball off your shield into the bricks.',
    'Plank bricks lay one bridge step. First hero to the trophy wins the level.',
    'Your ball past their shield: +100. Past your own shield: -75.',
    'Special bricks give multipliers, a wide shield, a twin ball or TNT.',
  ],
  controls: [
    { button: 'move', label: 'Move shield' },
    { button: 'a', label: 'Launch ball' },
    { button: 'x', label: 'Dash' },
    { button: 'start', label: 'Pause' },
  ],
  minPlayers: 1, // a lone player gets a CPU rival
  maxPlayers: 2,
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
      help: 'The best running total after all levels wins.',
    },
    {
      id: 'steps',
      label: 'Steps to trophy',
      choices: [
        { value: 6, label: '6 (short)' },
        { value: 8, label: '8' },
        { value: 10, label: '10 (long)' },
      ],
      default: 8,
      help: 'How many planks a hero must break to reach the trophy.',
    },
    {
      id: 'arena',
      label: 'Arena',
      choices: [
        { value: 'random', label: 'Random' },
        { value: 'canyon', label: 'Canyon Outpost' },
        { value: 'rooftop', label: 'Rooftop Gap' },
        { value: 'mansion', label: 'Mansion Hall' },
      ],
      default: 'random',
      help: 'Random picks a new arena every level.',
    },
  ],
  sceneKey: 'BridgeBrawl',
  previewKey: 'preview_bridge_brawl',
  musicKey: 'bridge',
  supportsBots: true,
};
