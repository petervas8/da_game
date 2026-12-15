/**
 * Everything that belongs to a seat: crosshair + P-tag (always on top), the paintball launcher on
 * the counter with the seat's hero beside it, paint splats and the short paint tracer of each shot.
 * Sim player i is `players[i]`; colours, shapes and tags use `players[i].index`.
 */
import type * as Phaser from 'phaser';
import { PLAYER_COLORS, PLAYER_SHAPES, type PlayerSlot } from '@/core/contracts';
import { CharacterSprite } from '@/core/characters';
import type { CharacterAnim } from '@/core/characters/anims';
import { popActor } from '@/core/fx';
import { settings } from '@/core/settings';
import { PlayerTag } from '@/core/ui/PlayerTag';
import { C } from './art/colors';
import type { PlayerState } from '../sim/types';
import { LAUNCHER_AIMS, LAUNCHER_H, LAUNCHER_PIVOT, LAUNCHER_W, muzzleOffset, SPLAT_SIZE } from './art/player';
import { SHEET } from './textures';

// Only the sights can pass over a corner card. Modal overlays still win.
const XHAIR_DEPTH = 82;
const TAG_OFFSETS = [
  [0, -28], [-37, 0], [37, 0], [0, 28],
  [-37, -28], [37, -28], [-37, 28], [37, 28],
  [0, -49], [0, 49], [-75, 0], [75, 0], [-37, -49], [37, -49], [-37, 49], [37, 49],
] as const;
const LAUNCHER_Y = 540; // feet of the launcher on the bottom edge
const HERO_Y = 537;
const SPLAT_POOL = 56;

interface Seat {
  slot: PlayerSlot;
  xhair: Phaser.GameObjects.Image;
  tag: PlayerTag;
  launcher: Phaser.GameObjects.Image;
  lead: Phaser.GameObjects.Graphics;
  hero: CharacterSprite;
  tracer: Phaser.GameObjects.Graphics;
  lx: number;
  px: number;
  py: number;
  fireAt: number;
  dryAt: number;
  recoilAt: number;
  tracerAt: number;
  heroUntil: number;
  heroBase: CharacterAnim;
}

interface Splat {
  img: Phaser.GameObjects.Image;
  mark: Phaser.GameObjects.Image;
  bornMs: number;
  lifeMs: number;
}

/** Launcher x for seat i of n, centred between the bottom HUD cards. */
export function launcherX(i: number, n: number): number {
  const gap = 136;
  return Math.round(504 - ((n - 1) * gap) / 2 + i * gap);
}

export class PlayerViews {
  readonly seats: Seat[] = [];
  private readonly splats: Splat[] = [];
  private splatNext = 0;
  private splatSeq = 0;

  constructor(private readonly scene: Phaser.Scene, players: readonly PlayerSlot[]) {
    const n = players.length;
    players.forEach((slot, i) => {
      const lx = launcherX(i, n);
      const xhair = scene.add.image(0, 0, SHEET.player, `xhair_p${slot.index + 1}_idle`).setDepth(XHAIR_DEPTH + slot.index * 0.1);
      const lead = scene.add.graphics().setDepth(XHAIR_DEPTH - 0.1);
      const tag = new PlayerTag(scene, slot.index, { pointer: false, depth: XHAIR_DEPTH + 0.5 + slot.index * 0.1 });
      const launcher = scene.add.image(lx, LAUNCHER_Y, SHEET.player, `launcher_p${slot.index + 1}_aim2_full`)
        .setOrigin(LAUNCHER_PIVOT.x / LAUNCHER_W, 1).setDepth(54);
      const hero = new CharacterSprite(scene, slot);
      hero.setPos(lx - 51, HERO_Y - 3).setFacing(1);
      hero.tag?.setDepth(55);
      hero.body.setDepth(53);
      hero.shadow?.setDepth(51);
      hero.ring?.setDepth(51);
      popActor(scene, hero.body);
      const tracer = scene.add.graphics().setDepth(61);
      this.seats.push({
        slot, xhair, tag, launcher, lead, hero, tracer, lx, px: 0, py: 0, fireAt: -1e9, dryAt: -1e9, recoilAt: -1e9,
        tracerAt: -1e9, heroUntil: 0, heroBase: 'idle',
      });
    });
    for (let k = 0; k < SPLAT_POOL; k++) {
      const img = scene.add.image(0, 0, SHEET.player, 'splat_n_0').setVisible(false).setDepth(56);
      const mark = scene.add.image(0, 0, SHEET.player, 'splat_mark_circle').setVisible(false).setDepth(56.5);
      this.splats.push({ img, mark, bornMs: 0, lifeMs: 0 });
    }
  }

