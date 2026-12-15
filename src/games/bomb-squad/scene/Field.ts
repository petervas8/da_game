/**
 * The 15x11 board: floor layer (one canvas per round), walls and crates, flames, power-ups,
 * teleport pads and the sudden-death telegraph. Reads sim state only.
 * Depths (ARCHITECTURE 7): floor 10, pads/telegraph 12-13, blocks 15, power-up glow and blast light 16,
 * flames and power-ups 19, falling steel 59.
 */
import * as Phaser from 'phaser';
import { PLAYER_COLORS } from '@/core/contracts';
import { popActor } from '@/core/fx';
import { settings } from '@/core/settings';
import { cssColor } from '@/core/ui/palette';
import type { ArenaId } from '../data/arenas';
import { TUNING } from '../data/tuning';
import {
  F_CENTER, F_DOWN, F_LEFT, F_RIGHT, F_UP, G_BELT, G_ICE, G_LAVA, G_MUD, G_PAD, G_VENT, T_HARD, T_SOFT, T_STEEL,
  type BombState, type FlameTile, type PowerUpKind,
} from '../sim';
import { SPRITES, tilesKey } from '../assets';
import { hash01 } from './art/pix';

export const OX = 120;
export const OY = 6;
const TILE = 48;
const COLS = 15;
const ROWS = 11;
const N = COLS * ROWS;
const FLOOR_KEY = 'bs_floor_layer';
const FLAME_TICKS = TUNING.flameTicks;
const SD_TICKS = TUNING.suddenDeathInterval;
/** Spawn corner tiles TL, TR, BR, BL. */
const CORNERS = [[1, 1], [13, 1], [13, 9], [1, 9]];

export const tileX = (tx: number): number => OX + tx * TILE + TILE / 2;
export const tileY = (ty: number): number => OY + ty * TILE + TILE / 2;

interface PowerView {
  kind: PowerUpKind;
  icon: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  spark: Phaser.GameObjects.Image;
  born: number;
}

interface Flash {
  img: Phaser.GameObjects.Image;
  until: number;
}

export class Field {
  private floor: Phaser.GameObjects.Image;
  private readonly blocks: Phaser.GameObjects.Image[] = [];
  private readonly blockFrame: string[] = new Array(N).fill('');
  private readonly flames: Phaser.GameObjects.Image[] = [];
  private readonly flameFrame: string[] = new Array(N).fill('');
  private readonly powers = new Map<number, PowerView>();
  private readonly pads: Phaser.GameObjects.Image[] = [];
  private readonly flashes: Flash[] = [];
  private readonly freeFlashes: Phaser.GameObjects.Image[] = [];
  private readonly sdShadow: Phaser.GameObjects.Image;
  private readonly sdTarget: Phaser.GameObjects.Image;
  private readonly sdBlock: Phaser.GameObjects.Image;
  /** Orange glow over each lava crack: grows in the last LAVA_WARN ticks before it erupts. */
  private readonly lavaGlow = new Map<number, Phaser.GameObjects.Rectangle>();
  private arena: ArenaId = 'bunker';
  private pillarFrame = 'pillar';
  private drumFrame = '';

  constructor(private readonly scene: Phaser.Scene) {
    this.floor = scene.add.image(OX, OY, '__DEFAULT').setOrigin(0, 0).setDepth(10).setVisible(false);
    for (let i = 0; i < N; i++) {
      const tx = i % COLS;
      const ty = Math.floor(i / COLS);
      this.blocks.push(scene.add.image(tileX(tx), tileY(ty), SPRITES, 'steel_block').setDepth(15).setVisible(false));
      this.flames.push(scene.add.image(tileX(tx), tileY(ty), SPRITES, 'flame_center_0').setDepth(19).setVisible(false));
    }
    this.sdShadow = scene.add.image(0, 0, SPRITES, 'steel_shadow').setDepth(12).setVisible(false);
    this.sdTarget = scene.add.image(0, 0, SPRITES, 'steel_target_0').setDepth(13).setVisible(false);
    this.sdBlock = scene.add.image(0, 0, SPRITES, 'steel_block').setDepth(59).setVisible(false);
  }

