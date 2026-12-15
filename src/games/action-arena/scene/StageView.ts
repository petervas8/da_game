/**
 * The arena: backdrop layers with slow ambient life, platform pieces drawn from `stage.platforms`
 * (by kind, sprite key, motion and crumble state), swing chains, and the hazard with its telegraph.
 */
import * as Phaser from 'phaser';
import { GAME_W } from '@/core/contracts';
import { quietBackdrop, type Fx } from '@/core/fx';
import { settings } from '@/core/settings';
import { getArena } from '../data/arenas';
import type { ArenaDef, ArenaState, HazardDef, PlatformState } from '../sim/types';
import { C } from './art/colors';
import { THEMES, themeFor, type Theme, type ThemeId } from './art/stage';
import type { ArenaTextures } from './textures';

interface PlatView {
  img: Phaser.GameObjects.Image;
  variant: 'plain' | 'cracked' | 'moving';
  dx: number;
  dy: number;
  px: number;
  py: number;
}

const WARN_DEPTH = 15;

export class StageView {
  readonly theme: ThemeId;
  readonly arena: ArenaDef;
  private readonly t: Theme;
  private readonly plats = new Map<string, PlatView>();
  private readonly lamps: { r: Phaser.GameObjects.Rectangle; period: number }[] = [];
  private readonly haze: Phaser.GameObjects.Rectangle[] = [];
  private readonly chains: Phaser.GameObjects.Graphics;
  private readonly warn: Phaser.GameObjects.Graphics;
  private readonly warnIcon: Phaser.GameObjects.Image;
  private readonly hazard: Phaser.GameObjects.Image;
  private readonly hzRope: Phaser.GameObjects.Graphics;
  private readonly jetGfx: Phaser.GameObjects.Graphics;
  private hzPrev = { x: 0, y: 0 };
  private readonly moving = new Set<string>();
  private readonly swingPivots = new Map<string, { x: number; y: number }>();

  constructor(private readonly scene: Phaser.Scene, private readonly tex: ArenaTextures, private readonly fx: Fx, state: ArenaState) {
    this.arena = getArena(state.arenaId);
    this.theme = themeFor(this.arena.envKey || state.arenaId);
    this.t = THEMES[this.theme];
    scene.add.image(0, 0, tex.backdrop(this.arena.envKey, this.theme, 'far')).setOrigin(0, 0).setDepth(0);
    // drifting haze bands between far and mid (slow parallax; still with reduced motion)
    for (let k = 0; k < 2; k++) {
      this.haze.push(scene.add.rectangle(k * 700, 300 + k * 80, 520, 24, this.t.haze, 0.25).setOrigin(0, 0).setDepth(1));
    }
    scene.add.image(0, 0, tex.backdrop(this.arena.envKey, this.theme, 'mid')).setOrigin(0, 0).setDepth(5);
    for (const l of this.t.lamps) this.lamps.push({ r: scene.add.rectangle(l.x, l.y, l.s, l.s, l.c).setOrigin(0, 0).setDepth(6), period: l.period });
    // UPDATE_2 pop: sky and skyline recede; platforms (10+), fighters and items stay at full strength
    quietBackdrop(scene, { depth: 7, amount: 0.36 });
    for (const p of this.arena.platforms) {
      if (p.motion) this.moving.add(p.id);
      if (p.motion?.kind === 'swing') this.swingPivots.set(p.id, p.motion.pivot);
    }
    // steam vents: the pipe stub that the jet bursts from (art from the story props atlas when shipped)
    const jet = this.arena.hazard?.kind === 'jet' ? this.arena.hazard : null;
    if (jet) {
      const ref = tex.frame('arena_prop_steam_pipe');
      for (const v of jet.vents) {
        const stub = scene.add.image(Math.round(v.x), Math.round(v.y), ref?.key ?? '__WHITE', ref?.frame).setOrigin(0.5, 1).setDepth(11);
        if (!ref) stub.setDisplaySize(24, 8).setTint(C.g5);
      }
    }
    this.jetGfx = scene.add.graphics().setDepth(59);
    this.chains = scene.add.graphics().setDepth(9);
    this.hzRope = scene.add.graphics().setDepth(20);
    this.warn = scene.add.graphics().setDepth(WARN_DEPTH);
    this.warnIcon = scene.add.image(0, 0, '__WHITE').setDepth(65).setVisible(false);
    this.hazard = scene.add.image(0, 0, '__WHITE').setDepth(58).setVisible(false);
    this.sync(state, 1, 0);
  }

