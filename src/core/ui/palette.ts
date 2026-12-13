/** UI colours from the Resurrect 64 master palette (ART_BIBLE 3 and 10). */
export const PAL = {
  ink: 0x18141f,
  panel: 0x2e222f,
  panelBorder: 0x3e3546,
  panelLight: 0x625565,
  white: 0xffffff,
  text: 0xffffff,
  textDim: 0xc7dcd0,
  textMuted: 0x9babb2,
  disabled: 0x7f708a,
  focus: 0xfbff86,
  focusDark: 0xf9c22b,
  danger: 0xe83b3b,
  hazard: 0xf9c22b,
  good: 0x1ebc73,
  info: 0x4d9be6,
  orange: 0xf79617,
  capLight: 0xc7dcd0,
  capShade: 0x9babb2,
  capDark: 0x625565,
} as const;

/** `0xrrggbb` -> `#rrggbb` for canvas painting. */
export function cssColor(c: number, alpha = 1): string {
  if (alpha >= 1) return `#${c.toString(16).padStart(6, '0')}`;
  return `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${alpha})`;
}
