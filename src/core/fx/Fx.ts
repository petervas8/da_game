/**
 * Game feel effects (ARCHITECTURE 4.8, ART_BIBLE 8). One `Fx` per scene (`this.fx` in MatchScene).
 * Every effect honours settings: screenShake (scale), flashes (off = no flash), reducedMotion
 * (no shake, half the particles, no squash). Emitters, float texts and rings are pooled.
 */
import * as Phaser from 'phaser';
import { GAME_H, GAME_W } from '@/core/contracts';
import { settings } from '@/core/settings';
import { fontKey } from '@/core/ui/fonts';
import { ensureTexture, asciiMask } from '@/core/ui/pixelTex';
import { PRESETS, type BurstPreset, type FxFrame } from './presets';

export interface BurstOptions {
  /** Single colour instead of the preset's colours. */
  tint?: number;
  count?: number;
  /** Direction in degrees (0 = right, 90 = down). The preset's spread is used around it. */
  angle?: number;
}

const FX_TEX = 'aa_fx';
const DEPTH_FX = 60;
const DEPTH_TEXT = 66;
const MAX_SHAKE_PX = 6;
const MAX_SHAKE_MS = 250;

const FRAMES: Record<FxFrame, { x: number; y: number; rows: string[] }> = {
  sq1: { x: 0, y: 0, rows: ['#'] },
  sq2: { x: 2, y: 0, rows: ['##', '##'] },
  sq3: { x: 5, y: 0, rows: ['###', '###', '###'] },
  sq4: { x: 9, y: 0, rows: ['####', '####', '####', '####'] },
  plus: { x: 14, y: 0, rows: ['.#.', '###', '.#.'] },
  plus5: { x: 18, y: 0, rows: ['..#..', '..#..', '#####', '..#..', '..#..'] },
  streak: { x: 24, y: 0, rows: ['####'] },
  puff: { x: 0, y: 6, rows: ['.###.', '#####', '#####', '#####', '.###.'] },
  puff7: { x: 6, y: 6, rows: ['..###..', '.#####.', '#######', '#######', '#######', '.#####.', '..###..'] },
  confetti: { x: 14, y: 6, rows: ['##', '##', '##'] },
  confettiH: { x: 17, y: 6, rows: ['###', '###'] },
  star: { x: 21, y: 6, rows: ['..#..', '.#.#.', '#.#.#', '.#.#.', '..#..'] },
};

function ensureFxTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(FX_TEX)) return;
  ensureTexture(scene, FX_TEX, 32, 14, (p) => {
    for (const f of Object.values(FRAMES)) p.mask(asciiMask(f.rows), 0xffffff, undefined, f.x, f.y);
  });
  const tex = scene.textures.get(FX_TEX);
  for (const [name, f] of Object.entries(FRAMES)) tex.add(name, 0, f.x, f.y, f.rows[0].length, f.rows.length);
}

interface FloatItem {
  t: Phaser.GameObjects.BitmapText;
  age: number;
  x: number;
  y: number;
}

interface RingItem {
  g: Phaser.GameObjects.Graphics;
  age: number;
  ms: number;
  x: number;
  y: number;
  radius: number;
  color: number;
  filled: boolean;
  lastR: number;
}

const FLOAT_MS = 650;

/** Fill a pixel ring (or disc when inner <= 0) as horizontal spans: hard edges in any renderer. */
function drawRing(g: Phaser.GameObjects.Graphics, cx: number, cy: number, r: number, thickness: number): void {
  const inner = r - thickness;
  for (let dy = -r; dy <= r; dy++) {
    const yy = dy + 0.5;
    const ow = Math.round(Math.sqrt(Math.max(0, r * r - yy * yy)));
    if (ow <= 0) continue;
    const iw = inner > 0 && Math.abs(yy) < inner ? Math.round(Math.sqrt(inner * inner - yy * yy)) : 0;
    if (iw <= 0) g.fillRect(cx - ow, cy + dy, ow * 2, 1);
    else {
      g.fillRect(cx - ow, cy + dy, ow - iw, 1);
      g.fillRect(cx + iw, cy + dy, ow - iw, 1);
    }
  }
}

