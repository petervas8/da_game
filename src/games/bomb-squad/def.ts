import type { MinigameDef } from '@/core/contracts';

/** Static description of Bomb Squad. Pure data: safe to import from menus and tests. */
export const bombSquadDef: MinigameDef = {
  id: 'bomb-squad',
  title: 'Bomb Squad',
  tagline: 'Drop it, run, repeat',
  description: 'Blast through crates, grab power-ups and trap your rivals. Last hero standing takes the round.',
  rules: [
    'Drop bombs to break crates and blast rivals.',
    'Flames shoot out in a plus shape. Do not stand in line!',
    'Find extra bombs, longer blasts, speed, kick and shields in crates.',
    'Last hero standing wins the round. First to the win target takes the match.',
    'In Sudden Death, dodge the falling steel blocks.',
  ],
  controls: [
    { button: 'move', label: 'Move' },
    { button: 'a', label: 'Drop bomb' },
    { button: 'x', label: 'Drop bomb' },
    { button: 'start', label: 'Pause' },
  ],
  minPlayers: 2,
  maxPlayers: 4,
  kind: 'versus',
  settings: [
    {
      id: 'wins',
      label: 'Wins needed',
      choices: [
        { value: 1, label: '1' },
        { value: 2, label: '2' },
        { value: 3, label: '3' },
        { value: 5, label: '5' },
      ],
      default: 3,
      help: 'Round wins needed to take the match.',
    },
    {
      id: 'roundTime',
      label: 'Round time',
      choices: [
        { value: 60, label: '1:00' },
        { value: 120, label: '2:00' },
        { value: 180, label: '3:00' },
      ],
      default: 120,
      help: 'Time before Sudden Death begins.',
    },
    {
      id: 'arena',
      label: 'Arena',
      choices: [
        { value: 'random', label: 'Random' },
        { value: 'bunker', label: 'Bunker' },
        { value: 'server_farm', label: 'Server Farm' },
        { value: 'ice_station', label: 'Ice Station' },
        { value: 'jungle_camp', label: 'Jungle Camp' },
      ],
      default: 'random',
      help: 'Random picks a new arena every round.',
    },
    {
      id: 'powerups',
      label: 'Power-ups',
      choices: [
        { value: 'low', label: 'Low' },
        { value: 'normal', label: 'Normal' },
        { value: 'high', label: 'High' },
      ],
      default: 'normal',
      help: 'How many crates hide a power-up.',
    },
    {
      id: 'suddenDeath',
      label: 'Sudden death',
      choices: [
        { value: true, label: 'On' },
        { value: false, label: 'Off' },
      ],
      default: true,
      help: 'At time-up, drop steel blocks if on, or draw if off.',
    },
  ],
  sceneKey: 'BombSquad',
  previewKey: 'preview_bomb_squad',
  musicKey: 'bomb',
  supportsBots: true,
};