  /** New round: repaint the floor layer for this arena and layout, reset all views. */
  build(s: BombState, corners: readonly number[], seats: readonly number[]): void {
    this.arena = s.arena;
    const key = tilesKey(s.arena);
    // Optional art: a missing frame falls back to the plain one (ART_STATUS.md lists which).
    const has = (frame: string): boolean => this.scene.textures.exists(key) && this.scene.textures.get(key).has(frame);
    const pick = (frame: string, fallback: string): string => (has(frame) ? frame : fallback);
    this.pillarFrame = pick('tyre_wall', 'pillar');
    if (s.arena !== 'thunderdump') this.pillarFrame = 'pillar';
    this.drumFrame = has('oil_drum') ? 'oil_drum' : '';
    const tex = this.scene.textures.exists(FLOOR_KEY)
      ? (this.scene.textures.get(FLOOR_KEY) as Phaser.Textures.CanvasTexture)
      : this.scene.textures.createCanvas(FLOOR_KEY, COLS * TILE, ROWS * TILE)!;
    tex.clear();
    const ctx = tex.getContext();
    ctx.imageSmoothingEnabled = false;
    const spawn = new Set(CORNERS.map(([x, y]) => y * COLS + x));
    for (let i = 0; i < N; i++) {
      const tx = i % COLS;
      const ty = Math.floor(i / COLS);
      const g = s.ground[i];
      const h = hash01(i, s.round, 5);
      let frame = h < 0.72 ? 'floor_a' : h < 0.9 ? 'floor_b' : 'floor_c';
      if (g === G_ICE) frame = h < 0.5 ? 'ice_a' : 'ice_b';
      else if (g === G_MUD) frame = h < 0.5 ? 'mud_a' : 'mud_b';
      else if (g === G_BELT) frame = pick(`conveyor_${s.flow[i] ?? 'right'}`, frame);
      else if (g === G_LAVA) frame = pick('lava_crack', frame);
      else if (g === G_VENT) frame = pick('vent', frame);
      else if (g === G_PAD) frame = pick('elevator', frame);
      else if (spawn.has(i)) frame = 'floor_spawn';
      tex.drawFrame(key, has(frame) ? frame : 'floor_a', tx * TILE, ty * TILE, false);
      if (g === G_VENT && s.flow[i]) this.ventArrow(ctx, tx * TILE, ty * TILE, s.flow[i]!);
      // soft contact shadow under a hard wall: walls stand up, floor lies down
      if (ty > 0 && s.tiles[i - COLS] === T_HARD && s.tiles[i] !== T_HARD) {
        ctx.fillStyle = cssColor(0x18141f, 0.28);
        ctx.fillRect(tx * TILE, ty * TILE, TILE, 5);
        ctx.fillStyle = cssColor(0x18141f, 0.12);
        ctx.fillRect(tx * TILE, ty * TILE + 5, TILE, 3);
      }
    }
    // spawn rings in the colour of the hero who starts there (tag + shape come with the hero)
    corners.forEach((c, simIdx) => {
      const [tx, ty] = CORNERS[c];
      ctx.fillStyle = cssColor(PLAYER_COLORS[seats[simIdx]], 0.75);
      const x = tx * TILE + 2;
      const y = ty * TILE + 2;
      ctx.fillRect(x, y, TILE - 4, 1);
      ctx.fillRect(x, y + TILE - 5, TILE - 4, 1);
      ctx.fillRect(x, y, 1, TILE - 4);
      ctx.fillRect(x + TILE - 5, y, 1, TILE - 4);
    });
    tex.refresh();
    this.floor.setTexture(FLOOR_KEY).setVisible(true);
    for (const r of this.lavaGlow.values()) r.destroy();
    this.lavaGlow.clear();
    for (let i = 0; i < N; i++) {
      if (s.lava[i] < 0) continue;
      this.lavaGlow.set(i, this.scene.add.rectangle(tileX(i % COLS), tileY(Math.floor(i / COLS)), TILE - 4, TILE - 4, 0xff9a2c, 1).setAlpha(0).setDepth(12));
    }

    this.blockFrame.fill('');
    this.flameFrame.fill('');
    for (const b of this.blocks) b.setVisible(false);
    for (const f of this.flames) f.setVisible(false);
    for (const v of this.powers.values()) this.dropPower(v);
    this.powers.clear();
    for (const p of this.pads) p.destroy();
    this.pads.length = 0;
    for (const i of s.pads) {
      const pad = this.scene.add.image(tileX(i % COLS), tileY(Math.floor(i / COLS)), key, 'pad_0').setDepth(12);
      // two lift shafts: the second pair is tinted so you can tell which stop leads where
      if (s.pads.indexOf(i) >= 2) pad.setTint(0xffa860);
      this.pads.push(pad);
    }
    this.sdShadow.setVisible(false);
    this.sdTarget.setVisible(false);
    this.sdBlock.setVisible(false);
  }

