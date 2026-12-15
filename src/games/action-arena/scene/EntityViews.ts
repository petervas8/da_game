/**
 * Pooled images for entities (projectiles, waves, boomerangs, traps, blasts, walls, beacons, pillars),
 * crane items and the crane itself. Frames come from each entity's `sprite` key; unknown keys get a
 * stand-in sized to the hit box, so new kits need no scene changes.
 */
import type * as Phaser from 'phaser';
import { popActor, type Fx } from '@/core/fx';
import { settings } from '@/core/settings';
import type { ArenaState, EntityDef, EntityState, ItemState, KitDef } from '../sim/types';
import type { ArenaTextures, TexRef } from './textures';

/** Sprites anchored at the bottom-centre (floor waves, puddles) or top-centre (confetti). */
const BOTTOM = /^arena_(wave_|trap_peel|fx_mud)/;
const TOP = /^arena_fx_confetti/;

interface Slot {
  img: Phaser.GameObjects.Image;
  overlay: Phaser.GameObjects.Image;
  used: boolean;
}

export class EntityViews {
  private readonly pool: Slot[] = [];
  private readonly byId = new Map<number, Slot>();
  private readonly itemPool: Slot[] = [];
  private readonly items = new Map<number, Slot>();
  private readonly kitById = new Map<string, KitDef>();
  private readonly trolley: Phaser.GameObjects.Image;
  private readonly cables: Phaser.GameObjects.Image[];
  private readonly claw: Phaser.GameObjects.Image;
  private readonly carried: Phaser.GameObjects.Image;
  private seen = 0;

  constructor(private readonly scene: Phaser.Scene, private readonly tex: ArenaTextures, private readonly fx: Fx, kits: readonly KitDef[]) {
    for (const k of kits) this.kitById.set(k.id, k);
    const img = (name: string, depth: number) => {
      const r = tex.frame(name);
      return scene.add.image(0, 0, r?.key ?? '__WHITE', r?.frame).setDepth(depth).setVisible(false);
    };
    this.trolley = img('arena_crane_trolley', 8).setOrigin(0.5, 1);
    this.cables = [img('arena_crane_cable', 8).setOrigin(0.5, 0), img('arena_crane_cable', 8).setOrigin(0.5, 0)];
    this.claw = img('arena_crane_claw_0', 8).setOrigin(0.5, 0);
    this.carried = img('arena_item_burger_0', 8);
  }

  private take(pool: Slot[]): Slot {
    let s = pool.find((p) => !p.used);
    if (!s) {
      const img = this.scene.add.image(0, 0, '__WHITE').setVisible(false);
      // UPDATE_2 pop: projectiles, traps and items get a rim (the overlay sparkle / arm blink does not)
      popActor(this.scene, img);
      s = {
        img,
        overlay: this.scene.add.image(0, 0, '__WHITE').setVisible(false),
        used: false,
      };
      pool.push(s);
    }
    s.used = true;
    return s;
  }

  private release(s: Slot): void {
    s.used = false;
    s.img.setVisible(false);
    s.overlay.setVisible(false);
  }

  private defOf(e: EntityState): EntityDef | undefined {
    return this.kitById.get(e.kitId)?.entities[e.def];
  }

  /** Texture for an entity this tick. */
  private entityRef(e: EntityState, def: EntityDef | undefined): TexRef {
    const base = e.sprite;
    let i = 0;
    switch (e.kind) {
      case 'blast': {
        const n = Math.max(1, this.tex.count(base));
        i = Math.min(n - 1, Math.floor((e.age / Math.max(1, e.life)) * n));
        break;
      }
      case 'wave':
        i = Math.floor(e.age / 5);
        break;
      case 'trap':
        i = def?.trap?.effect === 'beacon' ? Math.max(0, Math.round(e.scale * 2) - 2) : e.vx !== 0 ? Math.floor(e.age / 4) : 0;
        break;
      default:
        i = Math.floor(e.age / 4);
    }
    const r = this.tex.anim(base, i);
    if (r) return r;
    return { key: this.tex.entityStandIn(e.kind, def?.trap?.effect ?? '', e.w * e.scale, e.h * e.scale), frame: undefined };
  }

