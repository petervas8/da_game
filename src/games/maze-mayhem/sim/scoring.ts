import type { Placement } from '@/core/contracts';
import type { Tuning } from '../data/tuning';
import type { HeroState, LevelEndReason, ScoreCard } from './types';

/** One score card row set for a hero at the end of a level. Does not change the hero. */
export function scoreCard(h: HeroState, reason: LevelEndReason, t: Tuning): ScoreCard {
  // Running out of lives forfeits the no-capture bonus (it would be 0 anyway with 3 lives).
  const cantCatch = reason === 'outOfLives' ? 0 : Math.max(0, t.cantCatchBase - t.cantCatchPerCapture * h.captures);
  const c: ScoreCard = {
    player: h.index,
    tracks: h.tracks,
    trackPoints: h.tracks * t.trackPoints,
    fooled: h.fooled,
    fooledPoints: h.fooled * t.toolBonus,
    lured: h.lured,
    luredPoints: h.lured * t.toolBonus,
    scared: h.scared,
    scaredPoints: h.scared * t.toolBonus,
    captures: h.captures,
    cantCatchBonus: cantCatch,
    exitBonus: h.exitBonus,
    levelTotal: 0,
    total: 0,
  };
  c.levelTotal = c.trackPoints + c.fooledPoints + c.luredPoints + c.scaredPoints + c.cantCatchBonus + c.exitBonus;
  c.total = h.total + c.levelTotal;
  return c;
}

/**
 * Final standings: total score, ties broken by total tracks. Equal on both = shared rank.
 * `slotIndices[i]` is the PlayerSlot.index of sim player i.
 */
export function rankHeroes(heroes: readonly HeroState[], slotIndices: readonly number[]): Placement[] {
  const hs = [...heroes].sort((a, b) => b.total - a.total || b.totalTracks - a.totalTracks || a.index - b.index);
  const out: Placement[] = [];
  hs.forEach((h, i) => {
    const prev = hs[i - 1];
    const tied = prev && prev.total === h.total && prev.totalTracks === h.totalTracks;
    out.push({
      playerIndex: slotIndices[h.index] ?? h.index,
      rank: tied ? out[i - 1].rank : i + 1,
      score: h.total,
      detail: `${h.totalTracks} tracks`,
    });
  });
  return out;
}
