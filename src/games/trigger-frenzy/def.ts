import type { MinigameDef } from '@/core/contracts';
import { LADDER } from './data/ladder';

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
  howTo: {
    goal: 'Pop targets and chase off the bandits. Spare the crew!',
    do: [
      { icon: 'tf_bandit', frame: 'bandit_sneak_walk_0', fallback: 'pg:question', text: 'Hit raccoon bandits 3 times, before they grab your ammo' },
      { icon: 'tf_targets', frame: 'disc_red_m_up', fallback: 'pg:bullseye', text: 'Pop the targets. Clear a whole row for a bonus' },
      { icon: 'tf_props', frame: 'crate_crane', fallback: 'pg:crate', text: 'Shoot the ammo crate or paint buckets to reload' },
      { icon: 'tf_targets', frame: 'drone_clay_fly_0', fallback: 'pg:bullseye', text: 'Pop critters and clay drones too' },
    ],
    dont: [
      { icon: 'tf_friendlies', frame: 'friendly_director_f_walk_0', fallback: 'pg:question', text: "Don't hit the director: -100" },
      { icon: 'tf_friendlies', frame: 'friendly_stunt_f_glide_0', fallback: 'pg:question', text: "Don't hit the stunt double: -100" },
      { icon: 'tf_friendlies', frame: 'friendly_cat_f_walk_0', fallback: 'pg:question', text: "Don't hit the cat: -100" },
      { icon: 'pg:bullseye', text: "Don't waste shots: you lose the accuracy bonus" },
    ],
  },
  ladder: LADDER,
  minPlayers: 1,
  maxPlayers: 4,
  kind: 'versus',
  settings: [
    {
      id: 'levels',
      label: 'Levels',
      choices: [{ value: 3, label: '3' }, { value: 5, label: '5' }, { value: 7, label: '7' }],
      default: 3,
      help: 'How many levels in a row, from the start level. Each one adds something new.',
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
        { value: 'level', label: 'By level' },
        { value: 'studio', label: 'Studio Range' },
        { value: 'desert', label: 'Desert Outpost' },
        { value: 'city', label: 'City Street' },
        { value: 'nakatomato', label: 'Nakatomato Plaza' },
        { value: 'doomas_manor', label: 'Le Doomas Manor' },
        { value: 'volcano_lair', label: "Dr. Nope's Lair" },
        { value: 'thunderdump', label: 'Thunderdump' },
        { value: 'random', label: 'Random' },
      ],
      default: 'level',
      help: 'By level: the ladder picks the place. Other choices keep one place.',
    },
  ],
  sceneKey: 'TriggerFrenzy',
  previewKey: 'preview_trigger_frenzy',
  musicKey: 'trigger',
  supportsBots: true,
};
