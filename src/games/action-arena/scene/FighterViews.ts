/**
 * Heroes on screen: one CharacterSprite per sim fighter plus its overlays (block glint, armour glow,
 * status icons, dizzy / dazed stars, freeze block, Bubble ring, respawn pad, dodge afterimages, launch
 * smoke) and the off-screen edge marker. Reads sim state only.
 *
 * v2 combat poses (crouch_0, low_0, kick_0/1, uppercut_0, throw_0) come from the sim's `f.pose` and
 * are resolved through `characterFrame`, so heroes without the combat sheet fall back to base frames.
 */
import * as Phaser from 'phaser';
import { GAME_H, GAME_W, PLAYER_COLORS, type PlayerSlot } from '@/core/contracts';
import { CharacterSprite, characterFrame } from '@/core/characters';
import type { HeroFrame } from '@/core/contracts';
import { popActor, type Fx } from '@/core/fx';
import { t } from '@/core/i18n';
import { settings } from '@/core/settings';
import { heroIconKey } from '@/core/ui/PlayerBadge';
import { PlayerTag } from '@/core/ui/PlayerTag';
import { PAL } from '@/core/ui/palette';
import { text } from '@/core/ui/text';
import type { FighterState, KitDef, StatusKind } from '../sim/types';
import type { ArenaTextures } from './textures';

const STATUS_ORDER: readonly StatusKind[] = ['stun', 'freeze', 'root', 'silence', 'slip', 'burn', 'slow'];
const AFTER_N = 4;
const AFTER_MS = 170;
const EDGE_PAD = 24;
/** Visual-only drop for the respawn entrance (ticks). */
const DROP_TICKS = 14;

interface After {
  img: Phaser.GameObjects.Image;
  age: number;
}

interface View {
  cs: CharacterSprite;
  slot: PlayerSlot;
  color: number;
  height: number;
  px: number;
  py: number;
  shield: Phaser.GameObjects.Image;
  charge: Phaser.GameObjects.Image;
  armor: Phaser.GameObjects.Image;
  status: Phaser.GameObjects.Image;
  dizzy: Phaser.GameObjects.Image;
  freeze: Phaser.GameObjects.Image;
  bubble: Phaser.GameObjects.Image;
  pad: Phaser.GameObjects.Image;
  after: After[];
  afterNext: number;
  spinning: boolean;
  paused: boolean;
  marker: EdgeMarker;
  /** Victory pose forced by the scene at the end. */
  pose: 'victory' | null;
  /** Exact frame forced by the finisher gag ('hidden' hides the hero). */
  frame: HeroFrame | 'hidden' | null;
}

/** Off-screen bubble: hero icon in the player's colour, tag, arrow toward the hero, distance. */
class EdgeMarker {
  readonly c: Phaser.GameObjects.Container;
  private readonly arrow: Phaser.GameObjects.Image;
  private readonly dist: Phaser.GameObjects.BitmapText;
  private readonly tag: PlayerTag;

  constructor(scene: Phaser.Scene, tex: ArenaTextures, slot: PlayerSlot, color: number) {
    this.c = scene.add.container(0, 0).setDepth(78).setVisible(false);
    const g = scene.add.graphics();
    g.fillStyle(PAL.ink, 1).fillRect(-17, -17, 34, 34);
    g.fillStyle(color, 1).fillRect(-16, -16, 32, 32);
    g.fillStyle(PAL.ink, 1).fillRect(-13, -13, 26, 26);
    const icon = scene.add.image(-12, -12, heroIconKey(scene, slot.characterId)).setOrigin(0, 0).setCrop(12, 6, 24, 24);
    icon.setPosition(-24, -18);
    const ref = tex.frame('arena_hud_edge_arrow');
    this.arrow = scene.add.image(0, 0, ref?.key ?? '__WHITE', ref?.frame).setTint(color);
    this.tag = new PlayerTag(scene, slot.index, { pointer: false });
    this.tag.setPosition(-Math.floor(this.tag.tagWidth / 2), 19);
    this.dist = text(scene, 0, -30, '', 'small', { align: 'center', outline: true });
    this.c.add([g, icon, this.arrow, this.tag, this.dist]);
  }

