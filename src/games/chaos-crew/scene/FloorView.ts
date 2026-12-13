import type * as Phaser from 'phaser';
import { CharacterSprite } from '@/core/characters';
import { PLAYER_COLORS, PLAYER_SHAPES, type PlayerSlot } from '@/core/contracts';
import { settings } from '@/core/settings';
import { PAL, shapeTexture } from '@/core/ui';
import { props } from '../assets';
import { ARENAS } from '../data/arenas';
import { GUESTS, POWER_UPS } from '../data/guests';
import { FIELD, TUNING } from '../data/tuning';
import { followerDrawPos, type ChaosState, type Dancer, type Follower, type Obstacle } from '../sim';
import { GUEST_ANIMS, SASH_ANCHORS } from './guestArt';

type Point = { x: number; y: number };
const z = (y: number) => 20 + 38 * y / 540;
const frame = (tick: number, duration: number, count: number) => Math.floor(tick / duration) % count;
const FX = 'fx_chaos', LOCAL = 'chaos_accents';
const anchorY: Record<string, number> = {
  obs_cake: 68, obs_table_round: 36, obs_speaker_stack: 42, obs_speaker_small: 42,
  obs_pool: 64, obs_water_tank: 58, obs_ac_unit: 36, obs_planter: 32, obs_hydrant: 24,
};

/** Reuse images by texture. Guests regularly change between free and following. */
class Images {
  private readonly pools = new Map<string, { items: Phaser.GameObjects.Image[]; used: number }>();

  constructor(private readonly scene: Phaser.Scene) {}

  put(key: string, name: string | undefined, x: number, y: number, depth: number, flip = false, tint = 0xffffff, alpha = 1) {
    let pool = this.pools.get(key);
    if (!pool) {
      pool = { items: [], used: 0 };
      this.pools.set(key, pool);
    }
    const i = pool.used++;
    const img = pool.items[i] ??= this.scene.add.image(0, 0, key, name);
    if (name && img.frame.name !== name) img.setFrame(name);
    if (img.depth !== depth) img.setDepth(depth);
    return img.setPosition(Math.round(x), Math.round(y)).setVisible(true).setFlipX(flip).setTint(tint).setAlpha(alpha);
  }

  end(): void {
    for (const pool of this.pools.values()) {
      for (let i = pool.used; i < pool.items.length && pool.items[i].visible; i++) pool.items[i].setVisible(false);
      pool.used = 0;
    }
  }
}

export class FloorView {
  readonly heroes: CharacterSprite[];
  private readonly images: Images;
  private readonly previous = new WeakMap<Point, Point>();
  private readonly pos = { x: 0, y: 0 };
  private readonly shapes: string[];
  private readonly anchors: Record<string, Point>;
  private readonly backing: Phaser.GameObjects.Image;
  private readonly trail: Phaser.GameObjects.Graphics;
  private reduced = false;
  private flashes = true;
  private tick = 0;
  private alpha = 1;

  constructor(scene: Phaser.Scene, private readonly slots: PlayerSlot[], private readonly s: ChaosState) {
    this.images = new Images(scene);
    scene.add.rectangle(480, 270, 960, 540, 0x45293f);
    this.backing = scene.add.image(480, 270, ARENAS[s.plan.arena].floorKey).setDepth(10);
    this.trail = scene.add.graphics().setDepth(15);
    this.heroes = slots.map(slot => new CharacterSprite(scene, slot, { depthBase: 20.4 }).play('run'));
    this.shapes = slots.map(slot => shapeTexture(scene, PLAYER_SHAPES[slot.index], PLAYER_COLORS[slot.index]));
    this.anchors = scene.cache.json.get('guest_sash_anchors') ?? {};
  }

  private remember(item: Point, follower?: Follower): void {
    let old = this.previous.get(item);
    if (!old) {
      old = { x: 0, y: 0 };
      this.previous.set(item, old);
    }
    if (follower) followerDrawPos(follower, old);
    else { old.x = item.x; old.y = item.y; }
  }

  beforeStep(): void {
    for (const l of this.s.leaders) {
      this.remember(l);
      for (const f of l.followers) this.remember(f, f);
    }
    for (const d of this.s.dancers) this.remember(d);
    for (const o of this.s.obstacles) if (o.moving) this.remember(o);
  }

  private interpolate(item: Point, target: Point = item): Point {
    const old = this.previous.get(item) ?? target;
    this.pos.x = Math.round(old.x + (target.x - old.x) * this.alpha);
    this.pos.y = Math.round(old.y + (target.y - old.y) * this.alpha);
    return this.pos;
  }

