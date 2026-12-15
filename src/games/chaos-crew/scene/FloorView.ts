import type * as Phaser from 'phaser';
import { CharacterSprite } from '@/core/characters';
import { popActor, prebakeRims, quietBackdrop, type PopRimOptions } from '@/core/fx';
import { CHAR_MINI_HEIGHT, PLAYER_COLORS, PLAYER_SHAPES, type PlayerSlot } from '@/core/contracts';
import { settings } from '@/core/settings';
import { PAL, ensureTexture, shapeTexture } from '@/core/ui';
import { ARENAS, THEMES } from '../data/arenas';
import { DANCES, GUESTS, POWER_UPS } from '../data/guests';
import { FIELD, TUNING } from '../data/tuning';
import { followerDrawPos, type ChaosState, type Dancer, type Follower, type Obstacle } from '../sim';
import { GUEST_ANIMS, GUEST_CELL, GUEST_LIFT, SASH_ANCHORS, SASH_GLYPH } from './guestArt';

type Point = { x: number; y: number };
const z = (y: number) => 20 + 38 * y / 540;
const frame = (tick: number, duration: number, count: number) => Math.floor(tick / duration) % count;
const FX = 'fx_chaos', LOCAL = 'chaos_accents', STORY = 'chaos_story', BOUNCER = 'cc_bouncer';
/**
 * Footprint centre of each prop frame, measured from the frame top. These are the original anchors
 * (art_src/specs/story_kits_*.md) times 2/3, rounded: the `_mini` atlases are 2/3 copies.
 */
const anchorY: Record<string, number> = {
  obs_cake: 45, obs_table_round: 24, obs_speaker_stack: 28, obs_speaker_small: 28,
  obs_pool: 43, obs_water_tank: 39, obs_ac_unit: 24, obs_planter: 21, obs_hydrant: 16,
  obs_tree: 45, obs_copier: 29, obs_cubicle: 28, obs_gifts: 21,
  obs_candles: 24, obs_bookcase: 28, obs_goat: 27,
  obs_chandelier: 45, obs_cocktail: 24, obs_coin_counter: 29, obs_puppy: 19, obs_bath: 27,
  obs_shark_tank: 45, obs_roulette: 24, obs_cat_chair: 28,
};
/** Moving floats: anchor row of the 75 x 56 mini frames (was 60 of 84). */
const FLOAT_ANCHOR = 40;
/** Where the head tag has to stay clear of the HUD: hero height plus the 49 px of strip and rim. */
const HERO_HEAD_ROOM = 49 + CHAR_MINI_HEIGHT;
/** Size of the lights-out shade texture (drawn 4x). */
const SHADE_W = 240, SHADE_H = 135;
const floorKeyOf = (s: ChaosState) => THEMES[ARENAS[s.plan.arena].theme].floorKey;

/** UPDATE_2 pop: rims on guests and pickups (not on glows, sashes or FX). */
const POP_RIMS: Record<string, PopRimOptions> = {
  // guests come in crowds: a softer rim, so the heroes' full rim still wins (ART_BIBLE 7)
  guests: { alpha: 0.55 },
  // the bouncer is an enemy: full rim, like the heroes
  [BOUNCER]: {},
  powerups: { frames: (name) => name.startsWith('pickup_') && !name.startsWith('pickup_glow') },
  // laser fences are a hazard the player must react to; the elevator doors are scenery
  [STORY]: { frames: (name) => name.startsWith('laser_') },
};

/** 5x5 solid ink silhouettes of the four player shapes: the most that fits a flat patch on a mini sash. */
const GLYPHS: Record<string, readonly string[]> = {
  circle: ['.###.', '#####', '#####', '#####', '.###.'],
  diamond: ['..#..', '.###.', '#####', '.###.', '..#..'],
  triangle: ['..#..', '.###.', '.###.', '#####', '#####'],
  square: ['#####', '#####', '#####', '#####', '#####'],
};

