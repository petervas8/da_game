/**
 * Texture lookup with the optional-asset pattern (ARCHITECTURE 4.10). A frame comes from the shipped
 * `arena_sprites` atlas when it has it, otherwise from the code-drawn sheet with the same frame name.
 * Unknown sprite keys (kits and arenas added later) get a code-drawn stand-in sized to the hit box,
 * styled by entity kind / trap effect, so new content shows up without scene changes.
 */
import type * as Phaser from 'phaser';
import type { EntityKind, PlatformState, TrapEffect } from '../sim/types';
import { backdropKey, STORY_FRAMES } from '../assets';
import { C } from './art/colors';
import { buildImage, buildSheet, INK, Pix } from './art/pix';
import { arenaSpriteFrames, hash, star } from './art/sprites';
import { paintSolid, paintThin, THEMES, type ThemeId } from './art/stage';
import { GAME_H } from '@/core/contracts';

export const SHIPPED_ATLAS = 'arena_sprites';
export const CODE_ATLAS = 'arena_sprites_code';

export interface TexRef {
  key: string;
  frame: string | undefined;
}

export class ArenaTextures {
  private readonly cache = new Map<string, TexRef | null>();
  private readonly counts = new Map<string, number>();

  constructor(private readonly scene: Phaser.Scene) {
    buildSheet(scene, CODE_ATLAS, arenaSpriteFrames(), 1024);
  }

  /** Atlas frame by exact name, shipped first. Null when neither sheet has it. */
  frame(name: string): TexRef | null {
    let r = this.cache.get(name);
    if (r !== undefined) return r;
    const tm = this.scene.textures;
    const story = STORY_FRAMES[name];
    if (story && tm.exists(story[0]) && tm.get(story[0]).has(story[1])) r = { key: story[0], frame: story[1] };
    else if (tm.exists(SHIPPED_ATLAS) && tm.get(SHIPPED_ATLAS).has(name)) r = { key: SHIPPED_ATLAS, frame: name };
    else if (tm.exists(name) && tm.get(name).key === name && !tm.get(CODE_ATLAS).has(name)) r = { key: name, frame: undefined };
    else if (tm.get(CODE_ATLAS).has(name)) r = { key: CODE_ATLAS, frame: name };
    else r = null;
    this.cache.set(name, r);
    return r;
  }

  /** Number of `<base>_<n>` frames (0 when the sprite has none). */
  count(base: string): number {
    let n = this.counts.get(base);
    if (n !== undefined) return n;
    n = 0;
    while (n < 12 && this.frame(`${base}_${n}`)) n++;
    this.counts.set(base, n);
    return n;
  }

  /** `<base>_<i mod count>`, or the bare name, or null. */
  anim(base: string, i: number): TexRef | null {
    const n = this.count(base);
    if (n > 0) return this.frame(`${base}_${((i % n) + n) % n}`);
    return this.frame(base);
  }

  set(img: Phaser.GameObjects.Image, ref: TexRef): void {
    if (img.texture.key !== ref.key || (ref.frame !== undefined && img.frame.name !== ref.frame)) img.setTexture(ref.key, ref.frame);
  }

  // ---- stand-ins for unknown sprites -----------------------------------------------------

  /** Code-drawn entity for a sprite key no sheet has, sized to its hit box. */
  entityStandIn(kind: EntityKind, effect: TrapEffect | '', w: number, h: number): string {
    const W = Math.max(4, Math.round(w)) + 2;
    const H = Math.max(4, Math.round(h)) + 2;
    const key = `arena_gen_${kind}_${effect || 'x'}_${W}x${H}`;
    buildImage(this.scene, key, W, H, (p) => paintEntity(p, kind, effect));
    return key;
  }

  /** Danger-styled box for hazards without art (later arenas): red/yellow stripes, ink outline. */
  hazardStandIn(sprite: string, w: number, h: number): string {
    const W = Math.round(w) + 2;
    const H = Math.round(h) + 2;
    const key = `arena_gen_hz_${W}x${H}_${sprite.includes('laser') ? 'l' : sprite.includes('log') ? 'g' : 'h'}`;
    buildImage(this.scene, key, W, H, (p) => {
      if (sprite.includes('log')) {
        p.rect(1, 1, W - 2, H - 2, C.b1).rect(1, 1, W - 2, 3, C.b2);
        for (let x = 6; x < W - 4; x += 9) p.rect(x, 5, 1, H - 8, C.b0);
        p.rect(1, 1, 3, H - 2, C.r8).rect(W - 4, 1, 3, H - 2, C.r8);
      } else if (sprite.includes('laser')) {
        p.rect(1, 1, W - 2, H - 2, C.r5).rect(1, Math.floor(H / 2) - 1, W - 2, 2, C.white);
      } else {
        p.rect(1, 1, W - 2, H - 2, C.r5);
        for (let k = -H; k < W; k += 8) p.line(k, H, k + H, 0, C.r8, 3);
        clearBorder(p);
      }
      p.outline();
    });
    return key;
  }