export class Fx {
  private readonly emitters = new Map<string, Phaser.GameObjects.Particles.ParticleEmitter>();
  private readonly floats: FloatItem[] = [];
  private readonly freeFloats: Phaser.GameObjects.BitmapText[] = [];
  private readonly rings: RingItem[] = [];
  private readonly freeRings: Phaser.GameObjects.Graphics[] = [];
  private flashRect: Phaser.GameObjects.Rectangle | null = null;
  private flashLeft = 0;
  private destroyed = false;

  constructor(private readonly scene: Phaser.Scene) {
    ensureFxTexture(scene);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
  }

  // ---- camera --------------------------------------------------------------

  /** Screen shake, max 6 px and 250 ms, scaled by the setting; none with reduced motion. */
  shake(px: number, ms = 150): void {
    const scale = settings.get('screenShake');
    if (settings.get('reducedMotion') || scale <= 0) return;
    const amount = Math.min(MAX_SHAKE_PX, px) * scale;
    if (amount < 0.5) return;
    const cam = this.scene.cameras.main;
    // Phaser scales the intensity by the camera size and twice by its zoom; dividing by zoom^2 keeps
    // the shake `amount` logical pixels in HD (zoom 1 in Pixel mode: unchanged).
    const z2 = cam.zoom * cam.zoom;
    cam.shake(Math.min(MAX_SHAKE_MS, ms), new Phaser.Math.Vector2(amount / (GAME_W * z2), amount / (GAME_H * z2)), true);
  }

  /** Full-screen flash: 60% alpha, at most ~2 ticks. Removed entirely by "Reduce flashing". */
  flash(color = 0xffffff, ms = 33): void {
    if (!settings.get('flashes')) return;
    if (!this.flashRect) {
      this.flashRect = this.scene.add.rectangle(0, 0, GAME_W, GAME_H, color).setOrigin(0, 0).setScrollFactor(0).setDepth(95);
    }
    this.flashRect.setFillStyle(color, 0.6).setVisible(true);
    this.flashLeft = Math.min(50, Math.max(16, ms));
  }

  // ---- particles -----------------------------------------------------------

  burst(x: number, y: number, preset: BurstPreset, opts: BurstOptions = {}): void {
    const def = PRESETS[preset];
    if (!def) return;
    let count = opts.count ?? def.count;
    if (settings.get('reducedMotion')) count = Math.ceil(count / 2);
    const e = this.emitter(preset, opts.tint);
    if (opts.angle !== undefined) {
      const s = def.spread ?? 45;
      e.setEmitterAngle({ min: opts.angle - s, max: opts.angle + s });
    } else {
      e.setEmitterAngle(def.angle ? { min: def.angle[0], max: def.angle[1] } : { min: 0, max: 360 });
    }
    e.explode(count, Math.round(x), Math.round(y));
    if (preset === 'explosion') this.ring(x, y, 0xffffff, 10, 66, true);
    if (def.with) this.burst(x, y, def.with.preset, { count: def.with.count });
  }

  private emitter(preset: BurstPreset, tint?: number): Phaser.GameObjects.Particles.ParticleEmitter {
    const key = tint === undefined ? preset : `${preset}|${tint}`;
    let e = this.emitters.get(key);
    if (e) return e;
    const def = PRESETS[preset];
    const ramp = def.ramp;
    // Stepped palette ramp instead of Phaser's colour lerp, so particles never leave the palette.
    const tintOp = tint !== undefined
      ? tint
      : ramp
        ? {
          onEmit: () => ramp[0],
          onUpdate: (_p: Phaser.GameObjects.Particles.Particle, _k: string, t: number) =>
            ramp[Math.min(ramp.length - 1, Math.floor(t * ramp.length))],
        }
        : def.tints ?? 0xffffff;
    e = this.scene.add.particles(0, 0, FX_TEX, {
      emitting: false,
      frame: def.frames,
      speed: { min: def.speed[0], max: def.speed[1] },
      angle: def.angle ? { min: def.angle[0], max: def.angle[1] } : { min: 0, max: 360 },
      lifespan: { min: def.lifespan[0], max: def.lifespan[1] },
      gravityY: def.gravityY ?? 0,
      alpha: def.fade ? { start: 1, end: 0 } : 1,
      tint: tintOp as Phaser.Types.GameObjects.Particles.EmitterOpOnUpdateType,
    });
    e.setDepth(DEPTH_FX);
    this.emitters.set(key, e);
    return e;
  }

