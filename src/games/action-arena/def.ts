import type { MinigameDef } from '@/core/contracts';

/**
 * Static description of Action Arena. Pure data: safe to import from menus and tests.
 * Setting ids and values are read by `resolveSettings` in sim/arenaSim.ts.
 * Arena choices list only arenas that exist in data/arenas.ts; add new ones here too.
 */
export const actionArenaDef: MinigameDef = {
  id: 'action-arena',
  title: 'Action Arena',
  tagline: 'Knock them off the set',
  description: 'A platform brawl where every hero fights their own way. Rack up damage and send rivals flying off the stage.',
  rules: [
    'Hits raise damage. The more damage, the further you fly.',
    'Leave the screen far enough and you lose a life.',
    'Hold X for a Heavy that breaks shields. Y + a direction for specials.',
    'Shield with B. Shield and a direction to roll away.',
    'Last hero standing wins.',
  ],
  controls: [
    { button: 'move', label: 'Move / aim specials' },
    { button: 'a', label: 'Jump (twice in the air)' },
    { button: 'x', label: 'Attack (hold for Heavy)' },
    { button: 'y', label: 'Special' },
    { button: 'b', label: 'Shield / dodge' },
  ],
  minPlayers: 2,
  maxPlayers: 4,
  kind: 'versus',
  settings: [
    {
      id: 'mode',
      label: 'Mode',
      choices: [
        { value: 'knockout', label: 'Knockout' },
        { value: 'deathmatch', label: 'Deathmatch' },
      ],
      default: 'knockout',
      help: 'Knockout: damage % and lives. Deathmatch: a health bar.',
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
      help: 'Health per hero in Deathmatch.',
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
        { value: 'random', label: 'Random' },
        { value: 'rooftop', label: 'Rooftop Rumble' },
        { value: 'temple', label: 'Lost Temple' },
        { value: 'jungle', label: 'Jungle Canopy' },
        { value: 'server', label: 'Server Room' },
        { value: 'wedding', label: 'Wedding Crashers' },
      ],
      default: 'random',
      help: 'Where the fight happens.',
    },
    {
      id: 'items',
      label: 'Items',
      choices: [
        { value: 'off', label: 'Off' },
        { value: 'low', label: 'Low' },
        { value: 'high', label: 'High' },
      ],
      default: 'low',
      help: 'How often the studio crane drops items.',
    },
    {
      id: 'hazards',
      label: 'Hazards',
      choices: [
        { value: true, label: 'On' },
        { value: false, label: 'Off' },
      ],
      default: true,
      help: 'Each arena has one hazard with a clear warning.',
    },
  ],
  sceneKey: 'ActionArena',
  previewKey: 'preview_action_arena',
  musicKey: 'arena',
  supportsBots: true,
};
