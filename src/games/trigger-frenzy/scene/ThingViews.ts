/**
 * Draws `state.things` (discs, gold, critters, drones, friendlies, crate, bucket, hose).
 * One pooled view per thing id; views follow the sim and never write it. Depth bands follow the
 * README draw order: lane 0 -> 20s, lane 1 -> 30s, lane 2 -> 40s; friendlies above targets of a lane.
 */
import type * as Phaser from 'phaser';
import { popActor } from '@/core/fx';
import { settings } from '@/core/settings';
import type { Thing } from '../sim/types';
import { CATWALK_Y, CRIT_BOTTOM } from './art/stage';
import { LANE_SUFFIX } from './art/targets';
import { SHEET } from './textures';

const LANE_DEPTH = [20, 30, 40] as const;

interface View {
  img: Phaser.GameObjects.Image;
  extra: Phaser.GameObjects.Image | null;
  seen: boolean;
  px: number;
  py: number;
}

export class ThingViews {
  private readonly views = new Map<number, View>();
  private readonly freeImgs: Phaser.GameObjects.Image[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  /** Remember where things were before the sim steps (for interpolation). */
  snapshot(things: readonly Thing[]): void {
    for (const th of things) {
      const v = this.views.get(th.id);
      if (v) {
        v.px = th.x;
        v.py = th.y;
      }
    }
  }

  clear(): void {
    for (const v of this.views.values()) this.release(v);
    this.views.clear();
  }

  sync(things: readonly Thing[], alpha: number, timeMs: number): void {
    for (const v of this.views.values()) v.seen = false;
    for (const th of things) {
      let v = this.views.get(th.id);
      if (!v) {
        v = { img: this.take(), extra: null, seen: true, px: th.x, py: th.y };
        this.views.set(th.id, v);
      }
      v.seen = true;
      const x = v.px + (th.x - v.px) * alpha;
      const y = v.py + (th.y - v.py) * alpha;
      this.draw(th, v, x, y, timeMs);
    }
    for (const [id, v] of this.views) {
      if (!v.seen) {
        this.release(v);
        this.views.delete(id);
      }
    }
  }

  private take(): Phaser.GameObjects.Image {
    const img = this.freeImgs.pop() ?? this.newImage();
    img.setVisible(true).setAlpha(1).setFlipX(false).setCrop().clearTint();
    return img;
  }

  /** Pool image with an UPDATE_2 pop rim (the same pool also shows signs and glows: no rim on those). */
  private newImage(): Phaser.GameObjects.Image {
    const img = this.scene.add.image(0, 0, SHEET.targets, 'disc_red_f_up');
    popActor(this.scene, img, { rim: { frames: (name) => !name.startsWith('crew_sign') && !name.endsWith('_glow') } });
    return img;
  }

  private release(v: View): void {
    v.img.setVisible(false).setCrop();
    this.freeImgs.push(v.img);
    if (v.extra) {
      v.extra.setVisible(false);
      this.freeImgs.push(v.extra);
      v.extra = null;
    }
  }

  private extra(v: View): Phaser.GameObjects.Image {
    if (!v.extra) v.extra = this.take();
    return v.extra;
  }

  private dropExtra(v: View): void {
    if (!v.extra) return;
    v.extra.setVisible(false);
    this.freeImgs.push(v.extra);
    v.extra = null;
  }

  /** Place a frame with its top-left at (left, top), cropped to `visible` rows from the top. */
  private place(img: Phaser.GameObjects.Image, key: string, frame: string, cx: number, top: number, visible?: number): void {
    img.setTexture(key, frame).setOrigin(0, 0);
    const w = img.frame.width;
    const h = img.frame.height;
    img.setPosition(Math.round(cx - w / 2), Math.round(top));
    if (visible === undefined || visible >= h) img.setCrop();
    else img.setCrop(0, 0, w, Math.max(0, Math.round(visible)));
  }

  private draw(th: Thing, v: View, x: number, y: number, timeMs: number): void {
    const img = v.img;
    const L = LANE_SUFFIX[th.lane];
    const depth = LANE_DEPTH[th.lane] + Math.min(8, Math.max(0, (y / 540) * 8));
    img.setDepth(depth).setAlpha(1).setFlipX(false);
    switch (th.kind) {
      case 'disc':
      case 'gold': {
        const name = `disc_${th.sub}_${L}`;
        const w = img.scene.textures.getFrame(SHEET.targets, `${name}_up`)?.width ?? 26;
        const top = y - w / 2;
        let frame = `${name}_up`;
        let visible: number | undefined;
        const h = img.scene.textures.getFrame(SHEET.targets, frame)?.height ?? 34;
        if (th.phase === 'rise' || th.phase === 'sink') {
          visible = th.anim * h;
          this.place(img, SHEET.targets, frame, x, top + h - visible, visible);
          break;
        }
        if (th.phase === 'turn') frame = `${name}_turn`;
        else if (th.phase === 'back') frame = `${name}_back`;
        else if (th.phase === 'hit') {
          frame = th.t < 8 ? `${name}_hit_0` : `${name}_hit_1`;
          img.setAlpha(th.t > 16 ? Math.max(0, 1 - (th.t - 16) / 8) : 1);
        } else if (th.kind === 'gold') {
          // glint sweep every ~1.2 s so gold reads as a prize (collectible code)
          const g = Math.floor(((timeMs + th.id * 137) % 1200) / 70);
          if (g < 3) frame = `${name}_glint_${g}`;
        }
        if (th.kind === 'gold' && (th.phase === 'turn' || th.phase === 'back')) frame = `${name}_up`;
        this.place(img, SHEET.targets, frame, x, top);
        if (th.kind === 'disc' && th.phase === 'turn') img.setFlipX(th.t > 5);
        break;
      }
      case 'critter': {
        const name = `critter_${th.sub}_${L}`;
        const base = y + CRIT_BOTTOM[th.lane];
        let frame = `${name}_up_${Math.floor((timeMs + th.id * 211) / 330) % 2}`;
        const h = img.scene.textures.getFrame(SHEET.targets, `${name}_up_0`)?.height ?? 30;
        if (th.phase === 'rise' || th.phase === 'sink') {
          const visible = th.anim * h;
          this.place(img, SHEET.targets, frame, x, base - visible, visible);
          break;
        }
        if (th.phase === 'hit') {
          frame = th.sub === 'pinata' && th.t >= 8 ? `${name}_hit_2` : `${name}_hit_${Math.floor(th.t / 4) % 2}`;
          img.setAlpha(th.t > 12 ? Math.max(0, 1 - (th.t - 12) / 8) : 1);
        }
        this.place(img, SHEET.targets, frame, x, base - h);
        break;
      }
      case 'drone': {
        const frame = th.phase === 'hit' ? `drone_clay_break_${th.t < 8 ? 0 : 1}` : `drone_clay_fly_${Math.floor(th.age / 4) % 4}`;
        img.setTexture(SHEET.targets, frame).setOrigin(0.5, 0.5).setCrop().setPosition(Math.round(x), Math.round(y));
        if (th.phase === 'hit') img.setAlpha(Math.max(0, 1 - th.t / 20));
        break;
      }
      case 'friendly': {
        const stunt = th.sub === 'stunt';
        const name = `friendly_${th.sub}_${L}`;
        let frame: string;
        let ox = 0;
        if (th.phase === 'stun') {
          frame = `${name}_stun_0`;
          ox = settings.get('reducedMotion') ? 0 : (Math.floor(th.t / 3) % 2) * 2 - 1;
        } else if (stunt) frame = `${name}_glide_${Math.floor(th.age / 20) % 2}`;
        else frame = `${name}_walk_${Math.floor(th.age / 8) % 4}`;
        img.setTexture(SHEET.friendlies, frame).setOrigin(0.5, 0.5).setCrop();
        img.setPosition(Math.round(x + ox), Math.round(y)).setFlipX(th.dir < 0).setDepth(LANE_DEPTH[th.lane] + 9);
        // "Crew, do not shoot": a clapperboard sign with a green tick bobs over the head.
        const sign = this.extra(v);
        const big = th.lane === 2;
        const bob = settings.get('reducedMotion') ? 0 : Math.floor((timeMs + th.id * 97) / 500) % 2;
        sign.setTexture(SHEET.hud, big ? 'crew_sign_b' : 'crew_sign_s').setOrigin(0.5, 1).setCrop();
        sign.setPosition(Math.round(x), Math.round(y - img.frame.height / 2 - 2 - bob)).setDepth(LANE_DEPTH[th.lane] + 9.5);
        sign.setVisible(true).setAlpha(th.phase === 'stun' ? 0.5 : 1);
        return;
      }
      case 'crate': {
        const frame = th.phase === 'hit' ? `crate_crane_hit_${th.t < 8 ? 0 : 1}` : `crate_crane_swing_${Math.floor((timeMs + th.id * 50) / 600) % 2}`;
        img.setTexture(SHEET.props, frame).setOrigin(24 / 48, 38 / 56).setCrop().setPosition(Math.round(x), Math.round(y));
        if (th.phase === 'hit') img.setAlpha(Math.max(0, 1 - th.t / 25));
        else this.glow(v, x, y, timeMs, depth - 0.5);
        if (th.phase === 'hit') this.dropExtra(v);
        return;
      }
      case 'bucket':
      case 'hose': {
        const name = th.kind === 'bucket' ? 'bucket' : 'hose_reel';
        const frame = `${name}_idle_${Math.floor((timeMs + th.id * 77) / 700) % 2}`;
        const h = img.scene.textures.getFrame(SHEET.props, frame)?.height ?? 36;
        const base = CATWALK_Y + 2;
        if (th.phase === 'rise' || th.phase === 'sink') {
          const visible = th.anim * h;
          this.place(img, SHEET.props, frame, x, base - visible, visible);
          this.dropExtra(v);
          return;
        }
        this.place(img, SHEET.props, frame, x, base - h);
        if (th.phase === 'hit') {
          img.setAlpha(Math.max(0, 1 - th.t / 16));
          this.dropExtra(v);
        } else this.glow(v, x, base - h / 2, timeMs, depth - 0.5);
        return;
      }
    }
    this.dropExtra(v);
  }

  /** Collectible glow ring: slow pulse, never faster than gameplay motion. */
  private glow(v: View, x: number, y: number, timeMs: number, depth: number): void {
    const g = this.extra(v);
    g.setTexture(SHEET.props, 'refill_glow').setOrigin(0.5, 0.5).setCrop();
    g.setPosition(Math.round(x), Math.round(y)).setDepth(depth).setVisible(true);
    const k = 0.5 + 0.5 * Math.sin((timeMs / 1600) * Math.PI * 2);
    g.setAlpha(settings.get('reducedMotion') ? 0.8 : 0.45 + 0.55 * k);
  }
}