  private platView(pl: PlatformState): PlatView {
    let v = this.plats.get(pl.id);
    const variant = pl.crumble === 'shake' ? 'cracked' : this.moving.has(pl.id) ? 'moving' : 'plain';
    if (!v) {
      const r = this.tex.platform(this.theme, pl, variant);
      v = { img: this.scene.add.image(0, 0, r.key).setOrigin(0, 0).setDepth(pl.kind === 'solid' ? 10 : 12), variant, dx: r.dx, dy: r.dy, px: pl.x, py: pl.y };
      this.plats.set(pl.id, v);
    } else if (v.variant !== variant) {
      const r = this.tex.platform(this.theme, pl, variant);
      v.img.setTexture(r.key);
      v.variant = variant;
    }
    return v;
  }

  /** Remember platform and hazard positions before a sim step. */
  snapshot(s: ArenaState): void {
    for (const pl of s.stage.platforms) {
      const v = this.plats.get(pl.id);
      if (v) {
        v.px = pl.x;
        v.py = pl.y;
      }
    }
    if (s.hazard) this.hzPrev = { x: s.hazard.x, y: s.hazard.y };
  }

  onPlatform(id: string, state: 'shake' | 'gone' | 'back', s: ArenaState): void {
    const pl = s.stage.platforms.find((p) => p.id === id);
    if (!pl) return;
    const cx = pl.x + pl.w / 2;
    if (state === 'gone') {
      for (let k = 0; k < 4; k++) this.fx.burst(pl.x + (pl.w * (k + 0.5)) / 4, pl.y + 6, 'debris', { tint: this.t.thin.face, count: 4 });
      this.fx.burst(cx, pl.y, 'dust', { count: 6 });
    } else if (state === 'back') {
      this.fx.burst(cx, pl.y, 'sparkle', { count: 8 });
      this.fx.burst(cx, pl.y + 4, 'dust', { count: 4, tint: C.n3 });
    }
  }

  sync(s: ArenaState, alpha: number, nowMs: number): void {
    const reduced = settings.get('reducedMotion');
    this.chains.clear();
    for (const pl of s.stage.platforms) {
      if (pl.entity >= 0) continue; // pillars made by moves are drawn by EntityViews
      const v = this.platView(pl);
      const gone = !pl.active || pl.crumble === 'gone';
      v.img.setVisible(!gone);
      if (gone) continue;
      const x = v.px + (pl.x - v.px) * alpha;
      const y = v.py + (pl.y - v.py) * alpha;
      const jitter = pl.crumble === 'shake' && !reduced ? (Math.floor(nowMs / 50) % 2 ? 1 : -1) : 0;
      v.img.setPosition(Math.round(x) + v.dx + jitter, Math.round(y) + v.dy);
      const pivot = this.swingPivots.get(pl.id);
      if (pivot) {
        this.chains.lineStyle(2, C.g7, 1);
        this.chains.lineBetween(pivot.x, pivot.y, Math.round(x + 6), Math.round(y));
        this.chains.lineBetween(pivot.x, pivot.y, Math.round(x + pl.w - 6), Math.round(y));
      }
    }
    for (const l of this.lamps) l.r.setAlpha(reduced ? 0.6 : 0.25 + 0.6 * (Math.floor(nowMs / (l.period / 2)) % 2));
    if (!reduced) {
      this.haze.forEach((h, k) => {
        h.x = Math.round(((nowMs / (90 + k * 40) + k * 700) % (GAME_W + 520)) - 520);
      });
    }
    this.syncHazard(s, alpha, nowMs);
  }

