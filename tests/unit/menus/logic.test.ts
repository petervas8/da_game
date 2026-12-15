import { describe, expect, it } from 'vitest';
import {
  checkLobby, cursorCorner, cycleChoice, formatDuration, gridMove, nextBotLevel, playersRange,
  predictVariant, randomOther, sortPlacements, stepUnit, wrapIndex,
} from '@/scenes/menu/logic';

const versus = { id: 'maze-mayhem', minPlayers: 2, maxPlayers: 4, supportsBots: true } as const;
const solo = { id: 'trigger-frenzy', minPlayers: 1, maxPlayers: 4, supportsBots: true } as const;
const human = { isBot: false };
const cpu = { isBot: true };

describe('grid navigation', () => {
  it('wraps indexes both ways', () => {
    expect(wrapIndex(-1, 5)).toBe(4);
    expect(wrapIndex(5, 5)).toBe(0);
    expect(wrapIndex(3, 0)).toBe(0);
  });
  it('wraps rows and columns on the 5x4 hero grid', () => {
    expect(gridMove(0, 'left', 5, 20)).toBe(4);
    expect(gridMove(4, 'right', 5, 20)).toBe(0);
    expect(gridMove(2, 'up', 5, 20)).toBe(17);
    expect(gridMove(17, 'down', 5, 20)).toBe(2);
  });
  it('reaches every one of the 23 heroes on the 6-column grid and never lands on the spare cell', () => {
    const COLS = 6;
    const N = 23;
    const seen = new Set<number>([0]);
    // walk right along every row, then down every column
    for (let start = 0; start < N; start += COLS) {
      let i = start;
      const rowLen = Math.min(COLS, N - start); // the last row has 5 heroes
      for (let k = 0; k < rowLen; k++) { i = gridMove(i, 'right', COLS, N); seen.add(i); }
      expect(i).toBe(start); // a full lap of the row returns to its start
    }
    for (let col = 0; col < COLS; col++) {
      let i = col;
      for (let k = 0; k < 5; k++) { i = gridMove(i, 'down', COLS, N); seen.add(i); expect(i).toBeLessThan(N); }
    }
    expect(seen.size).toBe(N);
    expect(gridMove(22, 'right', COLS, N)).toBe(18); // the last row has 5 heroes: it wraps inside them
    expect(gridMove(17, 'down', COLS, N)).toBe(5);   // column 5 has no hero on row 4: skip to the top
  });
  it('skips a missing cell on a short last row', () => {
    expect(gridMove(4, 'down', 5, 8)).toBe(4 % 5);
    expect(gridMove(2, 'down', 3, 5)).toBe(2);
  });
});

describe('variants and cursors', () => {
  it('gives the lowest palette not used by another seat on the same hero', () => {
    const seats = [
      { index: 0, characterId: 'mcpain', variant: 0 },
      { index: 1, characterId: 'mcpain', variant: 1 },
    ];
    expect(predictVariant(seats, 2, 'mcpain')).toBe(2);
    expect(predictVariant(seats, 0, 'mcpain')).toBe(0);
    expect(predictVariant(seats, 2, 'bride')).toBe(0);
  });
  it('puts each player marker in its own corner', () => {
    expect(['P1', 'P2', 'P3', 'P4'].map((_, i) => cursorCorner(i))).toEqual([
      { right: false, bottom: false }, { right: true, bottom: false },
      { right: false, bottom: true }, { right: true, bottom: true },
    ]);
  });
  it('picks a random index that is never the avoided one', () => {
    for (let i = 0; i < 10; i++) {
      for (const r of [0, 0.3, 0.99]) expect(randomOther(5, i % 5, r)).not.toBe(i % 5);
    }
    expect(randomOther(1, 0, 0.5)).toBe(0);
  });
});

describe('lobby rules', () => {
  it('needs at least one human', () => {
    expect(checkLobby(versus, []).issue).toBe('empty');
    expect(checkLobby(versus, [cpu, cpu]).issue).toBe('need_humans');
  });
  it('adds a CPU for a lone player in a versus game', () => {
    expect(checkLobby(versus, [human])).toMatchObject({ issue: 'ok', autoBots: 1 });
  });
  it('lets a lone player play a game that has a solo mode', () => {
    expect(checkLobby(solo, [human])).toMatchObject({ issue: 'ok', autoBots: 0 });
  });
  it('always wants two seats in Bridge Brawl', () => {
    const bridge = { id: 'bridge-brawl', minPlayers: 1, maxPlayers: 2, supportsBots: true } as const;
    expect(checkLobby(bridge, [human]).autoBots).toBe(1);
  });
  it('reports a shortage when no CPU can fill it, and heats when seats exceed the game', () => {
    expect(checkLobby({ ...versus, supportsBots: false }, [human])).toMatchObject({ issue: 'need_players', missing: 1 });
    expect(checkLobby({ ...versus, maxPlayers: 2 }, [human, human, human]).heats).toBe(true);
  });
});

describe('labels and values', () => {
  it('formats ranges, times and CPU levels', () => {
    expect(playersRange(2, 4)).toBe('2-4');
    expect(playersRange(2, 2)).toBe('2');
    expect(formatDuration(65_400)).toBe('1:05');
    expect(formatDuration(-5)).toBe('0:00');
    expect([1, 2, 3].map(l => nextBotLevel(l as 1 | 2 | 3))).toEqual([2, 3, 1]);
  });
  it('steps sliders in tenths without drift and clamps', () => {
    expect(stepUnit(0.7, -1)).toBe(0.6);
    expect(stepUnit(0.3, 1)).toBe(0.4);
    expect(stepUnit(0, -1)).toBe(0);
    expect(stepUnit(1, 1)).toBe(1);
  });
  it('cycles setting choices and wraps', () => {
    const choices = [{ value: 'easy' }, { value: 'normal' }, { value: 'hard' }];
    expect(cycleChoice(choices, 'hard', 1)).toBe('easy');
    expect(cycleChoice(choices, 'easy', -1)).toBe('hard');
    expect(cycleChoice(choices, 'bogus', 1)).toBe('normal');
    expect(cycleChoice([], 'x', 1)).toBe('x');
  });
  it('sorts placements by rank then seat', () => {
    const out = sortPlacements([
      { rank: 2, playerIndex: 0 }, { rank: 1, playerIndex: 3 }, { rank: 1, playerIndex: 1 },
    ]);
    expect(out.map(p => p.playerIndex)).toEqual([1, 3, 0]);
  });
});
