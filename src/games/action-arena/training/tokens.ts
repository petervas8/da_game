/** Move-list tokens -> what to draw. Pure, so the mapping is tested without Phaser. */
import type { HintButton } from '@/core/ui/glyphs';

export type TokenArt =
  | { kind: 'arrow'; dir: 'left' | 'right' | 'up' | 'down' }
  | { kind: 'button'; button: HintButton }
  | { kind: 'buttons'; buttons: HintButton[] }
  | { kind: 'word'; key: string };

/** Attack button tokens -> pad buttons (X punch, Y heavy punch, A kick, B heavy kick). */
export const BUTTON_OF_TOKEN: Record<string, HintButton> = {
  lp: 'x', hp: 'y', lk: 'a', hk: 'b', l1: 'l', r1: 'r', r2: 'r2', l2: 'l2',
};

/** Facing is drawn as "right": forward is an arrow to the right. */
export function tokenArt(token: string): TokenArt {
  switch (token) {
    case 'f': return { kind: 'arrow', dir: 'right' };
    case 'b': return { kind: 'arrow', dir: 'left' };
    case 'd': return { kind: 'arrow', dir: 'down' };
    case 'u': return { kind: 'arrow', dir: 'up' };
    case 'p': return { kind: 'buttons', buttons: ['x', 'y'] };
    case 'k': return { kind: 'buttons', buttons: ['a', 'b'] };
    case 'any': return { kind: 'word', key: 'training.any' };
    case 'air': return { kind: 'word', key: 'training.air' };
    default: {
      const b = BUTTON_OF_TOKEN[token];
      if (!b) throw new Error(`unknown move-list token "${token}"`);
      return { kind: 'button', button: b };
    }
  }
}

const isDir = (t: string): boolean => t === 'f' || t === 'b' || t === 'd' || t === 'u' || t === 'air';

/** Separator drawn before token `i`: '+' after a direction, '>' between buttons of a string, '' none. */
export function separatorBefore(tokens: readonly string[], i: number): '' | '+' | '>' {
  if (i === 0) return '';
  const prev = tokens[i - 1];
  const cur = tokens[i];
  if (isDir(prev) && isDir(cur)) return '';
  if (isDir(prev)) return '+';
  return '>';
}
