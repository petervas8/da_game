import type * as Phaser from 'phaser';

/** Bitmap font roles (ART_BIBLE 10). Built by tools/build_fonts.py; `_o` variants have a baked ink outline. */
export type FontStyle = 'display' | 'title' | 'body' | 'small';

export const FONT_STYLES: readonly FontStyle[] = ['display', 'title', 'body', 'small'];

/** Line heights in logical px of the shipped fonts (from the .xml files). Used for layout. */
export const FONT_LINE: Record<FontStyle, number> = { display: 44, title: 24, body: 16, small: 9 };

export function fontKey(style: FontStyle, outline = false): string {
  return outline ? `font_${style}_o` : `font_${style}`;
}

/** Queue every font on a loader (PreloadScene). */
export function loadFonts(load: Phaser.Loader.LoaderPlugin, base = 'assets/fonts/'): void {
  for (const s of FONT_STYLES) {
    load.bitmapFont(fontKey(s), `${base}${s}.png`, `${base}${s}.xml`);
    load.bitmapFont(fontKey(s, true), `${base}${s}_o.png`, `${base}${s}_o.xml`);
  }
}
