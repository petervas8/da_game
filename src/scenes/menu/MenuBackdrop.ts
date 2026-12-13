/**
 * Shared menu backdrop: the "Blockbuster Bay Studios" back-lot at dusk (ART_BIBLE 6).
 * Layers: sky (static), far skyline (slow drift), sound stages + water tower (faster drift),
 * ground, lighting trusses, sweeping searchlights and a few blinking lights. Everything is dim
 * and low-contrast (decoration has no ink outline) so menu panels and heroes stay on top.
 *
 * When `public/assets/ui/backdrop_far.png` / `backdrop_mid.png` (960x540) ship, they replace the
 * code-drawn sky+skyline and stages+ground automatically. Reduced motion stops the drift and sweep.
 */
import * as Phaser from 'phaser';
import { GAME_H, GAME_W } from '@/core/contracts';
import { settings } from '@/core/settings';
import { MENU_TEX, hasTexture } from './assets';
import { hash01, paintTexture, type Painter } from './paint';

export interface BackdropOptions {
  /** Ink veil over the whole backdrop (0..1) for busy screens. Default 0. */
  dim?: number;
  /** Searchlights. Default true. */
  beams?: boolean;
}

const HORIZON = 322;
const FAR_H = 210; // skyline band, bottom at HORIZON
const MID_H = 250; // stages band, bottom at MID_BOTTOM
const MID_BOTTOM = 364;
const FAR_SPEED = 3; // px per second
const MID_SPEED = 7;

// Resurrect 64 colours used here (decoration: dim, cool, no ink outlines).
const C = {
  ink: 0x18141f,
  d1: 0x2e222f,
  d2: 0x3e3546,
  purpleDeep: 0x45293f,
  blueDeep: 0x323353,
  blue: 0x484a77,
  purple: 0x6b3e75,
  violet: 0x905ea9,
  rose: 0xa24b6f,
  pink: 0xcf657f,
  star: 0x8fd3ff,
  pale: 0xc7dcd0,
  amber: 0xfbb954,
  red: 0xe83b3b,
  grey: 0x625565,
};

/** Checkerboard rows between two bands (light dithering is allowed on backgrounds). */
function band(p: Painter, y0: number, y1: number, color: number, next: number | null): void {
  p.rect(0, y0, GAME_W, y1 - y0, color);
  if (next === null) return;
  for (let r = 0; r < 4; r++) {
    const y = y1 - 4 + r;
    for (let x = (r % 2) * 2; x < GAME_W; x += 4 - (r >= 2 ? 2 : 0)) p.rect(x, y, r >= 2 ? 1 : 2, 1, next);
  }
}

function paintSky(p: Painter): void {
  const bands: [number, number][] = [
    [0, C.blueDeep], [72, C.blue], [124, C.purple], [170, C.violet], [205, C.rose], [235, C.pink],
  ];
  for (let i = 0; i < bands.length; i++) {
    const y0 = bands[i][0];
    const y1 = i + 1 < bands.length ? bands[i + 1][0] : HORIZON + 8;
    band(p, y0, y1, bands[i][1], i + 1 < bands.length ? bands[i + 1][1] : null);
  }
  p.rect(0, HORIZON + 8, GAME_W, GAME_H - HORIZON - 8, C.d1);
  // stars: sparse, dim, only in the dark top bands
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(hash01(i * 3 + 1) * GAME_W);
    const y = Math.floor(hash01(i * 3 + 2) * 200);
    const big = hash01(i * 3 + 3) > 0.85;
    p.rect(x, y, 1, 1, i % 3 === 0 ? C.pale : C.star, big ? 0.7 : 0.4);
    if (big) {
      p.rect(x - 1, y, 3, 1, C.star, 0.25);
      p.rect(x, y - 1, 1, 3, C.star, 0.25);
    }
  }
}

function building(p: Painter, x: number, w: number, h: number, color: number, seed: number, windows: boolean): void {
  const y = FAR_H - h;
  p.rect(x, y, w, h, color);
  // roof detail: antenna or stepped top
  const r = hash01(seed);
  if (r < 0.3) p.rect(x + Math.floor(w / 2), y - 10, 1, 10, color);
  else if (r < 0.55) p.rect(x + 4, y - 6, w - 8, 6, color);
  if (!windows) return;
  for (let wy = y + 6; wy < FAR_H - 8; wy += 7) {
    for (let wx = x + 3; wx < x + w - 3; wx += 5) {
      const k = hash01(seed * 131 + wx * 7 + wy * 13);
      if (k > 0.86) p.rect(wx, wy, 2, 2, k > 0.95 ? C.amber : C.violet, k > 0.95 ? 0.55 : 0.6);
    }
  }
}

