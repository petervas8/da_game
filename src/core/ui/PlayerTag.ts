/**
 * Player identification (ART_BIBLE 7): P-number in the player colour with an ink border, the
 * player's shape, and a pointer. High-contrast mode (settings.highContrastTags) adds a thicker ink
 * rim and a white outer rim. Colour is never the only signal: number + shape always show.
 */
import * as Phaser from 'phaser';
import { PLAYER_COLORS, PLAYER_LABELS, PLAYER_SHAPES } from '@/core/contracts';
import { settings } from '@/core/settings';
import { fontKey } from './fonts';
import { shapeTexture } from './glyphs';
import { PAL } from './palette';
import { cutRectMask, ensureTexture } from './pixelTex';

export interface PlayerTagOptions {
  /** Draw the pointer under the box (head tags). Default true. */
  pointer?: boolean;
  /** Force high contrast on/off. Default: follow the setting live. */
  highContrast?: boolean;
  depth?: number;
}

/** 2 + shape 9 + 2 + widest label ("P2": 15 px in the body font) + 2 */
const LABEL_W = 15;
const INNER_W = 2 + 9 + 2 + LABEL_W + 2;
const INNER_H = 12;
const POINTER_H = 4;

function tagTexture(scene: Phaser.Scene, index: number, hc: boolean, pointer: boolean): { key: string; w: number; h: number; pad: number } {
  const rim = hc ? 3 : 1; // hc: 1 white + 2 ink
  const w = INNER_W + rim * 2;
  const boxH = INNER_H + rim * 2;
  const h = boxH + (pointer ? POINTER_H : 0);
  const color = PLAYER_COLORS[index];
  const key = `aa_tag_${index}_${hc ? 'hc' : 'n'}_${pointer ? 'p' : 'n'}`;
  ensureTexture(scene, key, w, h, (p) => {
    const outer = cutRectMask(w, boxH, hc ? 3 : 2);
    p.mask(outer, hc ? PAL.white : PAL.ink);
    if (hc) p.mask(cutRectMask(w - 2, boxH - 2, 2), PAL.ink, undefined, 1, 1);
    p.mask(cutRectMask(INNER_W, INNER_H, 1), color, undefined, rim, rim);
    if (pointer) {
      // Inverted triangle that starts on the bottom rim, so the box and pointer read as one shape.
      const cx = Math.floor(w / 2);
      const layers = hc ? [PAL.white, PAL.ink, PAL.ink] : [PAL.ink];
      const y0 = boxH - rim;
      const R = POINTER_H + rim - 1;
      for (let r = 0; r <= R; r++) {
        const base = R - r;
        layers.forEach((c, k) => {
          const half = base - k;
          for (let dx = -half; dx <= half; dx++) p.px(cx + dx, y0 + r, c);
        });
        const half = base - layers.length;
        for (let dx = -half; dx <= half; dx++) p.px(cx + dx, y0 + r, color);
      }
    }
  });
  return { key, w, h, pad: rim };
}

export class PlayerTag extends Phaser.GameObjects.Container {
  readonly playerIndex: number;
  private readonly opts: PlayerTagOptions;
  private hc = false;
  private bg!: Phaser.GameObjects.Image;
  private shape!: Phaser.GameObjects.Image;
  private label!: Phaser.GameObjects.BitmapText;
  private offSettings: (() => void) | null = null;
  tagWidth = 0;
  tagHeight = 0;

  constructor(scene: Phaser.Scene, playerIndex: number, opts: PlayerTagOptions = {}) {
    super(scene, 0, 0);
    this.playerIndex = Math.max(0, Math.min(3, playerIndex));
    this.opts = opts;
    this.build();
    this.setDepth(opts.depth ?? 70 + this.playerIndex);
    scene.add.existing(this);
    if (opts.highContrast === undefined) {
      this.offSettings = settings.onChange((k) => {
        if (k === 'highContrastTags' && settings.get('highContrastTags') !== this.hc) this.build();
      });
      this.once(Phaser.GameObjects.Events.DESTROY, () => this.offSettings?.());
    }
  }

  private build(): void {
    this.removeAll(true);
    this.hc = this.opts.highContrast ?? settings.get('highContrastTags');
    const pointer = this.opts.pointer ?? true;
    const t = tagTexture(this.scene, this.playerIndex, this.hc, pointer);
    this.tagWidth = t.w;
    this.tagHeight = t.h;
    // Origin: with a pointer, (0,0) is the pointer tip (put it above a head); otherwise top-left.
    const ox = pointer ? -Math.floor(t.w / 2) : 0;
    const oy = pointer ? -t.h : 0;
    this.bg = this.scene.make.image({ x: ox, y: oy, key: t.key }, false).setOrigin(0, 0);
    this.shape = this.scene.make.image({
      x: ox + t.pad + 2,
      y: oy + t.pad + 2 - 1,
      key: shapeTexture(this.scene, PLAYER_SHAPES[this.playerIndex], PAL.white),
    }, false).setOrigin(0, 0);
    this.shape.y = oy + t.pad + Math.floor((INNER_H - 9) / 2);
    this.label = this.scene.make.bitmapText({
      x: ox + t.pad + 13,
      y: oy + t.pad,
      font: fontKey('body'),
      text: PLAYER_LABELS[this.playerIndex],
    }, false);
    this.label.x += Math.floor((LABEL_W - this.label.width) / 2);
    this.label.setTint(PAL.ink);
    this.add([this.bg, this.shape, this.label]);
  }

  /** Whole-pixel move. */
  setPos(x: number, y: number): this {
    return this.setPosition(Math.round(x), Math.round(y));
  }
}

export function playerTag(scene: Phaser.Scene, playerIndex: number, opts?: PlayerTagOptions): PlayerTag {
  return new PlayerTag(scene, playerIndex, opts);
}
