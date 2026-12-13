import type { MinigameDef } from '@/core/contracts';

/** Static description of Trigger Frenzy. Pure data: safe to import from menus and tests. */
export const triggerFrenzyDef: MinigameDef = {
  id: 'trigger-frenzy',
  title: 'Trigger Frenzy',
  tagline: 'Pop targets. Spare the crew.',
  description:
    'A paintball gallery on the studio back-lot. Snack-stealing raccoons sneak in, pop up at the counter and grab your ammo. Chase them off, pop the targets, and do not hit the film crew.',
  rules: [
    'Chase off every raccoon bandit: 3 hits each, before it steals your ammo.',
    'Pop bullseyes, critters and drones. Clear a whole row for a bonus.',
    "Don't hit the director, the stunt double or the cat: -100.",
    'Shoot the ammo crate and paint buckets to refill. The paint hose gives free rapid fire.',
    'Accuracy pays a bonus at the end of every level.',
  ],
  controls: [
    { button: 'move', label: 'Move crosshair' },
    { button: 'b', label: 'Hold to aim slowly' },
    { button: 'a', label: 'Fire' },
    { button: 'x', label: 'Fire' },
  ],
  minPlayers: 1,
  maxPlayers: 4,
  kind: 'versus',
  settings: [
    {
      id: 'levels',
      label: 'Levels',
      choices: [{ value: 3, label: '3' }, { value: 5, label: '5' }, { value: 7, label: '7' }],
      default: 3,
      help: 'How many levels in the match. Each one adds raccoons and speed.',
    },
    {
      id: 'difficulty',
      label: 'Difficulty',
      choices: [{ value: 'easy', label: 'Easy' }, { value: 'normal', label: 'Normal' }, { value: 'hard', label: 'Hard' }],
      default: 'normal',
      help: 'Speed, how long targets stay, and how many friendlies walk by.',
    },
    {
      id: 'theme',
      label: 'Set',
      choices: [
        { value: 'studio', label: 'Studio Range' },
        { value: 'desert', label: 'Desert Outpost' },
        { value: 'city', label: 'City Street' },
        { value: 'random', label: 'Random' },
      ],
      default: 'random',
      help: 'Changes where the targets are, not the rules.',
    },
  ],
  sceneKey: 'TriggerFrenzy',
  previewKey: 'preview_trigger_frenzy',
  musicKey: 'trigger',
  supportsBots: true,
};
