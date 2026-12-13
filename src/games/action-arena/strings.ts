import { registerStrings } from '@/core/i18n';

/** Action Arena UI text. Keys live under `arena.` (ARCHITECTURE 4.3). */
export const ARENA_STRINGS: Record<string, string> = {
  ko: 'KO!',
  self_destruct: 'SELF-DESTRUCT',
  out: 'OUT',
  sudden_death: 'SUDDEN DEATH',
  sudden_death_sub: 'Everyone at 300%',
  sudden_death_sub_hp: 'Everyone at 1 HP',
  game: 'GAME!',
  time_up: 'TIME!',
  time_warning: '{s} SECONDS LEFT',
  combo: '{n} HIT',
  shield_break: 'BREAK!',
  counter: 'COUNTER!',
  ko_count: '{n} KO',
  hp: '{n} HP',
  dmg: '{n}%',
  dist: '{n}m',
  heal: '+{n}',
};

registerStrings('arena', ARENA_STRINGS);
