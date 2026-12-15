import type { LadderLevel, MinigameDef } from '@/core/contracts';
import { ARENA_LADDER } from './data/ladder';

/** The ladder as the framework sees it: the table without the sim-only fields. */
const LADDER: LadderLevel[] = ARENA_LADDER.map(({ id, name, location, stars, intro }) => ({ id, name, location, stars, intro }));

/**
 * Static description of Action Arena. Pure data: safe to import from menus and tests.
 * Setting ids and values are read by `resolveSettings` in sim/arenaSim.ts.
 * Arena choices list only arenas that exist in data/arenas.ts; add new ones here too.
 */
export const actionArenaDef: MinigameDef = {
  id: 'action-arena',
  title: 'Action Arena',
  tagline: 'Fight. Block. Finish with a gag.',
  description: 'A one-on-one style fighter on platform stages. Punch, kick, block and throw, fire your weapon, fill your super, then finish the last rival with a comic gag.',
  rules: [
    'Hits take health. Falling off the stage costs 25 HP.',
    'Hold R2 to block. Crouch-block lows, stand against jump-ins.',
    'L1 throws a blocker. Press L1 when grabbed to break free.',
    'Specials: direction + R1 (Easy), or a motion + button.',
    'Full meter: L2 for your super. Last rival at 0 HP: FINISH \'EM!',
  ],
  controls: [
    { button: 'move', label: 'Move, Up jump, Down crouch' },
    { button: 'x', label: 'Punch' },
    { button: 'y', label: 'Heavy punch' },
    { button: 'a', label: 'Kick' },
    { button: 'b', label: 'Heavy kick' },
    { button: 'r2', label: 'Block (+ left/right: roll)' },
    { button: 'l', label: 'Throw / break / item' },
    { button: 'r', label: 'Weapon (+ direction: special)' },
    { button: 'l2', label: 'Super / finisher' },
  ],
  howTo: {
    goal: 'Beat every rival. Finish the last one with your gag.',
    do: [
      { icon: 'pg:crash', text: 'Chain punches and kicks into combos' },
      { icon: 'pg:shield', text: 'Hold R2 to block. L1 throws a blocker' },
      { icon: 'pg:trophy', text: "At FINISH 'EM! press L2 or your finisher" },
    ],
    dont: [
      { icon: 'pg:heart', text: "Don't fall off the stage: it costs 25 HP" },
      { icon: 'arena_sprites', frame: 'arena_hazard_boulder_0', fallback: 'pg:question', text: "Don't touch stage hazards" },
      { icon: 'arena_sprites', frame: 'arena_trap_peel_0', fallback: 'pg:question', text: 'Watch out for traps on the floor' },
    ],
  },
  minPlayers: 2,
  maxPlayers: 4,
  kind: 'versus',
  settings: [
    {
      id: 'mode',
      label: 'Mode',
      choices: [
        { value: 'deathmatch', label: 'Health' },
        { value: 'knockout', label: 'Knockout' },
        { value: 'training', label: 'Training' },
      ],
      default: 'deathmatch',
      help: 'Health: a health bar and a finisher. Knockout: damage % and lives. Training: a dummy, a move list, no winner.',
    },
    {
      id: 'easySpecials',
      label: 'Easy specials',
      choices: [
        { value: true, label: 'On' },
        { value: false, label: 'Off' },
      ],
      default: true,
      help: 'On: a direction + R1 also fires each special. Motions always work.',
    },
    {
      id: 'lives',
      label: 'Lives',
      choices: [1, 2, 3, 4, 5].map((n) => ({ value: n, label: String(n) })),
      default: 3,
      help: 'Lives per hero in Knockout.',
    },
    {
      id: 'health',
      label: 'Health',
      choices: [
        { value: 100, label: '100' },
        { value: 150, label: '150' },
        { value: 200, label: '200' },
      ],
      default: 150,
      help: 'Health per hero in Health mode.',
    },
    {
      id: 'timeLimit',
      label: 'Time limit',
      choices: [
        { value: 0, label: 'Off' },
        { value: 120, label: '2:00' },
        { value: 180, label: '3:00' },
        { value: 300, label: '5:00' },
      ],
      default: 0,
      help: 'At time up the leader wins. A tie means Sudden Death.',
    },
    {
      id: 'arena',
      label: 'Arena',
      choices: [
        { value: 'by_level', label: 'By level' },
        { value: 'random', label: 'Random' },
        { value: 'rooftop', label: 'Rooftop Rumble' },
        { value: 'temple', label: 'Lost Temple' },
        { value: 'jungle', label: 'Jungle Canopy' },
        { value: 'server', label: 'Server Room' },
        { value: 'wedding', label: 'Wedding Crashers' },
        { value: 'doomas_manor', label: 'Le Doomas Manor' },
        { value: 'nostromop', label: 'Freighter Nostromop' },
        { value: 'incontinental', label: 'Incontinental Hotel' },
        { value: 'thunderdump', label: 'Thunderdump Scrapyard' },
      ],
      default: 'by_level',
      help: 'By level follows the ladder: the level you start at sets the stage, its hazard and its items.',
    },
    {
      id: 'items',
      label: 'Items',
      choices: [
        { value: 'by_level', label: 'By level' },
        { value: 'off', label: 'Off' },
        { value: 'low', label: 'Low' },
        { value: 'high', label: 'High' },
      ],
      default: 'by_level',
      help: 'How often the studio crane drops items. By level uses the ladder (Low if you picked the arena yourself).',
    },
    {
      id: 'hazards',
      label: 'Hazards',
      choices: [
        { value: 'by_level', label: 'By level' },
        { value: true, label: 'On' },
        { value: false, label: 'Off' },
      ],
      default: 'by_level',
      help: 'Each arena has one hazard with a clear warning. By level uses the ladder (On if you picked the arena yourself).',
    },
  ],
  sceneKey: 'ActionArena',
  previewKey: 'preview_action_arena',
  musicKey: 'arena',
  supportsBots: true,
  ladder: LADDER,
};
