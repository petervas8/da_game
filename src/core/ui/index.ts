/**
 * UI kit (ARCHITECTURE 4.7). `import { ui } from '@/core/ui'`.
 * Everything follows ART_BIBLE 10: bitmap fonts, cut-corner panels, pulsing focus + arrow,
 * button glyphs per device, player tags with number + colour + shape.
 */
import type * as Phaser from 'phaser';
import type { ControlHint, PlayerSlot } from '@/core/contracts';
import { registerStrings } from '@/core/i18n';
import { banner, type BannerOptions } from './Banner';
import { hints, type HintsOptions } from './ButtonHints';
import { menu, type MenuItem, type MenuOptions } from './MenuList';
import { toast, transition } from './overlay';
import { panel, type PanelOptions } from './panel';
import { playerBadge, type PlayerBadgeOptions } from './PlayerBadge';
import { playerTag, type PlayerTagOptions } from './PlayerTag';
import { subtitleBar, type SubtitleBarOptions } from './subtitleBar';
import { text, type TextOptions } from './text';
import type { FontStyle } from './fonts';

export { Banner } from './Banner';
export type { BannerOptions } from './Banner';
export { ButtonHints, HINTS_H } from './ButtonHints';
export type { HintsOptions } from './ButtonHints';
export { Countdown } from './Countdown';
export type { CountdownOptions } from './Countdown';
export { FONT_LINE, FONT_STYLES, fontKey, loadFonts } from './fonts';
export type { FontStyle } from './fonts';
export { arrowTexture, familyFor, glyphSpec, keyLabel, makeGlyph, shapeTexture, GLYPH_H } from './glyphs';
export type { GlyphFamily, GlyphSpec, HintButton } from './glyphs';
export { MenuList } from './MenuList';
export type { MenuButton, MenuItem, MenuOptions } from './MenuList';
export { OverlayScene, goToScene, isTransitioning, overlay } from './overlay';
export { PAL, cssColor } from './palette';
export { Panel, drawPanel, fillCutRect, strokeCutRect } from './panel';
export type { PanelOptions } from './panel';
export { asciiMask, cutRectMask, ellipseMask, emptyMask, ensureTexture } from './pixelTex';
export type { Mask, PixelPainter } from './pixelTex';
export { PlayerBadge, heroIconKey } from './PlayerBadge';
export type { PlayerBadgeOptions } from './PlayerBadge';
export { PlayerTag } from './PlayerTag';
export type { PlayerTagOptions } from './PlayerTag';
export { SubtitleBar } from './subtitleBar';
export { isFullscreen, setupScreen, toggleFullscreen } from './screen';
export { fitText, measure } from './text';
export type { TextOptions } from './text';

registerStrings('ui', {
  announcer: 'Announcer',
  coming_soon: 'Coming soon',
  press_to_continue: 'Press A to start',
  controls: 'Controls',
  rules: 'How to play',
  paused_by: 'Paused by {player}',
  disconnected_title: '{player} controller disconnected',
  disconnected_body: 'Reconnect it, or press Start to play on without it.',
});

export const ui = {
  text(scene: Phaser.Scene, x: number, y: number, value: string, style?: FontStyle, opts?: TextOptions) {
    return text(scene, x, y, value, style, opts);
  },
  panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, opts?: PanelOptions) {
    return panel(scene, x, y, w, h, opts);
  },
  menu(scene: Phaser.Scene, x: number, y: number, items: MenuItem[], opts?: MenuOptions) {
    return menu(scene, x, y, items, opts);
  },
  hints(scene: Phaser.Scene, list: ControlHint[], opts?: HintsOptions) {
    return hints(scene, list, opts);
  },
  playerTag(scene: Phaser.Scene, playerIndex: number, opts?: PlayerTagOptions) {
    return playerTag(scene, playerIndex, opts);
  },
  playerBadge(scene: Phaser.Scene, x: number, y: number, slot: PlayerSlot, opts?: PlayerBadgeOptions) {
    return playerBadge(scene, x, y, slot, opts);
  },
  transition(scene: Phaser.Scene, toKey: string, data?: object): void {
    transition(scene, toKey, data);
  },
  toast(scene: Phaser.Scene, value: string, ms?: number, corner?: boolean): void {
    toast(scene, value, ms, corner);
  },
  subtitleBar(scene: Phaser.Scene, opts?: SubtitleBarOptions) {
    return subtitleBar(scene, opts);
  },
  banner(scene: Phaser.Scene, label: string, opts?: BannerOptions) {
    return banner(scene, label, opts);
  },
};
