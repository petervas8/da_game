/**
 * Button glyphs for hints and the controls screen, painted at runtime (ART_BIBLE 10):
 * round lettered buttons for pads, key caps for keyboards, stick and d-pad icons.
 * Xbox colours are not used, so PlayStation and generic pads are never confused.
 */
import * as Phaser from 'phaser';
import type { ButtonId } from '@/core/contracts';
import { input } from '@/core/input';
import { fontKey } from './fonts';
import { PAL } from './palette';
import { asciiMask, cutRectMask, ellipseMask, emptyMask, ensureTexture, isEdge } from './pixelTex';

export type GlyphFamily = 'kb1' | 'kb2' | 'xbox' | 'playstation' | 'generic';
export type HintButton = ButtonId | 'move' | 'aim';

export const GLYPH_H = 17;

// ---------------------------------------------------------------------------
// Shapes (player identity, ART_BIBLE 7) — 7x7 masks
// ---------------------------------------------------------------------------

const SHAPES: Record<'circle' | 'diamond' | 'triangle' | 'square', readonly string[]> = {
  circle: ['..###..', '.#####.', '#######', '#######', '#######', '.#####.', '..###..'],
  diamond: ['...#...', '..###..', '.#####.', '#######', '.#####.', '..###..', '...#...'],
  triangle: ['...#...', '...#...', '..###..', '..###..', '.#####.', '.#####.', '#######'],
  square: ['#######', '#######', '#######', '#######', '#######', '#######', '#######'],
};

/** Texture key of a player shape icon: 9x9 including a 1 px ink outline. */
export function shapeTexture(scene: Phaser.Scene, shape: keyof typeof SHAPES, color: number): string {
  const key = `aa_shape_${shape}_${color.toString(16)}`;
  return ensureTexture(scene, key, 9, 9, (p) => {
    const inner = asciiMask(SHAPES[shape]);
    // ink outline = the shape dilated by one pixel
    for (let y = -1; y <= 7; y++) {
      for (let x = -1; x <= 7; x++) {
        const near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => inner[y + dy]?.[x + dx]);
        if (near) p.px(x + 1, y + 1, PAL.ink);
      }
    }
    p.mask(inner, color, undefined, 1, 1);
  });
}

// ---------------------------------------------------------------------------
// Glyph backgrounds (17 px tall so the body-font letter inside is readable at TV distance)
// ---------------------------------------------------------------------------

/** Round pad button. */
function roundTexture(scene: Phaser.Scene): string {
  return ensureTexture(scene, 'aa_glyph_round', GLYPH_H, GLYPH_H, (p) => {
    const m = ellipseMask(GLYPH_H, GLYPH_H);
    p.mask(m, PAL.capLight, PAL.ink);
    // 1 px shade inside the bottom-right rim (key light from the top-left)
    for (let y = 1; y < GLYPH_H - 1; y++) {
      for (let x = 1; x < GLYPH_H - 1; x++) {
        if (!m[y][x] || isEdge(m, x, y)) continue;
        const nearBR = !m[y + 1]?.[x + 1] || !m[y + 2]?.[x] || !m[y]?.[x + 2];
        if (nearBR && x + y > GLYPH_H - 1) p.px(x, y, PAL.capShade);
      }
    }
  });
}

/** Key cap of width w: light face, 2 px darker front edge. */
function capTexture(scene: Phaser.Scene, w: number): string {
  return ensureTexture(scene, `aa_glyph_cap_${w}`, w, GLYPH_H, (p) => {
    const m = cutRectMask(w, GLYPH_H, 2);
    p.mask(m, PAL.capLight, PAL.ink);
    for (let x = 1; x < w - 1; x++) {
      for (const y of [GLYPH_H - 3, GLYPH_H - 2]) if (m[y][x] && !isEdge(m, x, y)) p.px(x, y, PAL.capShade);
    }
  });
}

/** Pill for Start / Select: 13 px tall, centred. */
function pillTexture(scene: Phaser.Scene, w: number): string {
  return ensureTexture(scene, `aa_glyph_pill_${w}`, w, GLYPH_H, (p) => {
    p.mask(cutRectMask(w, 13, 4), PAL.capShade, PAL.ink, 0, 2);
  });
}

/** Shoulder button: darker cap with big cuts, so it never reads as a key. */
function shoulderTexture(scene: Phaser.Scene, w: number): string {
  return ensureTexture(scene, `aa_glyph_sh_${w}`, w, GLYPH_H, (p) => {
    p.mask(cutRectMask(w, GLYPH_H, 5), PAL.capShade, PAL.ink);
  });
}

