import { TUNING } from '../data/tuning';
import type { CardRow, Follower, GuestType, LevelCard } from './types';

/**
 * Score card maths. Everything is counted from the line as it stands when the clock runs out, so a
 * crash always costs points. (The original counts "animals in the line at the end" the same way.)
 */

export interface RunInfo {
  /** Dancers that sit inside a run of `runMin` or more same-type guests. */
  dancersInRuns: number;
  bestRun: number;
}

export function analyseRuns(line: readonly Pick<Follower, 'type'>[]): RunInfo {
  let dancersInRuns = 0;
  let bestRun = 0;
  let i = 0;
  while (i < line.length) {
    let j = i + 1;
    while (j < line.length && line[j].type === line[i].type) j++;
    const len = j - i;
    if (len > bestRun) bestRun = len;
    if (len >= TUNING.runMin) dancersInRuns += len;
    i = j;
  }
  return { dancersInRuns, bestRun };
}

/** Length of the same-type run at the END of the line (what the newest catch just extended). */
export function tailRun(line: readonly Pick<Follower, 'type'>[]): number {
  if (line.length === 0) return 0;
  const t = line[line.length - 1].type;
  let n = 0;
  for (let i = line.length - 1; i >= 0 && line[i].type === t; i--) n++;
  return n;
}

export function cardRows(line: readonly Follower[], vip: GuestType): { rows: CardRow[]; bestRun: number; total: number } {
  let speedy = 0;
  let dancing = 0;
  let vipCount = 0;
  for (const f of line) {
    if (f.trait === 'speedy') speedy++;
    else if (f.trait === 'dancing') dancing++;
    if (f.type === vip) vipCount++;
  }
  const runs = analyseRuns(line);
  const rows: CardRow[] = [
    { id: 'dancers', count: line.length, points: line.length * TUNING.pointsPerDancer },
    { id: 'speedy', count: speedy, points: speedy * TUNING.pointsSpeedy },
    { id: 'dancing', count: dancing, points: dancing * TUNING.pointsDancing },
    { id: 'vip', count: vipCount, points: vipCount * TUNING.pointsVip },
    { id: 'runs', count: runs.dancersInRuns, points: runs.dancersInRuns * TUNING.pointsPerRunDancer },
  ];
  let total = 0;
  for (const r of rows) total += r.points;
  return { rows, bestRun: runs.bestRun, total };
}

export function buildCard(
  player: number,
  level: number,
  line: readonly Follower[],
  vip: GuestType,
  quota: number,
  previousTotal: number,
): LevelCard {
  const { rows, bestRun, total } = cardRows(line, vip);
  return {
    player,
    level,
    lineLength: line.length,
    rows,
    levelTotal: total,
    runningTotal: previousTotal + total,
    bestRun,
    quota,
    failed: quota > 0 && line.length < quota,
  };
}
