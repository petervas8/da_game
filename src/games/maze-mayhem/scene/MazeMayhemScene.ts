/**
 * Maze Mayhem match scene. Feeds inputs to the pure sim, draws its state and turns its events into
 * FX, sounds, voices and banners. Never writes sim state. Sim seat i is `matchConfig.players[i]`;
 * tags, colours, prints and placements use `players[i].index`.
 *
 * Field pixels (sim) map to the screen at (+24, +6). Heroes and ground guards are drawn at their
 * lane centre rounded to whole pixels with the feet 14 px lower (ART_NEEDS 3).
 */
import * as Phaser from 'phaser';
import { GAME_W, PLAYER_COLORS, type InputFrame } from '@/core/contracts';
import { audio } from '@/core/audio';
import { CharacterSprite, type CharacterAnim } from '@/core/characters';
import { MatchScene } from '@/core/game/MatchScene';
import { t } from '@/core/i18n';
import { settings } from '@/core/settings';
import { Banner } from '@/core/ui/Banner';
import { PAL } from '@/core/ui/palette';
import { text } from '@/core/ui/text';
import { mazeMayhemDef } from '../def';
import { TILE, TUNING } from '../data/tuning';
import { mazeBot } from '../sim/bot';
import { createMazeSim, type MazeSim } from '../sim/sim';
import type { ChaserState, Dir, HeroState, MazeEvent, MazeGrid, MazeState } from '../sim/types';
import { arrowKey, doorKey, ensureAllSprites, ensureGate, GATE_FRAMES, gateKey, ensureStamp } from './art/sprites';
import { ensureBackdrop, ensureBoard } from './art/board';
import { THEME_ART } from './art/themes';
import { MazeHud, FIELD_OFFSET } from './Hud';
import { ScoreCardView } from './ScoreCard';
import { registerMazeSfx } from './sfx';

const OX = FIELD_OFFSET.x;
const OY = FIELD_OFFSET.y;
const FEET = 14;

const depthY = (y: number): number => 20 + Math.max(0, Math.min(1, y / 540)) * 39;
const centreX = (c: number): number => OX + c * TILE + TILE / 2;
const centreY = (r: number): number => OY + r * TILE + TILE / 2;

interface HeroView {
  sprite: CharacterSprite;
  box: Phaser.GameObjects.Image;
  horn: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Graphics;
  px: number;
  py: number;
  facing: 1 | -1;
  /** Exit dash: ticks left and the direction it runs off screen. */
  dash: number;
  dashDir: Dir;
  /** Ticks since the last capture (drives hurt then ko). */
  lastWait: number;
}

interface ChaserView {
  body: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Image;
  chev: Phaser.GameObjects.Image;
  bubble: Phaser.GameObjects.Image;
  mark: Phaser.GameObjects.Image;
  stars: Phaser.GameObjects.Image[];
  donut: Phaser.GameObjects.Image;
  aim: Phaser.GameObjects.Image | null;
  px: number;
  py: number;
  facing: 1 | -1;
  markKey: string | null;
  markUntil: number;
}

interface PickupView {
  img: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  seed: number;
}

interface CartView {
  img: Phaser.GameObjects.Image;
  full: boolean;
}

interface CrateView {
  img: Phaser.GameObjects.Image;
  wobble: number;
}

interface LevelView {
  theme: MazeGrid['theme'];
  objs: Phaser.GameObjects.GameObject[];
  stamps: (Phaser.GameObjects.Image | null)[];
  pickups: PickupView[];
  carts: CartView[];
  crates: CrateView[];
  gate: Phaser.GameObjects.Image;
  arrow: Phaser.GameObjects.Image;
  doors: (Phaser.GameObjects.Image | null)[];
  exitDir: Dir;
  gateOpenAt: number;
}

function dirOf(from: { c: number; r: number }, to: { c: number; r: number }): Dir {
  if (to.c > from.c) return 'right';
  if (to.c < from.c) return 'left';
  return to.r > from.r ? 'down' : 'up';
}

export class MazeMayhemScene extends MatchScene {
  private sim!: MazeSim;
  private hud!: MazeHud;
  private lvl: LevelView | null = null;
  private bg: Phaser.GameObjects.Image | null = null;
  private heroes: HeroView[] = [];
  private chasers: ChaserView[] = [];
  private card: ScoreCardView | null = null;
  private banner: Banner | null = null;
  private bonusBanner: Banner | null = null;
  private countText: Phaser.GameObjects.BitmapText | null = null;
  private countAge = 999;
  private builtLevel = -1;
  private seatSlot: number[] = [];
  private still = false;

  constructor() {
    super({ key: mazeMayhemDef.sceneKey });
  }

  // ---- build -----------------------------------------------------------------