  // ---- text, squash, rings -------------------------------------------------

  /** "+100" pop: rises 18 px and fades. */
  floatText(x: number, y: number, value: string, color = 0xffffff): void {
    const t = this.freeFloats.pop()
      ?? this.scene.add.bitmapText(0, 0, fontKey('title', true), '').setOrigin(0.5, 1).setDepth(DEPTH_TEXT);
    t.setText(value).setVisible(true).setAlpha(1);
    t.clearTint();
    if (color !== 0xffffff) t.setTint(color);
    t.setPosition(Math.round(x), Math.round(y));
    this.floats.push({ t, age: 0, x: Math.round(x), y: Math.round(y) });
  }

  /** Squash and stretch, then ease back to the object's current scale. Skipped with reduced motion. */
  squash(obj: Phaser.GameObjects.Components.Transform & Phaser.GameObjects.GameObject, sx: number, sy: number, ms = 140): void {
    if (settings.get('reducedMotion')) return;
    const baseX = obj.scaleX;
    const baseY = obj.scaleY;
    this.scene.tweens.killTweensOf(obj);
    obj.setScale(baseX * sx, baseY * sy);
    this.scene.tweens.add({ targets: obj, scaleX: baseX, scaleY: baseY, duration: ms, ease: 'Back.easeOut' });
  }

  /** Expanding ring (shockwaves, pickups). Drawn in whole-pixel spans. */
  ring(x: number, y: number, color: number, radius: number, ms = 300, filled = false): void {
    const g = this.freeRings.pop() ?? this.scene.add.graphics().setDepth(DEPTH_FX);
    g.setVisible(true).setAlpha(1).clear();
    this.rings.push({ g, age: 0, ms, x: Math.round(x), y: Math.round(y), radius, color, filled, lastR: -1 });
  }

  // ---- frame -----------------------------------------------------------------

  private update(_time: number, delta: number): void {
    if (this.flashRect && this.flashLeft > 0) {
      this.flashLeft -= delta;
      if (this.flashLeft <= 0) this.flashRect.setVisible(false);
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.age += delta;
      const k = Math.min(1, f.age / FLOAT_MS);
      const rise = Math.round(18 * (1 - (1 - k) * (1 - k)));
      f.t.y = f.y - rise;
      f.t.setAlpha(k > 0.7 ? (1 - k) / 0.3 : 1);
      if (k >= 1) {
        f.t.setVisible(false);
        this.freeFloats.push(f.t);
        this.floats.splice(i, 1);
      }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += delta;
      const k = Math.min(1, r.age / r.ms);
      const rad = r.filled ? r.radius : Math.max(2, Math.round(r.radius * (1 - (1 - k) * (1 - k))));
      if (rad !== r.lastR) {
        r.lastR = rad;
        r.g.clear();
        r.g.fillStyle(r.color, 1);
        drawRing(r.g, r.x, r.y, rad, r.filled ? rad + 1 : 2);
      }
      r.g.setAlpha(r.filled ? 1 : k > 0.6 ? (1 - k) / 0.4 : 1);
      if (k >= 1) {
        r.g.setVisible(false).clear();
        this.freeRings.push(r.g);
        this.rings.splice(i, 1);
      }
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this);
    this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    // Game objects belong to the scene and are destroyed with it; drop our references.
    this.emitters.clear();
    this.floats.length = 0;
    this.freeFloats.length = 0;
    this.rings.length = 0;
    this.freeRings.length = 0;
    this.flashRect = null;
  }
}