  snapshot(players: readonly PlayerState[]): void {
    players.forEach((p, i) => {
      const s = this.seats[i];
      if (s) {
        s.px = p.x;
        s.py = p.y;
      }
    });
  }

  /** Jump interpolation (level start resets crosshairs). */
  resetInterp(players: readonly PlayerState[]): void {
    this.snapshot(players);
  }

  onShot(i: number, x: number, y: number, nowMs: number): { mx: number; my: number } {
    const s = this.seats[i];
    s.fireAt = nowMs;
    s.recoilAt = nowMs;
    s.tracerAt = nowMs;
    this.heroAct(i, 'action', nowMs, 160);
    const aim = this.aimIndex(s, x, y);
    const m = muzzleOffset(aim);
    const mx = s.lx + m.x;
    const my = LAUNCHER_Y - LAUNCHER_H + LAUNCHER_PIVOT.y + m.y;
    this.drawTracer(s, mx, my, x, y);
    return { mx, my };
  }

  onDry(i: number, nowMs: number): void {
    this.seats[i].dryAt = nowMs;
  }

  /** Short hero pose that falls back to the base pose. */
  heroAct(i: number, anim: CharacterAnim, nowMs: number, ms: number): void {
    const s = this.seats[i];
    if (!s) return;
    s.heroUntil = nowMs + ms;
    s.hero.play(anim, true);
  }

  setHeroBase(i: number, anim: CharacterAnim): void {
    const s = this.seats[i];
    if (!s) return;
    s.heroBase = anim;
    if (s.heroUntil <= 0) s.hero.play(anim);
  }

  launcherTop(i: number): { x: number; y: number } {
    return { x: this.seats[i].lx, y: LAUNCHER_Y - LAUNCHER_H };
  }

  /** Paint splat in the shooter's colour; hits fade fast (targets move), misses stay ~2 s. */
  splat(i: number, x: number, y: number, lane: number, hit: boolean, nowMs: number): void {
    const s = this.seats[i];
    const sp = this.splats[this.splatNext];
    this.splatNext = (this.splatNext + 1) % this.splats.length;
    const v = this.splatSeq++ % 3;
    const L = ['f', 'm', 'n'][lane];
    const size = SPLAT_SIZE[lane];
    sp.img.setTexture(SHEET.player, `splat_${L}_${v}`).setTint(PLAYER_COLORS[s.slot.index]).setVisible(true).setAlpha(1);
    sp.img.setPosition(Math.round(x), Math.round(y)).setFlipX(v === 1 && lane > 0);
    sp.mark.setTexture(SHEET.player, `splat_mark_${PLAYER_SHAPES[s.slot.index]}`).setVisible(lane > 0).setAlpha(1);
    sp.mark.setPosition(Math.round(x), Math.round(y - (size > 16 ? 1 : 0)));
    sp.bornMs = nowMs;
    sp.lifeMs = hit ? 450 : 2000;
  }

  draw(players: readonly PlayerState[], alpha: number, nowMs: number, canFire: boolean): void {
    const still = settings.get('reducedMotion');
    players.forEach((p, i) => {
      const s = this.seats[i];
      if (!s) return;
      const x = Math.round(s.px + (p.x - s.px) * alpha);
      const y = Math.round(s.py + (p.y - s.py) * alpha);
      const n = s.slot.index + 1;
      let st = 'idle';
      const sinceFire = nowMs - s.fireAt;
      if (nowMs - s.dryAt < 160) st = 'dry';
      else if (settings.get('flashes') && sinceFire < 35) st = 'fire_0';
      else if (sinceFire < 90) st = 'fire_1';
      else if (p.hose > 0) st = Math.floor(still ? 0 : nowMs / 200) % 2 === 0 ? 'hose_0' : 'hose_1';
      else if (p.precise) st = 'precise';
      s.xhair.setFrame(`xhair_p${n}_${st}`).setPosition(x, y).setAlpha(canFire || p.hose > 0 ? 1 : 0.75);


      // launcher: aim frame toward the crosshair, ammo in the hopper, recoil kick
      const aim = this.aimIndex(s, x, y);
      const fill = p.hose > 0 || p.ammo > 8 ? 'full' : p.ammo > 0 ? 'low' : 'empty';
      const since = nowMs - s.recoilAt;
      const kick = still ? 0 : since < 40 ? 4 : since < 90 ? 2 : since < 130 ? 1 : 0;
      const dryShake = !still && nowMs - s.dryAt < 120 ? (Math.floor(nowMs / 30) % 2) * 2 - 1 : 0;
      s.launcher.setFrame(`launcher_p${n}_aim${aim}_${fill}`).setPosition(s.lx + dryShake, LAUNCHER_Y + kick);

      // tracer fades in ~100 ms
      const ta = nowMs - s.tracerAt;
      if (still || ta > 110) s.tracer.setVisible(false);
      else s.tracer.setVisible(true).setAlpha(1 - ta / 110);

      // hero pose
      if (s.heroUntil > 0 && nowMs >= s.heroUntil) {
        s.heroUntil = 0;
        s.hero.play(s.heroBase);
      }
    });
    this.placeTags();
    for (const sp of this.splats) {
      if (!sp.img.visible) continue;
      const age = nowMs - sp.bornMs;
      if (age >= sp.lifeMs) {
        sp.img.setVisible(false);
        sp.mark.setVisible(false);
        continue;
      }
      const fadeFrom = sp.lifeMs * 0.6;
      const a = age < fadeFrom ? 1 : 1 - (age - fadeFrom) / (sp.lifeMs - fadeFrom);
      sp.img.setAlpha(a);
      sp.mark.setAlpha(a);
    }
  }

