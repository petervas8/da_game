import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { chooseHeroTexture, HD_SCALE, hdKeyOf, hdShipped } from '@/core/characters/hdChoice';
import { createSettings, defaultSettings, type StorageLike } from '@/core/settings';
import { pickRenderZoom } from '@/core/ui/renderZoom';

function memoryStorage(seed: Record<string, string> = {}): StorageLike {
  const m = new Map(Object.entries(seed));
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

describe('graphics setting', () => {
  it('defaults to pixel', () => {
    expect(defaultSettings().graphics).toBe('pixel');
    expect(createSettings(null).get('graphics')).toBe('pixel');
  });

  it('keeps a saved hd and rejects unknown values', () => {
    const save = (g: unknown) => memoryStorage({ 'action-arcade.settings.v1': JSON.stringify({ version: 1, data: { graphics: g } }) });
    expect(createSettings(save('hd')).get('graphics')).toBe('hd');
    expect(createSettings(save('ultra')).get('graphics')).toBe('pixel');
    expect(createSettings(save(3)).get('graphics')).toBe('pixel');
  });

  it('persists a change', () => {
    const store = memoryStorage();
    createSettings(store).set('graphics', 'hd');
    expect(createSettings(store).get('graphics')).toBe('hd');
  });
});

describe('render zoom', () => {
  it('is always 1 in pixel mode', () => {
    expect(pickRenderZoom('pixel', 3840, 2160, 2)).toBe(1);
  });

  it('picks a whole multiple between 2 and 4 in hd', () => {
    expect(pickRenderZoom('hd', 1920, 1080)).toBe(2);
    expect(pickRenderZoom('hd', 2560, 1440)).toBe(3);
    expect(pickRenderZoom('hd', 3840, 2160)).toBe(4);
    expect(pickRenderZoom('hd', 1920, 1080, 2)).toBe(4);
    expect(pickRenderZoom('hd', 7680, 4320)).toBe(4);
    expect(pickRenderZoom('hd', 1280, 720)).toBe(2); // small screens still get 2
    expect(pickRenderZoom('hd', 0, 0)).toBe(2);
  });
});

describe('hero texture choice', () => {
  const ready = (keys: string[]) => (k: string) => keys.includes(k);

  it('uses the pixel atlas in pixel mode, even when HD is loaded', () => {
    expect(chooseHeroTexture('mcpain', { graphics: 'pixel', webgl: true, ready: ready(['mcpain__hd']) })).toBe('mcpain');
  });

  it('uses the HD atlas in hd mode once it is ready', () => {
    expect(chooseHeroTexture('mcpain_v2', { graphics: 'hd', webgl: true, ready: ready(['mcpain_v2__hd']) })).toBe('mcpain_v2__hd');
    expect(hdKeyOf('mcpain_mini')).toBe('mcpain_mini__hd');
  });

  it('falls back to pixel art when HD is not loaded, not shipped, or the renderer is Canvas', () => {
    expect(chooseHeroTexture('bossman', { graphics: 'hd', webgl: true, ready: ready([]) })).toBe('bossman');
    expect(chooseHeroTexture('mcpain', { graphics: 'hd', webgl: false, ready: ready(['mcpain__hd']) })).toBe('mcpain');
  });

  it('knows which heroes ship HD files', () => {
    const files = new Set(['characters/hd/mcpain.webp', 'characters/hd/mcpain.json', 'characters/hd/mcpain_rim.webp', 'characters/hd/mcpain_v1.webp']);
    const has = (p: string) => files.has(p);
    expect(hdShipped('full', 'mcpain', 0, has)).toBe(true);
    expect(hdShipped('full', 'mcpain', 1, has)).toBe(true);
    expect(hdShipped('full', 'mcpain', 2, has)).toBe(false);
    expect(hdShipped('mini', 'mcpain', 0, has)).toBe(false);
  });
});

describe('shipped HD atlas (pilot: mcpain)', () => {
  const pixel = 'public/assets/characters/mcpain.json';
  const hd = 'public/assets/characters/hd/mcpain.json';
  it.skipIf(!existsSync(hd))('has the same frames as the pixel atlas, HD_SCALE times bigger', () => {
    const a = JSON.parse(readFileSync(pixel, 'utf8')).frames;
    const b = JSON.parse(readFileSync(hd, 'utf8')).frames;
    expect(Object.keys(b)).toEqual(Object.keys(a));
    for (const name of Object.keys(a)) {
      expect(b[name].frame.w).toBe(a[name].frame.w * HD_SCALE);
      expect(b[name].frame.x).toBe(a[name].frame.x * HD_SCALE);
    }
  });
  it('keeps HD_SCALE equal to H in the pipeline', () => {
    expect(readFileSync('tools/sprite_hd.py', 'utf8')).toMatch(new RegExp(`^H = ${HD_SCALE}$`, 'm'));
  });
});
