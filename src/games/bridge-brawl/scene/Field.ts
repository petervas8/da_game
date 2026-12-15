/**
 * The play field (y 80..540): arena plate, rails and goal pits, the brick wall, bumpers, both riot
 * shields and every ball with its trail. Reads `BridgeState`, never writes it. Movement is
 * interpolated between sim ticks (`capture` before a step, `draw(alpha)` every frame).
 */
import * as Phaser from 'phaser';
import type { PlayerSlot } from '@/core/contracts';
import { popActor, quietBackdrop, type Fx } from '@/core/fx';
import { settings } from '@/core/settings';
import { familyFor, glyphSpec, makeGlyph } from '@/core/ui/glyphs';
import type { Ball, BridgeState, Brick, Paddle } from '../sim/types';
import { cellBox, cellCenter } from '../sim/sim';
import { TUNING } from '../data/tuning';
import type { ArenaId } from '../data/types';
import { arenaPlates } from '../assets';
import { BRICK_DEBRIS } from './art';
import { LOOKS, fieldPlate, type LifeLight } from './backdrop';
import type { Frames } from './frames';

const D_PLATE = 0;
const D_ZONE = 10;
const D_BRICK = 20;
const D_FLASH = 21;
const D_BUMPER = 22;
const D_PADDLE = 26;
const D_TRAIL = 28;
const D_BALL = 30;
const D_HINT = 32;
const TRAIL_N = 6;
const FLASH_MS = 90;

const G = TUNING.grid;
const FIELD_TOP = TUNING.field.top;

interface BallView {
  id: number;
  owner: number;
  img: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Image;
  trail: Phaser.GameObjects.Image[];
  hist: { x: number; y: number }[];
  px: number;
  py: number;
  seen: boolean;
}

interface PaddleView {
  c: Phaser.GameObjects.Container;
  parts: Phaser.GameObjects.Image[];
  h: number;
  py: number;
  glow: Phaser.GameObjects.Graphics;
  flash: number;
}

interface Flash {
  img: Phaser.GameObjects.Image;
  t: number;
  peak: number;
}

export function brickFrame(b: Brick, tntLit = false): string {
  switch (b.type) {
    case 'color':
      return `brick_color_${'abc'[b.variant % 3]}_0`;
    case 'big':
      return b.hp >= 2 ? 'brick_big_0' : 'brick_big_1';
    case 'tnt':
      return tntLit ? 'brick_tnt_1' : 'brick_tnt_0';
    default:
      return `brick_${b.type}_0`;
  }
}

export function brickTint(b: Brick | { type: Brick['type']; variant: number }): number {
  return b.type === 'color' ? BRICK_DEBRIS[`color${b.variant % 3}`] : BRICK_DEBRIS[b.type] ?? 0xffffff;
}

