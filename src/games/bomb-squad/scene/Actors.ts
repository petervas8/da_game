/**
 * Heroes and bombs on the board. Interpolates positions between sim ticks (snapshot before each
 * step), picks hero animations from state, and pulses bombs faster as their fuse runs out.
 */
import * as Phaser from 'phaser';
import { GAME_H, type PlayerSlot } from '@/core/contracts';
import { CharacterSprite } from '@/core/characters';
import type { Fx } from '@/core/fx';
import { popActor } from '@/core/fx';
import { settings } from '@/core/settings';
import { TUNING } from '../data/tuning';
import type { Bomb, BombPlayer, BombState } from '../sim';
import { SPRITES } from '../assets';
import { OX, OY } from './Field';

/** Hero feet sit this far below the hitbox centre (ART_NEEDS: hitbox centre + 14). */
const FEET = 14;
const KO_HIDE_MS = 1300;

interface HeroView {
  sprite: CharacterSprite;
  bubble: Phaser.GameObjects.Image;
  px: number;
  py: number;
  snap: boolean;
  actionUntil: number;
  diedAt: number;
  winner: boolean;
  slideFx: number;
}

interface BombView {
  body: Phaser.GameObjects.Image;
  band: Phaser.GameObjects.Image;
  px: number;
  py: number;
  phase: number;
  born: number;
  dust: number;
  seen: boolean;
}

export class Actors {
  readonly heroes: HeroView[];
  private readonly bombs = new Map<number, BombView>();

  constructor(private readonly scene: Phaser.Scene, private readonly fx: Fx, players: readonly PlayerSlot[]) {
    this.heroes = players.map((slot) => ({
      sprite: new CharacterSprite(scene, slot),
      bubble: scene.add.image(0, 0, SPRITES, 'shield_bubble_0').setVisible(false),
      px: 0, py: 0, snap: true, actionUntil: 0, diedAt: -1, winner: false, slideFx: 0,
    }));
    for (const h of this.heroes) popActor(scene, h.sprite.body);
  }

  /** New round: everyone back, standing, no bombs. */
  reset(s: BombState): void {
    for (const b of this.bombs.values()) this.dropBomb(b);
    this.bombs.clear();
    s.players.forEach((p, i) => {
      const h = this.heroes[i];
      h.snap = true;
      h.diedAt = -1;
      h.winner = false;
      h.actionUntil = 0;
      h.sprite.setVisible(true).setGhost(1).play('idle', true);
      h.sprite.setFacing(p.corner === 1 || p.corner === 2 ? -1 : 1);
    });
  }

  /** Copy positions right before a sim step. */
  snapshot(s: BombState): void {
    s.players.forEach((p, i) => {
      const h = this.heroes[i];
      h.px = p.x;
      h.py = p.y;
      h.snap = false;
    });
    for (const b of s.bombs) {
      const v = this.bombs.get(b.id);
      if (v) {
        v.px = b.x;
        v.py = b.y;
      }
    }
  }

  snapHero(i: number): void {
    const h = this.heroes[i];
    if (h) h.snap = true;
  }

  snapBomb(id: number): void {
    const v = this.bombs.get(id);
    if (v) v.seen = false;
  }

  action(i: number, now: number): void {
    const h = this.heroes[i];
    if (h) h.actionUntil = now + 220;
  }

  died(i: number, now: number): void {
    const h = this.heroes[i];
    if (!h) return;
    h.diedAt = now;
    h.sprite.play('ko', true);
    if (settings.get('flashes')) h.sprite.hitFlash();
  }

  setWinner(i: number): void {
    const h = this.heroes[i];
    if (h) h.winner = true;
  }

  /** Body centre on screen (for FX). */
  bodyAt(i: number): { x: number; y: number } {
    const h = this.heroes[i];
    return { x: h.sprite.x, y: h.sprite.y - 24 };
  }

  draw(s: BombState, alpha: number, now: number): void {
    const still = settings.get('reducedMotion');
    s.players.forEach((p, i) => this.drawHero(p, this.heroes[i], alpha, now, still, s.phase === 'end'));
    this.spaceTags();
    this.drawBombs(s.bombs, alpha, now, still);
  }

  /** Heroes can share a tile. Keep all four tags readable, including beside the clock. */
  private spaceTags(): void {
    for (let i = 0; i < this.heroes.length; i++) {
      const tag = this.heroes[i].sprite.tag;
      if (!tag?.visible) continue;
      tag.y = Math.max(tag.y, tag.tagHeight + 3);
      const step = tag.tagWidth + 2;
      for (let n = 0; n <= 8; n++) {
        const x = this.heroes[i].sprite.x + (n % 2 ? -1 : 1) * Math.ceil(n / 2) * step;
        if (x < OX + step / 2 || x > OX + 720 - step / 2) continue;
        if (tag.y - tag.tagHeight < 50 && Math.abs(x - 480) < 64 + step / 2) continue;
        let free = true;
        for (let j = 0; j < i; j++) {
          const other = this.heroes[j].sprite.tag;
          if (other?.visible && Math.abs(x - other.x) < step && Math.abs(tag.y - other.y) < tag.tagHeight) {
            free = false;
            break;
          }
        }
        if (free) {
          tag.x = x;
          break;
        }
      }
    }
  }

