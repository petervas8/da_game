/**
 * Small menu widgets shared by several screens: the screen header with speed streaks, a scaled
 * hero figure, portraits with a stand-in, glyph rows and a few painted textures.
 * Generic pieces here are candidates for promotion into `src/core/ui` later.
 */
import * as Phaser from 'phaser';
import { CHAR_FEET_Y, CHAR_CELL } from '@/core/contracts';
import { animKey, chooseHdPortrait, heroTextureKey, onHdReady, requestHdHeroes, type CharacterAnim } from '@/core/characters';
import { settings } from '@/core/settings';
import {
  GLYPH_H,
  PAL,
  ellipseMask,
  ensureTexture,
  glyphSpec,
  makeGlyph,
  ui,
  type GlyphFamily,
  type HintButton,
} from '@/core/ui';
import { getCharacter } from '@/data/characters';
import { hasTexture } from './assets';
import { paintTexture } from './paint';

// ---------------------------------------------------------------------------
// Header
// ---------------------------------------------------------------------------

/** Big screen title (display font, ink outline) with yellow speed streaks on both sides. */
export function header(scene: Phaser.Scene, label: string, y = 6): Phaser.GameObjects.Container {
  const c = scene.add.container(0, 0).setDepth(40);
  const title = ui.text(scene, 480, y, label.toUpperCase(), 'display', { align: 'center', outline: true });
  const w = Math.ceil(title.width);
  const g = scene.make.graphics({}, false);
  const cy = y + 22;
  const left = 480 - Math.floor(w / 2) - 18;
  const right = 480 + Math.ceil(w / 2) + 18;
  // three streaks per side, longest in the middle, slanted by stepping one pixel per row
  const streaks: [number, number][] = [[-7, 46], [0, 70], [7, 34]];
  for (const [dy, len] of streaks) {
    for (let r = 0; r < 3; r++) {
      g.fillStyle(r === 0 ? PAL.focus : PAL.focusDark, 1);
      g.fillRect(left - len + r, cy + dy + r, len, 1);
      g.fillRect(right - r, cy + dy + r, len, 1);
    }
  }
  c.add([g, title]);
  return c;
}

// ---------------------------------------------------------------------------
// Hero figure (integer-scaled sprite with its own shadow)
// ---------------------------------------------------------------------------

export interface HeroFigureOptions {
  scale?: number;
  depth?: number;
  facing?: 1 | -1;
  shadow?: boolean;
}

function shadowKey(scene: Phaser.Scene): string {
  return ensureTexture(scene, 'mn_shadow', 30, 8, (p) => p.mask(ellipseMask(30, 8), PAL.ink, undefined, 0, 0, 0.45));
}

/**
 * A hero drawn at an integer scale (x1, x2, x3) for menus. Feet at (x, y). Lighter than
 * `CharacterSprite`: no tag or ring, but it can hop and swap hero/palette.
 */
export class HeroFigure {
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly shadow: Phaser.GameObjects.Image | null;
  characterId: string;
  variant: number;
  private anim: CharacterAnim = 'idle';
  private x: number;
  private y: number;
  private readonly scale: number;
  private hopTween: Phaser.Tweens.Tween | null = null;

  constructor(private readonly scene: Phaser.Scene, x: number, y: number, characterId: string, variant = 0, opts: HeroFigureOptions = {}) {
    this.scale = Math.max(1, Math.round(opts.scale ?? 1));
    this.characterId = characterId;
    this.variant = variant;
    this.x = Math.round(x);
    this.y = Math.round(y);
    const depth = opts.depth ?? 30;
    this.shadow = opts.shadow ?? true
      ? scene.add.image(this.x, this.y, shadowKey(scene)).setScale(this.scale).setDepth(depth - 1)
      : null;
    this.sprite = scene.add.sprite(this.x, this.y, heroTextureKey(scene, 'full', characterId, variant), 'idle_0');
    requestHdHeroes(scene, [{ characterId, variant }]);
    onHdReady(scene, () => {
      if (this.sprite.active && this.sprite.texture.key !== heroTextureKey(scene, 'full', this.characterId, this.variant)) {
        this.sprite.setTexture(heroTextureKey(scene, 'full', this.characterId, this.variant), this.sprite.frame.name);
        this.play(this.anim, true);
      }
    });
    this.sprite.setOrigin(0.5, CHAR_FEET_Y / CHAR_CELL).setScale(this.scale).setDepth(depth);
    if (opts.facing === -1) this.sprite.setFlipX(true);
    this.play('idle', true);
  }

  play(anim: CharacterAnim, restart = false): this {
    if (!restart && anim === this.anim && this.sprite.anims.isPlaying) return this;
    this.anim = anim;
    this.sprite.play(animKey(heroTextureKey(this.scene, 'full', this.characterId, this.variant), anim));
    return this;
  }

  setHero(characterId: string, variant = 0): this {
    if (characterId === this.characterId && variant === this.variant) return this;
    this.characterId = characterId;
    this.variant = variant;
    this.sprite.setTexture(heroTextureKey(this.scene, 'full', characterId, variant), 'idle_0');
    requestHdHeroes(this.scene, [{ characterId, variant }]);
    return this.play(this.anim, true);
  }

