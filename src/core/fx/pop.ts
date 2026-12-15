/**
 * "Pop" (UPDATE_2 section 3): make heroes, threats and pickups stand out from the backdrop.
 *
 * Two cheap tools, used by all six games:
 *  - `quietBackdrop`: one flat rectangle between the backdrop and the play layer. Mixing toward a dark,
 *    grey-violet tone dims AND desaturates in a single quad (no shader, no render texture).
 *  - `popActor`: a crisp rim (outline) and/or a flat ground shadow that follow a sprite. The rim is an
 *    outline-only copy of the sprite's texture, baked once per texture on the CPU (same frame names, each
 *    frame padded by the rim width), then drawn as one extra quad behind the sprite. No per-sprite
 *    filters, so it stays cheap on phones and keeps pixels crisp.
 *
 * Followers are synced once per frame in the scene's POST_UPDATE (after the game's draw code moved the
 * sprites). Accessibility: nothing here moves or flashes; "High-contrast tags" makes rims 1 px thicker
 * and backdrops a little quieter.
 */
import * as Phaser from 'phaser';
import { settings } from '@/core/settings';
import { PAL } from '@/core/ui/palette';
import { ellipseMask, ensureTexture } from '@/core/ui/pixelTex';
import { rimMask } from './popMask';

export { rimMask } from './popMask';

/** Default rim: warm off-white reads on dark and mid backdrops, and sits outside the sprite's ink line. */
export const POP_RIM_LIGHT = 0xffffff;
/** Default backdrop tint: dark, low-saturation violet (between ink and panel). */
export const POP_QUIET_TINT = 0x221c2e;

export interface QuietBackdropOptions {
  /** Depth of the veil: above the backdrop, below the play layer. */
  depth: number;
  /** 0..1 strength of the dim/desaturate mix. Typical 0.15-0.35. */
  amount: number;
  /** Mix colour. Default POP_QUIET_TINT. */
  tint?: number;
  /** Area to cover (default the whole camera view). */
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  /** Add into this container instead of the scene (index 0 = behind everything in it). */
  container?: Phaser.GameObjects.Container;
  containerIndex?: number;
}

/** Dim and desaturate everything drawn below `depth`. Returns the veil (one rectangle). */
export function quietBackdrop(scene: Phaser.Scene, opts: QuietBackdropOptions): Phaser.GameObjects.Rectangle {
  const cam = scene.cameras.main;
  const boost = settings.get('highContrastTags') ? 1.3 : 1;
  const alpha = Math.min(0.6, Math.max(0, opts.amount * boost));
  const r = scene.add.rectangle(
    opts.x ?? 0, opts.y ?? 0, opts.w ?? cam.width / cam.zoom, opts.h ?? cam.height / cam.zoom, opts.tint ?? POP_QUIET_TINT, alpha,
  ).setOrigin(0).setDepth(opts.depth);
  if (opts.container) {
    scene.children.remove(r);
    opts.container.addAt(r, opts.containerIndex ?? 0);
  }
  return r;
}

// ---------------------------------------------------------------------------------------------------
// Rim textures
// ---------------------------------------------------------------------------------------------------

/**
 * Bake (once) an outline-only texture for `srcKey`: every frame of the source gets a cell padded by
 * `thickness` px on each side, holding only the rim pixels (transparent pixels next to the sprite).
 * Frame names match the source, so a follower can copy `frame.name`. Returns the new texture key.
 */