export class FieldView {
  private readonly plate: Phaser.GameObjects.Image;
  private readonly mid: Phaser.GameObjects.Image;
  private readonly floor: Phaser.GameObjects.Image;
  private readonly deco: Phaser.GameObjects.Graphics;
  private readonly life: Phaser.GameObjects.Graphics;
  private lights: LifeLight[] = [];
  private lifeMask = -1;
  private bricks: (Phaser.GameObjects.Image | null)[] = [];
  /** Colour variant per cell, kept so debris of a broken colour brick gets its colour. */
  private variants: number[] = [];
  private readonly freeBricks: Phaser.GameObjects.Image[] = [];
  private readonly flashes: Flash[] = [];
  private readonly freeFlashes: Phaser.GameObjects.Image[] = [];
  private bumpers: Phaser.GameObjects.Image[] = [];
  private bumperFlash: number[] = [];
  private drones: Phaser.GameObjects.Image[] = [];
  private droneFlash: number[] = [];
  private readonly paddles: PaddleView[];
  private readonly balls = new Map<number, BallView>();
  private readonly freeBalls: BallView[] = [];
  private readonly arrows: Phaser.GameObjects.Image[];
  private readonly glyphs: (Phaser.GameObjects.Container | null)[];
  private readonly goalCols: Phaser.GameObjects.TileSprite[];
  private goalT = [0, 0];
  private readonly sparkle: Phaser.GameObjects.Image;
  private sparkleAt = -1;
  private sparkleT = 0;
  private clock = 0;
  private readonly colorKey: string[];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly frames: Frames,
    private readonly fx: Fx,
    slots: readonly PlayerSlot[],
  ) {
    this.colorKey = slots.map((s) => `p${s.index + 1}`);
    this.plate = scene.add.image(0, FIELD_TOP, '__DEFAULT').setOrigin(0, 0).setDepth(D_PLATE);
    this.mid = scene.add.image(0, 0, '__DEFAULT').setOrigin(0, 0).setDepth(D_PLATE);
    this.floor = scene.add.image(0, FIELD_TOP, '__DEFAULT').setOrigin(0, 0).setDepth(D_PLATE);
    // UPDATE_2 pop: the plate recedes under the bricks; life lights (D_PLATE + 1) stay bright
    quietBackdrop(scene, { depth: D_PLATE + 0.5, amount: 0.26, y: FIELD_TOP, h: 540 - FIELD_TOP });
    this.deco = scene.add.graphics().setDepth(D_ZONE);
    this.life = scene.add.graphics().setDepth(D_PLATE + 1);
    this.paddles = slots.map((_, side) => this.makePaddle(side));
    this.arrows = slots.map((_, side) => frames.image(scene, 0, 0, 'launch_arrow_0').setDepth(D_HINT).setFlipX(side === 1).setVisible(false));
    this.glyphs = slots.map((slot) => {
      if (slot.isBot || !slot.deviceId) return null;
      return makeGlyph(scene, 0, 0, glyphSpec(familyFor(slot.deviceId), 'a')).setDepth(D_HINT).setVisible(false);
    });
    const stripe = frames.get('fx_goal_stripe');
    this.goalCols = [0, 1].map((side) =>
      scene.add.tileSprite(side === 0 ? 0 : 948, FIELD_TOP, 12, 460, stripe.key, stripe.frame).setOrigin(0, 0).setDepth(D_ZONE + 1).setVisible(false));
    this.sparkle = frames.image(scene, 0, 0, 'brick_plank_sparkle_0').setDepth(D_FLASH + 0.5).setVisible(false);
  }

  // ---- level build ------------------------------------------------------------------------------

  build(state: BridgeState): void {
    const a = state.arena;
    this.buildPlate(a);
    for (const b of this.bricks) if (b) this.freeBrick(b);
    this.bricks = new Array(state.cols * state.rows).fill(null);
    this.variants = new Array(state.cols * state.rows).fill(0);
    state.bricks.forEach((b, i) => {
      if (b) this.bricks[i] = this.placeBrick(i % state.cols, Math.floor(i / state.cols), b);
    });
    for (const b of this.bumpers) b.destroy();
    this.bumpers = state.bumpers.map((bp) => this.frames.image(this.scene, bp.x, bp.y, 'bumper_0').setDepth(D_BUMPER));
    this.bumperFlash = state.bumpers.map(() => 0);
    for (const d of this.drones) d.destroy();
    // The drone is the one enemy: it gets the same crisp rim as the balls (UPDATE_2 pop).
    this.drones = state.drones.map((d) => this.popped(this.frames.image(this.scene, d.x, d.y, 'drone_0').setDepth(D_BUMPER + 1)));
    this.droneFlash = state.drones.map(() => 0);
    this.drawDeco(state);
    for (const v of this.balls.values()) this.releaseBall(v);
    this.balls.clear();
    this.sparkleAt = -1;
    this.paddles.forEach((v, i) => { v.py = state.players[i].paddle.y; });
  }

  private buildPlate(a: ArenaId): void {
    const p = arenaPlates(a);
    const tex = this.scene.textures;
    const far = tex.exists(p.far.key) ? p.far : tex.exists(p.env.key) ? p.env : null;
    this.plate.setTexture(far?.key ?? fieldPlate(this.scene, a)).setY(far ? 0 : FIELD_TOP);
    this.mid.setVisible(tex.exists(p.mid.key));
    if (this.mid.visible) this.mid.setTexture(p.mid.key);
    this.floor.setVisible(tex.exists(p.floor.key));
    if (this.floor.visible) this.floor.setTexture(p.floor.key);
    this.lights = far || this.mid.visible || this.floor.visible ? [] : LOOKS[a].life;
    this.life.clear();
    this.lifeMask = -1;
  }

  /** Rails, goal pits, the quiet zone behind the bricks and bumper rails. */
  private drawDeco(state: BridgeState): void {
    const look = LOOKS[state.arena];
    const g = this.deco;
    g.clear();
    // quiet zone behind the brick grid: a flat dark panel with a 1 px edge, so empty cells read
    const zl = G.x0 - 4;
    const zt = G.y0 - 4;
    const zw = G.cols * G.cellW + 8;
    const zh = G.rows * G.cellH + 8;
    g.fillStyle(look.zone, 0.82).fillRect(zl, zt, zw, zh);
    g.fillStyle(look.zoneEdge, 1);
    g.fillRect(zl, zt, zw, 1).fillRect(zl, zt + zh - 1, zw, 1).fillRect(zl, zt, 1, zh).fillRect(zl + zw - 1, zt, 1, zh);
    // goal pits behind the shields: darkest strip, danger look reserved for the goal flash
    for (const x of [0, 948]) {
      g.fillStyle(look.pit, 0.9).fillRect(x, FIELD_TOP, 12, 460);
    }
    g.fillStyle(look.rail, 1).fillRect(11, FIELD_TOP, 1, 460).fillRect(948, FIELD_TOP, 1, 460);
    // shield rails (where the shields slide), with posts every 46 px
    for (const x of [TUNING.paddle.leftX, TUNING.paddle.rightX]) {
      g.fillStyle(0x18141f, 1).fillRect(x - 2, FIELD_TOP, 4, 460);
      g.fillStyle(look.rail, 1).fillRect(x - 1, FIELD_TOP, 2, 460);
      g.fillStyle(look.railLight, 1).fillRect(x - 1, FIELD_TOP, 1, 460);
      for (let y = FIELD_TOP + 23; y < 540; y += 46) {
        g.fillStyle(0x18141f, 1).fillRect(x - 4, y - 1, 8, 4);
        g.fillStyle(look.rail, 1).fillRect(x - 3, y, 6, 2);
      }
    }
    // bumper rails (decoration: no outline, dark)
    for (const b of state.bumpers) {
      g.fillStyle(0x18141f, 1).fillRect(b.x - 2, b.baseY - b.amp - 12, 4, b.amp * 2 + 24);
      g.fillStyle(0x3e3546, 1).fillRect(b.x - 1, b.baseY - b.amp - 12, 2, b.amp * 2 + 24);
      for (const y of [b.baseY - b.amp - 14, b.baseY + b.amp + 10]) {
        g.fillStyle(0x18141f, 1).fillRect(b.x - 4, y, 8, 4);
        g.fillStyle(0x625565, 1).fillRect(b.x - 3, y + 1, 6, 2);
      }
    }
    // bottom wall line
    g.fillStyle(0x18141f, 1).fillRect(0, 537, 960, 1);
    g.fillStyle(look.rail, 1).fillRect(0, 538, 960, 2);
  }

  // ---- bricks ----------------------------------------------------------------------------------

  private placeBrick(col: number, row: number, b: Brick): Phaser.GameObjects.Image {
    const box = cellBox(col, row);
    this.variants[row * G.cols + col] = b.variant;
    const r = this.frames.get(brickFrame(b));
    const img = this.freeBricks.pop() ?? this.scene.add.image(0, 0, r.key, r.frame).setOrigin(0, 0).setDepth(D_BRICK);
    img.setTexture(r.key, r.frame).setPosition(box.l, box.t).setVisible(true).setScale(1).setAlpha(1);
    return img;
  }

  private freeBrick(img: Phaser.GameObjects.Image): void {
    this.scene.tweens.killTweensOf(img);
    img.setVisible(false);
    this.freeBricks.push(img);
  }

  brickHit(state: BridgeState, col: number, row: number): void {
    const i = row * state.cols + col;
    const b = state.bricks[i];
    const img = this.bricks[i];
    if (b && img) this.frames.apply(img, brickFrame(b));
    this.flashCell(col, row, b?.type === 'stone' ? 0.75 : 0.9);
  }

  brickBroken(state: BridgeState, col: number, row: number, type: Brick['type'], viaTnt: boolean): void {
    const i = row * state.cols + col;
    const variant = this.variants[i] ?? 0;
    const img = this.bricks[i];
    if (img) {
      this.freeBrick(img);
      this.bricks[i] = null;
    }
    if (this.sparkleAt === i) this.sparkleAt = -1;
    const c = cellCenter(col, row);
    this.fx.burst(c.x, c.y, 'debris', { tint: brickTint({ type, variant }), count: viaTnt ? 4 : 7 });
    if (!viaTnt) this.fx.burst(c.x, c.y, 'hit', { count: 5 });
    this.flashCell(col, row, 1);
  }

  /** Planks appeared (respawn): poof, then the plank. */
  planksSpawned(state: BridgeState, cells: readonly { col: number; row: number }[]): void {
    for (const { col, row } of cells) {
      const i = row * state.cols + col;
      const b = state.bricks[i];
      if (!b) continue;
      if (this.bricks[i]) this.freeBrick(this.bricks[i]!);
      const img = this.placeBrick(col, row, b);
      this.bricks[i] = img;
      const c = cellCenter(col, row);
      this.fx.burst(c.x, c.y, 'smoke', { count: 4 });
      this.fx.burst(c.x, c.y, 'sparkle', { count: 4 });
      if (!settings.get('reducedMotion')) {
        img.setAlpha(0);
        this.scene.tweens.add({ targets: img, alpha: 1, duration: 200 });
      }
    }
  }

  private flashCell(col: number, row: number, peak: number): void {
    if (!settings.get('flashes')) return;
    const box = cellBox(col, row);
    const r = this.frames.get('brick_flash_0');
    const img = this.freeFlashes.pop() ?? this.scene.add.image(0, 0, r.key, r.frame).setOrigin(0, 0).setDepth(D_FLASH);
    img.setPosition(box.l, box.t).setVisible(true).setAlpha(peak);
    this.flashes.push({ img, t: 0, peak });
  }

  tntExplode(col: number, row: number): void {
    const c = cellCenter(col, row);
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (col + dc < 0 || col + dc >= G.cols || row + dr < 0 || row + dr >= G.rows) continue;
      this.flashCell(col + dc, row + dr, 0.85);
    }
    this.fx.burst(c.x, c.y, settings.get('flashes') ? 'explosion' : 'smoke');
    this.fx.ring(c.x, c.y, 0xfbff86, 30, 260);
  }

  // ---- shields ---------------------------------------------------------------------------------

  private makePaddle(side: number): PaddleView {
    const c = this.scene.add.container(side === 0 ? TUNING.paddle.leftX : TUNING.paddle.rightX, 310).setDepth(D_PADDLE);
    const glow = this.scene.add.graphics().setDepth(D_PADDLE - 1);
    const v: PaddleView = { c, parts: [], h: 0, py: 310, glow, flash: 0 };
    this.sizePaddle(side, v, TUNING.paddle.h);
    return v;
  }

  private sizePaddle(side: number, v: PaddleView, h: number): void {
    if (v.h === h) return;
    v.h = h;
    for (const p of v.parts) p.destroy();
    v.parts = [];
    const key = this.colorKey[side];
    const mids = Math.max(1, Math.round((h - 24) / 12));
    const top = -Math.round(h / 2);
    const mk = (name: string, y: number) => {
      const r = this.frames.get(name);
      const img = this.scene.make.image({ x: -6, y, key: r.key, frame: r.frame }, false).setOrigin(0, 0);
      if (side === 1) img.setFlipX(true);
      v.parts.push(img);
      v.c.add(img);
    };
    mk(`shield_${key}_cap_top`, top);
    for (let i = 0; i < mids; i++) mk(`shield_${key}_mid`, top + 12 + i * 12);
    mk(`shield_${key}_cap_bottom`, top + 12 + mids * 12);
  }

  paddleHit(side: number): void {
    const v = this.paddles[side];
    if (settings.get('flashes')) {
      v.flash = 34;
      for (const p of v.parts) p.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    }
    v.c.setScale(1);
    this.fx.squash(v.c, 1.6, 0.92, 160);
  }

  dash(paddle: Paddle, dir: number): void {
    this.fx.burst(paddle.x, paddle.y - dir * (paddle.h / 2), 'dust', { count: 3, angle: dir > 0 ? 270 : 90 });
    if (settings.get('reducedMotion')) return;
    for (let i = 0; i < 3; i++) {
      const img = this.frames.image(this.scene, paddle.x, Math.round(paddle.y - dir * (paddle.h / 2 + 8 + i * 14)), `fx_dash_${i}`).setDepth(D_PADDLE - 2);
      this.scene.tweens.add({ targets: img, alpha: 0, duration: 160 + i * 40, onComplete: () => img.destroy() });
    }
  }

  // ---- balls -----------------------------------------------------------------------------------

  private ballView(b: Ball): BallView {
    let v = this.balls.get(b.id);
    if (v && v.owner === b.owner) return v;
    if (v) this.releaseBall(v);
    v = this.freeBalls.pop() ?? {
      id: b.id,
      owner: b.owner,
      img: this.popped(this.scene.add.image(0, 0, '__DEFAULT').setDepth(D_BALL)),
      ring: this.scene.add.image(0, 0, '__DEFAULT').setDepth(D_BALL + 1),
      trail: Array.from({ length: TRAIL_N }, () => this.scene.add.image(0, 0, '__DEFAULT').setDepth(D_TRAIL)),
      hist: [],
      px: b.x,
      py: b.y,
      seen: true,
    };
    v.id = b.id;
    v.owner = b.owner;
    v.hist.length = 0;
    v.px = b.x;
    v.py = b.y;
    const trailName = `trail_${this.colorKey[b.owner]}`;
    for (const t of v.trail) {
      this.frames.apply(t, trailName);
      t.setVisible(false);
    }
    this.frames.apply(v.ring, 'ball_twin_ring_0');
    this.balls.set(b.id, v);
    return v;
  }

  /** Balls are what both players watch: give them a rim (UPDATE_2 pop). */
  private popped(img: Phaser.GameObjects.Image): Phaser.GameObjects.Image {
    popActor(this.scene, img);
    return img;
  }

  private releaseBall(v: BallView): void {
    v.img.setVisible(false);
    v.ring.setVisible(false);
    for (const t of v.trail) t.setVisible(false);
    this.balls.delete(v.id);
    this.freeBalls.push(v);
  }

  /** Before a sim step: remember where everything was (interpolation start). */
  capture(state: BridgeState): void {
    for (const b of state.balls) {
      const v = this.ballView(b);
      v.px = b.x;
      v.py = b.y;
    }
    state.players.forEach((p, i) => (this.paddles[i].py = p.paddle.y));
  }

  /** After a sim step: extend trails (one sample per tick). */
  afterStep(state: BridgeState): void {
    for (const v of this.balls.values()) v.seen = false;
    for (const b of state.balls) {
      const v = this.ballView(b);
      v.seen = true;
      if (b.mode === 'live') {
        const sample = v.hist.length === TRAIL_N ? v.hist.pop()! : { x: 0, y: 0 };
        sample.x = v.px;
        sample.y = v.py;
        v.hist.unshift(sample);
      } else v.hist.length = 0;
    }
    for (const v of this.balls.values()) if (!v.seen) this.releaseBall(v);
  }

  ballReturn(id: number): void {
    const v = this.balls.get(id);
    if (v) v.hist.length = 0;
  }

  droneHit(i: number): void {
    if (settings.get('flashes')) this.droneFlash[i] = 120;
    const d = this.drones[i];
    if (d) this.fx.squash(d.setScale(1), 1.25, 1.25, 140);
  }

  /**
   * A sliding band moved one cell: slide the brick images with it (a wrap-around jumps). The
   * brick and variant arrays are rotated exactly like `state.bricks`, so cell indexes stay in step.
   */
  shiftRow(row: number, c0: number, c1: number, dir: 1 | -1): void {
    const base = row * G.cols;
    const n = c1 - c0 + 1;
    const imgs: (Phaser.GameObjects.Image | null)[] = [];
    const vars: number[] = [];
    for (let c = c0; c <= c1; c++) {
      imgs.push(this.bricks[base + c]);
      vars.push(this.variants[base + c]);
    }
    const still = settings.get('reducedMotion');
    for (let i = 0; i < n; i++) {
      const to = (i + dir + n) % n;
      const img = imgs[i];
      this.bricks[base + c0 + to] = img;
      this.variants[base + c0 + to] = vars[i];
      if (!img) continue;
      const x = cellBox(c0 + to, row).l;
      this.scene.tweens.killTweensOf(img);
      const wrapped = Math.abs(to - i) > 1;
      if (still || wrapped) img.setX(x);
      else this.scene.tweens.add({ targets: img, x, duration: 110 });
    }
    if (this.sparkleAt >= base && this.sparkleAt < base + G.cols) this.sparkleAt = -1;
  }

  bumperHit(i: number): void {
    if (settings.get('flashes')) this.bumperFlash[i] = 90;
    const b = this.bumpers[i];
    if (b) this.fx.squash(b.setScale(1), 1.3, 1.3, 140);
  }

  goalFlash(side: number): void {
    if (settings.get('flashes')) this.goalT[side] = 360;
  }

  // ---- frame -----------------------------------------------------------------------------------

  draw(state: BridgeState, alpha: number, dtMs: number): void {
    this.clock += dtMs;
    const reduced = settings.get('reducedMotion');
    const pulse = !reduced && settings.get('flashes');
    // shields
    state.players.forEach((p, side) => {
      const v = this.paddles[side];
      this.sizePaddle(side, v, p.paddle.h);
      const y = Math.round(v.py + (p.paddle.y - v.py) * alpha);
      v.c.setPosition(p.paddle.x, y);
      if (v.flash > 0) {
        v.flash -= dtMs;
        if (v.flash <= 0) for (const part of v.parts) part.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      }
      v.glow.clear();
      if (p.paddle.wideTimer > 0) {
        const on = !pulse || p.paddle.wideTimer > 120 || Math.floor(this.clock / 250) % 2 === 0;
        if (on) {
          const h = p.paddle.h + 4;
          v.glow.fillStyle(0xfbff86, 0.9);
          v.glow.fillRect(p.paddle.x - 8, y - h / 2, 16, 1).fillRect(p.paddle.x - 8, y + h / 2 - 1, 16, 1);
          v.glow.fillRect(p.paddle.x - 8, y - h / 2, 1, h).fillRect(p.paddle.x + 7, y - h / 2, 1, h);
        }
      }
    });
    // balls
    const showHint = state.phase === 'playing';
    const arrowsUsed = [false, false];
    for (const b of state.balls) {
      const v = this.ballView(b);
      if (b.mode === 'gone') {
        v.img.setVisible(false);
        v.ring.setVisible(false);
        for (const t of v.trail) t.setVisible(false);
        continue;
      }
      const jump = Math.abs(b.x - v.px) > 40 || Math.abs(b.y - v.py) > 40;
      const x = Math.round(jump ? b.x : v.px + (b.x - v.px) * alpha);
      const y = Math.round(jump ? b.y : v.py + (b.y - v.py) * alpha);
      const ck = this.colorKey[b.owner];
      let frame = `ball_${ck}_0`;
      if (b.mode === 'stuck') frame = pulse && Math.floor(this.clock / 220) % 2 ? `ball_${ck}_2` : `ball_${ck}_0`;
      else if (b.speed > 450) frame = `ball_${ck}_1`;
      this.frames.apply(v.img, frame);
      v.img.setVisible(true).setPosition(x, y);
      if (b.twin) {
        this.frames.apply(v.ring, pulse && Math.floor(this.clock / 220) % 2 ? 'ball_twin_ring_1' : 'ball_twin_ring_0');
        v.ring.setVisible(true).setPosition(x, y);
      } else v.ring.setVisible(false);
      for (let i = 0; i < TRAIL_N; i++) {
        const t = v.trail[i];
        const h = v.hist[i];
        if (!h || b.mode !== 'live' || (reduced && i > 2)) {
          t.setVisible(false);
          continue;
        }
        t.setVisible(true).setPosition(Math.round(h.x), Math.round(h.y)).setAlpha(0.7 - i * 0.11);
      }
      // launch hint while stuck
      if (b.mode === 'stuck' && showHint && !b.twin && !arrowsUsed[b.owner]) {
        arrowsUsed[b.owner] = true;
        const dir = b.owner === 0 ? 1 : -1;
        const arrow = this.arrows[b.owner];
        this.frames.apply(arrow, pulse && Math.floor(this.clock / 250) % 2 ? 'launch_arrow_1' : 'launch_arrow_0');
        arrow.setVisible(true).setPosition(x + dir * (16 + (pulse ? Math.floor(this.clock / 250) % 2 : 0)), y);
        const gl = this.glyphs[b.owner];
        if (gl) gl.setVisible(true).setPosition(x + (dir > 0 ? 8 : -25), y - 30);
      }
    }
    for (let s = 0; s < 2; s++) {
      if (!arrowsUsed[s]) {
        this.arrows[s].setVisible(false);
        this.glyphs[s]?.setVisible(false);
      }
    }
    // bumpers
    state.bumpers.forEach((bp, i) => {
      const img = this.bumpers[i];
      if (!img) return;
      img.setPosition(Math.round(bp.x), Math.round(bp.y));
      if (this.bumperFlash[i] > 0) {
        this.bumperFlash[i] -= dtMs;
        this.frames.apply(img, 'bumper_hit');
      } else this.frames.apply(img, pulse && Math.floor(this.clock / 500) % 2 ? 'bumper_1' : 'bumper_0');
    });
    // drones: rotor swap, white flash on a hit
    state.drones.forEach((dr, i) => {
      const img = this.drones[i];
      if (!img) return;
      img.setPosition(Math.round(dr.x), Math.round(dr.y));
      if (this.droneFlash[i] > 0) {
        this.droneFlash[i] -= dtMs;
        this.frames.apply(img, 'drone_hit');
      } else this.frames.apply(img, pulse && Math.floor(this.clock / 90) % 2 ? 'drone_1' : 'drone_0');
    });
    // brick flashes
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.t += dtMs;
      const k = f.t / FLASH_MS;
      if (k >= 1) {
        f.img.setVisible(false);
        this.freeFlashes.push(f.img);
        this.flashes.splice(i, 1);
      } else f.img.setAlpha(f.peak * (1 - k));
    }
    const lit = pulse && Math.floor(this.clock / 210) % 2 === 0;
    for (let i = 0; i < state.bricks.length; i++) {
      const b = state.bricks[i];
      if (b?.type === 'tnt' && this.bricks[i]) this.frames.apply(this.bricks[i]!, brickFrame(b, lit));
    }
    if (pulse) this.drawSparkle(state, dtMs);
    else if (this.sparkle.visible) {
      this.sparkle.setVisible(false);
      const plank = this.bricks[this.sparkleAt];
      if (plank) this.frames.apply(plank, 'brick_plank_0');
    }
    // goal columns
    for (let s = 0; s < 2; s++) {
      const col = this.goalCols[s];
      if (this.goalT[s] > 0) {
        this.goalT[s] -= dtMs;
        col.setVisible(true).setAlpha(Math.min(1, this.goalT[s] / 300));
        col.tilePositionY = reduced ? 0 : Math.floor(this.clock / 40) % 20;
      } else col.setVisible(false);
    }
    if (pulse) this.drawLife();
  }

  /** One plank at a time gets a white sparkle and a glint frame, so players learn to aim at planks. */
  private drawSparkle(state: BridgeState, dtMs: number): void {
    this.sparkleT -= dtMs;
    if (this.sparkleT <= 0 || this.sparkleAt < 0) {
      if (this.sparkleAt >= 0 && this.bricks[this.sparkleAt] && state.bricks[this.sparkleAt]?.type === 'plank') {
        this.frames.apply(this.bricks[this.sparkleAt]!, 'brick_plank_0');
      }
      this.sparkleAt = -1;
      this.sparkleT = 520;
      const planks: number[] = [];
      state.bricks.forEach((b, i) => {
        if (b?.type === 'plank') planks.push(i);
      });
      if (planks.length) this.sparkleAt = planks[Math.floor((this.clock * 7.31) % planks.length)];
    }
    if (this.sparkleAt < 0) {
      this.sparkle.setVisible(false);
      return;
    }
    const img = this.bricks[this.sparkleAt];
    if (!img || state.bricks[this.sparkleAt]?.type !== 'plank') {
      this.sparkle.setVisible(false);
      this.sparkleAt = -1;
      return;
    }
    const k = 1 - this.sparkleT / 520;
    const f = Math.min(3, Math.floor(k * 4));
    this.frames.apply(img, k < 0.5 ? 'brick_plank_1' : 'brick_plank_0');
    this.frames.apply(this.sparkle, `brick_plank_sparkle_${f}`);
    this.sparkle.setVisible(true).setPosition(img.x + 18, img.y + 4);
  }

  /** Slow-life lights: toggled every few seconds, dimmer and slower than any gameplay animation. */
  private drawLife(): void {
    if (!this.lights.length) return;
    let mask = 0;
    this.lights.forEach((l, i) => {
      if (((this.clock + l.phase) % l.period) < l.period * 0.6) mask |= 1 << i;
    });
    if (mask === this.lifeMask) return;
    this.lifeMask = mask;
    this.life.clear();
    this.lights.forEach((l, i) => {
      if (!(mask & (1 << i))) return;
      this.life.fillStyle(l.color, 0.55).fillRect(l.x, l.y, l.w, l.h);
    });
  }
}