  private syncHazard(s: ArenaState, alpha: number, nowMs: number): void {
    const h = s.hazard;
    const def = this.arena.hazard;
    this.warn.clear();
    this.hzRope.clear();
    this.jetGfx.clear();
    this.warnIcon.setVisible(false);
    this.hazard.setVisible(false);
    if (!h || !def || h.phase === 'idle') return;
    const pulse = Math.floor(nowMs / 250) % 2;
    if (h.phase === 'warn') {
      this.drawWarning(def, h.x, h.y, h.variant, pulse);
      return;
    }
    const x = Math.round(this.hzPrev.x + (h.x - this.hzPrev.x) * alpha);
    const y = Math.round(this.hzPrev.y + (h.y - this.hzPrev.y) * alpha);
    if (def.kind === 'volley') return; // corks and coins are entities
    if (def.kind === 'jet') {
      this.drawJet(h.x, h.y, h.w, h.h, nowMs, settings.get('reducedMotion'));
      return;
    }
    let ref = def.kind === 'roller'
      ? this.tex.anim(h.sprite, Math.floor(((h.rot % (Math.PI * 2)) + Math.PI * 2) / (Math.PI / 2)))
      : this.tex.anim(h.sprite, Math.floor(nowMs / 90));
    if (!ref) ref = { key: this.tex.hazardStandIn(h.sprite, h.w, h.h), frame: undefined };
    this.tex.set(this.hazard, ref);
    // art that faces right is mirrored when it travels left (mover trucks, a charging goat)
    const facesDir = def.kind === 'mover' || (def.kind === 'roller' && this.tex.count(h.sprite) === 0);
    this.hazard.setPosition(x, y).setVisible(true).setFlipX(facesDir && h.vx < 0).setAngle(0);
    if (def.kind === 'swing') {
      this.hazard.setRotation(-h.rot);
      this.hzRope.lineStyle(3, C.b1, 1).lineBetween(def.pivot.x, def.pivot.y, x, y);
    }
  }

  /** Steam column: stacked puffs that rise and shift, bright core, ink-free (it is a hazard: full strength). */
  private drawJet(cx: number, cy: number, w: number, h: number, nowMs: number, reduced: boolean): void {
    const g = this.jetGfx;
    const top = Math.round(cy - h / 2);
    const bottom = Math.round(cy + h / 2);
    const left = Math.round(cx - w / 2);
    g.fillStyle(0xdff6ff, 0.5).fillRect(left, top, w, bottom - top);
    g.fillStyle(0xffffff, 0.85).fillRect(left + 8, top + 6, w - 16, bottom - top - 6);
    const rows = Math.floor(h / 20);
    for (let k = 0; k < rows; k++) {
      const phase = reduced ? k : nowMs / 90 + k * 1.7;
      const ox = Math.round(Math.sin(phase) * 5);
      const y = bottom - 10 - k * 20;
      g.fillStyle(0xffffff, 0.9).fillCircle(Math.round(cx) + ox, y, 14 - Math.floor(k / 2));
    }
  }

