import { registerStrings } from '@/core/i18n';

/** Maze Mayhem UI text. Keys live under `maze.` (ARCHITECTURE 4.3). */
export const MAZE_STRINGS: Record<string, string> = {
  level: 'LEVEL {n}',
  level_of: 'LEVEL {n}/{total}',
  level_sub: '{name}  -  {set}',
  take_five: 'TAKE FIVE!',
  gate_open: 'EXIT OPEN!',
  gate_open_sub: 'Run for the gate!',
  exit_in: 'EXIT {s}s',
  cant_catch: "CAN'T CATCH ME!",
  fooled: 'FOOLED!',
  lured: 'LURED!',
  scared: 'SCARED!',
  hud_level: 'LEVEL {n}/{total}   {name}',
  stamped: '{n}/{total}   {pct}%',
  reason_exit: 'ESCAPED!',
  reason_gateTimer: 'GATE SHUT',
  reason_outOfLives: 'OUT OF TAKES',
  card_title: 'LEVEL {n} SCORE CARD',
  card_final: 'FINAL LEVEL SCORE CARD',
  card_tracks: 'Boot prints',
  card_fooled: 'Guards fooled',
  card_lured: 'Guards lured',
  card_scared: 'Guards scared',
  card_cant: "Can't Catch Me",
  card_exit: 'Exit bonus',
  card_level: 'Level total',
  card_total: 'Match total',
  card_most: 'MOST TRACKS',
  card_skip: 'A  Skip    {s}s',
  card_next: '{s}s',
  detail: '{tracks} tracks',
};

registerStrings('maze', MAZE_STRINGS);
