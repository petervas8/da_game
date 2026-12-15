import { describe, expect, it } from 'vitest';
import { hdPortraitKeyOf, setPortraitCrop } from '@/core/characters/hdPortrait';

describe('HD portraits', () => {
  it('names the HD key from the pixel key', () => {
    expect(hdPortraitKeyOf('portrait_mcpain')).toBe('portrait_mcpain__hd');
  });

  it('crops a pixel portrait with setCrop and an HD portrait with a trimmed frame', () => {
    const calls: unknown[] = [];
    const frames = new Map<string, { setTrim: (...a: number[]) => void }>();
    const image = (resolution: number) => ({
      isCropped: true,
      frame: { source: { resolution } },
      texture: {
        has: (n: string) => frames.has(n),
        get: () => ({ cutX: 0, cutY: 0, cutWidth: 480, cutHeight: 480 }),
        add: (n: string, ...a: number[]) => { const f = { setTrim: (...t: number[]) => calls.push(['trim', ...t]) }; frames.set(n, f); calls.push(['add', n, ...a]); return f; },
      },
      setCrop(...a: number[]) { calls.push(['crop', ...a]); return this; },
      setFrame(n: string) { calls.push(['frame', n]); return this; },
    });
    setPortraitCrop(image(1) as never, 0, 7, 160, 147);
    setPortraitCrop(image(3) as never, 0, 7, 160, 147);
    expect(calls).toEqual([
      ['crop', 0, 7, 160, 147],
      ['add', 'crop_0_7_160_147', 0, 0, 21, 480, 441],
      ['trim', 160, 160, 0, 7, 160, 147],
      ['frame', 'crop_0_7_160_147'],
    ]);
  });
});