  // ---- stage ------------------------------------------------------------------------------

  /** Backdrop layer: shipped plate if loaded, otherwise the code-drawn theme layer. */
  backdrop(envKey: string, theme: ThemeId, layer: 'far' | 'mid'): string {
    const key = backdropKey(envKey, layer);
    if (this.scene.textures.exists(key)) return key;
    const code = `arena_bgc_${theme}_${layer}`;
    buildImage(this.scene, code, 960, 540, (p) => THEMES[theme][layer](p));
    return code;
  }

  /** Platform art: shipped image named by `platform.sprite`, else a piece painted at the rectangle. */
  platform(theme: ThemeId, pl: PlatformState, variant: 'plain' | 'cracked' | 'moving'): { key: string; dx: number; dy: number } {
    const shipped = variant === 'cracked' ? `${pl.sprite}_1` : variant === 'plain' && this.scene.textures.exists(`${pl.sprite}_0`) ? `${pl.sprite}_0` : pl.sprite;
    if (pl.sprite && this.scene.textures.exists(shipped) && !this.scene.textures.get(CODE_ATLAS).has(shipped)) return { key: shipped, dx: 0, dy: 0 };
    const w = Math.round(pl.w);
    if (pl.kind === 'solid') {
      const h = Math.max(16, GAME_H - Math.round(pl.y) + 4);
      const key = `arena_plc_${theme}_s_${w}x${h}`;
      buildImage(this.scene, key, w, h, (p) => paintSolid(p, theme, THEMES[theme].solid));
      return { key, dx: 0, dy: 0 };
    }
    const key = `arena_plc_${theme}_t_${w}_${variant}`;
    buildImage(this.scene, key, w + 2, 18, (p) => {
      const inner = new Pix(w, 16);
      paintThin(inner, theme, THEMES[theme].thin, variant);
      p.stamp(inner, 1, 1);
      p.outline();
    });
    return { key, dx: -1, dy: -1 };
  }
}

function clearBorder(p: Pix): void {
  for (let x = 0; x < p.w; x++) {
    p.data[x] = -1;
    p.data[(p.h - 1) * p.w + x] = -1;
  }
  for (let y = 0; y < p.h; y++) {
    p.data[y * p.w] = -1;
    p.data[y * p.w + p.w - 1] = -1;
  }
}

/** Generic entity art by kind (1 px margin left for the ink outline). */
function paintEntity(p: Pix, kind: EntityKind, effect: TrapEffect | ''): void {
  const w = p.w - 2;
  const h = p.h - 2;
  const cx = p.w / 2;
  const cy = p.h / 2;
  switch (kind) {
    case 'proj':
    case 'arc':
      p.ellipse(cx, cy, w / 2, h / 2, C.o4).ellipse(cx - 1, cy - 1, w / 3, h / 3, C.white);
      break;
    case 'boom':
      star(p, cx, cy, Math.min(w, h) / 2, Math.min(w, h) / 6, 4, C.g8);
      p.disc(cx, cy, 2, C.r5);
      break;
    case 'wave':
      p.poly([[1, p.h - 1], [cx, 1], [p.w - 1, p.h - 1]], C.g8);
      p.poly([[4, p.h - 1], [cx, 5], [p.w - 4, p.h - 1]], C.white, true);
      break;
    case 'blast':
      p.ellipse(cx, cy, w / 2, h / 2, C.r7).ellipse(cx, cy, w / 3, h / 3, C.o4).ellipse(cx, cy, w / 6, h / 6, C.white);
      return; // FX: no outline
    case 'trap':
      switch (effect) {
        case 'wall':
        case 'platform':
          p.rect(1, 1, w, h, C.g4).rect(1, 1, w, 2, C.g8);
          for (let y = 6; y < h; y += 7) p.rect(1, y, w, 1, C.g5);
          break;
        case 'cloud':
          for (let k = 0; k < 6; k++) p.disc(3 + hash(k, w) * (w - 4), 3 + hash(h, k) * (h - 4), Math.min(w, h) / 3, k % 2 ? C.n3 : C.o2);
          return;
        case 'burn':
          for (let x = 2; x < w; x += 6) p.poly([[x, p.h - 1], [x + 3, 1 + (x % 4)], [x + 6, p.h - 1]], x % 12 ? C.r7 : C.o4);
          break;
        case 'slip':
          p.ellipse(cx, cy, w / 2, h / 2, C.u3).rect(cx - w / 4, cy - 1, 3, 1, C.white);
          break;
        case 'beacon':
          p.rect(cx - 3, 3, 6, h - 2, C.g7).disc(cx, 4, 3, C.r5).set(cx - 1, 3, C.white);
          break;
        default: // mine, roller
          p.ellipse(cx, cy, w / 2, h / 2, C.g1).rect(cx - 2, 1, 4, 3, C.r5).set(cx, 2, C.r8);
          for (let x = 2; x < w; x += 4) p.over(x, cy, C.r8);
          break;
      }
      break;
  }
  p.outline(INK);
}