  /** Show at the screen edge toward (x, y); hidden when on screen. */
  update(x: number, y: number, show: boolean): void {
    const off = show && (x < -4 || x > GAME_W + 4 || y < 8 || y > GAME_H);
    this.c.setVisible(off);
    if (!off) return;
    const cx = Phaser.Math.Clamp(x, EDGE_PAD, GAME_W - EDGE_PAD);
    const cy = Phaser.Math.Clamp(y, EDGE_PAD + 14, GAME_H - 96);
    this.c.setPosition(Math.round(cx), Math.round(cy));
    const dx = x - cx;
    const dy = y - cy;
    // Whole quarter turns only, so the arrow stays on the pixel grid.
    let ang = 0;
    if (Math.abs(dx) >= Math.abs(dy)) ang = dx > 0 ? 0 : 180;
    else ang = dy > 0 ? 90 : 270;
    const r = 26;
    this.arrow.setAngle(ang).setPosition(Math.round(Math.cos((ang * Math.PI) / 180) * r), Math.round(Math.sin((ang * Math.PI) / 180) * r));
    const d = Math.round(Math.hypot(dx, dy) / 10);
    this.dist.setText(t('arena.dist', { n: d })).setY(ang === 270 ? 30 : -30);
    this.tag.setY(ang === 90 ? -32 : 19);
    if (ang === 270) this.dist.setY(this.tag.y + 14);
  }

  destroy(): void {
    this.c.destroy();
  }
}