export function bakeRimTexture(scene: Phaser.Scene, srcKey: string, color: number, thickness = 1): string {
  const key = `${srcKey}__rim_${color.toString(16)}_${thickness}`;
  const textures = scene.textures;
  if (textures.exists(key)) return key;
  if (!textures.exists(srcKey)) return key;
  const tex = textures.get(srcKey);
  // no argument: the image behind the base frame (source 0). The argument is a FRAME name.
  const img = tex.getSourceImage() as HTMLImageElement | HTMLCanvasElement;
  const W = img.width;
  const H = img.height;
  if (!W || !H || typeof document === 'undefined') return key;
  const read = document.createElement('canvas');
  read.width = W;
  read.height = H;
  const rctx = read.getContext('2d', { willReadFrequently: true });
  if (!rctx) return key;
  rctx.drawImage(img as CanvasImageSource, 0, 0);
  const src = rctx.getImageData(0, 0, W, H).data;

  // Frames on source 0. '__BASE' is only kept for single-image textures.
  const frames = tex.frames as Record<string, Phaser.Textures.Frame>;
  const all = Object.keys(frames).filter((n) => frames[n].sourceIndex === 0);
  const names = all.length > 1 ? all.filter((n) => n !== '__BASE') : all;
  const t = thickness;
  // Shelf-pack padded cells.
  const MAXW = 2048;
  const cells: { name: string; sx: number; sy: number; w: number; h: number; ox: number; oy: number }[] = [];
  let cx = 0;
  let cy = 0;
  let rowH = 0;
  let outW = 0;
  for (const name of names) {
    const f = frames[name];
    const w = f.cutWidth + t * 2;
    const h = f.cutHeight + t * 2;
    if (cx + w > MAXW && cx > 0) {
      cx = 0;
      cy += rowH;
      rowH = 0;
    }
    cells.push({ name, sx: f.cutX, sy: f.cutY, w: f.cutWidth, h: f.cutHeight, ox: cx, oy: cy });
    cx += w;
    rowH = Math.max(rowH, h);
    outW = Math.max(outW, cx);
  }
  const outH = cy + rowH;
  if (outW === 0 || outH === 0) return key;
  const out = textures.createCanvas(key, outW, outH);
  if (!out) return key;
  const ctx = out.getContext();
  const data = ctx.createImageData(outW, outH);
  const px = data.data;
  const cr = (color >> 16) & 0xff;
  const cg = (color >> 8) & 0xff;
  const cb = color & 0xff;
  for (const c of cells) {
    const mask = rimMask(src, W, c.sx, c.sy, c.w, c.h, t);
    const mw = c.w + t * 2;
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i]) continue;
      const o = ((c.oy + Math.floor(i / mw)) * outW + c.ox + (i % mw)) * 4;
      px[o] = cr;
      px[o + 1] = cg;
      px[o + 2] = cb;
      px[o + 3] = 255;
    }
  }
  ctx.putImageData(data, 0, 0);
  out.refresh();
  if (!(names.length === 1 && names[0] === '__BASE')) {
    for (const c of cells) out.add(c.name, 0, c.ox, c.oy, c.w + t * 2, c.h + t * 2);
  }
  return key;
}

/**
 * Rims baked offline (HD hero atlases): source texture key -> white rim texture with the same frame
 * names and cells (no padding). Baking a rim at runtime on textures that big would take too long.
 */
const prebakedRims = new Map<string, string>();

export function setPrebakedRim(srcKey: string, rimKey: string): void {
  prebakedRims.set(srcKey, rimKey);
}

function shadowKey(scene: Phaser.Scene, w: number, h: number, alpha: number): string {
  const a = Math.round(alpha * 100);
  return ensureTexture(scene, `aa_pop_shadow_${w}x${h}_${a}`, w, h, (p) => {
    p.mask(ellipseMask(w, h), PAL.ink, undefined, 0, 0, alpha);
  });
}

// ---------------------------------------------------------------------------------------------------
// Followers
// ---------------------------------------------------------------------------------------------------

type PopTarget = Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;

export interface PopRimOptions {
  /** Rim colour. Default POP_RIM_LIGHT. */
  color?: number;
  /** Rim opacity (times the target's alpha). Default 1. */
  alpha?: number;
  /** Rim width in px. Default 1 (2 with High-contrast tags). */
  thickness?: number;
  /** Only rim these frames (pooled images that also show glows, sparkles ...). Default: all. */
  frames?: (frameName: string) => boolean;
}

export interface PopShadowOptions {
  /** Ellipse size in px. */
  w: number;
  h: number;
  /** Offset from the target position (its origin) to the shadow centre. */
  dx?: number;
  dy?: number;
  /** Ink opacity (ART_BIBLE 4: 35%). */
  alpha?: number;
  /** Fixed ground y (for jumping or flying things). Wins over dy. */
  groundY?: () => number;
  /** Depth of the shadow (default just below the target). */
  depth?: number;
}

export interface PopActorOptions {
  rim?: PopRimOptions | false;
  shadow?: PopShadowOptions | false;
}

interface Follower {
  target: PopTarget;
  rim: Phaser.GameObjects.Image | null;
  rimColor: number;
  rimAlpha: number;
  rimThick: number;
  rimFilter: ((frameName: string) => boolean) | null;
  /** Rim cell padding in texture px: the rim thickness for runtime bakes, 0 for prebaked rims. */
  rimPad: number;
  srcKey: string;
  frameName: string | null;
  /** Last crop applied to the rim, as a string key (cheap change check). */
  cropKey: string;
  shadow: Phaser.GameObjects.Image | null;
  shadowOpts: PopShadowOptions | null;
  inContainer: boolean;
}

export interface PopStats {
  /** Followed targets. */
  actors: number;
  /** Extra quads drawn per frame at most (rims + shadows). */
  quads: number;
  /** Sync cost of the last frame, and a smoothed average, in ms. */
  lastMs: number;
  avgMs: number;
  /** Rim textures baked so far (app-wide) and the total bake time in ms. */
  baked: number;
  bakeMs: number;
  /** Per texture: source key and bake time in ms (cost report). */
  bakes: { key: string; ms: number }[];
}