  private aimIndex(s: Seat, x: number, y: number): number {
    const dx = x - s.lx;
    const dy = LAUNCHER_Y - LAUNCHER_H + LAUNCHER_PIVOT.y - y;
    const deg = (Math.atan2(dx, Math.max(20, dy)) * 180) / Math.PI;
    let best = 0;
    for (let k = 1; k < LAUNCHER_AIMS.length; k++) {
      if (Math.abs(LAUNCHER_AIMS[k] - deg) < Math.abs(LAUNCHER_AIMS[best] - deg)) best = k;
    }
    return best;
  }

  /** A short dotted arc of paint from the muzzle to the hit point. */
  private drawTracer(s: Seat, x0: number, y0: number, x1: number, y1: number): void {
    const g = s.tracer;
    g.clear();
    const col = PLAYER_COLORS[s.slot.index];
    const n = 9;
    const lift = Math.min(60, Math.abs(y1 - y0) * 0.25);
    for (let k = 1; k < n; k++) {
      const u = k / n;
      const x = Math.round(x0 + (x1 - x0) * u);
      const y = Math.round(y0 + (y1 - y0) * u - Math.sin(u * Math.PI) * lift);
      const sz = u < 0.5 ? 3 : 2;
      g.fillStyle(0x18141f, 1).fillRect(x - 1, y - 1, sz + 2, sz + 2);
      g.fillStyle(col, 1).fillRect(x, y, sz, sz);
    }
    g.setVisible(true).setAlpha(1);
  }

  /** When players aim together, fan their labels out without shifting a single shot. */
  private placeTags(): void {
    for (let i = 0; i < this.seats.length; i++) {
      const { xhair, tag, lead, slot } = this.seats[i];
      const w = tag.tagWidth;
      const h = tag.tagHeight;
      let best = Infinity;
      for (const [dx, dy] of TAG_OFFSETS) {
        const x = Math.max(2, Math.min(958 - w, xhair.x + dx - w / 2));
        const y = Math.max(2, Math.min(538 - h, xhair.y + dy - h / 2));
        let clashes = 0;
        for (let k = 0; k < this.seats.length; k++) {
          const other = this.seats[k];
          if (Math.abs(x + w / 2 - other.xhair.x) < w / 2 + 17 &&
              Math.abs(y + h / 2 - other.xhair.y) < h / 2 + 17) clashes++;
          if (k < i && Math.abs(x - other.tag.x) < w + 2 && Math.abs(y - other.tag.y) < h + 2) clashes += 5;
        }
        if (clashes < best) {
          tag.setPos(x, y);
          best = clashes;
          if (!best) break;
        }
      }
      const dx = tag.x + w / 2 - xhair.x;
      const dy = tag.y + h / 2 - xhair.y;
      const dist = Math.hypot(dx, dy);
      lead.clear();
      // Pixel steps avoid blurred diagonal strokes.
      for (let d = 14; d < dist; d++) {
        const x = Math.round(xhair.x + dx * d / dist);
        const y = Math.round(xhair.y + dy * d / dist);
        lead.fillStyle(C.ink).fillRect(x - 1, y - 1, 3, 3);
      }
      lead.fillStyle(PLAYER_COLORS[slot.index]);
      for (let d = 14; d < dist; d++) {
        lead.fillRect(Math.round(xhair.x + dx * d / dist), Math.round(xhair.y + dy * d / dist), 1, 1);
      }
    }
  }
}