function sashGlyph(scene: Phaser.Scene, shape: string): string {
  const rows = GLYPHS[shape];
  return ensureTexture(scene, 'cc_sash_glyph_' + shape, SASH_GLYPH, SASH_GLYPH, p => {
    for (let y = 0; y < SASH_GLYPH; y++) for (let x = 0; x < SASH_GLYPH; x++) if (rows[y][x] === '#') p.px(x, y, PAL.ink);
  });
}

/** Reuse images by texture. Guests regularly change between free and following. */
class Images {
  private readonly pools = new Map<string, { items: Phaser.GameObjects.Image[]; used: number }>();

  constructor(private readonly scene: Phaser.Scene) {}

  private create(key: string, name: string | undefined): Phaser.GameObjects.Image {
    const img = this.scene.add.image(0, 0, key, name);
    const rim = POP_RIMS[key];
    if (rim) popActor(this.scene, img, { rim });
    return img;
  }

  put(key: string, name: string | undefined, x: number, y: number, depth: number, flip = false, tint = 0xffffff, alpha = 1) {
    let pool = this.pools.get(key);
    if (!pool) {
      pool = { items: [], used: 0 };
      this.pools.set(key, pool);
    }
    const i = pool.used++;
    const img = pool.items[i] ??= this.create(key, name);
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
  /** 5x5 ink glyphs for the sash patch, one per seat (the 9x9 tag shapes do not fit on a mini sash). */
  private readonly sashGlyphs: string[];
  private readonly previous = new WeakMap<Point, Point>();
  private readonly pos = { x: 0, y: 0 };
  private readonly shapes: string[];
  private readonly anchors: Record<string, Point>;
  private readonly backing: Phaser.GameObjects.Image;
  private readonly trail: Phaser.GameObjects.Graphics;
  private readonly spot: Phaser.GameObjects.Graphics;
  private readonly shade: Phaser.Textures.CanvasTexture | null;
  private readonly shadeImage: Phaser.GameObjects.Image | null;
  /** Ticks left of the elevator doors standing open (set by the scene on an `elevator` event). */
  elevatorOpen = 0;
  private reduced = false;
  private flashes = true;
  private tick = 0;
  private alpha = 1;

  constructor(scene: Phaser.Scene, private readonly slots: PlayerSlot[], private readonly s: ChaosState) {
    this.images = new Images(scene);
    scene.add.rectangle(480, 270, 960, 540, 0x45293f);
    this.backing = scene.add.image(480, 270, floorKeyOf(s)).setDepth(10);
    // UPDATE_2 pop: the room steps back (props, guests and heroes stay at full strength)
    quietBackdrop(scene, { depth: 12, amount: 0.24 });
    this.trail = scene.add.graphics().setDepth(15);
    this.spot = scene.add.graphics().setDepth(13);
    // Lights out (Le Doomas Manor): a small shade texture, holes cut at each lantern, drawn 4x.
    this.shade = scene.textures.exists('cc_shade')
      ? (scene.textures.get('cc_shade') as Phaser.Textures.CanvasTexture)
      : scene.textures.createCanvas('cc_shade', SHADE_W, SHADE_H);
    this.shadeImage = this.shade
      ? scene.add.image(480, 270, 'cc_shade').setScale(4).setDepth(59.5).setVisible(false)
      : null;
    // UPDATE_3: the mini hero (64 px cell). A hero without shipped mini art gets a stand-in from core.
    this.heroes = slots.map(slot => new CharacterSprite(scene, slot, { depthBase: 20.4, scale: 'mini' }).play('run'));
    for (const h of this.heroes) popActor(scene, h.body);
    prebakeRims(scene, ['guests', 'powerups', BOUNCER, STORY]);
    this.shapes = slots.map(slot => shapeTexture(scene, PLAYER_SHAPES[slot.index], PLAYER_COLORS[slot.index]));
    this.sashGlyphs = slots.map(slot => sashGlyph(scene, PLAYER_SHAPES[slot.index]));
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
    const floor = floorKeyOf(s);
    if (this.backing.texture.key !== floor) this.backing.setTexture(floor);
    this.alpha = alpha;
    this.reduced = settings.get('reducedMotion');
    this.flashes = settings.get('flashes') && !this.reduced;
    this.tick = s.levelTick;
    this.trail.clear();
    this.story();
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
    this.lights();
    this.images.end();
  }

  /** Spotlight disc and elevator doors (drawn under the world). */
  private story(): void {
    const s = this.s, m = ARENAS[s.plan.arena].mechanic;
    this.spot.clear();
    if (s.spotlight) {
      const { x, y, r } = s.spotlight;
      this.spot.fillStyle(PAL.white, 0.2).fillCircle(Math.round(x), Math.round(y), r);
      this.spot.lineStyle(2, 0xf9c22b, 0.7).strokeCircle(Math.round(x), Math.round(y), r);
    }
    if (m?.kind === 'elevator') {
      if (this.elevatorOpen > 0) this.elevatorOpen--;
      const open = this.elevatorOpen > 0 ? 1 : 0;
      for (const d of m.doors) {
        const x = d.x < FIELD.x ? FIELD.x - 8 : FIELD.x + FIELD.w + 8;
        this.images.put(STORY, 'elevator_' + open, x, d.y, 14, d.nx < 0);
      }
    }
  }

  /** Lights out: darkness everywhere except round each hero's lantern and the candles. */
  private lights(): void {
    const s = this.s, img = this.shadeImage, tex = this.shade;
    if (!img || !tex) return;
    if (s.light >= 1) {
      if (img.visible) img.setVisible(false);
      return;
    }
    img.setVisible(true);
    const ctx = tex.getContext();
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, SHADE_W, SHADE_H);
    ctx.fillStyle = `rgba(14, 10, 24, ${(0.88 * (1 - s.light)).toFixed(3)})`;
    ctx.fillRect(0, 0, SHADE_W, SHADE_H);
    ctx.globalCompositeOperation = 'destination-out';
    const hole = (x: number, y: number, r: number) => {
      const g = ctx.createRadialGradient(x / 4, y / 4, 0, x / 4, y / 4, r / 4);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.6, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect((x - r) / 4, (y - r) / 4, r / 2, r / 2);
    };
    for (const l of s.leaders) hole(l.x, l.y - 14, 90);
    for (const o of s.obstacles) if (o.sprite === 'obs_candles') hole(o.x, o.y - 8, 52);
    ctx.globalCompositeOperation = 'source-over';
    tex.refresh();
  }

