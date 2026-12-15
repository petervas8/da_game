/**
 * Draws the raccoon bandits: the far-lane sneak, the jump onto the counter, and the threat at the
 * counter with its danger rim, countdown ring, alarm siren and paw pips (hits left).
 * Hazard code (ART_BIBLE 3): red + yellow, pulsing rim never above 3 Hz, red-white rim alternation
 * becomes a steady red rim when flashes are off.
 */
import type * as Phaser from 'phaser';
import { popActor } from '@/core/fx';
import { settings } from '@/core/settings';
import { TUNING } from '../data/tuning';
import type { Bandit } from '../sim/types';
import { C } from './art/colors';
import { SHEET } from './textures';

interface View {
  body: Phaser.GameObjects.Image;
  rim: Phaser.GameObjects.Image;
  alarm: Phaser.GameObjects.Image;
  paws: Phaser.GameObjects.Image[];
  ring: Phaser.GameObjects.Graphics;
  px: number;
  stage: string;
  stoleAt: number;
  seen: boolean;
}

const RING_R = 50;
const RING_T = 4;

export class BanditViews {
  private readonly views = new Map<number, View>();
  private readonly free: View[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  snapshot(bandits: readonly Bandit[]): void {
    for (const b of bandits) {
      const v = this.views.get(b.id);
      if (v) v.px = b.x;
    }
  }

  /** The bandit just stole ammo: show the grab pose before it runs. */
  markSteal(id: number, tick: number): void {
    const v = this.views.get(id);
    if (v) v.stoleAt = tick;
  }

  clear(): void {
    for (const v of this.views.values()) this.hide(v);
    this.free.push(...this.views.values());
    this.views.clear();
  }

  sync(bandits: readonly Bandit[], alpha: number, timeMs: number, tick: number): void {
    for (const v of this.views.values()) v.seen = false;
    for (const b of bandits) {
      if (b.stage === 'queued' || b.stage === 'done') continue;
      let v = this.views.get(b.id);
      if (!v) {
        v = this.free.pop() ?? this.make();
        v.px = b.x;
        v.stoleAt = -999;
        this.views.set(b.id, v);
      }
      v.seen = true;
      const x = v.px + (b.x - v.px) * alpha;
      this.draw(b, v, x, timeMs, tick);
    }
    for (const [id, v] of this.views) {
      if (!v.seen) {
        this.hide(v);
        this.free.push(v);
        this.views.delete(id);
      }
    }
  }

  private make(): View {
    const s = this.scene;
    const body = s.add.image(0, 0, SHEET.bandit, 'bandit_sneak_walk_0');
    popActor(s, body, { rim: { frames: (name) => !name.endsWith('_rim') } });
    const rim = s.add.image(0, 0, SHEET.bandit, 'bandit_counter_idle_0_rim');
    const alarm = s.add.image(0, 0, SHEET.hud, 'alarm_0').setDepth(53);
    const paws = [0, 1, 2].map(() => s.add.image(0, 0, SHEET.hud, 'paw_full').setDepth(53));
    const ring = s.add.graphics().setDepth(52);
    return { body, rim, alarm, paws, ring, px: 0, stage: '', stoleAt: -999, seen: true };
  }

  private hide(v: View): void {
    v.body.setVisible(false);
    v.rim.setVisible(false);
    v.alarm.setVisible(false);
    for (const p of v.paws) p.setVisible(false);
    v.ring.clear().setVisible(false);
  }

  private draw(b: Bandit, v: View, x: number, timeMs: number, tick: number): void {
    const still = settings.get('reducedMotion');
    v.body.setVisible(true).setAlpha(1).setFlipX(false);
    v.rim.setVisible(false);
    v.alarm.setVisible(false);
    for (const p of v.paws) p.setVisible(false);
    v.ring.setVisible(false);
    switch (b.stage) {
      case 'sneak':
      case 'duck':
      case 'hidden': {
        const sneak = b.stage === 'sneak';
        const hurt = b.flinch > 0;
        const frame = sneak ? (hurt ? 'bandit_sneak_hit_0' : `bandit_sneak_walk_${Math.floor(Math.abs(x) / 9) % 4}`) : 'bandit_sneak_duck_0';
        v.body.setTexture(SHEET.bandit, frame).setOrigin(0.5, 0.5);
        v.body.setPosition(Math.round(x), Math.round(b.y + 3)).setFlipX(b.dir < 0).setDepth(28);
        if (b.stage === 'hidden') v.body.setAlpha(0.7);
        return;
      }
      case 'pop': {
        // jumps up from behind the counter (the counter front hides the lower part)
        const k = Math.min(1, b.t / TUNING.bandit.popTicks);
        const ease = 1 - (1 - k) * (1 - k);
        const lift = Math.round((1 - ease) * 72 - (still ? 0 : Math.sin(k * Math.PI) * 6));
        v.body.setTexture(SHEET.bandit, 'bandit_counter_idle_0').setOrigin(0.5, 0.5);
        v.body.setPosition(Math.round(b.x), Math.round(b.y + lift)).setDepth(46);
        return;
      }
      case 'grab': {
        const frame = this.grabFrame(b, timeMs);
        const jitter = b.flinch > 0 && !still ? (b.flinch % 4 < 2 ? -2 : 2) : 0;
        v.body.setTexture(SHEET.bandit, frame).setOrigin(0.5, 0.5);
        v.body.setPosition(Math.round(b.x + jitter), Math.round(b.y)).setDepth(46);
        // danger rim: red/white alternating at 2.5 Hz (steady red without flashes)
        const flashes = settings.get('flashes');
        const phase = Math.floor(timeMs / 200) % 2;
        v.rim.setTexture(SHEET.bandit, `${frame}_rim`).setOrigin(0.5, 0.5).setVisible(true);
        v.rim.setPosition(v.body.x, v.body.y).setDepth(45.5).setTint(flashes && phase === 1 ? C.white : C.red);
        this.drawRing(v.ring, b.x, b.y - 6, b.grabLeft / Math.max(1, b.grabTotal), timeMs);
        // alarm siren + paw pips above the head
        const bounce = still ? 0 : Math.floor(timeMs / 250) % 2;
        v.alarm.setTexture(SHEET.hud, phase === 0 || !flashes ? 'alarm_0' : 'alarm_1').setOrigin(0.5, 1).setVisible(true);
        v.alarm.setPosition(Math.round(b.x), Math.round(b.y - RING_R - 10 - bounce));
        const left = TUNING.bandit.hp - b.hits;
        v.paws.forEach((p, i) => {
          p.setTexture(SHEET.hud, i < left ? 'paw_full' : 'paw_empty').setOrigin(0.5, 0.5).setVisible(true);
          p.setPosition(Math.round(b.x - 15 + i * 15), Math.round(b.y - RING_R - 2));
        });
        return;
      }
      case 'flee': {
        // tumbles down behind the counter, dazed
        const k = b.t / TUNING.bandit.fleeTicks;
        v.body.setTexture(SHEET.bandit, 'bandit_counter_flee_0').setOrigin(0.5, 0.5);
        v.body.setPosition(Math.round(b.x + (still ? 0 : Math.sin(b.t * 0.6) * 3)), Math.round(b.y + k * k * 90)).setDepth(46);
        return;
      }
      case 'escape': {
        // holds up the loot, then dashes off sideways with it
        const sinceSteal = tick - v.stoleAt;
        const run = Math.max(0, b.t - 18);
        const dir = b.x < 480 ? -1 : 1;
        v.body.setTexture(SHEET.bandit, run > 0 || sinceSteal > 18 ? 'bandit_counter_steal_0' : 'bandit_counter_reach_3').setOrigin(0.5, 0.5);
        v.body.setPosition(Math.round(b.x + dir * run * 9), Math.round(b.y + (run > 0 ? Math.min(30, run * 1.5) : 0))).setDepth(46);
        v.body.setFlipX(dir < 0);
        return;
      }
      default:
        v.body.setVisible(false);
    }
  }

  private grabFrame(b: Bandit, timeMs: number): string {
    if (b.flinch > 0) return b.hits >= 2 ? 'bandit_counter_hit_1' : 'bandit_counter_hit_0';
    if (b.reach < 0.2) return `bandit_counter_idle_${Math.floor(timeMs / 350) % 2}`;
    return `bandit_counter_reach_${Math.min(3, Math.floor((b.reach - 0.2) / 0.2))}`;
  }

  /** Countdown ring: the coloured arc is the time left before it grabs the ammo. */
  private drawRing(g: Phaser.GameObjects.Graphics, cx: number, cy: number, left: number, timeMs: number): void {
    g.clear().setVisible(true);
    cx = Math.round(cx);
    cy = Math.round(cy);
    const urgent = left < 0.35;
    const col = urgent ? C.red : C.yellow;
    const steps = 72;
    const lit = Math.ceil(left * steps);
    for (let i = 0; i < steps; i++) {
      const a = -Math.PI / 2 + (i / steps) * Math.PI * 2;
      const x = Math.round(cx + Math.cos(a) * RING_R);
      const y = Math.round(cy + Math.sin(a) * RING_R);
      g.fillStyle(C.ink, 1);
      g.fillRect(x - 3, y - 3, RING_T + 2, RING_T + 2);
    }
    for (let i = 0; i < steps; i++) {
      const a = -Math.PI / 2 + (i / steps) * Math.PI * 2;
      const x = Math.round(cx + Math.cos(a) * RING_R);
      const y = Math.round(cy + Math.sin(a) * RING_R);
      const on = i < lit;
      // hazard stripes on the live arc: red / yellow segments so it reads without colour too
      const stripe = urgent && Math.floor(i / 3) % 2 === 0 && Math.floor(timeMs / 333) % 2 === 0;
      g.fillStyle(on ? (stripe ? C.yellow : col) : C.g1, 1);
      g.fillRect(x - 2, y - 2, RING_T, RING_T);
    }
  }
}
