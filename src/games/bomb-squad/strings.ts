import { registerStrings } from '@/core/i18n';

/** Bomb Squad UI text. Keys live under `bomb.` (ARCHITECTURE 4.3). */
export const BOMB_STRINGS: Record<string, string> = {
  round: 'ROUND {n}',
  final_round: 'FINAL ROUND',
  arena_bunker: 'BUNKER',
  arena_server_farm: 'SERVER FARM',
  arena_ice_station: 'ICE STATION  -  ICE IS SLIPPERY',
  arena_jungle_camp: 'JUNGLE CAMP  -  MUD SLOWS YOU',
  arena_nakatomato: 'NAKATOMATO PLAZA  -  LIFTS LINK THE STOPS',
  arena_nostromop: 'FREIGHTER NOSTROMOP  -  VENTS SHOVE BOMBS',
  arena_thunderdump: 'THUNDERDUMP  -  OIL SLIPS, DRUMS BLOW',
  arena_volcano_lair: "DR. NOPE'S LAIR  -  BELTS AND LAVA",
  level: 'LEVEL {n}/{total}  {name}',
  level_sub: '{intro}',
  level_round: 'ROUND {n}  -  {intro}',
  arena_server_farm_sub: 'SERVER FARM  -  PADS TELEPORT',
  round_win: '{player} WINS THE ROUND!',
  match_win: '{player} WINS THE MATCH!',
  draw: 'DRAW!',
  draw_sub: 'Nobody scores',
  hurry: 'HURRY UP!',
  sudden_death: 'SUDDEN DEATH!',
  sudden_sub: 'Steel is falling. Watch the red marks!',
  time_up: 'TIME UP!',
  pu_bomb: '+1 BOMB',
  pu_range: '+1 FIRE',
  pu_speed: 'SPEED UP',
  pu_kick: 'KICK!',
  pu_shield: 'SHIELD!',
  pu_max: 'MAX',
  out: 'OUT',
  ko: 'KO!',
};

registerStrings('bomb', BOMB_STRINGS);