  private drawHero(p: BombPlayer, h: HeroView, alpha: number, now: number, still: boolean, roundOver: boolean): void {
    const a = h.snap ? 1 : alpha;
    const x = h.px + (p.x - h.px) * a;
    const y = h.py + (p.y - h.py) * a;
    const sp = h.sprite;
    sp.setPos(OX + x, OY + y + FEET).setDepthByY();
    if (!p.alive) {
      h.bubble.setVisible(false);
      if (h.diedAt < 0) {
        sp.setVisible(false);
        return;
      }
      const age = now - h.diedAt;
      if (age > KO_HIDE_MS) sp.setVisible(false);
      else if (age > KO_HIDE_MS - 400) sp.setGhost(Math.max(0, (KO_HIDE_MS - age) / 400));
      return;
    }
    if (p.dir === 'left') sp.setFacing(-1);
    else if (p.dir === 'right') sp.setFacing(1);
    if (roundOver && h.winner) sp.play('victory');
    else if (now < h.actionUntil) sp.play('action');
    else if (p.moving && !p.sliding) sp.play('run');
    else sp.play('idle');
    if (p.sliding && p.moving && !still) {
      h.slideFx++;
      if (h.slideFx % 6 === 0) this.fx.burst(sp.x, sp.y, 'spark', { count: 2, tint: 0xffffff });
    }
    // shield bubble around the body; blinks in its last 3 s
    const shield = p.shield > 0;
    const low = !still && settings.get('flashes') && p.shield < 180 && Math.floor(now / 200) % 2 === 0;
    h.bubble.setVisible(shield && !low);
    if (shield) {
      h.bubble.setPosition(sp.x, sp.y - 26).setDepth(sp.body.depth + 0.5);
      h.bubble.setFrame(`shield_bubble_${still ? 0 : Math.floor(now / 200) % 3}`);
    }
  }

  private drawBombs(bombs: readonly Bomb[], alpha: number, now: number, still: boolean): void {
    const alive = new Set<number>();
    for (const b of bombs) {
      alive.add(b.id);
      let v = this.bombs.get(b.id);
      if (!v) {
        v = this.makeBomb(b, now);
        this.bombs.set(b.id, v);
      }
      const a = v.seen ? alpha : 1;
      if (!v.seen) {
        v.px = b.x;
        v.py = b.y;
        v.seen = true;
      }
      const x = Math.round(OX + v.px + (b.x - v.px) * a);
      const y = Math.round(OY + v.py + (b.y - v.py) * a);
      // pulse quickens as the fuse burns: 2 Hz fresh, ~9 Hz at the end
      const left = Math.max(0, Math.min(1, b.fuse / TUNING.fuseTicks));
      const hz = b.chained ? 12 : 2 + 7 * (1 - left);
      v.phase += (hz * 2 * Math.PI * Math.min(50, this.scene.game.loop.delta)) / 1000;
      let sx = 1;
      let sy = 1;
      if (!still) {
        const k = Math.sin(v.phase) * (0.05 + 0.05 * (1 - left));
        sx = 1 + k;
        sy = 1 - k;
        const age = now - v.born;
        if (age < 160) {
          const u = 1 - age / 160;
          sx += 0.35 * u;
          sy -= 0.3 * u;
        }
      }
      const flash = settings.get('flashes') && (b.chained || (b.fuse < 30 && b.fuse % 20 < 6));
      const spark = Math.floor(now / 70) % 3;
      v.body.setFrame(flash ? 'bomb_flash' : `bomb_${spark}`).setPosition(x, y).setScale(sx, sy);
      v.band.setPosition(x, y).setScale(sx, sy).setVisible(!flash);
      const depth = 20 + Math.max(0, Math.min(1, (y + 12) / GAME_H)) * 39;
      v.body.setDepth(depth);
      v.band.setDepth(depth + 0.01);
      if (b.slide && !still) {
        v.dust++;
        if (v.dust % 3 === 0) this.fx.burst(x, y + 14, 'dust', { count: 2 });
      }
    }
    for (const [id, v] of this.bombs) {
      if (alive.has(id)) continue;
      this.dropBomb(v);
      this.bombs.delete(id);
    }
  }

  private makeBomb(b: Bomb, now: number): BombView {
    const owner = this.heroes[b.owner]?.sprite.playerIndex ?? 0;
    const body = this.scene.add.image(0, 0, SPRITES, 'bomb_0');
    popActor(this.scene, body);
    return {
      body,
      band: this.scene.add.image(0, 0, SPRITES, `bomb_band_p${owner + 1}`),
      px: b.x, py: b.y, phase: 0, born: now, dust: 0, seen: true,
    };
  }

  private dropBomb(v: BombView): void {
    v.body.destroy();
    v.band.destroy();
  }

  destroy(): void {
    for (const b of this.bombs.values()) this.dropBomb(b);
    this.bombs.clear();
  }
}
