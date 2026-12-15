import { GAME_H, GAME_W } from '@/core/contracts';
import type { GraphicsSetting } from '@/core/settings';

/**
 * Backing-resolution multiple for the canvas. Pixel mode is always 1 (exactly the 960x540 game).
 * HD picks the whole multiple that best fills the screen in device pixels: 2 at 1080p, 3 at 1440p,
 * 4 at 4K. Whole numbers keep pixel-art menus and maps crisp under the camera zoom.
 */
export function pickRenderZoom(graphics: GraphicsSetting, screenW: number, screenH: number, dpr = 1): number {
  if (graphics !== 'hd') return 1;
  const fit = Math.min((screenW * dpr) / GAME_W, (screenH * dpr) / GAME_H);
  if (!Number.isFinite(fit)) return 2;
  return Math.max(2, Math.min(4, Math.round(fit)));
}
