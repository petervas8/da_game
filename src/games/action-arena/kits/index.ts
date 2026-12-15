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
import { smirk } from './smirk';
import { bossman } from './bossman';
import { slayclaus } from './slayclaus';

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
  smirk,
  bossman,
  slayclaus,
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

/**
 * Five move names for the menus (Character Select, Gallery). Since v2: heavy = the forward + heavy
 * punch signature, neutral / down / side = specials 1 / 2 / 3, up = the recovery.
 */
export function kitMoveNames(id: string): KitMoveNames {
  const k = getKit(id);
  const name = (move: string): string => k.moves[move]?.name ?? '';
  return {
    heavy: name(k.normals.f_hp), neutral: k.specials[0].name, down: k.specials[1].name, side: k.specials[2].name,
    up: name(k.recovery),
  };
}

/** One row of a hero's move list. `input` is a token string: see `moveListInput`. */
export interface MoveListRow {
  group: 'special' | 'string' | 'weapon' | 'super' | 'finisher' | 'throw' | 'signature' | 'recovery' | 'ability';
  name: string;
  /** Inputs as tokens: directions relative to facing (b, f, d, db, df, u) and buttons (lp, hp, lk, hk, l1, r1, r2, l2). */
  input: string[];
  /** Easy specials input (direction + R1), when the row has one. */
  easy?: string[];
  note?: string;
}

const MOTION_TOKENS: Record<string, string[]> = { bf: ['b', 'f'], db: ['d', 'b'], df: ['d', 'f'] };
const BUTTON_TOKEN: Record<string, string> = { p: 'p', k: 'k', any: 'any', lp: 'lp', hp: 'hp', lk: 'lk', hk: 'hk' };

/**
 * The full move list of a hero, generated from kit data (pause menu, training mode). Button tokens map
 * to glyphs: lp X, hp Y, lk A, hk B, l1 L1 (throw), r1 R1 (weapon), r2 R2 (block), l2 L2 (super);
 * 'p' / 'k' mean any punch / any kick.
 */
export function kitMoveList(id: string): MoveListRow[] {
  const k = getKit(id);
  const rows: MoveListRow[] = [];
  for (const sp of k.specials) {
    rows.push({ group: 'special', name: sp.name, input: [...MOTION_TOKENS[sp.motion], BUTTON_TOKEN[sp.button]], easy: [sp.easy, 'r1'] });
  }
  for (const st of k.strings) rows.push({ group: 'string', name: st.name, input: st.steps.map((s) => s.button) });
  rows.push({ group: 'signature', name: k.moves[k.normals.f_hp].name, input: ['f', 'hp'], note: 'overhead' });
  rows.push({ group: 'weapon', name: k.weapon.name, input: ['r1'], note: `ammo ${k.weapon.ammo}` });
  rows.push({ group: 'throw', name: k.moves[k.throwMove].name, input: ['l1'] });
  rows.push({ group: 'recovery', name: k.moves[k.recovery].name, input: ['u', 'u', 'u'], note: 'in the air, no jumps left' });
  rows.push({ group: 'super', name: k.superMove.name, input: ['l2'], note: 'meter full' });
  rows.push({ group: 'finisher', name: k.finisher.name, input: [...MOTION_TOKENS[k.finisher.motion], BUTTON_TOKEN[k.finisher.button]], easy: ['l2'] });
  if (k.ability.type !== 'none') rows.push({ group: 'ability', name: k.ability.name, input: [], note: k.ability.type });
  return rows;
}