function palm(p: Painter, x: number, h: number, color: number): void {
  const base = FAR_H;
  for (let i = 0; i < h; i++) p.rect(x + Math.round(Math.sin(i / 14) * 3), base - i, 3, 1, color);
  const tx = x + Math.round(Math.sin(h / 14) * 3) + 1;
  const ty = base - h;
  // fronds: short stepped strokes
  const fr: [number, number][] = [[-1, 0], [1, 0], [-1, 1], [1, 1], [0, -1]];
  for (const [dx, dy] of fr) {
    for (let s = 0; s < 14; s++) {
      const fx = tx + dx * s;
      const fy = ty + dy * Math.floor(s / 2) + (dy === 0 ? Math.floor((s * s) / 40) : 0);
      p.rect(fx - 1, fy, 3, 2, color);
    }
  }
}

function paintFar(p: Painter): void {
  // two passes: back row (lighter, toward the sky) then front row
  let x = -20;
  let i = 0;
  while (x < GAME_W) {
    const w = 18 + Math.floor(hash01(i + 400) * 30);
    const h = 60 + Math.floor(hash01(i + 500) * 90);
    building(p, x, w, h, C.purple, i + 900, false);
    x += w + Math.floor(hash01(i + 600) * 6);
    i++;
  }
  x = 0;
  i = 0;
  while (x < GAME_W) {
    const w = 22 + Math.floor(hash01(i + 10) * 36);
    const h = 30 + Math.floor(hash01(i + 20) * 70);
    // keep the tile seamless: never run past the right edge
    const ww = Math.min(w, GAME_W - x);
    building(p, x, ww, h, C.blue, i + 30, true);
    x += ww + 2 + Math.floor(hash01(i + 40) * 14);
    i++;
  }
  palm(p, 140, 70, C.blueDeep);
  palm(p, 172, 56, C.blueDeep);
  palm(p, 600, 64, C.blueDeep);
  palm(p, 880, 74, C.blueDeep);
}

// 5x7 digits for the sound-stage numbers.
const DIGITS: Record<string, string[]> = {
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
};

function stage(p: Painter, x: number, w: number, h: number, num: string): void {
  const top = MID_H - h;
  const archH = Math.round(w * 0.22);
  // arched roof (quonset hut), light on the top-left edge
  p.ellipse(x, top, w, archH * 2, C.blueDeep);
  p.rect(x, top + archH, w, h - archH, C.blueDeep);
  for (let i = 0; i < Math.floor(w / 2); i++) {
    const dx = i - w / 2;
    const yy = archH - Math.round(archH * Math.sqrt(Math.max(0, 1 - (dx * dx) / ((w / 2) * (w / 2)))));
    p.rect(x + i, top + yy, 1, 2, C.blue);
  }
  // roof ribs
  for (let rx = x + 12; rx < x + w - 8; rx += 18) p.rect(rx, top + archH, 1, Math.round(h * 0.35), C.d2, 0.6);
  // number board
  const bw = 34;
  const bx = x + 16;
  const by = top + archH + 14;
  p.rect(bx, by, bw, 42, C.d2);
  p.ascii(DIGITS[num] ?? DIGITS['1'], { '#': C.grey }, bx + 7, by + 7, 4);
  // big sliding door with hazard-free stripes (decoration: low contrast)
  const dw = Math.round(w * 0.42);
  const dx0 = x + Math.round(w * 0.45);
  const dh = Math.round(h * 0.55);
  p.rect(dx0, MID_H - dh, dw, dh, C.d1);
  for (let sy = MID_H - dh + 4; sy < MID_H; sy += 8) p.rect(dx0 + 2, sy, dw - 4, 1, C.d2);
  p.rect(dx0 - 2, MID_H - dh - 3, dw + 4, 3, C.blue);
}

function waterTower(p: Painter, x: number): void {
  const top = 40;
  // legs
  for (const lx of [x + 6, x + 22, x + 38, x + 54]) p.rect(lx, top + 46, 3, MID_H - top - 46, C.blueDeep);
  for (let yy = top + 60; yy < MID_H - 10; yy += 36) {
    p.span(yy, yy + 2, (y) => x + 6 + (y - yy) * 0, () => x + 57, C.blueDeep);
    // cross bracing
    for (let s = 0; s < 32; s++) p.rect(x + 8 + s * 1.5, yy + s, 2, 1, C.blueDeep);
  }
  // tank
  p.rect(x, top + 10, 60, 38, C.blueDeep);
  p.ellipse(x, top + 40, 60, 14, C.blueDeep);
  p.ellipse(x - 2, top, 64, 20, C.blue);
  p.rect(x, top + 10, 2, 36, C.blue);
  // star emblem
  const sx = x + 30;
  const sy = top + 28;
  p.rect(sx - 1, sy - 7, 3, 14, C.grey);
  p.rect(sx - 7, sy - 2, 15, 3, C.grey);
  p.rect(sx - 4, sy - 4, 9, 9, C.grey);
  p.rect(sx, top - 10, 1, 10, C.blue);
}