  draw(alpha: number, paused: boolean): void {
    const s = this.s;
    const floor = ARENAS[s.plan.arena].floorKey;
    if (this.backing.texture.key !== floor) this.backing.setTexture(floor);
    this.alpha = alpha;
    this.reduced = settings.get('reducedMotion');
    this.flashes = settings.get('flashes') && !this.reduced;
    this.tick = s.levelTick;
    this.trail.clear();
    for (const o of s.obstacles) this.obstacle(o);
    for (const d of s.dancers) this.freeGuest(d);
    for (const p of s.pickups) {
      const t = this.reduced ? 0 : this.tick;
      const bob = Math.round(Math.sin(t / 11) * 2);
      this.images.put(LOCAL, 'guest_shadow', p.x, p.y, 16);
      this.images.put('powerups', 'pickup_glow_' + frame(t, 9, 4), p.x, p.y - 6, 17, false, PAL.focus);
      const fade = this.flashes && p.ttl < 180 && frame(t, 12, 2) ? 0.55 : 1;
      this.images.put('powerups', 'pickup_' + p.kind + '_' + frame(t, 15, 2), p.x, p.y - 15 + bob, z(p.y), false, PAL.white, fade);
      this.images.put(FX, 'fx_ice_sparkle_' + frame(t, 7, 3), p.x - 13, p.y - 23 - bob, z(p.y) + 0.01, false, POWER_UPS[p.kind].color);
    }
    for (let i = 0; i < s.leaders.length; i++) this.line(i, paused);
    this.images.end();
  }

  private obstacle(o: Obstacle): void {
    const { x, y } = this.interpolate(o);
    const key = props[this.s.plan.arena];
    const t = this.reduced ? 0 : this.tick;
    let name = o.sprite;
    const anchor = o.moving ? 60 : anchorY[name];
    if (name === 'obs_speaker_stack' && o.hw === 18) name = 'obs_speaker_small';
    if (name === 'obs_pool') name += '_' + frame(t, 15, 3);
    if (name === 'obs_ac_unit') name += '_' + frame(t, 10, 2);
    if (o.moving) {
      name += '_' + (o.vx ? frame(t, 8, 2) : 0);
      if (o.vx) this.images.put(key, 'lane_arrow_' + frame(t, 18, 2), x + Math.sign(o.vx) * 66, y, 16, o.vx < 0);
      this.images.put(key, 'lane_marker', x, y + 22, 14, false, PAL.white, 0.5);
    }
    const img = this.images.put(key, name, x, y, z(y));
    img.y += img.height / 2 - anchor;
    if (o.r) this.trail.fillStyle(PAL.ink, 0.22).fillEllipse(x + 3, y + 3, o.r * 2 + 4, o.r * 2);
    else this.trail.fillStyle(PAL.ink, 0.22).fillRect(x - o.hw + 4, y - o.hh + 4, o.hw * 2, o.hh * 2);
    if (o.sprite === 'obs_cake' && !this.reduced && t % 155 < 24) {
      this.images.put(FX, 'fx_ice_sparkle_' + frame(t, 8, 3), x + 10, y - 59, z(y) + 0.1);
    }
  }

  private freeGuest(d: Dancer): void {
    const { x, y } = this.interpolate(d);
    const dazed = d.mode === 'dazed', dance = d.mode === 'dance';
    const anim = dazed ? 'dazed' : d.frozen ? 'pose' : dance ? 'dance' : d.trait === 'speedy' ? 'run' : 'walk';
    const data = GUEST_ANIMS[anim];
    const rate = anim === 'walk' ? GUESTS[d.type].walkAnimRate : 1;
    const n = frame(d.anim * rate, 60 / data.fps, data.frames);
    const flip = Math.cos(d.heading) < 0 && !dance;
    const t = this.reduced ? 0 : this.tick + d.id;
    let hop = 0;
    if (!this.reduced && dazed) hop = Math.round(10 * Math.sin(Math.PI * d.dazed / TUNING.dazedTicks));
    if (!this.reduced && anim === 'dance') hop = Math.round(4 * Math.abs(Math.sin(t / 6)));
    const fades = this.flashes && dazed && frame(d.dazed, 11, 2);
    this.images.put(LOCAL, 'guest_shadow', x, y, 16);
    if (!dazed && x >= FIELD.x && x <= FIELD.x + FIELD.w && y >= FIELD.y && y <= FIELD.y + FIELD.h) {
      for (const l of this.s.leaders) {
        if ((l.x - x) ** 2 + (l.y - y) ** 2 < 78 ** 2) {
          this.images.put(LOCAL, 'catch_ring', x, y, 17, false, PAL.white, 0.85);
          break;
        }
      }
    }
    this.images.put('guests', d.type + '_' + anim + '_' + n, x, y - 12 - hop, z(y), flip,
      d.frozen ? 0x8fd3ff : PAL.white, fades ? 0.5 : 1);
    const top = Math.max(56, y - 32 - hop);
    if (dazed) {
      this.images.put(FX, 'fx_dazed_stars_' + frame(t, 6, 3), x, top, z(y) + 0.03);
      return;
    }
    const vip = d.type === this.s.plan.vip;
    if (d.frozen) this.images.put(FX, 'fx_ice_sparkle_' + frame(t, 8, 3), x + 8, y - 16, z(y) + 0.04);
    if (vip) {
      this.images.put(FX, 'badge_vip_' + frame(t, 18, 2), x - (d.trait === 'normal' ? 0 : 6), top, z(y) + 0.02);
      if (t % 93 < 18 && !this.reduced) this.images.put(FX, 'fx_ice_sparkle_' + frame(t, 6, 3), x - 9, top - 4, z(y) + 0.03);
    }
    if (d.trait !== 'normal') {
      this.images.put(FX, 'badge_' + d.trait + '_' + frame(t, 15, 2), x + (vip ? 6 : 0), top, z(y) + 0.02);
      if (anim === 'dance' && !this.reduced) this.images.put(LOCAL, 'fx_note_' + frame(t, 12, 3), x + 13, y - 20 - t % 18, z(y) + 0.03);
    }
  }

