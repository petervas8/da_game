/**
 * Kit balance with level-3 bots (Health mode, 150 HP, the default; every pairing played from both sides, all arenas).
 *
 * Default run: every kit plays a fixed reference set. Fails if a kit's overall win rate is outside
 * 35-65% or any single pairing is outside 25-75%.
 * ARENA_FULL_MATRIX=1: the full 21x21 matrix (about 8 minutes), printed as a table.
 * ARENA_KITS=a,b (tuning aid): in the default run, play only these kits against the reference set.
 */
import { describe, expect, it } from 'vitest';
import { ARENA_IDS } from '@/games/action-arena/data/arenas';
import { KITS } from '@/games/action-arena/kits';
import { runBotMatch } from './soakHarness';

const KIT_IDS = Object.keys(KITS);
const REFERENCE = ['default', 'mcpain', 'governator', 'deadfool'];
const FULL = process.env.ARENA_FULL_MATRIX === '1';
/** Seeds per pairing; each seed is played from both sides, so games per pairing = 2 * seeds. */
const SEEDS = Number(process.env.ARENA_SEEDS) || 20;
const WARN: [number, number] = [0.3, 0.7];
const FAIL: [number, number] = [0.25, 0.75];
const KIT_FAIL: [number, number] = [0.35, 0.65];

interface Table { wins: number[][]; games: number[][] }

/** Plays one pairing. Fills wins[a][b] (a's wins vs b) and games[a][b]. Draws count as no win for either. */
function playPairing(t: Table, a: number, b: number, seeds: number): void {
  for (let s = 0; s < seeds; s++) {
    for (const swap of [false, true]) {
      const [x, y] = swap ? [b, a] : [a, b];
      const r = runBotMatch({
        kits: [KIT_IDS[x], KIT_IDS[y]], levels: [3, 3], seed: 20_000 + a * 1000 + b * 50 + s,
        settings: { mode: 'deathmatch', health: 150, arena: ARENA_IDS[(s + a + b) % ARENA_IDS.length], items: 'low', hazards: true },
      });
      t.games[x][y]++;
      t.games[y][x]++;
      if (r.winner === 0) t.wins[x][y]++;
      else if (r.winner === 1) t.wins[y][x]++;
    }
  }
}

function report(t: Table, rows: number[], cols: number[]): { lines: string[]; flagged: string[]; failed: string[]; kitFailed: string[] } {
  const rate = (a: number, b: number): number => t.wins[a][b] / t.games[a][b];
  const short = (id: string): string => id.slice(0, 7).padStart(8);
  const lines = [`win rate of row vs column, ${2 * SEEDS} games per pairing`, `${''.padEnd(11)}${cols.map((c) => short(KIT_IDS[c])).join('')}   total`];
  const flagged: string[] = [];
  const failed: string[] = [];
  const kitFailed: string[] = [];
  for (const a of rows) {
    let row = KIT_IDS[a].padEnd(11);
    let w = 0;
    let g = 0;
    for (const b of cols) {
      if (a === b) { row += '       -'; continue; }
      const r = rate(a, b);
      w += t.wins[a][b];
      g += t.games[a][b];
      row += `${Math.round(r * 100)}%`.padStart(8);
      if (FULL ? a < b : true) {
        if (r < WARN[0] || r > WARN[1]) flagged.push(`${KIT_IDS[a]} v ${KIT_IDS[b]} ${Math.round(r * 100)}%`);
        if (r < FAIL[0] || r > FAIL[1]) failed.push(`${KIT_IDS[a]} v ${KIT_IDS[b]} ${Math.round(r * 100)}%`);
      }
    }
    const total = w / g;
    lines.push(`${row}${`${Math.round(total * 100)}%`.padStart(8)}`);
    if (total < KIT_FAIL[0] || total > KIT_FAIL[1]) kitFailed.push(`${KIT_IDS[a]} ${Math.round(total * 100)}%`);
  }
  return { lines, flagged, failed, kitFailed };
}

const emptyTable = (): Table => ({
  wins: KIT_IDS.map(() => KIT_IDS.map(() => 0)),
  games: KIT_IDS.map(() => KIT_IDS.map(() => 0)),
});

describe('kit win rates (level 3 bots, Health 150, every arena)', () => {
  it.skipIf(FULL)(`every kit vs the reference set (${REFERENCE.join(', ')}): kits 35-65%, pairings 25-75%`, { timeout: 1_800_000 }, () => {
    const t = emptyTable();
    const refs = REFERENCE.map((id) => KIT_IDS.indexOf(id));
    const done = new Set<string>();
    const only = (process.env.ARENA_KITS ?? '').split(',').filter(Boolean);
    for (let a = 0; a < KIT_IDS.length; a++) {
      if (only.length && !only.includes(KIT_IDS[a])) continue;
      for (const b of refs) {
        const key = a < b ? `${a}-${b}` : `${b}-${a}`;
        if (a === b || done.has(key)) continue;
        done.add(key);
        playPairing(t, Math.min(a, b), Math.max(a, b), SEEDS);
      }
    }
    // The reference kits' own totals are measured against the other reference kits only, so judge
    // only the kits that are not references on the overall rate; references are judged per pairing.
    const rows = KIT_IDS.map((_, i) => i).filter((i) => (only.length ? only.includes(KIT_IDS[i]) : true));
    const { lines, flagged, failed, kitFailed } = report(t, rows, refs);
    console.log(lines.join('\n'));
    if (flagged.length) console.warn(`BALANCE: pairings outside ${WARN[0] * 100}-${WARN[1] * 100}%: ${flagged.join(', ')}`);
    expect(failed).toEqual([]);
    expect(kitFailed.filter((k) => !REFERENCE.includes(k.split(' ')[0]))).toEqual([]);
  });

  it.runIf(FULL)(`full ${KIT_IDS.length}x${KIT_IDS.length} matrix: no pairing outside ${FAIL[0] * 100}-${FAIL[1] * 100}%`, { timeout: 3_600_000 }, () => {
    const t = emptyTable();
    for (let a = 0; a < KIT_IDS.length; a++) for (let b = a + 1; b < KIT_IDS.length; b++) playPairing(t, a, b, SEEDS);
    const all = KIT_IDS.map((_, i) => i);
    const { lines, flagged, failed, kitFailed } = report(t, all, all);
    console.log(lines.join('\n'));
    console.log(`kits outside ${KIT_FAIL[0] * 100}-${KIT_FAIL[1] * 100}% overall: ${kitFailed.join(', ') || 'none'}`);
    if (flagged.length) console.warn(`BALANCE: pairings outside ${WARN[0] * 100}-${WARN[1] * 100}%: ${flagged.join(', ')}`);
    expect(failed).toEqual([]);
  });
});