function stickTexture(scene: Phaser.Scene, right: boolean): string {
  return ensureTexture(scene, right ? 'aa_glyph_stick_r' : 'aa_glyph_stick', GLYPH_H, GLYPH_H, (p) => {
    p.mask(ellipseMask(GLYPH_H, GLYPH_H), PAL.capShade, PAL.ink);
    p.mask(ellipseMask(9, 9), right ? PAL.info : PAL.capLight, PAL.ink, 4, 3);
  });
}

function dpadTexture(scene: Phaser.Scene): string {
  return ensureTexture(scene, 'aa_glyph_dpad', GLYPH_H, GLYPH_H, (p) => {
    const m = emptyMask(GLYPH_H, GLYPH_H);
    for (let y = 0; y < GLYPH_H; y++) {
      for (let x = 0; x < GLYPH_H; x++) m[y][x] = (x >= 5 && x <= 11) || (y >= 5 && y <= 11);
    }
    p.mask(m, PAL.capLight, PAL.ink);
    p.rect(7, 7, 3, 3, PAL.capShade);
  });
}

// PlayStation face symbols, 9x9, painted in ink on the round button.
const PS: Record<'a' | 'b' | 'x' | 'y', readonly string[]> = {
  a: ['#.......#', '.#.....#.', '..#...#..', '...#.#...', '....#....', '...#.#...', '..#...#..', '.#.....#.', '#.......#'],
  b: ['..#####..', '.#.....#.', '#.......#', '#.......#', '#.......#', '#.......#', '#.......#', '.#.....#.', '..#####..'],
  x: ['#########', '#.......#', '#.......#', '#.......#', '#.......#', '#.......#', '#.......#', '#.......#', '#########'],
  y: ['....#....', '...#.#...', '...#.#...', '..#...#..', '..#...#..', '.#.....#.', '.#.....#.', '#.......#', '#########'],
};

function psSymbolTexture(scene: Phaser.Scene, b: 'a' | 'b' | 'x' | 'y'): string {
  return ensureTexture(scene, `aa_glyph_ps_${b}`, 9, 9, (p) => p.mask(asciiMask(PS[b]), PAL.ink));
}

// ---------------------------------------------------------------------------
// Glyph spec per family/button
// ---------------------------------------------------------------------------

type GlyphKind = 'round' | 'cap' | 'pill' | 'shoulder' | 'stick' | 'stick_r' | 'dpad';

export interface GlyphSpec {
  kind: GlyphKind;
  /** Text drawn on the glyph (small font, ink). Empty for icons. */
  label: string;
  /** Optional symbol texture drawn on a round button (PlayStation). */
  symbol?: 'a' | 'b' | 'x' | 'y';
}

const KEY_NAMES: Record<string, string> = {
  Escape: 'ESC', Enter: 'ENTER', NumpadEnter: 'ENTER', Space: 'SPACE', Tab: 'TAB', Backspace: 'BKSP',
  Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Minus: '-', Equal: '=',
  BracketLeft: '[', BracketRight: ']', Backquote: '`', ShiftLeft: 'SHIFT', ShiftRight: 'SHIFT',
  ControlLeft: 'CTRL', ControlRight: 'CTRL', AltLeft: 'ALT', AltRight: 'ALT',
  ArrowUp: 'UP', ArrowDown: 'DN', ArrowLeft: 'LT', ArrowRight: 'RT',
};