export class FighterViews {
  readonly views: View[];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly tex: ArenaTextures,
    private readonly fx: Fx,
    players: readonly PlayerSlot[],
    kits: readonly KitDef[],
  ) {
    const img = (name: string, depth: number) => {
      const r = tex.frame(name);
      return scene.add.image(0, 0, r?.key ?? '__WHITE', r?.frame).setDepth(depth).setVisible(false);
    };
    this.views = players.map((slot, i) => {
      const cs = new CharacterSprite(scene, slot, { bob: true });
      popActor(scene, cs.body);
      const color = PLAYER_COLORS[slot.index];
      const v: View = {
        cs, slot, color, height: kits[i]?.stats.height ?? 56, px: 0, py: 0,
        shield: img('arena_shield_0', 61).setTint(color),
        charge: img('arena_fx_charge_1', 61),
        armor: img('arena_shield_1', 19).setTint(0xf79617),
        status: img('arena_fx_status_stun', 69),
        dizzy: img('arena_fx_dizzy_0', 62),
        freeze: img('arena_fx_freeze_overlay', 60).setOrigin(0.5, 1),
        bubble: img('arena_bubble_ring_0', 61),
        pad: img('arena_respawn_pad_0', 19).setOrigin(0.5, 0),
        after: Array.from({ length: AFTER_N }, () => ({ img: scene.add.image(0, 0, '__WHITE').setVisible(false).setDepth(19), age: AFTER_MS })),
        afterNext: 0,
        spinning: false,
        paused: false,
        marker: new EdgeMarker(scene, tex, slot, color),
        pose: null,
        frame: null,
      };
      return v;
    });
  }

  /** Remember positions before a sim step (draw interpolates from here). */
  snapshot(fs: readonly FighterState[]): void {
    fs.forEach((f, i) => {
      this.views[i].px = f.x;
      this.views[i].py = f.y;
    });
  }

  /** Per-tick FX that must not depend on the frame rate (trails, afterimages, burn). */
  tick(fs: readonly FighterState[], tickN: number): void {
    fs.forEach((f, i) => {
      const v = this.views[i];
      if (!this.inPlay(f) || f.hitstop > 0) return;
      const launch = Math.hypot(f.lvx, f.lvy);
      if ((f.act === 'tumble' || launch > 5) && tickN % 3 === 0) this.fx.burst(f.x, f.y - v.height / 2, 'smoke', { count: 2 });
      const dodging = f.act === 'roll' || f.act === 'airdodge';
      if ((dodging || launch > 7) && tickN % 3 === 0) this.spawnAfter(v);
      if (f.status.burn > 0 && tickN % 9 === 0) this.fx.burst(f.x, f.y - v.height + 8, 'spark', { tint: 0xf79617, count: 2, angle: 270 });
      if (f.drinkT > 0 && tickN % 14 === 0) this.fx.burst(f.x, f.y - v.height / 2, 'sparkle', { count: 2 });
    });
  }

  private spawnAfter(v: View): void {
    const a = v.after[v.afterNext];
    v.afterNext = (v.afterNext + 1) % AFTER_N;
    const b = v.cs.body;
    a.img.setTexture(b.texture.key, b.frame.name).setOrigin(b.originX, b.originY).setPosition(b.x, b.y)
      .setFlipX(b.flipX).setTint(v.color).setTintMode(Phaser.TintModes.FILL).setVisible(true).setAlpha(0.45);
    a.age = 0;
  }

  private inPlay(f: FighterState): boolean {
    return f.act !== 'ko' && f.act !== 'out' && !f.eliminated;
  }

  /** Force the end pose (winner) or clear it. */
  setPose(i: number, pose: 'victory' | null): void {
    this.views[i].pose = pose;
  }

  /** Force an exact frame (finisher gag steps), 'hidden', or null to follow the sim again. */
  setFrame(i: number, frame: HeroFrame | 'hidden' | null): void {
    const v = this.views[i];
    if (v) v.frame = frame;
  }

  draw(fs: readonly FighterState[], alpha: number, dtMs: number, nowMs: number): void {
    const reduced = settings.get('reducedMotion');
    fs.forEach((f, i) => {
      const v = this.views[i];
      const cs = v.cs;
      // a frame forced by the finisher keeps the loser on screen through the gag's last beat
      const visible = (this.inPlay(f) || (v.frame !== null && f.act === 'ko')) && v.frame !== 'hidden';
      let x = f.x;
      let y = f.y;
      if (Math.abs(f.x - v.px) < 80 && Math.abs(f.y - v.py) < 80) {
        x = v.px + (f.x - v.px) * alpha;
        y = v.py + (f.y - v.py) * alpha;
      }
      if (f.hitstop > 0 && (f.act === 'hitstun' || f.act === 'tumble' || f.act === 'shield')) x += Math.floor(nowMs / 34) % 2 ? 1 : -1;
      let drop = 0;
      if (f.act === 'respawn' && f.actT < DROP_TICKS && !reduced) drop = (DROP_TICKS - f.actT) ** 2 * 1.6;

      cs.setVisible(visible);
      v.marker.update(x, y - v.height / 2, visible);
      this.hideOverlays(v, visible);
      for (const a of v.after) {
        if (!a.img.visible) continue;
        a.age += dtMs;
        if (a.age >= AFTER_MS) a.img.setVisible(false);
        else a.img.setAlpha(0.45 * (1 - a.age / AFTER_MS));
      }
      if (!visible) return;

      cs.setPos(x, y);
      cs.setLift(drop);
      cs.setFacing(f.facing);
      this.pickAnim(v, f);
      // freeze the pose during hit-stop
      if (f.hitstop > 0 && !v.paused) {
        cs.body.anims.pause();
        v.paused = true;
      } else if (f.hitstop <= 0 && v.paused) {
        v.paused = false;
        if (f.anim !== 'attack' && f.anim !== 'special') cs.body.anims.resume();
      }
      // tumble spin (FX, allowed by ART_BIBLE 2): spin around the body centre
      const spin = f.act === 'tumble' && !reduced;
      if (spin !== v.spinning) {
        v.spinning = spin;
        this.scene.tweens.killTweensOf(cs.body);
        cs.body.setScale(1).setOrigin(0.5, spin ? 0.5 : 88 / 96);
        if (!spin) cs.body.setAngle(0);
      }
      if (spin) cs.body.setAngle((f.actT * 26 * f.facing) % 360).setY(cs.y - 40);
      cs.setDepthByY();

      // blink: respawn / get-up protection (3 Hz, never a full flash); dodge i-frames at 50%
      const dodgeInv = (f.act === 'roll' || f.act === 'airdodge') && f.invulnT > 0;
      if (f.blink) cs.setGhost(Math.floor(nowMs / 170) % 2 ? 0.4 : 0.9);
      else cs.setGhost(dodgeInv ? 0.5 : 1);

      const cy = y - v.height / 2 - drop;
      // block: a thin guard glint on the side the hero faces (no bubble: blocking never runs out)
      if (f.act === 'shield') {
        const gy = f.crouching ? y - v.height * 0.32 : cy;
        this.setImg(v.shield, 'arena_shield_4').setPosition(Math.round(x + f.facing * 14), Math.round(gy)).setVisible(true)
          .setAlpha(f.shieldStun > 0 ? 1 : 0.55);
      }
      if (f.chargeLevel > 0 && f.act === 'attack') {
        this.setImg(v.charge, `arena_fx_charge_${Math.min(3, f.chargeLevel)}`)
          .setPosition(Math.round(x + f.facing * 18), Math.round(y - v.height * 0.6)).setVisible(true)
          .setAlpha(reduced ? 1 : 0.7 + 0.3 * (Math.floor(nowMs / 90) % 2));
      }
      if (f.armorT > 0) v.armor.setPosition(Math.round(x), Math.round(cy)).setVisible(true).setAlpha(0.35 + 0.15 * (Math.floor(nowMs / 200) % 2));
      if (f.bubble) this.setImg(v.bubble, `arena_bubble_ring_${Math.floor(nowMs / 300) % 2}`).setPosition(Math.round(x), Math.round(cy)).setVisible(true);
      const dizzy = f.act === 'shieldbreak' || f.act === 'stunned' || f.status.stun > 0;
      if (dizzy) this.setImg(v.dizzy, `arena_fx_dizzy_${Math.floor(nowMs / 120) % 4}`).setPosition(Math.round(x), Math.round(y - v.height - 2)).setVisible(true);
      else if (f.act === 'dazed') this.setImg(v.dizzy, `arena_fx_daze_${Math.floor(nowMs / (reduced ? 400 : 140)) % 4}`).setPosition(Math.round(x), Math.round(y - v.height - 6)).setVisible(true);
      const st = STATUS_ORDER.find((k) => f.status[k] > 0);
      if (st) this.setImg(v.status, `arena_fx_status_${st}`).setPosition(Math.round(x), Math.round(y - drop - 92)).setVisible(true);
      if (f.status.freeze > 0) v.freeze.setPosition(Math.round(x), Math.round(y) + 2).setVisible(true);
      if (f.act === 'respawn') {
        this.setImg(v.pad, `arena_respawn_pad_${Math.floor(nowMs / 280) % 2}`).setPosition(Math.round(f.x), Math.round(f.y)).setVisible(true);
      }
    });
  }

  private setImg(img: Phaser.GameObjects.Image, name: string): Phaser.GameObjects.Image {
    const r = this.tex.frame(name);
    if (r) this.tex.set(img, r);
    return img;
  }

  private hideOverlays(v: View, visible: boolean): void {
    v.shield.setVisible(false);
    v.charge.setVisible(false);
    v.armor.setVisible(false);
    v.status.setVisible(false);
    v.dizzy.setVisible(false);
    v.freeze.setVisible(false);
    v.bubble.setVisible(false);
    v.pad.setVisible(false);
    if (!visible) v.spinning = false;
  }

  private pickAnim(v: View, f: FighterState): void {
    const cs = v.cs;
    const anim = v.pose ?? f.anim;
    // an exact frame: forced by the finisher, or the sim's combat pose (crouch, kicks, uppercut, throw)
    const exact = v.frame && v.frame !== 'hidden' ? v.frame : !v.pose && f.pose ? f.pose : null;
    if (exact) {
      const name = characterFrame(this.scene, cs.body.texture.key, exact);
      cs.play(anim);
      cs.body.anims.pause();
      if (cs.body.frame.name !== name && cs.body.texture.has(name)) cs.body.setFrame(name);
      return;
    }
    if (anim === 'attack' || anim === 'special') {
      cs.play(anim);
      cs.body.anims.pause();
      const name = `${anim}_${f.animFrame > 0 ? 1 : 0}`;
      if (cs.body.frame.name !== name) cs.body.setFrame(name);
      return;
    }
    cs.play(anim);
    if (cs.body.anims.isPaused && !v.paused) cs.body.anims.resume();
  }

  /** Body centre on screen (for FX anchored to a hero). */
  centre(i: number): { x: number; y: number } {
    const v = this.views[i];
    return { x: v.cs.x, y: v.cs.y - v.height / 2 };
  }

  /** Landing squash. Always eases back to scale 1 (Fx.squash keeps the current scale as its base,
   *  which compounds when landings come faster than the tween). */
  squash(i: number): void {
    const v = this.views[i];
    if (!v || v.spinning || settings.get('reducedMotion')) return;
    const b = v.cs.body;
    this.scene.tweens.killTweensOf(b);
    b.setScale(1.15, 0.85);
    this.scene.tweens.add({ targets: b, scaleX: 1, scaleY: 1, duration: 120, ease: 'Back.easeOut' });
  }

  flash(i: number): void {
    this.views[i]?.cs.hitFlash();
  }

  destroy(): void {
    for (const v of this.views) {
      v.marker.destroy();
      v.cs.destroy();
    }
  }
}