  /** Telegraph: red/yellow, pulsing, a clear line or marker where the hazard will act. */
  private drawWarning(def: HazardDef, hx: number, hy: number, variant: number, pulse: number): void {
    const g = this.warn;
    const red = C.r5;
    const yel = C.r8;
    switch (def.kind) {
      case 'mover': {
        // the band it will sweep through, with dashed edge lines
        const top = Math.round(hy - def.h / 2);
        g.fillStyle(red, pulse ? 0.16 : 0.08).fillRect(0, top, GAME_W, def.h);
        for (let x = 0; x < GAME_W; x += 24) {
          g.fillStyle(pulse ? yel : red, 0.9).fillRect(x + (pulse ? 12 : 0), top, 12, 2).fillRect(x + (pulse ? 0 : 12), top + def.h - 2, 12, 2);
        }
        const fromLeft = variant ? false : def.from.x < GAME_W / 2;
        const ref = this.tex.anim(`${def.sprite}_warn`, pulse) ?? this.tex.frame('arena_hazard_blimp_warn_0');
        if (ref) this.tex.set(this.warnIcon, ref);
        this.warnIcon.setPosition(fromLeft ? 22 : GAME_W - 22, Math.round(hy)).setVisible(true);
        break;
      }
      case 'roller': {
        const sp = def.spawns[variant % def.spawns.length];
        const ref = this.tex.anim('arena_hazard_door_glow', pulse);
        if (ref) this.tex.set(this.warnIcon, ref);
        this.warnIcon.setPosition(Math.round(sp.x), Math.round(sp.y - 16)).setVisible(true);
        // arrow along the floor in the roll direction
        const dir = Math.sign(sp.vx) || 1;
        for (let k = 1; k <= 3; k++) {
          const ax = Math.round(sp.x + dir * (18 + k * 16));
          g.fillStyle(k % 2 === pulse ? yel : red, 1);
          g.fillTriangle(ax, sp.y - 10, ax, sp.y - 2, ax + dir * 7, sp.y - 6);
        }
        break;
      }
      case 'swing': {
        // the arc the log will sweep, dashed
        for (let k = 0; k <= 16; k++) {
          const a = -def.amplitude + (2 * def.amplitude * k) / 16;
          const x = def.pivot.x + Math.sin(a) * def.length;
          const y = def.pivot.y + Math.cos(a) * def.length;
          g.fillStyle(k % 2 === pulse ? yel : red, 1).fillRect(Math.round(x) - 3, Math.round(y) - 3, 6, 6);
        }
        break;
      }
      case 'jet': {
        // the grille glows and the column it will fill is outlined with a dashed frame
        const left = Math.round(hx - def.w / 2);
        const top = Math.round(hy - def.h / 2);
        const bottom = Math.round(hy + def.h / 2);
        g.fillStyle(red, pulse ? 0.3 : 0.14).fillRect(left, top, def.w, def.h);
        for (let y = top; y < bottom; y += 12) {
          g.fillStyle(((y - top) / 12) % 2 === pulse ? yel : red, 1).fillRect(left, y, 3, 8).fillRect(left + def.w - 3, y, 3, 8);
        }
        g.fillStyle(pulse ? yel : red, 1).fillRect(left - 4, bottom - 4, def.w + 8, 4);
        for (let k = 0; k < 3; k++) {
          const ay = top + 14 + k * 22;
          g.fillStyle(k % 2 === pulse ? yel : red, 1).fillTriangle(Math.round(hx) - 7, ay + 8, Math.round(hx) + 7, ay + 8, Math.round(hx), ay);
        }
        break;
      }
      case 'volley': {
        // Same clarity as the other arenas: a wall strip, a big pulsing burst at the bottle, and the
        // two extreme cork arcs (the fan the volley will fill), dashed red/yellow like the swing arc.
        const o = def.origins[variant % def.origins.length];
        const facing = o.x < GAME_W / 2 ? 1 : -1;
        g.fillStyle(red, pulse ? 0.45 : 0.22).fillRect(facing > 0 ? 0 : GAME_W - 12, Math.round(o.y) - 70, 12, 140);
        for (const deg of def.angles) {
          const a = (deg * Math.PI) / 180;
          let x = o.x;
          let y = o.y;
          let vx = Math.cos(a) * def.speed * facing;
          let vy = -Math.sin(a) * def.speed;
          for (let tick = 0, k = 0; tick < 240 && y < 440 && x > 0 && x < GAME_W; tick++) {
            x += vx;
            y += vy;
            vy += def.gravity;
            if (tick % 6 === 0) {
              g.fillStyle(k % 2 === pulse ? yel : red, 1).fillRect(Math.round(x) - 3, Math.round(y) - 3, 6, 6);
              k++;
            }
          }
        }
        g.fillStyle(red, pulse ? 0.95 : 0.6).fillCircle(o.x, o.y, 18);
        g.fillStyle(C.ink, 1).fillCircle(o.x, o.y, 11);
        g.fillStyle(yel, 1).fillCircle(o.x, o.y, 8);
        g.fillStyle(C.ink, 1).fillRect(Math.round(o.x) - 1, Math.round(o.y) - 5, 3, 6).fillRect(Math.round(o.x) - 1, Math.round(o.y) + 3, 3, 3);
        for (let k = 1; k <= 3; k++) {
          const ax = Math.round(o.x + facing * (22 + k * 14));
          g.fillStyle(k % 2 === pulse ? yel : red, 1).fillTriangle(ax, o.y - 8, ax, o.y + 8, ax + facing * 9, o.y);
        }
        break;
      }
    }
  }

  destroy(): void {
    this.plats.clear();
  }
}