function paintMid(p: Painter): void {
  stage(p, 20, 230, 150, '3');
  waterTower(p, 300);
  stage(p, 400, 250, 130, '4');
  stage(p, 690, 210, 160, '7');
  // low fences and crates between stages
  for (let fx = 0; fx < GAME_W; fx += 6) p.rect(fx, MID_H - 14, 2, 14, C.blueDeep);
  p.rect(0, MID_H - 14, GAME_W, 2, C.blueDeep);
  p.rect(0, MID_H - 8, GAME_W, 2, C.blueDeep);
}

function paintGround(p: Painter): void {
  const top = MID_BOTTOM;
  p.rect(0, top, GAME_W, GAME_H - top, C.d1);
  p.rect(0, top, GAME_W, 1, C.d2);
  // perspective lines toward a vanishing point above the screen centre
  const vx = GAME_W / 2;
  for (let k = -10; k <= 10; k++) {
    const bx = vx + k * 120;
    p.span(top + 1, GAME_H, (y) => vx + (bx - vx) * ((y - top) / (GAME_H - top)) - 1, (y) => vx + (bx - vx) * ((y - top) / (GAME_H - top)) + 1, C.d2, 0.7);
  }
  for (const yy of [top + 10, top + 26, top + 50]) p.rect(0, yy, GAME_W, 1, C.d2, 0.6);
}

function paintTruss(p: Painter, x: number, flip: boolean): void {
  const w = 30;
  const col = C.ink;
  p.rect(x, 0, 3, GAME_H, col);
  p.rect(x + w - 3, 0, 3, GAME_H, col);
  for (let y = 40; y < GAME_H; y += 30) {
    p.rect(x, y, w, 2, col);
    for (let s = 0; s < 28; s++) p.rect(x + (flip ? w - 2 - s : s), y + s, 2, 1, col);
  }
  // overhead beam with two lamp heads facing the stage
  const bx0 = flip ? x - 150 : x;
  p.rect(bx0, 18, 180, 3, col);
  p.rect(bx0, 30, 180, 3, col);
  for (let s = 0; s < 180; s += 12) p.rect(bx0 + s, 18, 2, 15, col);
  for (const lx of flip ? [x - 120, x - 60] : [x + 60, x + 120]) {
    p.rect(lx, 34, 4, 6, col);
    p.rect(lx - 8, 40, 20, 14, C.d2);
    p.rect(lx - 8, 40, 20, 2, C.grey);
    p.rect(lx - 6, 54, 16, 3, C.pale, 0.5);
  }
}

function paintFrame(p: Painter): void {
  paintTruss(p, 4, false);
  paintTruss(p, GAME_W - 34, true);
}

interface Blinker {
  rect: Phaser.GameObjects.Rectangle;
  layer: 'fixed' | 'mid';
  x: number;
  y: number;
  period: number;
  phase: number;
}

interface Beam {
  baseX: number;
  angle: number; // degrees from vertical
  sway: number;
  speed: number;
  phase: number;
  width: number;
}

export class MenuBackdrop {
  private readonly objects: Phaser.GameObjects.GameObject[] = [];
  private farA: Phaser.GameObjects.Image | null = null;
  private farB: Phaser.GameObjects.Image | null = null;
  private midA: Phaser.GameObjects.Image | null = null;
  private midB: Phaser.GameObjects.Image | null = null;
  private beamGfx: Phaser.GameObjects.Graphics | null = null;
  private readonly blinkers: Blinker[] = [];
  private readonly beams: Beam[] = [];
  private lastBeamDraw = -1e9;
  private farOff = -1;
  private midOff = -1;