  private line(i: number, paused: boolean): void {
    const l = this.s.leaders[i], hero = this.heroes[i];
    const { x, y } = this.interpolate(l);
    const tint = PLAYER_COLORS[this.slots[i].index];
    const dx = Math.cos(l.heading);
    hero.setPos(x, y).setFacing(Math.abs(dx) < 0.01 ? hero.facing : dx < 0 ? -1 : 1).setDepthByY();
    hero.body.anims.timeScale = paused || this.s.phase !== 'play' ? 0 : l.speed / TUNING.baseSpeed;
    // Keep the ring at the exact contact point even when the head would disappear behind the HUD.
    hero.setLift(Math.min(0, y - 105));
    const tag = hero.tag!;
    if (tag.y - tag.tagHeight < 49) {
      tag.setPos(x + (x > 480 ? -42 : 42), 51 + tag.tagHeight);
    }
    for (let j = 0; j < i; j++) {
      const other = this.heroes[j].tag!;
      if (Math.abs(other.x - tag.x) < tag.tagWidth && Math.abs(other.y - tag.y) < tag.tagHeight) {
        tag.y = other.y + tag.tagHeight;
        j = -1;
      }
    }
    // A slower, under-3 Hz blink keeps the head trackable in a crowd.
    const blink = this.flashes && frame(l.invulnTicks, 11, 2);
    hero.body.setAlpha(l.invulnTicks ? (blink ? 0.4 : this.flashes ? 1 : 0.65) : 1);
    const t = this.reduced ? 0 : this.tick;
    const n = frame(t, 5, 3);
    if (l.effect === 'hot_sauce') {
      this.images.put(FX, 'fx_speed_streak_' + n, x - 20 * hero.facing, y - 8, z(y), hero.facing < 0);
      for (const side of [-1, 1]) this.images.put(LOCAL, 'fx_flame_' + n, x + side * 12, y - 4, 60);
    } else if (l.effect === 'syrup') {
      this.images.put(FX, 'fx_syrup_drip_' + n, x + 11, y - 8, 60);
    }
    let prevX = x, prevY = y;
    this.trail.lineStyle(5, tint, 0.54);
    for (let k = 0; k < l.followers.length; k++) {
      const f = l.followers[k];
      const pos = this.interpolate(f, followerDrawPos(f, this.pos));
      const fx = pos.x, fy = pos.y;
      const flip = Math.cos(f.angle) < 0;
      const n = (frame(this.tick, 7, 4) + k) % 4;
      const name = f.type + '_sash_' + n;
      const anchor = this.anchors[name] ?? SASH_ANCHORS[f.type][n];
      // Newly caught guests fly over the floor. Never draw a false collision line through the room.
      if ((fx - prevX) ** 2 + (fy - prevY) ** 2 < 32 ** 2) this.trail.lineBetween(prevX, prevY, fx, fy);
      prevX = fx;
      prevY = fy;
      this.images.put(LOCAL, 'line_glow', fx, fy, 16, false, tint, 0.75);
      this.images.put('guests', f.type + '_conga_' + n, fx, fy - 12, z(fy), flip);
      this.images.put('guest_sash', name, fx, fy - 12, z(fy) + 0.01, flip, tint);
      this.images.put(this.shapes[i], undefined, fx + (flip ? 11 - anchor.x : anchor.x - 12), fy + anchor.y - 24, z(fy) + 0.02);
      if (k === l.followers.length - 1) {
        const top = Math.max(57, fy - 33);
        this.images.put(LOCAL, 'tail_marker', fx, top, 61, false, tint);
        this.images.put(this.shapes[i], undefined, fx, top - 2, 62);
      }
    }
  }
}