  private obstacle(o: Obstacle): void {
    const { x, y } = this.interpolate(o);
    const t = this.reduced ? 0 : this.tick;
    if (o.sprite === 'bouncer') {
      this.bouncer(o, x, y);
      return;
    }
    if (o.sprite === 'laser') {
      this.images.put(STORY, 'laser_' + (this.flashes ? frame(t, 4, 2) : 0), x, y, z(y + o.hh));
      return;
    }
    const key = THEMES[ARENAS[this.s.plan.arena].theme].propsKey;
    let name = o.sprite;
    const anchor = o.moving ? FLOAT_ANCHOR : anchorY[name];
    if (name === 'obs_speaker_stack' && o.hw === 12) name = 'obs_speaker_small';
    if (name === 'obs_pool') name += '_' + frame(t, 15, 3);
    if (name === 'obs_ac_unit') name += '_' + frame(t, 10, 2);
    if (o.moving) {
      name += '_' + (o.vx ? frame(t, 8, 2) : 0);
      if (o.vx) this.images.put(key, 'lane_arrow_' + frame(t, 18, 2), x + Math.sign(o.vx) * 44, y, 16, o.vx < 0);
      this.images.put(key, 'lane_marker', x, y + 15, 14, false, PAL.white, 0.5);
    }
    const img = this.images.put(key, name, x, y, z(y));
    img.y += img.height / 2 - anchor;
    if (o.r) this.trail.fillStyle(PAL.ink, 0.22).fillEllipse(x + 2, y + 2, o.r * 2 + 3, o.r * 2);
    else this.trail.fillStyle(PAL.ink, 0.22).fillRect(x - o.hw + 3, y - o.hh + 3, o.hw * 2, o.hh * 2);
    if (o.sprite === 'obs_cake' && !this.reduced && t % 155 < 24) {
      this.images.put(FX, 'fx_ice_sparkle_' + frame(t, 8, 3), x + 7, y - 40, z(y) + 0.1);
    }
  }

