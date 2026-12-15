/**
 * Bottom bar of control hints. Glyphs follow `input.lastActiveDevice()` (or a fixed device), and
 * rebuild only when the glyph family changes.
 */
import * as Phaser from 'phaser';
import { GAME_H, GAME_W, type ControlHint } from '@/core/contracts';
import { input } from '@/core/input';
import { FONT_LINE } from './fonts';
import { familyFor, glyphSpec, makeGlyph, GLYPH_H, type GlyphFamily, type GlyphSpec } from './glyphs';
import { PAL } from './palette';
import { text } from './text';

export interface HintsOptions {
  /** Default 'center'. */
  align?: 'left' | 'center' | 'right';
  /** Top of the bar. Default: bottom of the screen. */
  y?: number;
  /** Draw the dark strip behind the hints. Default true. */
  bar?: boolean;
  /** Show glyphs for this device instead of the last active one. */
  device?: string;
  depth?: number;
}

export const HINTS_H = 24;

export class ButtonHints extends Phaser.GameObjects.Container {
  private hints: ControlHint[];
  private family: GlyphFamily | null = null;
  private readonly bg: Phaser.GameObjects.Graphics;
  private readonly row: Phaser.GameObjects.Container;
  private readonly opts: HintsOptions;

  constructor(scene: Phaser.Scene, hints: ControlHint[], opts: HintsOptions = {}) {
    super(scene, 0, Math.round(opts.y ?? GAME_H - HINTS_H));
    this.opts = opts;
    this.hints = hints.slice();
    this.bg = scene.make.graphics({}, false);
    if (opts.bar ?? true) {
      this.bg.fillStyle(PAL.ink, 0.85);
      this.bg.fillRect(0, 0, GAME_W, HINTS_H);
      this.bg.fillStyle(PAL.panelBorder, 1);
      this.bg.fillRect(0, 0, GAME_W, 1);
    }
    this.row = scene.make.container({ x: 0, y: 0 }, false);
    this.add([this.bg, this.row]);
    this.setDepth(opts.depth ?? 85);
    scene.add.existing(this);
    this.rebuild();
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.tick, this);
    this.once(Phaser.GameObjects.Events.DESTROY, () => scene.events.off(Phaser.Scenes.Events.UPDATE, this.tick, this));
  }

  setHints(hints: ControlHint[]): this {
    this.hints = hints.slice();
    this.family = null;
    return this.rebuild();
  }

  private currentFamily(): GlyphFamily {
    return familyFor(this.opts.device ?? input.lastActiveDevice());
  }

  private lastId: string | null | undefined = undefined;

  private tick(): void {
    // device lookups allocate, so only re-check when the active device changes
    const id = this.opts.device ?? input.lastActiveDevice();
    if (id === this.lastId) return;
    this.lastId = id;
    if (familyFor(id) !== this.family) this.rebuild();
  }

  private rebuild(): this {
    this.family = this.currentFamily();
    const gy = Math.floor((HINTS_H - GLYPH_H) / 2);
    const ty = Math.floor((HINTS_H - FONT_LINE.body) / 2);
    const spec = this.hints.map((h) => glyphSpec(this.family!, h.button));
    // Nine hints (move, four face buttons, L1 R1 L2 R2) do not fit with the roomy gaps, so close up the
    // gaps (never scale: ART_BIBLE needs whole pixels) when the bar would run off the screen.
    let total = 0;
    for (const gap of [14, 8]) {
      total = this.layout(spec, gap, gy, ty);
      if (total <= GAME_W - 24) break;
    }
    const align = this.opts.align ?? 'center';
    this.row.x = align === 'left' ? 12 : align === 'right' ? GAME_W - 12 - total : Math.round((GAME_W - total) / 2);
    return this;
  }

  /** Lays the hints out with `gap` px between them. Returns the row width. */
  private layout(spec: GlyphSpec[], gap: number, gy: number, ty: number): number {
    this.row.removeAll(true);
    let x = 0;
    this.hints.forEach((h, i) => {
      const g = makeGlyph(this.scene, x, gy, spec[i]);
      this.row.add(g);
      x += (g.getData('w') as number) + 4;
      const label = text(this.scene, x, ty, h.label, 'body', { color: PAL.textDim });
      this.row.add(label);
      x += Math.ceil(label.width) + gap;
    });
    return Math.max(0, x - gap);
  }
}

export function hints(scene: Phaser.Scene, list: ControlHint[], opts?: HintsOptions): ButtonHints {
  return new ButtonHints(scene, list, opts);
}
