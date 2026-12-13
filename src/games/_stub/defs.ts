/**
 * Placeholder defs for the six games. Titles, taglines and player counts are the real ones; the
 * rules describe the stub. Each game team ships its own def in `src/games/<id>/` and replaces this.
 */
import type { ControlHint, GameId, MinigameDef, SettingDef } from '@/core/contracts';

const STUB_RULES = [
  'This game is coming soon. Warm up here!',
  'Run with the stick. A hops, X attacks.',
  'Press Y to score. First to the target wins.',
];

const STUB_CONTROLS: ControlHint[] = [
  { button: 'move', label: 'Run' },
  { button: 'a', label: 'Hop' },
  { button: 'x', label: 'Attack' },
  { button: 'y', label: 'Score' },
];

const STUB_SETTINGS: SettingDef[] = [
  {
    id: 'presses',
    label: 'Presses to win',
    choices: [{ value: 3, label: '3' }, { value: 5, label: '5' }, { value: 10, label: '10' }],
    default: 5,
    help: 'How many Y presses win the warm-up.',
  },
];

function stubDef(
  id: GameId,
  title: string,
  tagline: string,
  description: string,
  min: number,
  max: number,
  kind: MinigameDef['kind'],
): MinigameDef {
  return {
    id,
    title,
    tagline,
    description,
    rules: STUB_RULES,
    controls: STUB_CONTROLS,
    minPlayers: min,
    maxPlayers: max,
    kind,
    settings: STUB_SETTINGS,
    sceneKey: `Stub_${id}`,
    previewKey: `preview_${id}`,
    musicKey: '',
    supportsBots: true,
  };
}

export const STUB_DEFS: Record<GameId, MinigameDef> = {
  'maze-mayhem': stubDef('maze-mayhem', 'Maze Mayhem', 'Loot the maze. Dodge traps.',
    'Race through a jungle maze, grab the loot and leave your rivals in the traps.', 1, 4, 'versus'),
  'bridge-brawl': stubDef('bridge-brawl', 'Bridge Brawl', 'One bridge. Two heroes.',
    'A duel on a rickety rope bridge. Knock your rival into the canyon.', 1, 2, 'versus'),
  'trigger-frenzy': stubDef('trigger-frenzy', 'Trigger Frenzy', 'Fastest trigger wins.',
    'A shooting gallery on the back-lot. Hit the targets, spare the cardboard civilians.', 1, 4, 'versus'),
  'chaos-crew': stubDef('chaos-crew', 'Chaos Crew', 'Save the set. Together.',
    'Everything on set is going wrong at once. Work together, or blame each other.', 1, 4, 'versus/co-op'),
  'bomb-squad': stubDef('bomb-squad', 'Bomb Squad', 'Last hero standing.',
    'Drop bombs, blast crates and grab power-ups in a grid arena. Last hero standing wins.', 2, 4, 'versus'),
  'action-arena': stubDef('action-arena', 'Action Arena', 'Knock them off the stage.',
    'A platform brawler where every hero fights with their own signature moves.', 2, 4, 'versus'),
};