  private bouncer(o: Obstacle, x: number, y: number): void {
    const b = this.s.bouncers.find(q => this.s.obstacles[q.obstacle] === o);
    const moving = this.s.phase === 'play' && !this.reduced;
    const n = moving ? frame(b?.anim ?? 0, 9, 4) : 0;
    this.images.put(LOCAL, 'guest_shadow', x, y, 16);
    this.images.put(BOUNCER, 'bouncer_walk_' + n, x, y - GUEST_LIFT, z(y), Math.cos(b?.heading ?? 0) < 0);
    // Scissors over his head while he is snipping (the cooldown after a cut).
    if (b && b.cooldown > 0) this.images.put(FX, 'fx_snip_' + (moving ? frame(b.cooldown, 6, 4) : 0), x, Math.max(56, y - 46), z(y) + 0.03);
  }

  private freeGuest(d: Dancer): void {
    const { x, y } = this.interpolate(d);
    const dazed = d.mode === 'dazed';
    // Free guests dance while they wander: each type has its own dance (data/guests.ts DANCES).
    const dancing = !dazed && !d.frozen && (d.mode === 'dance' || d.groove > 0);
    const anim = dazed ? 'dazed' : d.frozen ? 'pose' : dancing ? 'dance' : d.trait === 'speedy' ? 'run' : 'walk';
    const data = GUEST_ANIMS[anim];
    const dance = DANCES[d.type];
    const fps = anim === 'dance' ? dance.fps : data.fps;
    const rate = anim === 'walk' ? GUESTS[d.type].walkAnimRate : 1;
    const n = frame(d.anim * rate, 60 / fps, data.frames);
    // Dances face the camera; half the dancers mirror theirs so a crowd does not move in lockstep.
    const flip = anim === 'dance' ? (d.id & 1) === 1 : Math.cos(d.heading) < 0;
    const t = this.reduced ? 0 : this.tick + d.id;
    let hop = 0, sway = 0;
    if (!this.reduced && dazed) hop = Math.round(10 * Math.sin(Math.PI * d.dazed / TUNING.dazedTicks));
    if (!this.reduced && anim === 'dance') {
      hop = n % dance.hopEvery < dance.hopEvery / 2 ? dance.hop : 0;
      sway = Math.round(Math.sin((n / data.frames) * Math.PI * 2) * dance.sway);
    }
    const fades = this.flashes && dazed && frame(d.dazed, 11, 2);
    this.images.put(LOCAL, 'guest_shadow', x, y, 16);
    if (!dazed && x >= FIELD.x && x <= FIELD.x + FIELD.w && y >= FIELD.y && y <= FIELD.y + FIELD.h) {
      for (const l of this.s.leaders) {
        if ((l.x - x) ** 2 + (l.y - y) ** 2 < 58 ** 2) {
          this.images.put(LOCAL, 'catch_ring', x, y, 17, false, PAL.white, 0.85);
          break;
        }
      }
    }
    this.images.put('guests', d.type + '_' + anim + '_' + n, x + sway, y - GUEST_LIFT - hop, z(y), flip,
      d.frozen ? 0x8fd3ff : PAL.white, fades ? 0.5 : 1);
    const top = Math.max(56, y - 44 - hop);
    if (dazed) {
      this.images.put(FX, 'fx_dazed_stars_' + frame(t, 6, 3), x, top, z(y) + 0.03);
      return;
    }
    const vip = d.type === this.s.plan.vip;
    if (d.frozen) this.images.put(FX, 'fx_ice_sparkle_' + frame(t, 8, 3), x + 8, y - 20, z(y) + 0.04);
    if (vip) {
      this.images.put(FX, 'badge_vip_' + frame(t, 18, 2), x - (d.trait === 'normal' ? 0 : 6), top, z(y) + 0.02);
      if (t % 93 < 18 && !this.reduced) this.images.put(FX, 'fx_ice_sparkle_' + frame(t, 6, 3), x - 9, top - 4, z(y) + 0.03);
    }
    if (d.trait !== 'normal') {
      this.images.put(FX, 'badge_' + d.trait + '_' + frame(t, 15, 2), x + (vip ? 6 : 0), top, z(y) + 0.02);
      if (anim === 'dance' && !this.reduced) this.images.put(LOCAL, 'fx_note_' + frame(t, 12, 3), x + 13, y - 27 - t % 14, z(y) + 0.03);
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
    hero.setLift(Math.min(0, y - HERO_HEAD_ROOM));
    const tag = hero.tag!;
    if (tag.y - tag.tagHeight < 49) {
      tag.setPos(x + (x > 480 ? -32 : 32), 51 + tag.tagHeight);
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
      this.images.put(FX, 'fx_speed_streak_' + n, x - 14 * hero.facing, y - 6, z(y), hero.facing < 0);
      for (const side of [-1, 1]) this.images.put(LOCAL, 'fx_flame_' + n, x + side * 8, y - 3, 60);
    } else if (l.effect === 'syrup') {
      this.images.put(FX, 'fx_syrup_drip_' + n, x + 7, y - 6, 60);
    }
    let prevX = x, prevY = y;
    this.trail.lineStyle(3, tint, 0.54);
    // One shared conga step for the whole line (UPDATE_2): 1-2-3-kick, lifted a pixel on the kicks.
    const step = this.reduced || this.s.phase !== 'play' || paused ? 0 : frame(this.tick, 8, 4);
    const kick = step % 2;
    for (let k = 0; k < l.followers.length; k++) {
      const f = l.followers[k];
      const pos = this.interpolate(f, followerDrawPos(f, this.pos));
      const fx = pos.x, fy = pos.y;
      const flip = Math.cos(f.angle) < 0;
      const n = step;
      const name = f.type + '_sash_' + n;
      const anchor = this.anchors[name] ?? SASH_ANCHORS[f.type][n];
      // Newly caught guests fly over the floor. Never draw a false collision line through the room.
      if ((fx - prevX) ** 2 + (fy - prevY) ** 2 < (TUNING.spacing + 8) ** 2) this.trail.lineBetween(prevX, prevY, fx, fy);
      prevX = fx;
      prevY = fy;
      this.images.put(LOCAL, 'line_glow', fx, fy, 16, false, tint, 0.75);
      const gy = fy - GUEST_LIFT - kick;
      this.images.put('guests', f.type + '_conga_' + n, fx, gy, z(fy), flip);
      this.images.put('guest_sash', name, fx, gy, z(fy) + 0.01, flip, tint);
      // Anchor = top-left of the 5x5 glyph on the flat patch of the 48x48 cell; mirrored x is 43 - x.
      const ax = flip ? GUEST_CELL - SASH_GLYPH - anchor.x : anchor.x;
      this.images.put(this.sashGlyphs[i], undefined, fx - GUEST_CELL / 2 + ax + 2, gy - GUEST_CELL / 2 + anchor.y + 2, z(fy) + 0.02);
      if (k === l.followers.length - 1) {
        const top = Math.max(57, fy - 46);
        this.images.put(LOCAL, 'tail_marker', fx, top, 61, false, tint);
        this.images.put(this.shapes[i], undefined, fx, top - 2, 62);
      }
    }
  }
}
