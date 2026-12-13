/**
 * Kit registry. Hero ids without a bespoke kit fall back to `default`, so every hero is playable.
 * To add a kit: create kits/<id>.ts with buildKit(...) and add it to KITS below.
 */
import type { KitDef } from '../sim/types';
import { bride } from './bride';
import { deadfool } from './deadfool';
import { defaultKit } from './default';
import { governator } from './governator';
import { mcpain } from './mcpain';
import { tuxinator } from './tuxinator';
import { wolfgang } from './wolfgang';
import { wuhoo } from './wuhoo';
import { germinator } from './germinator';
import { riley } from './riley';
import { bones } from './bones';
import { ohno } from './ohno';
import { maxine } from './maxine';
import { juan } from './juan';
import { yeti } from './yeti';
import { robochop } from './robochop';
import { ian } from './ian';
import { shhnobi } from './shhnobi';
import { gran } from './gran';
import { creditor } from './creditor';
import { major } from './major';

export const KITS: Readonly<Record<string, KitDef>> = {
  default: defaultKit,
  tuxinator,
  mcpain,
  bride,
  deadfool,
  governator,
  wolfgang,
  wuhoo,
  germinator,
  riley,
  bones,
  ohno,
  maxine,
  juan,
  yeti,
  robochop,
  ian,
  shhnobi,
  gran,
  creditor,
  major,
};

/** Kit for a hero / kit id. Unknown ids get the default kit. */
export function getKit(id: string): KitDef {
  return KITS[id] ?? defaultKit;
}

/** True if the id has its own bespoke kit. */
export function hasOwnKit(id: string): boolean {
  return id !== 'default' && id in KITS;
}

export { defaultKit };

export interface KitMoveNames {
  heavy: string;
  neutral: string;
  side: string;
  up: string;
  down: string;
}

/** The five move names of a hero's kit, for menus (Heavy + the four specials). */
export function kitMoveNames(id: string): KitMoveNames {
  const m = getKit(id).moves;
  return { heavy: m.heavy.name, neutral: m.nspec.name, side: m.sspec.name, up: m.uspec.name, down: m.dspec.name };
}
