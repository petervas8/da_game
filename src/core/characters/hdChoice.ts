/**
 * Pure parts of the HD hero choice (no Phaser), so they can be unit tested. See hd.ts.
 */
import { hasAsset } from '@/core/assets';
import { atlasKeyAt, type CharacterScale } from './anims';

/** HD cells are this many times the pixel cells. Keep equal to H in tools/sprite_hd.py. */
export const HD_SCALE = 3;

export const HD_SUFFIX = '__hd';

/** Texture key of the HD version of a pixel hero key (`mcpain_v1` -> `mcpain_v1__hd`). */
export function hdKeyOf(pixelKey: string): string {
  return pixelKey + HD_SUFFIX;
}

/** File stem under `characters/hd/` for a pixel key: the atlas key without its variant. */
export function hdStems(scale: CharacterScale, id: string, variant: number): { png: string; json: string; rim: string } {
  const base = atlasKeyAt(scale, id, 0); // `mcpain` or `mcpain_mini`
  const tail = variant > 0 ? `_v${variant}` : '';
  return { png: `characters/hd/${base}${tail}.webp`, json: `characters/hd/${base}.json`, rim: `characters/hd/${base}_rim.webp` };
}

/** True when the HD files for this hero, scale and variant are shipped. */
export function hdShipped(scale: CharacterScale, id: string, variant = 0, has: (path: string) => boolean = hasAsset): boolean {
  const s = hdStems(scale, id, variant);
  return has(s.png) && has(s.json) && has(s.rim);
}

export interface HeroTextureChoice {
  graphics: 'pixel' | 'hd';
  /** HD needs WebGL: the Canvas renderer ignores source resolution. */
  webgl: boolean;
  /** Is this HD texture loaded and prepared? */
  ready: (hdKey: string) => boolean;
}

/** Pure choice: the HD key when HD is on, possible and ready, else the pixel key. */
export function chooseHeroTexture(pixelKey: string, c: HeroTextureChoice): string {
  if (c.graphics !== 'hd' || !c.webgl) return pixelKey;
  const hd = hdKeyOf(pixelKey);
  return c.ready(hd) ? hd : pixelKey;
}