  sync(s: BombState, now: number): void {
    const key = tilesKey(this.arena);
    const still = settings.get('reducedMotion');
    for (let i = 0; i < N; i++) {
      // blocks
      const t = s.tiles[i];
      let frame = '';
      if (t === T_HARD) {
        const tx = i % COLS;
        const ty = Math.floor(i / COLS);
        frame = tx === 0 || ty === 0 || tx === COLS - 1 || ty === ROWS - 1 ? 'wall_border' : this.pillarFrame;
      } else if (t === T_SOFT && s.drum[i] && this.drumFrame) {
        // a lit drum glows hot until it goes off
        frame = s.burning[i] > 0 ? '*drum_hot' : '*drum';
      } else if (t === T_SOFT) {
        const b = s.burning[i];
        frame = b > 0 ? `crate_burn_${Math.min(3, Math.floor(((FLAME_TICKS - b) / FLAME_TICKS) * 4))}` : 'crate';
      } else if (t === T_STEEL) frame = '*steel';
      if (frame !== this.blockFrame[i]) {
        this.blockFrame[i] = frame;
        const img = this.blocks[i];
        if (!frame) img.setVisible(false);
        else if (frame === '*steel') img.clearTint().setTexture(SPRITES, 'steel_block').setVisible(true);
        else if (frame === '*drum' || frame === '*drum_hot') {
          img.setTexture(key, this.drumFrame).setVisible(true);
          if (frame === '*drum_hot') img.setTint(0xffb066); else img.clearTint();
        } else img.clearTint().setTexture(key, frame).setVisible(true);
      }
      // flames
      const fl = s.flame[i];
      const ff = fl > 0 ? this.flameFrameFor(s.flameShape[i], FLAME_TICKS - fl, still) : '';
      if (ff !== this.flameFrame[i]) {
        this.flameFrame[i] = ff;
        const img = this.flames[i];
        if (!ff) img.setVisible(false);
        else {
          const [name, rot] = ff.split('@');
          img.setFrame(name).setRotation((Number(rot) * Math.PI) / 2).setVisible(true);
        }
      }
      // power-ups
      const pu = s.powerups[i];
      const view = this.powers.get(i);
      if (pu && (!view || view.kind !== pu)) {
        if (view) this.dropPower(view);
        this.powers.set(i, this.makePower(i, pu, now));
      } else if (!pu && view) {
        this.dropPower(view);
        this.powers.delete(i);
      }
    }
    for (const [i, v] of this.powers) this.animatePower(i, v, now, still);
    const padFrame = `pad_${still ? 0 : Math.floor(now / 110) % 4}`;
    for (const p of this.pads) p.setFrame(padFrame);
    this.syncLava(s, now, still);
    this.syncSuddenDeath(s, now, still);
    for (let k = this.flashes.length - 1; k >= 0; k--) {
      if (now < this.flashes[k].until) continue;
      this.flashes[k].img.setVisible(false);
      this.freeFlashes.push(this.flashes[k].img);
      this.flashes.splice(k, 1);
    }
  }

  /** A bright chevron that says which way a vent shoves a bomb. Drawn into the floor canvas. */
  private ventArrow(ctx: CanvasRenderingContext2D, x: number, y: number, dir: 'up' | 'down' | 'left' | 'right'): void {
    const v = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
    const cx = x + TILE / 2;
    const cy = y + TILE / 2;
    for (const [grow, c] of [[1, 0x18141f], [0, 0xfbff86]] as const) {
      ctx.fillStyle = cssColor(c, 0.95);
      // a 3-step pixel arrow: tip ahead, two wings behind
      for (let k = 0; k < 4; k++) {
        const along = (3 - k) * 3 - 2;
        for (const side of [-1, 1]) {
          const px = cx + v[0] * along - v[1] * side * k * 3 - grow;
          const py = cy + v[1] * along + v[0] * side * k * 3 - grow;
          ctx.fillRect(Math.round(px), Math.round(py), 3 + grow * 2, 3 + grow * 2);
        }
      }
    }
  }

  /** "frame@quarterTurns". Tips point away from their only connection. */
  private flameFrameFor(shape: number, age: number, still: boolean): string {
    const k = age < 4 ? 0 : age < 15 ? 1 : age < 23 ? (still || Math.floor(age / 2) % 2 === 0 ? 1 : 2) : 3;
    const h = (shape & (F_LEFT | F_RIGHT)) !== 0;
    const v = (shape & (F_UP | F_DOWN)) !== 0;
    if (shape & F_CENTER || (h && v)) return `flame_center_${k}@0`;
    if ((shape & (F_LEFT | F_RIGHT)) === (F_LEFT | F_RIGHT)) return `flame_mid_h_${k}@0`;
    if ((shape & (F_UP | F_DOWN)) === (F_UP | F_DOWN)) return `flame_mid_h_${k}@1`;
    if (shape & F_LEFT) return `flame_tip_${k}@0`;
    if (shape & F_RIGHT) return `flame_tip_${k}@2`;
    if (shape & F_UP) return `flame_tip_${k}@1`;
    return `flame_tip_${k}@3`;
  }