let bakedCount = 0;
let bakeMsTotal = 0;
const bakeLog: { key: string; ms: number }[] = [];

function noteBake(key: string, ms: number): void {
  bakedCount++;
  bakeMsTotal += ms;
  if (bakeLog.length < 64) bakeLog.push({ key, ms: Math.round(ms * 10) / 10 });
}
const layers = new WeakMap<Phaser.Scene, PopLayer>();

/** One per scene. Holds every follower and syncs them after the scene update. */
class PopLayer {
  private items: Follower[] = [];
  private lastMs = 0;
  private avgMs = 0;

  constructor(private readonly scene: Phaser.Scene) {
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.sync, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    // test hook: e2e and the cost report read `scene.sys.popStats()`
    (scene.sys as unknown as { popStats?: () => PopStats }).popStats = () => this.stats();
  }

  add(target: PopTarget, opts: PopActorOptions): void {
    this.remove(target);
    const container = target.parentContainer;
    const highContrast = settings.get('highContrastTags');
    const f: Follower = {
      target, rim: null, rimColor: POP_RIM_LIGHT, rimAlpha: 1, rimThick: 1, rimFilter: null, rimPad: 0, srcKey: '', frameName: null, cropKey: '',
      shadow: null, shadowOpts: null, inContainer: !!container,
    };
    if (opts.shadow) {
      const s = opts.shadow;
      f.shadowOpts = s;
      f.shadow = this.scene.make.image({ x: 0, y: 0, key: shadowKey(this.scene, s.w, s.h, s.alpha ?? 0.35) }, false);
    }
    if (opts.rim !== false) {
      const r = opts.rim ?? {};
      f.rimColor = r.color ?? POP_RIM_LIGHT;
      f.rimAlpha = r.alpha ?? 1;
      f.rimThick = (r.thickness ?? 1) + (highContrast ? 1 : 0);
      f.rimFilter = r.frames ?? null;
      f.rim = this.scene.make.image({ x: 0, y: 0, key: '__DEFAULT' }, false);
    }
    // Same parent as the target so positions and draw order match; shadow under rim under target.
    if (container) {
      const at = container.getIndex(target);
      if (f.rim) container.addAt(f.rim, at);
      if (f.shadow) container.addAt(f.shadow, at);
    } else {
      if (f.shadow) this.scene.add.existing(f.shadow);
      if (f.rim) this.scene.add.existing(f.rim);
    }
    this.items.push(f);
    this.syncOne(f);
  }

  remove(target: PopTarget): void {
    const i = this.items.findIndex((f) => f.target === target);
    if (i < 0) return;
    this.dropAt(i);
  }

  stats(): PopStats {
    let quads = 0;
    for (const f of this.items) quads += (f.rim ? 1 : 0) + (f.shadow ? 1 : 0);
    return {
      actors: this.items.length, quads, lastMs: this.lastMs, avgMs: this.avgMs,
      baked: bakedCount, bakeMs: bakeMsTotal, bakes: bakeLog.slice(),
    };
  }

  private dropAt(i: number): void {
    const f = this.items[i];
    f.rim?.destroy();
    f.shadow?.destroy();
    this.items[i] = this.items[this.items.length - 1];
    this.items.pop();
  }

  private sync(): void {
    const t0 = performance.now();
    for (let i = this.items.length - 1; i >= 0; i--) {
      const f = this.items[i];
      // destroyed targets lose their scene: drop their followers too
      if (!f.target.scene) this.dropAt(i);
      else this.syncOne(f);
    }
    this.lastMs = performance.now() - t0;
    this.avgMs = this.avgMs * 0.95 + this.lastMs * 0.05;
  }