/** KeyboardEvent.code -> short key-cap text. */
export function keyLabel(code: string | undefined): string {
  if (!code) return '?';
  if (KEY_NAMES[code]) return KEY_NAMES[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `N${code.slice(6)}`;
  return code.slice(0, 5).toUpperCase();
}

const PAD_LETTERS: Partial<Record<ButtonId, string>> = { a: 'A', b: 'B', x: 'X', y: 'Y' };

export function glyphSpec(family: GlyphFamily, button: HintButton): GlyphSpec {
  if (family === 'kb1' || family === 'kb2') {
    if (button === 'aim') return { kind: 'stick_r', label: '' };
    const binds = input.getBindings(family);
    if (button === 'move') {
      const codes = [binds.up?.[0], binds.left?.[0], binds.down?.[0], binds.right?.[0]];
      const letters = codes.every((c) => c && c.startsWith('Key'));
      return letters ? { kind: 'cap', label: codes.map((c) => c!.slice(3)).join('') } : { kind: 'dpad', label: '' };
    }
    return { kind: 'cap', label: keyLabel(binds[button]?.[0]) };
  }
  const ps = family === 'playstation';
  switch (button) {
    case 'move':
      return { kind: 'stick', label: '' };
    case 'aim':
      return { kind: 'stick_r', label: '' };
    case 'a': case 'b': case 'x': case 'y':
      return ps ? { kind: 'round', label: '', symbol: button } : { kind: 'round', label: PAD_LETTERS[button]! };
    case 'l':
      return { kind: 'shoulder', label: ps ? 'L1' : 'LB' };
    case 'r':
      return { kind: 'shoulder', label: ps ? 'R1' : 'RB' };
    case 'l2':
      return { kind: 'shoulder', label: ps ? 'L2' : 'LT' };
    case 'r2':
      return { kind: 'shoulder', label: ps ? 'R2' : 'RT' };
    case 'start':
      return { kind: 'pill', label: ps ? 'OPT' : 'START' };
    case 'select':
      return { kind: 'pill', label: ps ? 'SHR' : 'SEL' };
    case 'up': case 'down': case 'left': case 'right':
      return { kind: 'dpad', label: '' };
  }
}

/** Glyph family for a device id (last active device when null). Unknown -> generic pad letters. */
export function familyFor(deviceId: string | null): GlyphFamily {
  const id = deviceId ?? input.lastActiveDevice();
  if (!id) return 'kb1';
  return (input.device(id)?.glyphs as GlyphFamily | undefined) ?? 'generic';
}

/**
 * A glyph as a container (background + label). Width is in `glyph.width` via getData('w').
 * Children are created with make(...) so nothing leaks onto the display list.
 */
export function makeGlyph(scene: Phaser.Scene, x: number, y: number, spec: GlyphSpec): Phaser.GameObjects.Container {
  const c = scene.add.container(Math.round(x), Math.round(y));
  let labelW = 0;
  let label: Phaser.GameObjects.BitmapText | null = null;
  if (spec.label) {
    label = scene.make.bitmapText({ x: 0, y: 0, font: fontKey('body'), text: spec.label }, false);
    labelW = Math.ceil(label.width);
  }
  let bgKey: string;
  let w = GLYPH_H;
  switch (spec.kind) {
    case 'round':
      bgKey = roundTexture(scene);
      break;
    case 'cap':
      w = Math.max(GLYPH_H, labelW + 8);
      bgKey = capTexture(scene, w);
      break;
    case 'pill':
      w = Math.max(GLYPH_H, labelW + 10);
      bgKey = pillTexture(scene, w);
      break;
    case 'shoulder':
      w = Math.max(GLYPH_H + 4, labelW + 10);
      bgKey = shoulderTexture(scene, w);
      break;
    case 'stick':
      bgKey = stickTexture(scene, false);
      break;
    case 'stick_r':
      bgKey = stickTexture(scene, true);
      break;
    case 'dpad':
      bgKey = dpadTexture(scene);
      break;
  }
  c.add(scene.make.image({ x: 0, y: 0, key: bgKey }, false).setOrigin(0, 0));
  if (spec.symbol) {
    c.add(scene.make.image({ x: 4, y: 4, key: psSymbolTexture(scene, spec.symbol) }, false).setOrigin(0, 0));
  }
  if (label) {
    // Body caps are 10 px tall with a 1 px top offset in the font. Centre them on the face
    // (key caps have a 2 px front edge at the bottom).
    const face = spec.kind === 'cap' ? GLYPH_H - 3 : GLYPH_H;
    const top = Math.floor((face - 10) / 2);
    label.setPosition(Math.floor((w - labelW) / 2), top - 1);
    label.setTint(PAL.ink);
    c.add(label);
  }
  c.setData('w', w);
  c.setSize(w, GLYPH_H);
  return c;
}

/** Focus arrow marker (ART_BIBLE 10: focus is never colour only). 6x9, points right. */
export function arrowTexture(scene: Phaser.Scene, dir: 'right' | 'left' | 'down' = 'right'): string {
  const right = ['#.....', '##....', '#=#...', '#==#..', '#===#.', '#==#..', '#=#...', '##....', '#.....'];
  const rows = dir === 'left' ? right.map((r) => [...r].reverse().join('')) : right;
  if (dir === 'down') {
    // transpose of 'right'
    const t: string[] = [];
    for (let x = 0; x < 6; x++) t.push(right.map((r) => r[x]).join(''));
    return ensureTexture(scene, 'aa_arrow_down', 9, 6, (p) => paintArrow(p, t));
  }
  return ensureTexture(scene, `aa_arrow_${dir}`, 6, 9, (p) => paintArrow(p, rows));
}

function paintArrow(p: { px(x: number, y: number, c: number): void }, rows: string[]): void {
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    if (ch === '#') p.px(x, y, PAL.ink);
    else if (ch === '=') p.px(x, y, PAL.focus);
  }));
}