  protected buildMatch(): void {
    const cfg = this.matchConfig;
    registerMazeSfx();
    ensureAllSprites(this);
    // scene instances are reused on restart and rematch: reset every field here
    this.lvl = null;
    this.bg = null;
    this.heroes = [];
    this.chasers = [];
    this.card = null;
    this.banner = null;
    this.bonusBanner = null;
    this.countText = null;
    this.countAge = 999;
    this.builtLevel = -1;
    this.seatSlot = cfg.players.map((p) => p.index);
    this.sim = createMazeSim({
      players: cfg.players.length,
      settings: cfg.settings,
      seed: cfg.seed,
      slotIndices: this.seatSlot,
    });
    const s = this.sim.state;
    this.hud = new MazeHud(this, cfg.players, s.mode === 'solo');
    this.heroes = cfg.players.map((slot) => this.makeHero(slot));
    this.chasers = [0, 1, 2].map((i) => this.makeChaser(i));
    this.countText = text(this, 914, 510, '', 'display', { align: 'center', valign: 'middle', outline: true, color: PAL.focus })
      .setDepth(86).setAlpha(0);
    this.buildLevel(s);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.onShutdown, this);
  }

  private makeHero(slot: (typeof this.matchConfig.players)[number]): HeroView {
    const sprite = new CharacterSprite(this, slot);
    const box = this.add.image(0, 0, `mm_box_p${slot.index + 1}`).setOrigin(0.5, 44 / 48).setVisible(false);
    const horn = this.add.image(0, 0, 'mm_horn_carried').setVisible(false).setDepth(75);
    const ring = this.add.graphics().setDepth(56);
    return { sprite, box, horn, ring, px: 0, py: 0, facing: 1, dash: 0, dashDir: 'up', lastWait: 0 };
  }

  private makeChaser(i: number): ChaserView {
    const key = i === 0 ? 'mm_bulldog_0' : i === 1 ? 'mm_ambusher_0' : 'mm_hawk_0';
    const drone = i === 2;
    const body = this.add.image(0, 0, key).setOrigin(0.5, drone ? 30 / 56 : 55 / 56);
    const shadow = this.add.image(0, 0, 'mm_shadow').setDepth(16);
    const ring = this.add.image(0, 0, 'mm_danger_ring').setDepth(15);
    const chev = this.add.image(0, 0, 'mm_chev_right').setDepth(15);
    const bubble = this.add.image(0, 0, 'mm_target_p1').setOrigin(0.5, 1).setDepth(74).setVisible(false);
    const mark = this.add.image(0, 0, 'mm_mark_alert').setOrigin(0.5, 1).setDepth(75).setVisible(false);
    const stars = [0, 1, 2].map(() => this.add.image(0, 0, 'mm_mark_star').setDepth(75).setVisible(false));
    const donut = this.add.image(0, 0, 'mm_donut').setDepth(75).setVisible(false);
    const aim = drone ? this.add.image(0, 0, 'mm_crosshair_0').setDepth(17).setVisible(false) : null;
    return { body, shadow, ring, chev, bubble, mark, stars, donut, aim, px: 0, py: 0, facing: 1, markKey: null, markUntil: 0 };
  }

  private onShutdown(): void {
    this.destroyLevel();
    this.card?.destroy();
    this.card = null;
    this.banner?.destroy();
    this.bonusBanner?.destroy();
    this.banner = null;
    this.bonusBanner = null;
    this.hud.destroy();
    for (const h of this.heroes) {
      h.box.destroy();
      h.horn.destroy();
      h.ring.destroy();
    }
    for (const c of this.chasers) {
      for (const o of [c.body, c.shadow, c.ring, c.chev, c.bubble, c.mark, c.donut, c.aim, ...c.stars]) o?.destroy();
    }
    this.bg?.destroy();
    this.bg = null;
    this.heroes = [];
    this.chasers = [];
  }

  private destroyLevel(): void {
    if (!this.lvl) return;
    for (const o of this.lvl.objs) o.destroy();
    this.lvl = null;
  }

  /** Build every static and per-level object for the sim's current maze. */
  private buildLevel(s: MazeState): void {
    this.destroyLevel();
    const g = s.maze;
    this.builtLevel = s.level;
    const theme = g.theme;
    if (!this.bg || this.bg.texture.key !== `mm_bg_${theme}`) {
      this.bg?.destroy();
      this.bg = this.add.image(0, 0, ensureBackdrop(this, theme)).setOrigin(0, 0).setDepth(0);
    }
    const objs: Phaser.GameObjects.GameObject[] = [];
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      objs.push(o);
      return o;
    };
    add(this.add.image(OX, OY, ensureBoard(this, g, this.seatSlot)).setOrigin(0, 0).setDepth(10));

    // exit gate + arrow
    const exitDir: Dir = g.exit.r === 0 ? 'up' : g.exit.c === g.cols - 1 ? 'right' : g.exit.r === g.rows - 1 ? 'down' : 'left';
    ensureGate(this, theme, exitDir);
    const gate = add(this.add.image(OX + g.exit.c * TILE, OY + g.exit.r * TILE, gateKey(theme, exitDir, 0)).setOrigin(0, 0).setDepth(14));
    const arrow = add(this.add.image(centreX(g.exitMouth.c), centreY(g.exitMouth.r), arrowKey(exitDir)).setDepth(62).setVisible(false));

    // pen doors: unused seats stay shut for the whole level, used seats close while a hero waits
    const doors = [0, 1, 2, 3].map((p) => {
      const pen = g.pens[p];
      if (!pen || pen.c < 0) return null;
      const d = dirOf(pen, g.penMouths[p]);
      const img = add(this.add.image(OX + pen.c * TILE, OY + pen.r * TILE, doorKey(d)).setOrigin(0, 0).setDepth(19));
      img.setVisible(p >= s.heroes.length);
      return img;
    });

    // tools and props
    const pickups = s.pickups.map((p): PickupView => {
      const glow = add(this.add.image(centreX(p.c), centreY(p.r) + 14, 'mm_pickup_glow').setDepth(16));
      const img = add(this.add.image(centreX(p.c), centreY(p.r), p.kind === 'box' ? 'mm_pickup_box' : 'mm_pickup_horn').setDepth(17.5));
      return { img, glow, seed: p.id * 13 };
    });
    const carts = s.carts.map((c): CartView => ({
      img: add(this.add.image(centreX(c.c), centreY(c.r), `mm_cart_full_${theme}`).setDepth(16.5)),
      full: true,
    }));
    const crates = s.crates.map((c): CrateView => ({
      img: add(this.add.image(centreX(c.c), centreY(c.r), `mm_crate_${theme}`).setDepth(depthY(centreY(c.r) + 24))),
      wobble: 0,
    }));
    this.lvl = {
      theme,
      objs,
      stamps: g.tiles.map(() => null),
      pickups,
      carts,
      crates,
      gate,
      arrow,
      doors,
      exitDir,
      gateOpenAt: -1,
    };
    this.hud.setLevel(s.level, s.levelCount, g.name);
    this.snapViews(s);
  }

  /** Teleports (new level, pen return): previous position = current, so nothing slides. */
  private snapViews(s: MazeState): void {
    s.heroes.forEach((h, i) => {
      const v = this.heroes[i];
      if (!v) return;
      v.px = h.x;
      v.py = h.y;
      v.dash = 0;
      v.facing = h.dir === 'left' ? -1 : h.dir === 'right' ? 1 : v.facing;
    });
    s.chasers.forEach((c, i) => {
      const v = this.chasers[i];
      v.px = c.x;
      v.py = c.y;
      v.markKey = null;
      v.markUntil = 0;
    });
  }

  // ---- loop --------------------------------------------------------------------

  protected override botInput(simPlayer: number, level: 1 | 2 | 3): InputFrame {
    return mazeBot(this.sim.state, simPlayer, level);
  }

  protected fixedUpdate(inputs: InputFrame[]): void {
    const s = this.sim.state;
    this.heroes.forEach((v, i) => {
      v.px = s.heroes[i].x;
      v.py = s.heroes[i].y;
    });
    this.chasers.forEach((v, i) => {
      v.px = s.chasers[i].x;
      v.py = s.chasers[i].y;
    });
    for (const e of this.sim.step(inputs)) this.onEvent(e);
    if (s.phase === 'play') {
      for (const c of s.chasers) {
        if (c.mode === 'eating' && this.tick % 40 === 0) audio.sfx('mm_munch', { volume: 0.5 });
        if (c.mode === 'hover' && c.modeTicks <= 22 && this.tick % 10 === 0) audio.sfx('mm_lock', { volume: 0.5 });
      }
      for (const p of s.pickups) {
        if (p.present && (this.tick + p.id * 13) % 75 === 0) this.fx.burst(centreX(p.c), centreY(p.r) - 12, 'sparkle', { count: 1 });
      }
    }
    if (this.sim.over) {
      const players = this.matchConfig.players;
      const byIndex = new Map(s.heroes.map((h) => [players[h.index].index, h]));
      this.finishMatch(this.sim.placements().map((p) => ({
        ...p,
        detail: t('maze.detail', { tracks: byIndex.get(p.playerIndex)?.totalTracks ?? 0 }),
      })));
    }
  }

  // ---- events ------------------------------------------------------------------

  private color(seat: number): number {
    return PLAYER_COLORS[this.seatSlot[seat]];
  }

  private sx(x: number): number {
    return OX + x;
  }

  private sy(y: number): number {
    return OY + y;
  }

  private mark(chaser: number, key: string, ticks: number): void {
    const v = this.chasers[chaser];
    if (!v) return;
    v.markKey = key;
    v.markUntil = this.tick + ticks;
  }

  private onEvent(e: MazeEvent): void {
    const s = this.sim.state;
    const slots = this.matchConfig.players;
    const lvl = this.lvl;
    switch (e.type) {
      case 'levelStart': {
        if (e.level !== this.builtLevel) {
          this.card?.destroy();
          this.card = null;
          this.bonusBanner?.destroy();
          this.buildLevel(s);
        }
        const set = THEME_ART[s.maze.theme].label;
        this.banner?.destroy();
        this.banner = new Banner(this, t('maze.level', { n: e.level + 1 }), {
          subtitle: t('maze.level_sub', { name: s.maze.name, set }), ms: 950, y: 270, sfx: null, depth: 68,
        });
        if (e.level === 0) audio.voice(slots[0].characterId, 'intro', { playerIndex: slots[0].index, priority: 1 });
        break;
      }
      case 'go':
        if (s.level > 0) {
          audio.sfx('go');
          audio.announce('go', { priority: 1 });
        }
        break;
      case 'stamp': {
        if (!lvl) break;
        const i = e.r * s.maze.cols + e.c;
        const h = s.heroes[e.player];
        const vertical = h.dir === 'up' || h.dir === 'down';
        const img = this.add.image(centreX(e.c), centreY(e.r), ensureStamp(this, this.seatSlot[e.player], vertical)).setDepth(11);
        if (h.dir === 'left') img.setFlipX(true);
        if (h.dir === 'up') img.setFlipY(true);
        this.fx.squash(img, 1.2, 1.2, 140);
        lvl.stamps[i]?.destroy();
        lvl.stamps[i] = img;
        lvl.objs.push(img);
        this.fx.burst(centreX(e.c), centreY(e.r) + 8, 'dust', { count: 3, tint: this.color(e.player) });
        audio.sfx('mm_stamp');
        break;
      }
      case 'release': {
        const c = s.chasers[e.chaser];
        audio.sfx(c.kind === 'air' ? 'mm_buzz' : 'mm_bark');
        this.fx.burst(this.sx(c.x), this.sy(c.y) + 10, 'dust', { count: 5 });
        break;
      }
      case 'spotted':
        this.mark(e.chaser, 'mm_mark_alert', 50);
        audio.sfx('mm_alert');
        audio.voice(slots[e.player].characterId, 'surprise', { playerIndex: slots[e.player].index, priority: 0 });
        break;
      case 'patrol':
        this.mark(e.chaser, 'mm_mark_question', 45);
        break;
      case 'capture': {
        const slot = slots[e.player];
        const x = this.sx(e.x);
        const y = this.sy(e.y);
        const poof = this.add.image(x, y + 6, 'mm_poof').setDepth(64);
        this.tweens.add({ targets: poof, alpha: 0, y: y - 6, duration: 500, ease: 'Sine.easeOut', onComplete: () => poof.destroy() });
        this.fx.squash(poof, 0.6, 0.6, 220);
        this.fx.burst(x, y, 'smoke', { count: 8 });
        this.fx.burst(x, y, 'hit', { count: 6 });
        this.fx.floatText(Math.max(80, Math.min(880, x)), Math.max(84, y - 40), t('maze.take_five'), PLAYER_COLORS[slot.index]);
        this.fx.shake(3, 150);
        this.hitStop(6);
        audio.sfx('mm_take_five');
        audio.voice(slot.characterId, e.livesLeft === 0 ? 'ko' : 'hurt', { playerIndex: slot.index, priority: 1 });
        if (settings.get('flashes')) this.heroes[e.player].sprite.hitFlash();
        this.heroes[e.player].lastWait = TUNING.caughtWaitTicks;
        this.heroes[e.player].px = s.heroes[e.player].x;
        this.heroes[e.player].py = s.heroes[e.player].y;
        if (lvl) lvl.doors[e.player]?.setVisible(true).setAlpha(1);
        break;
      }
      case 'penRelease': {
        audio.sfx('mm_pen_open');
        const d = lvl?.doors[e.player];
        if (d) this.tweens.add({ targets: d, alpha: 0, duration: 220, onComplete: () => d.setVisible(false).setAlpha(1) });
        break;
      }
      case 'pickup': {
        const slot = slots[e.player];
        const x = centreX(e.c);
        const y = centreY(e.r);
        this.fx.burst(x, y, 'sparkle', { count: 6 });
        this.fx.ring(x, y, PAL.focus, 22, 260);
        audio.sfx(e.kind === 'box' ? 'mm_box' : 'mm_horn_get');
        audio.voice(slot.characterId, 'pickup', { playerIndex: slot.index, priority: 1 });
        if (e.kind === 'box') this.fx.burst(this.sx(s.heroes[e.player].x), this.sy(s.heroes[e.player].y) + 8, 'dust', { count: 6 });
        break;
      }
      case 'pickupRespawn': {
        const pv = lvl?.pickups[e.pickup];
        const p = s.pickups[e.pickup];
        if (pv && p) {
          this.fx.burst(centreX(p.c), centreY(p.r), 'sparkle', { count: 5 });
          this.fx.squash(pv.img, 0.4, 0.4, 260);
        }
        break;
      }
      case 'disguiseEnd': {
        const h = s.heroes[e.player];
        this.fx.burst(this.sx(h.x), this.sy(h.y) + 8, 'dust', { count: 5 });
        audio.sfx('mm_box_off');
        break;
      }
      case 'fooled': {
        const c = s.chasers[e.chaser];
        this.mark(e.chaser, 'mm_mark_question', 70);
        audio.voice(slots[e.player].characterId, 'taunt', { playerIndex: slots[e.player].index });
        this.fx.floatText(this.sx(c.x), Math.max(84, this.sy(c.y) - 50), `+${TUNING.toolBonus}`, this.color(e.player));
        audio.sfx('coin', { volume: 0.7 });
        break;
      }
      case 'lureSpill': {
        const x = centreX(e.c);
        const y = centreY(e.r);
        audio.sfx('mm_donut');
        const count = this.still ? 3 : 7;
        for (let i = 0; i < count; i++) {
          const d = this.add.image(x, y - 6, 'mm_donut').setDepth(63);
          const ang = (i / count) * Math.PI * 2;
          this.tweens.add({
            targets: d, x: Math.round(x + Math.cos(ang) * (this.still ? 10 : 30)), y: Math.round(y + Math.sin(ang) * 16 + 4),
            duration: 380, ease: 'Quad.easeOut',
            onComplete: () => this.tweens.add({ targets: d, alpha: 0, duration: 700, delay: 500, onComplete: () => d.destroy() }),
          });
        }
        this.fx.burst(x, y, 'sparkle', { count: 5 });
        break;
      }
      case 'lured': {
        const c = s.chasers[e.chaser];
        this.mark(e.chaser, 'mm_mark_heart', 90);
        this.fx.floatText(this.sx(c.x), Math.max(84, this.sy(c.y) - 50), `+${TUNING.toolBonus}`, this.color(e.player));
        audio.sfx('coin', { volume: 0.7 });
        break;
      }
      case 'eatStart':
        audio.sfx('mm_munch');
        break;
      case 'cartRefill': {
        const c = s.carts[e.cart];
        if (c) this.fx.burst(centreX(c.c), centreY(c.r), 'sparkle', { count: 5 });
        break;
      }
      case 'scared': {
        const h = s.heroes[e.player];
        const c = s.chasers[e.chaser];
        const slot = slots[e.player];
        const x = this.sx(h.x);
        const y = this.sy(h.y);
        this.fx.ring(x, y, 0xffffff, 54, 420);
        this.fx.ring(x, y, 0xf9c22b, 34, 320);
        this.fx.shake(3, 140);
        this.hitStop(5);
        this.fx.floatText(this.sx(c.x), Math.max(84, this.sy(c.y) - 50), `+${TUNING.toolBonus}`, this.color(e.player));
        audio.sfx('mm_horn');
        audio.voice(slot.characterId, 'battlecry', { playerIndex: slot.index, priority: 1 });
        break;
      }
      case 'cratePush': {
        const x = centreX(e.fromC);
        const y = centreY(e.fromR);
        const d = this.add.image(x, y + 16, 'mm_dust').setDepth(63);
        this.tweens.add({ targets: d, alpha: 0, y: y + 8, duration: 280, onComplete: () => d.destroy() });
        this.fx.burst(x, y + 14, 'dust', { count: 3 });
        audio.sfx('mm_push');
        break;
      }
      case 'crateBlocked': {
        const cv = lvl?.crates[e.crate];
        const c = s.crates[e.crate];
        if (cv && c) {
          cv.wobble = 8;
          const xmark = this.add.image(centreX(c.c), centreY(c.r) - 22, 'mm_crate_x').setDepth(64);
          this.tweens.add({ targets: xmark, alpha: 0, y: xmark.y - 8, duration: 420, onComplete: () => xmark.destroy() });
        }
        audio.sfx('mm_thud');
        break;
      }
      case 'gateOpen': {
        if (!lvl) break;
        lvl.gateOpenAt = this.tick;
        const x = centreX(e.c);
        const y = centreY(e.r);
        this.fx.flash(0xfbff86, 40);
        this.fx.ring(x, y, 0xfbff86, 70, 500);
        this.fx.ring(x, y, 0xffffff, 40, 360);
        this.fx.burst(x, y, 'confetti', { count: 24 });
        this.fx.burst(x, y, 'sparkle', { count: 10 });
        this.fx.shake(4, 220);
        audio.sfx('mm_gate');
        this.banner?.destroy();
        this.fx.floatText(Math.max(100, Math.min(860, x)), Math.max(90, y - 22), t('maze.gate_open'), PAL.good);
        break;
      }
      case 'gateCountdown':
        audio.sfx('mm_tick');
        if (e.secondsLeft <= 5 && this.countText) {
          this.countText.setText(String(e.secondsLeft));
          this.countAge = 0;
        }
        break;
      case 'exit': {
        const slot = slots[e.player];
        const v = this.heroes[e.player];
        const h = s.heroes[e.player];
        v.dash = 16;
        v.dashDir = lvl?.exitDir ?? 'up';
        this.fx.floatText(this.sx(h.x), Math.max(84, this.sy(h.y) - 40), `+${e.bonus}`, PLAYER_COLORS[slot.index]);
        this.fx.burst(this.sx(h.x), this.sy(h.y), 'confetti', { count: 14 });
        audio.sfx('mm_exit');
        audio.voice(slot.characterId, 'victory', { playerIndex: slot.index, priority: 2 });
        break;
      }
      case 'levelEnd': {
        this.card?.destroy();
        if (lvl) lvl.arrow.setVisible(false);
        this.card = new ScoreCardView(
          this, e.cards, slots, e.reason, e.level + 1, e.lastLevel, e.mostTracks,
          (seat) => this.cantCatch(seat),
        );
        audio.sfx(e.reason === 'exit' ? 'win' : 'lose', { volume: 0.7 });
        if (e.reason === 'outOfLives') audio.announce('game_over', { priority: 2 });
        else if (e.mostTracks.length === 1 && s.mode === 'versus') {
          const slot = slots[e.mostTracks[0]];
          audio.voice(slot.characterId, 'cheer', { playerIndex: slot.index, priority: 1 });
        }
        break;
      }
      case 'matchEnd':
      case 'eatEnd':
      case 'scareEnd':
        break;
    }
  }

  private cantCatch(seats: number[]): void {
    this.bonusBanner?.destroy();
    this.bonusBanner = new Banner(this, t('maze.cant_catch'), {
      subtitle: seats.map(i => `P${this.seatSlot[i] + 1}`).join('   '),
      ms: 1100, y: 35, sfx: 'cheer', depth: 95, color: PAL.focus,
    });
  }

  // ---- drawing -----------------------------------------------------------------

  protected draw(alpha: number, _dtMs: number): void {
    const s = this.sim.state;
    this.still = settings.get('reducedMotion');
    const a = this.phase === 'playing' ? alpha : 1;
    this.drawHeroes(s, a);
    this.drawChasers(s, a);
    this.drawObjects(s, a);
    this.hud.update(s);
    if (this.card && s.phase === 'intermission') {
      const age = TUNING.intermissionTicks - s.phaseTicks;
      this.card.update(age, age >= TUNING.intermissionSkipTicks, s.phaseTicks);
    } else if (this.card && s.phase === 'over') {
      this.card.destroy();
      this.card = null;
      this.bonusBanner?.destroy();
    }
    if (this.countText && this.countAge < 50) {
      if (this.phase === 'playing') this.countAge++;
      this.countText.setAlpha(Math.max(0, 1 - this.countAge / 50));
    }
  }

  private lerp(a: number, b: number, k: number): number {
    return Math.abs(b - a) > 60 ? b : a + (b - a) * k;
  }

  private heroAnim(h: HeroState, s: MazeState, v: HeroView): CharacterAnim {
    if (h.status === 'caught') return v.lastWait > 0 && h.waitTicks > TUNING.caughtWaitTicks - 28 ? 'hurt' : 'ko';
    if (s.phase === 'intermission') return s.lastCards && this.isWinner(h.index, s) ? 'victory' : 'idle';
    return h.moving ? 'run' : 'idle';
  }

  private isWinner(seat: number, s: MazeState): boolean {
    const cards = s.lastCards;
    if (!cards) return false;
    const best = Math.max(...cards.map((c) => c.tracks));
    return cards[seat].tracks === best || s.heroes[seat].exited;
  }

  private drawHeroes(s: MazeState, a: number): void {
    s.heroes.forEach((h, i) => {
      const v = this.heroes[i];
      const sp = v.sprite;
      v.ring.clear();
      let x = this.lerp(v.px, h.x, a);
      let y = this.lerp(v.py, h.y, a);
      let visible = h.status !== 'out';
      if (v.dash > 0) {
        const k = 1 - v.dash / 16;
        const dx = v.dashDir === 'left' ? -1 : v.dashDir === 'right' ? 1 : 0;
        const dy = v.dashDir === 'up' ? -1 : v.dashDir === 'down' ? 1 : 0;
        x = h.x + dx * 46 * k;
        y = h.y + dy * 46 * k;
        visible = k < 0.9;
        v.dash--;
      }
      sp.setVisible(visible);
      if (!visible) {
        v.box.setVisible(false);
        v.horn.setVisible(false);
        return;
      }
      if (h.dir === 'left') v.facing = -1;
      else if (h.dir === 'right') v.facing = 1;
      sp.setFacing(v.facing);
      sp.setPos(this.sx(x), this.sy(y) + FEET);
      sp.setDepthByY();
      const anim = v.dash > 0 ? 'run' : this.heroAnim(h, s, v);
      sp.play(anim);
      // blink while invulnerable after the pen
      const pulse = this.still || !settings.get('flashes') ? 0.8 : 0.83 + Math.sin(this.tick / 6) * 0.15;
      sp.setGhost(h.graceTicks > 0 && !h.inPen ? pulse : 1);
      this.placeTag(sp, i, h.disguiseTicks > 0);
      // cardboard box: the hero hides under it and it shuffles
      const boxed = h.disguiseTicks > 0 && h.status === 'active';
      sp.body.setVisible(!boxed);
      v.box.setVisible(boxed);
      if (boxed) {
        v.box.setAlpha(h.disguiseTicks < 60 ? 0.7 + 0.3 * pulse : 1);
        const shuffle = h.moving && !this.still ? (Math.floor(this.tick / 6) % 2) * 2 - 1 : 0;
        v.box.setPosition(Math.round(this.sx(x)) + shuffle, Math.round(this.sy(y)) + FEET + (h.moving ? Math.abs(shuffle) * -1 : 0));
        v.box.setDepth(depthY(this.sy(y) + FEET) + 0.2);
        v.box.setFlipX(v.facing < 0);
      }
      v.horn.setVisible(h.hasHorn);
      if (h.hasHorn) v.horn.setPosition(Math.round(this.sx(x)) + 20, Math.round(this.sy(y)) - 30 + (Math.floor(this.tick / 20) % 2));
      if (h.status === 'caught') this.drawCaughtRing(v, this.sx(h.x), this.sy(h.y) + FEET, h, this.seatSlot[i]);
    });
  }

  /** Keep tags clear of the HUD, even when several heroes share one tile. */
  private placeTag(sp: CharacterSprite, seat: number, boxed: boolean): void {
    const tag = sp.tag;
    if (!tag) return;
    tag.setAlpha(1).setDepth(76 + seat);
    const tip = sp.y - (boxed ? 37 : 61);
    const topLane = tip - tag.tagHeight < 39;
    const y = Math.max(39 + tag.tagHeight, tip);
    const x = topLane ? sp.x + (sp.x < 480 ? -32 : 32) : sp.x;
    const gap = tag.tagWidth + 2;
    for (const offset of [0, -1, 1, -2, 2, -3, 3]) {
      const tx = x + offset * gap;
      if (tx < 20 || tx > GAME_W - 20) continue;
      let free = true;
      for (let j = 0; j < seat; j++) {
        const other = this.heroes[j].sprite.tag;
        if (other?.visible && Math.abs(other.x - tx) < gap && Math.abs(other.y - y) < tag.tagHeight) free = false;
      }
      if (free) {
        tag.setPosition(tx, y);
        return;
      }
    }
  }

  /** "Take five!" timer: a ring of dots around the pen fills over the wait. */
  private drawCaughtRing(v: HeroView, cx: number, cy: number, h: HeroState, slotIndex: number): void {
    const g = v.ring;
    const n = 24;
    const filled = Math.round((1 - h.waitTicks / TUNING.caughtWaitTicks) * n);
    for (let k = 0; k < n; k++) {
      const ang = -Math.PI / 2 + (k / n) * Math.PI * 2;
      const x = Math.round(cx + Math.cos(ang) * 24);
      const y = Math.round(cy - 14 + Math.sin(ang) * 24);
      g.fillStyle(PAL.ink, 1).fillRect(x - 2, y - 2, 4, 4);
      g.fillStyle(k < filled ? PLAYER_COLORS[slotIndex] : 0x7f708a, 1).fillRect(x - 1, y - 1, 2, 2);
    }
  }

  private drawChasers(s: MazeState, a: number): void {
    s.chasers.forEach((c, i) => this.drawChaser(s, c, this.chasers[i], a));
  }

  private drawChaser(s: MazeState, c: ChaserState, v: ChaserView, a: number): void {
    // Only the next guard in line is visible inside the shared hatch.
    const queued = c.mode === 'waiting' && s.chasers.some(other => other.index < c.index
      && Math.abs(other.x - c.x) < 38 && Math.abs(other.y - c.y) < 50);
    v.body.setVisible(!queued);
    v.shadow.setVisible(!queued);
    v.mark.setVisible(false);
    if (queued) {
      v.ring.setVisible(false);
      v.chev.setVisible(false);
      v.bubble.setVisible(false);
      v.donut.setVisible(false);
      v.aim?.setVisible(false);
      v.stars.forEach(st => st.setVisible(false));
      return;
    }
    const drone = c.kind === 'air';
    const x = Math.round(this.sx(this.lerp(v.px, c.x, a)));
    const yc = Math.round(this.sy(this.lerp(v.py, c.y, a)));
    const feet = yc + FEET + 2;
    if (c.dir === 'left') v.facing = -1;
    else if (c.dir === 'right') v.facing = 1;
    const harmless = c.mode === 'waiting' || c.mode === 'lured' || c.mode === 'eating' || c.mode === 'scared';
    const walking = c.dir !== null && c.mode !== 'eating' && c.mode !== 'waiting' && c.mode !== 'hover';
    const animated = drone ? !this.still : walking;
    const frame = animated ? Math.floor(this.tick / (drone ? 3 : 8)) % 2 : 0;
    const lock = drone && c.mode === 'hover' && c.modeTicks <= 22;
    const base = c.id === 'bulldog' ? 'mm_bulldog' : c.id === 'ambusher' ? 'mm_ambusher' : lock ? 'mm_hawk_lock' : 'mm_hawk';
    const pose = `${base}_${frame}`;
    if (v.body.texture.key !== pose) v.body.setTexture(pose);
    v.body.setFlipX(v.facing < 0);
    // harmless guards are dim and calm; hunters stay saturated
    if (c.mode === 'waiting') v.body.setTint(0x9babb2).setAlpha(0.8);
    else if (c.mode === 'scared') v.body.setTint(0xc7dcd0).setAlpha(1);
    else v.body.clearTint().setAlpha(1);
    const bob = this.still ? 0 : drone ? 4 + (Math.floor(this.tick / 14) % 2) * 2 : walking && frame === 1 ? 1 : 0;
    const eatBob = !this.still && c.mode === 'eating' ? (Math.floor(this.tick / 6) % 2) : 0;
    if (drone) {
      v.body.setPosition(x, feet - 20 - bob);
      v.body.setDepth(58);
      v.shadow.setPosition(x, feet).setAlpha(0.6);
    } else {
      v.body.setPosition(x, feet - bob - eatBob);
      v.body.setDepth(depthY(feet));
      v.shadow.setPosition(x, feet).setAlpha(1);
    }
    const headY = drone ? feet - 20 - bob - 24 : feet - 56;
    // danger ring under hunters, calm dashes under harmless ones
    const ring = harmless ? 'mm_calm_ring' : 'mm_danger_ring';
    if (v.ring.texture.key !== ring) v.ring.setTexture(ring);
    v.ring.setPosition(x, feet - 1).setVisible(c.mode !== 'waiting');
    v.ring.setAlpha(harmless ? 0.8 : 0.7 + 0.3 * Math.abs(Math.sin(this.tick / 14)));
    // facing chevron on the floor ahead of a hunting guard
    const showChev = !drone && !harmless && c.dir !== null;
    v.chev.setVisible(showChev);
    if (showChev && c.dir) {
      const dx = c.dir === 'left' ? -1 : c.dir === 'right' ? 1 : 0;
      const dy = c.dir === 'up' ? -1 : c.dir === 'down' ? 1 : 0;
      const nudge = this.still ? 0 : Math.floor(this.tick / 10) % 2;
      v.chev.setTexture(`mm_chev_${c.dir}`).setPosition(x + dx * (24 + nudge * 2), dy < 0 ? Math.max(47, feet - 62 - nudge * 2) : feet - 4 + dy * (14 + nudge * 2));
    }
    // who is it hunting
    const hunting = c.targetPlayer >= 0 && (c.mode === 'chase' || c.mode === 'hover' || c.mode === 'sweep');
    v.bubble.setVisible(hunting);
    if (hunting) {
      v.bubble.setTexture(`mm_target_p${this.seatSlot[c.targetPlayer] + 1}`);
      v.bubble.setPosition(headY < 70 || c.dir === 'up' ? x - 30 : x, Math.max(66, headY - 2));
    }
    // event marker first, then mode marker
    let markKey: string | null = null;
    if (this.tick < v.markUntil) markKey = v.markKey;
    else if (c.mode === 'waiting') markKey = 'mm_mark_zzz';
    else if (c.mode === 'eating' || c.mode === 'lured') markKey = 'mm_mark_heart';
    else if (lock) markKey = 'mm_mark_alert';
    v.mark.setVisible(markKey !== null);
    if (markKey) {
      const pop = !this.still && this.tick < v.markUntil ? Math.abs(Math.sin((this.tick - (v.markUntil - 50)) / 4)) * 3 : 0;
      v.mark.setTexture(markKey).setPosition(headY < 60 ? x + 26 : hunting ? x + 20 : x, Math.max(56, headY + 3 - Math.round(pop)));
    }
    // stun stars circle the head of a scared chaser
    const scared = c.mode === 'scared';
    v.stars.forEach((st, k) => {
      st.setVisible(scared);
      if (scared) {
        const ang = (this.still ? 0 : this.tick) * 0.14 + k * 2.09;
        st.setPosition(x + Math.round(Math.cos(ang) * 12), headY + 14 + Math.round(Math.sin(ang) * 3));
      }
    });
    v.donut.setVisible(c.mode === 'eating');
    if (c.mode === 'eating') v.donut.setPosition(x + 10 * v.facing, feet - 28 + (Math.floor(this.tick / 6) % 2) * 3);
    // drone: lock-on crosshair on the fixed aim point of the sweep
    if (v.aim) {
      const aiming = c.mode === 'sweep';
      v.aim.setVisible(aiming);
      if (aiming) v.aim.setTexture(`mm_crosshair_${this.still || !settings.get('flashes') ? 0 : Math.floor(this.tick / 12) % 2}`).setPosition(this.sx(c.aimX), this.sy(c.aimY));
    }
  }

  private drawObjects(s: MazeState, _a: number): void {
    const lvl = this.lvl;
    if (!lvl) return;
    const bob = (seed: number): number => this.still ? 0 : Math.round(Math.abs(Math.sin((this.tick + seed) / 22)) * 3);
    s.pickups.forEach((p, i) => {
      const v = lvl.pickups[i];
      if (!v) return;
      v.img.setVisible(p.present);
      v.glow.setVisible(p.present).setAlpha(0.6 + 0.4 * Math.abs(Math.sin((this.tick + v.seed) / 20)));
      if (p.present) {
        v.img.setPosition(centreX(p.c), centreY(p.r) - 2 - bob(v.seed));
      }
    });
    s.carts.forEach((c, i) => {
      const v = lvl.carts[i];
      v.img.setY(centreY(c.r) - (c.full ? bob(i * 12) : 0));
      if (v.full !== c.full) {
        v.full = c.full;
        v.img.setTexture(`mm_cart_${c.full ? 'full' : 'empty'}_${lvl.theme}`);
      }
    });
    s.crates.forEach((c, i) => {
      const v = lvl.crates[i];
      if (!v) return;
      const k = c.slideTicks > 0 ? 1 - c.slideTicks / TUNING.crateSlideTicks : 1;
      const fx = c.fromC + (c.c - c.fromC) * k;
      const fy = c.fromR + (c.r - c.fromR) * k;
      let wob = 0;
      if (!this.still && v.wobble > 0) {
        wob = (v.wobble % 2 === 0 ? 2 : -2);
        if (this.tick % 2 === 0) v.wobble--;
      }
      v.img.setPosition(Math.round(centreX(fx)) + wob, Math.round(centreY(fy)));
      v.img.setDepth(depthY(centreY(fy) + 24));
    });
    // exit gate opens frame by frame, then the arrow bounces
    if (lvl.gateOpenAt >= 0 || s.gateOpen) {
      if (lvl.gateOpenAt < 0) lvl.gateOpenAt = this.tick;
      const f = Math.min(GATE_FRAMES - 1, Math.floor((this.tick - lvl.gateOpenAt) / 6));
      const key = gateKey(lvl.theme, lvl.exitDir, f);
      if (lvl.gate.texture.key !== key) lvl.gate.setTexture(key);
      const showArrow = f >= GATE_FRAMES - 1 && s.phase === 'play';
      lvl.arrow.setVisible(showArrow);
      if (showArrow) {
        const dx = lvl.exitDir === 'left' ? -1 : lvl.exitDir === 'right' ? 1 : 0;
        const dy = lvl.exitDir === 'up' ? -1 : lvl.exitDir === 'down' ? 1 : 0;
        const b = !this.still && Math.floor(this.tick / 8) % 2 ? 3 : 0;
        lvl.arrow.setPosition(centreX(s.maze.exitMouth.c) + dx * b, centreY(s.maze.exitMouth.r) + dy * b);
      }
    }
  }
}