  constructor(private readonly scene: Phaser.Scene, opts: BackdropOptions = {}) {
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.objects.push(o);
      return o;
    };
    const fileFar = hasTexture(scene, MENU_TEX.backdropFar);
    const fileMid = hasTexture(scene, MENU_TEX.backdropMid);
    if (fileFar) {
      add(scene.add.image(0, 0, MENU_TEX.backdropFar).setOrigin(0, 0).setDepth(0));
    } else {
      add(scene.add.image(0, 0, paintTexture(scene, 'mb_sky', GAME_W, GAME_H, paintSky)).setOrigin(0, 0).setDepth(0));
      if (opts.beams ?? true) {
        this.beamGfx = add(scene.add.graphics().setDepth(1));
        this.beams.push(
          { baseX: 250, angle: -14, sway: 10, speed: 0.09, phase: 0, width: 26 },
          { baseX: 520, angle: 8, sway: 12, speed: 0.07, phase: 2.1, width: 30 },
          { baseX: 760, angle: 18, sway: 9, speed: 0.11, phase: 4.2, width: 24 },
        );
      }
      const far = paintTexture(scene, 'mb_far', GAME_W, FAR_H, paintFar);
      this.farA = add(scene.add.image(0, HORIZON - FAR_H, far).setOrigin(0, 0).setDepth(2));
      this.farB = add(scene.add.image(GAME_W, HORIZON - FAR_H, far).setOrigin(0, 0).setDepth(2));
    }
    if (fileMid) {
      add(scene.add.image(0, 0, MENU_TEX.backdropMid).setOrigin(0, 0).setDepth(3));
    } else {
      const mid = paintTexture(scene, 'mb_mid', GAME_W, MID_H, paintMid);
      this.midA = add(scene.add.image(0, MID_BOTTOM - MID_H, mid).setOrigin(0, 0).setDepth(3));
      this.midB = add(scene.add.image(GAME_W, MID_BOTTOM - MID_H, mid).setOrigin(0, 0).setDepth(3));
      add(scene.add.image(0, 0, paintTexture(scene, 'mb_ground', GAME_W, GAME_H, paintGround)).setOrigin(0, 0).setDepth(4));
      // water tower beacon travels with the stages
      this.addBlinker(330, MID_BOTTOM - MID_H + 28, 'mid', 2400, 0);
    }
    if (!fileFar && !fileMid) {
      add(scene.add.image(0, 0, paintTexture(scene, 'mb_frame', GAME_W, GAME_H, paintFrame)).setOrigin(0, 0).setDepth(5));
      this.addBlinker(17, 8, 'fixed', 2000, 0);
      this.addBlinker(GAME_W - 21, 8, 'fixed', 2000, 1000);
    }
    const dim = opts.dim ?? 0;
    if (dim > 0) add(scene.add.rectangle(0, 0, GAME_W, GAME_H, C.ink, dim).setOrigin(0, 0).setDepth(6));
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    this.update(scene.game.loop.time);
  }

  private addBlinker(x: number, y: number, layer: 'fixed' | 'mid', period: number, phase: number): void {
    const rect = this.scene.add.rectangle(x, y, 3, 3, C.red).setOrigin(0, 0).setDepth(layer === 'mid' ? 3 : 5);
    this.objects.push(rect);
    this.blinkers.push({ rect, layer, x, y, period, phase });
  }

  private update(time: number): void {
    const still = settings.get('reducedMotion');
    const t = still ? 0 : time / 1000;
    const far = Math.floor(t * FAR_SPEED) % GAME_W;
    const mid = Math.floor(t * MID_SPEED) % GAME_W;
    if (this.farA && far !== this.farOff) {
      this.farOff = far;
      this.farA.x = -far;
      this.farB!.x = GAME_W - far;
    }
    if (this.midA && mid !== this.midOff) {
      this.midOff = mid;
      this.midA.x = -mid;
      this.midB!.x = GAME_W - mid;
    }
    for (const b of this.blinkers) {
      // slow on/off, well under 3 Hz
      const on = still || !settings.get('flashes') || Math.floor((time + b.phase) / (b.period / 2)) % 2 === 0;
      b.rect.setAlpha(on ? 0.9 : 0.15);
      if (b.layer === 'mid') b.rect.x = ((b.x - mid) % GAME_W + GAME_W) % GAME_W;
    }
    if (this.beamGfx && (time - this.lastBeamDraw > 100 || this.lastBeamDraw < 0)) {
      if (still && this.lastBeamDraw > 0) return;
      this.lastBeamDraw = time;
      this.drawBeams(t);
    }
  }

  private drawBeams(t: number): void {
    const g = this.beamGfx!;
    g.clear();
    for (const b of this.beams) {
      const a = ((b.angle + Math.sin(t * b.speed * Math.PI * 2 + b.phase) * b.sway) * Math.PI) / 180;
      const tan = Math.tan(a);
      const baseY = HORIZON - 30;
      for (let y = 0; y < baseY; y += 2) {
        const d = baseY - y;
        const cx = b.baseX + tan * d;
        const half = 3 + (b.width * d) / baseY;
        g.fillStyle(C.pale, 0.05 + 0.03 * (d / baseY));
        g.fillRect(Math.round(cx - half), y, Math.round(half * 2), 2);
      }
    }
  }

  destroy(): void {
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this);
    for (const o of this.objects) o.destroy();
    this.objects.length = 0;
    this.blinkers.length = 0;
  }
}
