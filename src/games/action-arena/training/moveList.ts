/**
 * The move list shown in the pause menu and in Training. Pure data: it reads a hero only through the
 * kit API (`getKit`, `kitMoveList`), so a rewritten kit file shows up here without any change.
 * Input tokens: directions relative to facing (b, f, d, u), buttons (lp hp lk hk l1 r1 r2 l2), 'p' / 'k' =
 * any punch / any kick, 'any' = any attack button, 'air' = while jumping.
 */
import { getKit, kitMoveList, type MoveListRow } from '../kits';

export type MoveGroup = MoveListRow['group'] | 'normal';

export interface TrainingMoveRow extends Omit<MoveListRow, 'group'> {
  group: MoveGroup;
}

/** Display order of the groups, and the column each one sits in (0 left, 1 right). */
export const MOVE_GROUPS: readonly { group: MoveGroup; column: 0 | 1 }[] = [
  { group: 'normal', column: 0 },
  { group: 'string', column: 0 },
  { group: 'special', column: 1 },
  { group: 'signature', column: 1 },
  { group: 'weapon', column: 1 },
  { group: 'throw', column: 1 },
  { group: 'recovery', column: 1 },
  { group: 'super', column: 1 },
  { group: 'finisher', column: 1 },
  { group: 'ability', column: 1 },
];

/** Normal slot, the input that fires it, and a note for the odd ones. */
const NORMALS: readonly { slot: string; input: string[]; note?: string }[] = [
  { slot: 'lp', input: ['lp'] },
  { slot: 'hp', input: ['hp'] },
  { slot: 'lk', input: ['lk'] },
  { slot: 'hk', input: ['hk'] },
  { slot: 'cr_lp', input: ['d', 'lp'] },
  { slot: 'cr_lk', input: ['d', 'lk'], note: 'low' },
  { slot: 'cr_hp', input: ['d', 'hp'], note: 'launcher' },
  { slot: 'cr_hk', input: ['d', 'hk'], note: 'sweep' },
  { slot: 'b_hk', input: ['b', 'hk'] },
  { slot: 'j_lp', input: ['air', 'any'], note: 'overhead' },
];

/** Every row of one hero's move list, in display order (grouped by `MOVE_GROUPS`). */
export function trainingMoveList(kitId: string): TrainingMoveRow[] {
  const kit = getKit(kitId);
  const rows: TrainingMoveRow[] = [];
  for (const n of NORMALS) {
    const id = kit.normals[n.slot as keyof typeof kit.normals];
    const move = id ? kit.moves[id] : undefined;
    if (!move) continue;
    rows.push({ group: 'normal', name: n.slot === 'j_lp' ? 'Air attacks' : move.name, input: n.input, note: n.note });
  }
  rows.push(...kitMoveList(kitId));
  const order = new Map(MOVE_GROUPS.map((g, i) => [g.group, i]));
  return rows.map((r, i) => ({ r, i })).sort((a, b) => (order.get(a.r.group) ?? 99) - (order.get(b.r.group) ?? 99) || a.i - b.i).map((x) => x.r);
}

/** Rows of one column, with a group heading marker (`first`) on the first row of each group. */
export function moveListColumns(rows: readonly TrainingMoveRow[]): [TrainingMoveRow[], TrainingMoveRow[]] {
  const col = new Map(MOVE_GROUPS.map((g) => [g.group, g.column]));
  const out: [TrainingMoveRow[], TrainingMoveRow[]] = [[], []];
  for (const r of rows) out[col.get(r.group) ?? 1].push(r);
  return out;
}