  private makePower(i: number, kind: PowerUpKind, now: number): PowerView {
    const x = tileX(i % COLS);
    const y = tileY(Math.floor(i / COLS));
    const glow = this.scene.add.image(x, y, SPRITES, 'pu_glow_0').setDepth(16);
    const icon = this.scene.add.image(x, y, SPRITES, `pu_${kind}`).setDepth(19);
    popActor(this.scene, icon);
    const spark = this.scene.add.image(x + 12, y - 12, SPRITES, 'pu_sparkle_0').setDepth(19);
    return { kind, icon, glow, spark, born: now };
  }

  private animatePower(i: number, v: PowerView, now: number, still: boolean): void {
    const x = tileX(i % COLS);
    const y = tileY(Math.floor(i / COLS));
    const age = now - v.born;
    const bob = still ? 0 : Math.round(Math.sin((now + i * 137) / 260) * 2) - 1;
    v.icon.setPosition(x, y + bob);
    // pop in: a quick stretch, then rest
    if (!still && age < 180) v.icon.setScale(1 + 0.4 * (1 - age / 180), 1 - 0.25 * (1 - age / 180));
    else if (v.icon.scaleX !== 1) v.icon.setScale(1);
    v.glow.setFrame(still || Math.floor(now / 420) % 2 === 0 ? 'pu_glow_0' : 'pu_glow_1');
    const cyc = Math.floor((now + i * 211) / 90) % 14;
    v.spark.setVisible(cyc < 4);
    if (cyc < 4) {
      v.spark.setFrame(`pu_sparkle_${cyc}`);
      v.spark.setPosition(x + (i % 2 ? 13 : -12), y - 13 + bob);
    }
  }

  private dropPower(v: PowerView): void {
    v.icon.destroy();
    v.glow.destroy();
    v.spark.destroy();
  }

  /** The kind of icon that burned, for a flashing ghost. */
  burnGhost(x: number, y: number, kind: PowerUpKind): void {
    if (!settings.get('flashes')) return;
    const img = this.scene.add.image(tileX(x), tileY(y), SPRITES, `pu_${kind}`).setDepth(20);
    img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.scene.tweens.add({
      targets: img, alpha: 0, scaleX: 0.4, scaleY: 1.4, duration: 260, ease: 'Quad.easeIn',
      onComplete: () => img.destroy(),
    });
  }

  private syncSuddenDeath(s: BombState, now: number, still: boolean): void {
    const on = s.suddenDeath && s.sdNext >= 0 && s.phase === 'play';
    this.sdShadow.setVisible(on);
    this.sdTarget.setVisible(on);
    if (!on) {
      this.sdBlock.setVisible(false);
      return;
    }
    const x = tileX(s.sdNext % COLS);
    const y = tileY(Math.floor(s.sdNext / COLS));
    const k = 1 - Math.max(0, Math.min(1, s.sdTimer / SD_TICKS));
    this.sdShadow.setPosition(x, y).setAlpha(0.25 + 0.6 * k);
    this.sdTarget.setPosition(x, y).setFrame(`steel_target_${still || !settings.get('flashes') ? 0 : Math.floor(now / 200) % 2}`);
    // the block drops in over the last 10 ticks: you see it coming, then it lands
    const fall = s.sdTimer <= 10 && !still;
    this.sdBlock.setVisible(fall);
    if (fall) {
      const u = s.sdTimer / 10;
      this.sdBlock.setPosition(x, Math.round(y - 260 * u * u));
    }
  }

  /** The warning glow: fades up as the eruption nears. Reduced motion / no flashes: a steady glow, no pulse. */
  private syncLava(s: BombState, now: number, still: boolean): void {
    const calm = still || !settings.get('flashes');
    for (const [i, r] of this.lavaGlow) {
      const t = s.lava[i];
      const live = t >= 0 && t <= TUNING.lavaWarn && s.flame[i] === 0 && s.tiles[i] === 0;
      r.setVisible(live);
      if (!live) continue;
      const k = 1 - t / TUNING.lavaWarn;
      const pulse = calm ? 0 : 0.12 * Math.sin(now / (90 - 50 * k));
      r.setAlpha(Math.max(0.3, Math.min(0.9, 0.4 + 0.5 * k + pulse)));
    }
  }

  /** Light the ground behind the fire so the danger outline stays sharp even in a chain. */
  flashTiles(flames: readonly FlameTile[], now: number): void {
    if (!settings.get('flashes')) return;
    for (const f of flames) {
      const img = this.freeFlashes.pop() ?? this.scene.add.image(0, 0, SPRITES, 'fx_explode_flash').setDepth(16);
      img.setPosition(tileX(f.x), tileY(f.y)).setVisible(true).setAlpha(0.28);
      this.flashes.push({ img, until: now + 1000 / 30 });
    }
  }
}