  private syncOne(f: Follower): void {
    const t = f.target;
    const shown = t.visible && t.alpha > 0;
    if (f.rim) {
      const rim = f.rim;
      const key = t.texture.key;
      if (key !== f.srcKey) {
        f.srcKey = key;
        const pre = prebakedRims.get(key);
        if (pre && this.scene.textures.exists(pre)) {
          // A white offline rim; other colours are a multiply tint of it. Its width is fixed at one
          // logical pixel (High-contrast tags do not thicken it), and its cells are not padded.
          rim.setTexture(pre);
          if (f.rimColor === POP_RIM_LIGHT) rim.clearTint();
          else rim.setTint(f.rimColor);
          f.rimPad = 0;
        } else {
          const k0 = performance.now();
          const before = this.scene.textures.exists(`${key}__rim_${f.rimColor.toString(16)}_${f.rimThick}`);
          const rimKey = bakeRimTexture(this.scene, key, f.rimColor, f.rimThick);
          if (!before && this.scene.textures.exists(rimKey)) noteBake(key, performance.now() - k0);
          rim.setTexture(rimKey);
          rim.clearTint();
          f.rimPad = f.rimThick;
        }
        f.frameName = null;
      }
      const name = t.frame.name;
      let ok = true;
      if (name !== f.frameName) {
        const rimTex = rim.texture;
        ok = (rimTex.has(name) || name === '__BASE') && (!f.rimFilter || f.rimFilter(name));
        if (ok) rim.setFrame(name);
        f.frameName = ok ? name : null;
      }
      ok = ok && f.frameName !== null;
      rim.visible = shown && ok;
      if (rim.visible) {
        const th = f.rimPad;
        rim.setDisplayOrigin(t.displayOriginX + th, t.displayOriginY + th);
        rim.x = t.x;
        rim.y = t.y;
        rim.scaleX = t.scaleX;
        rim.scaleY = t.scaleY;
        rim.rotation = t.rotation;
        rim.flipX = t.flipX;
        rim.flipY = t.flipY;
        rim.alpha = t.alpha * f.rimAlpha;
        this.syncCrop(f, rim, th);
        if (!f.inContainer && rim.depth !== t.depth - 0.001) rim.setDepth(t.depth - 0.001);
      }
    }
    if (f.shadow && f.shadowOpts) {
      const s = f.shadowOpts;
      const sh = f.shadow;
      sh.visible = shown;
      if (shown) {
        sh.x = Math.round(t.x + (s.dx ?? 0));
        sh.y = Math.round(s.groundY ? s.groundY() : t.y + (s.dy ?? 0));
        sh.alpha = t.alpha;
        const d = s.depth ?? t.depth - 0.002;
        if (!f.inContainer && sh.depth !== d) sh.setDepth(d);
      }
    }
  }

  /**
   * Cropped targets (things rising out of a slot): crop the rim to match. Edges that are real sprite
   * edges keep their outline; edges cut by the crop get none, so no ghost outline of hidden pixels.
   */
  private syncCrop(f: Follower, rim: Phaser.GameObjects.Image, th: number): void {
    const t = f.target;
    if (!t.isCropped) {
      if (f.cropKey !== '') {
        rim.setCrop();
        f.cropKey = '';
      }
      return;
    }
    const c = (t as unknown as { _crop: { x: number; y: number; width: number; height: number } })._crop;
    const fw = t.frame.cutWidth;
    const fh = t.frame.cutHeight;
    const x0 = c.x <= 0 ? 0 : c.x + th;
    const y0 = c.y <= 0 ? 0 : c.y + th;
    const x1 = c.x + c.width >= fw ? fw + th * 2 : c.x + c.width + th;
    const y1 = c.y + c.height >= fh ? fh + th * 2 : c.y + c.height + th;
    const key = `${x0},${y0},${x1},${y1},${rim.flipX ? 1 : 0}${rim.flipY ? 1 : 0},${f.frameName}`;
    if (key === f.cropKey) return;
    f.cropKey = key;
    rim.setCrop(x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0));
  }

  destroy(): void {
    this.scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.sync, this);
    for (const f of this.items) {
      f.rim?.destroy();
      f.shadow?.destroy();
    }
    this.items = [];
    layers.delete(this.scene);
  }
}

function layerFor(scene: Phaser.Scene): PopLayer {
  let l = layers.get(scene);
  if (!l) {
    l = new PopLayer(scene);
    layers.set(scene, l);
  }
  return l;
}

/**
 * Give a sprite a rim and/or ground shadow that follow it (position, frame, flip, scale, alpha,
 * visibility, depth). Call once after creating the sprite; destroyed sprites are cleaned up by
 * themselves. Calling again on the same sprite replaces its options.
 */
export function popActor(scene: Phaser.Scene, target: PopTarget, opts: PopActorOptions = {}): void {
  layerFor(scene).add(target, opts);
}

/** Stop following a sprite (its rim and shadow are removed). */
export function unpopActor(scene: Phaser.Scene, target: PopTarget): void {
  layers.get(scene)?.remove(target);
}

/** Bake rims ahead of time (at scene create) so the first frame a sprite appears does not hitch. */
export function prebakeRims(scene: Phaser.Scene, keys: readonly string[], color = POP_RIM_LIGHT, thickness = 1): void {
  const th = thickness + (settings.get('highContrastTags') ? 1 : 0);
  for (const k of keys) {
    if (!scene.textures.exists(k) || scene.textures.exists(`${k}__rim_${color.toString(16)}_${th}`)) continue;
    const t0 = performance.now();
    bakeRimTexture(scene, k, color, th);
    noteBake(k, performance.now() - t0);
  }
}

/** Numbers for the cost report and tests. */
export function popStats(scene: Phaser.Scene): PopStats {
  return layers.get(scene)?.stats()
    ?? { actors: 0, quads: 0, lastMs: 0, avgMs: 0, baked: bakedCount, bakeMs: bakeMsTotal, bakes: bakeLog.slice() };
}