  sync(s: ArenaState, alpha: number, nowMs: number): void {
    const back = 1 - alpha;
    this.seen++;
    const mark = this.seen;
    for (const e of s.entities) {
      if (e.dead) continue;
      let slot = this.byId.get(e.id);
      if (!slot) {
        slot = this.take(this.pool);
        this.byId.set(e.id, slot);
      }
      (slot as Slot & { mark?: number }).mark = mark;
      const def = this.defOf(e);
      const ref = this.entityRef(e, def);
      const img = slot.img;
      this.tex.set(img, ref);
      const x = Math.round(e.x - e.vx * back);
      const y = Math.round(e.y - e.vy * back);
      const name = ref.frame ?? '';
      if (BOTTOM.test(name)) img.setOrigin(0.5, 1).setPosition(x, Math.round(y + e.h / 2));
      else if (TOP.test(name)) img.setOrigin(0.5, 0).setPosition(x, Math.round(y - e.h / 2));
      else img.setOrigin(0.5, 0.5).setPosition(x, y);
      img.setFlipX(e.facing < 0).setVisible(true).setDepth(e.kind === 'blast' ? 60 : e.kind === 'trap' ? 19 : 57);
      // arming blink for traps that wait before they can hit
      const arming = e.kind === 'trap' && (def?.delay ?? 0) > e.age;
      const arm = arming ? this.tex.frame(`${e.sprite}_arm`) : null;
      if (arm && Math.floor(nowMs / 100) % 2) {
        this.tex.set(slot.overlay, arm);
        slot.overlay.setPosition(img.x, img.y).setOrigin(img.originX, img.originY).setDepth(img.depth + 0.1).setVisible(true);
      } else slot.overlay.setVisible(false);
      // the hose tether drawn from hero to tip is a cue FX; nothing extra here
    }
    for (const [id, slot] of this.byId) {
      if ((slot as Slot & { mark?: number }).mark !== mark) {
        this.release(slot);
        this.byId.delete(id);
      }
    }
    this.syncItems(s.items, back, nowMs, mark);
    this.syncCrane(s);
  }

  private syncItems(items: readonly ItemState[], back: number, nowMs: number, mark: number): void {
    const still = settings.get('reducedMotion');
    for (const it of items) {
      if (it.dead) continue;
      let slot = this.items.get(it.id);
      if (!slot) {
        slot = this.take(this.itemPool);
        this.items.set(it.id, slot);
      }
      (slot as Slot & { mark?: number }).mark = mark;
      let name = `arena_item_${it.kind}_0`;
      if (it.kind === 'bomb' && it.fuse >= 0) {
        const period = Math.max(3, Math.floor(it.fuse / 6));
        name = `arena_item_bomb_lit_${Math.floor(it.age / period) % 2}`;
      }
      const ref = this.tex.frame(name) ?? this.tex.frame('arena_item_bomb_0');
      if (ref) this.tex.set(slot.img, ref);
      const bob = it.grounded && !still && it.heldBy < 0 ? (Math.floor(nowMs / 450) % 2 ? -1 : 0) : 0;
      const x = Math.round(it.heldBy >= 0 ? it.x : it.x - it.vx * back);
      const y = Math.round((it.heldBy >= 0 ? it.y : it.y - it.vy * back) + bob);
      slot.img.setPosition(x, y).setOrigin(0.5, 0.5).setDepth(it.heldBy >= 0 ? 59 : 21).setVisible(true);
      // collectible sparkle on items lying on the floor
      if (it.grounded && it.heldBy < 0) {
        const k = Math.floor(nowMs / 120) % 10;
        const sp = k < 4 ? this.tex.frame(`arena_item_sparkle_${k}`) : null;
        if (sp) {
          this.tex.set(slot.overlay, sp);
          slot.overlay.setPosition(x + 7, y - 8).setOrigin(0.5, 0.5).setDepth(22).setVisible(true);
        } else slot.overlay.setVisible(false);
      } else slot.overlay.setVisible(false);
    }
    for (const [id, slot] of this.items) {
      if ((slot as Slot & { mark?: number }).mark !== mark) {
        this.release(slot);
        this.items.delete(id);
      }
    }
  }

  private syncCrane(s: ArenaState): void {
    const c = s.crane;
    const on = c.active;
    this.trolley.setVisible(on);
    this.claw.setVisible(on);
    this.carried.setVisible(on);
    for (const cb of this.cables) cb.setVisible(on);
    if (!on) return;
    const x = Math.round(c.x);
    this.trolley.setPosition(x, 31);
    this.cables[0].setPosition(x, 31);
    this.cables[1].setPosition(x, 39);
    this.claw.setPosition(x, 42);
    const ref = this.tex.frame(`arena_item_${c.kind}_0`);
    if (ref) this.tex.set(this.carried, ref);
    this.carried.setPosition(x, 60);
  }

  /** Small debris when an entity ends on a wall, shield or the ground. */
  onEnd(reason: string, x: number, y: number): void {
    if (reason === 'shield' || reason === 'wall' || reason === 'clash') this.fx.burst(x, y, 'spark', { count: 4 });
    else if (reason === 'ground') this.fx.burst(x, y, 'dust', { count: 3 });
  }

  destroy(): void {
    this.byId.clear();
    this.items.clear();
  }
}