  setPos(x: number, y: number): this {
    this.x = Math.round(x);
    this.y = Math.round(y);
    this.sprite.setPosition(this.x, this.y);
    this.shadow?.setPosition(this.x, this.y);
    return this;
  }

  setFacing(dir: 1 | -1): this {
    this.sprite.setFlipX(dir < 0);
    return this;
  }

  setVisible(v: boolean): this {
    this.sprite.setVisible(v);
    this.shadow?.setVisible(v);
    return this;
  }

  setAlpha(a: number): this {
    this.sprite.setAlpha(a);
    this.shadow?.setAlpha(a);
    return this;
  }

  /** Small jump in whole pixels. Skipped with reduced motion. */
  hop(height = 16, ms = 360, then: CharacterAnim = 'idle'): void {
    if (settings.get('reducedMotion') || this.hopTween?.isPlaying()) return;
    const k = { v: 0 };
    this.play('jump', true);
    this.hopTween = this.scene.tweens.add({
      targets: k,
      v: 1,
      duration: ms,
      onUpdate: () => {
        const lift = Math.round(Math.sin(k.v * Math.PI) * height * this.scale);
        this.sprite.y = this.y - lift;
        if (k.v > 0.5 && this.anim === 'jump') this.play('fall', true);
      },
      onComplete: () => {
        this.sprite.y = this.y;
        this.play(then, true);
      },
    });
  }

  destroy(): void {
    this.hopTween?.stop();
    this.sprite.destroy();
    this.shadow?.destroy();
  }
}

// ---------------------------------------------------------------------------
// Portraits and icons
// ---------------------------------------------------------------------------

/** 160x160 portrait key, or a tidy painted stand-in (accent backdrop + big initial) when missing. */
export function portraitKey(scene: Phaser.Scene, id: string): string {
  const def = getCharacter(id);
  if (hasTexture(scene, def.portraitKey)) return chooseHdPortrait(scene, def.portraitKey);
  return paintTexture(scene, `mn_portrait_ph_${def.id}`, 160, 160, (p) => {
    p.rect(0, 0, 160, 160, PAL.ink);
    p.rect(2, 2, 156, 156, def.accent);
    p.rect(2, 2, 156, 6, 0xffffff, 0.25);
    p.ellipse(40, 30, 80, 80, PAL.ink, 0.35);
    p.rect(30, 110, 100, 60, PAL.ink, 0.35);
  });
}

// ---------------------------------------------------------------------------
// Glyph rows
// ---------------------------------------------------------------------------

/**
 * Glyph + label pairs in one row, in a container at (x, y). Returns the container; its width is
 * in getData('w').
 */
export function glyphRow(
  scene: Phaser.Scene,
  x: number,
  y: number,
  items: { button: HintButton; label: string }[],
  family: GlyphFamily,
  opts: { color?: number; gap?: number } = {},
): Phaser.GameObjects.Container {
  const c = scene.add.container(Math.round(x), Math.round(y));
  let cx = 0;
  for (const it of items) {
    const g = makeGlyph(scene, cx, 0, glyphSpec(family, it.button));
    c.add(g);
    cx += (g.getData('w') as number) + 4;
    if (it.label) {
      const tx = ui.text(scene, cx, Math.floor((GLYPH_H - 16) / 2), it.label, 'body', { color: opts.color ?? PAL.textDim });
      c.add(tx);
      cx += Math.ceil(tx.width);
    }
    cx += opts.gap ?? 12;
  }
  c.setData('w', Math.max(0, cx - (opts.gap ?? 12)));
  return c;
}

// ---------------------------------------------------------------------------
// Painted textures
// ---------------------------------------------------------------------------

/**
 * Comic starburst behind heroes (decoration: no outline, two tones). Cached per colour and size.
 */
export function starburstKey(scene: Phaser.Scene, size: number, color: number, inner: number): string {
  return paintTexture(scene, `mn_burst_${size}_${color.toString(16)}_${inner.toString(16)}`, size, size, (p) => {
    const c = size / 2;
    const spikes = 14;
    // classify each pixel (0 empty, 1 rim, 2 core), then fill runs: far fewer canvas calls
    const row = new Uint8Array(size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x + 0.5 - c;
        const dy = y + 0.5 - c;
        const d = Math.hypot(dx, dy);
        const r = c * (0.62 + 0.36 * ((Math.cos(Math.atan2(dy, dx) * spikes) + 1) / 2));
        row[x] = d < r * 0.78 ? 2 : d < r ? 1 : 0;
      }
      let x0 = 0;
      for (let x = 1; x <= size; x++) {
        if (x < size && row[x] === row[x0]) continue;
        if (row[x0]) p.rect(x0, y, x - x0, 1, row[x0] === 2 ? inner : color);
        x0 = x;
      }
    }
  });
}

/** A short pulsing alpha in [lo, 1] at well under 3 Hz; 1 with reduced motion. */
export function pulse(scene: Phaser.Scene, hz = 1, lo = 0.55): number {
  if (settings.get('reducedMotion')) return 1;
  const s = 0.5 + 0.5 * Math.sin((scene.game.loop.time / 1000) * Math.PI * 2 * hz);
  return lo + (1 - lo) * s;
}
