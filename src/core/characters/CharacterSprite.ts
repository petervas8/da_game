/**
 * A hero on screen (ARCHITECTURE 4.9): feet-anchored sprite, facing flip, ground shadow with a
 * player-colour rim, coloured ground ring, head tag, idle bob, hit flash and y-sorted depth.
 * Every game uses it so heroes look and move the same everywhere.
 *
 * Depths (ARCHITECTURE 7): shadow + ring 18 (floor band), body 20-59 by y, tag 70-73.
 */
import * as Phaser from 'phaser';
import { CHARACTER_ANIMS, GAME_H, PLAYER_COLORS, type PlayerSlot } from '@/core/contracts';
import { settings } from '@/core/settings';
import { PAL } from '@/core/ui/palette';
import { ellipseMask, ensureTexture } from '@/core/ui/pixelTex';
import { PlayerTag } from '@/core/ui/PlayerTag';
import { CHARACTER_SCALES, animKey, registerCharacterAnims, type CharacterAnim, type CharacterScale } from './anims';
import { heroTextureKey, onHdReady, requestHdHeroes } from './hd';

export interface CharacterSpriteOptions {
  /** Head tag (P-number + shape). Default true for seats, false for plain characters. */
  tag?: boolean;
  /** Ground shadow. Default true. */
  shadow?: boolean;
  /** Coloured ground ring. Default true for seats. */
  ring?: boolean;
  /** 1 px idle bob. Default true (off with reduced motion). */
  bob?: boolean;
  /** Override the y-sort band. */
  depthBase?: number;
  /**
   * `'mini'` uses the 64 px hero atlas (`<id>_mini`) with a smaller shadow, ring and tag height
   * (Maze Mayhem, Chaos Crew). Default `'full'`. The mini atlas must be loaded with
   * `loadMiniCharacterAssets`; a missing one gets a stand-in.
   */
  scale?: CharacterScale;
}

/** Ground marks per scale. The mini sizes are 2/3 of the full ones, on whole pixels. */
const MARKS = {
  full: { shadowW: 30, shadowH: 8, ringW: 40, ringH: 12, tagAbove: 66 },
  mini: { shadowW: 20, shadowH: 6, ringW: 28, ringH: 8, tagAbove: 46 },
} as const;
const FLASH_MS = 34; // 2 ticks
const BOB_MS = 900;

function shadowTexture(scene: Phaser.Scene, playerIndex: number | null, scale: CharacterScale): string {
  const { shadowW: SHADOW_W, shadowH: SHADOW_H } = MARKS[scale];
  const tail = scale === 'mini' ? '_mini' : '';
  const key = (playerIndex === null ? 'aa_shadow' : `aa_shadow_${playerIndex}`) + tail;
  return ensureTexture(scene, key, SHADOW_W, SHADOW_H, (p) => {
    const m = ellipseMask(SHADOW_W, SHADOW_H);
    // flat ink at 35% (ART_BIBLE 4) with a 1 px player-colour rim (ART_BIBLE 7)
    p.mask(m, PAL.ink, undefined, 0, 0, 0.35);
    if (playerIndex !== null) {
      for (let y = 0; y < SHADOW_H; y++) {
        for (let x = 0; x < SHADOW_W; x++) {
          if (!m[y][x]) continue;
          const edge = !m[y - 1]?.[x] || !m[y + 1]?.[x] || !m[y]?.[x - 1] || !m[y]?.[x + 1];
          if (edge) p.px(x, y, PLAYER_COLORS[playerIndex], 0.9);
        }
      }
    }
  });
}

function ringTexture(scene: Phaser.Scene, playerIndex: number, scale: CharacterScale): string {
  const { ringW: RING_W, ringH: RING_H } = MARKS[scale];
  return ensureTexture(scene, `aa_ring_${playerIndex}${scale === 'mini' ? '_mini' : ''}`, RING_W, RING_H, (p) => {
    const outer = ellipseMask(RING_W, RING_H);
    const inner = ellipseMask(RING_W - 4, RING_H - 4);
    for (let y = 0; y < RING_H; y++) {
      for (let x = 0; x < RING_W; x++) {
        if (!outer[y][x]) continue;
        const inside = inner[y - 2]?.[x - 2] === true;
        if (!inside) p.px(x, y, PLAYER_COLORS[playerIndex]);
      }
    }
  });
}

function isSlot(v: PlayerSlot | { characterId: string; variant?: number }): v is PlayerSlot {
  return typeof (v as PlayerSlot).index === 'number';
}

export class CharacterSprite {
  readonly scene: Phaser.Scene;
  readonly body: Phaser.GameObjects.Sprite;
  readonly shadow: Phaser.GameObjects.Image | null;
  readonly ring: Phaser.GameObjects.Image | null;
  readonly tag: PlayerTag | null;
  readonly playerIndex: number | null;
  readonly scale: CharacterScale;
  characterId: string;
  variant: number;
  x = 0;
  y = 0;
  facing: 1 | -1 = 1;
  private texKey: string;
  private current: CharacterAnim | null = null;
  private flashLeft = 0;
  private bob: boolean;
  private bobOffset = 0;
  private lift = 0;
  private readonly depthBase: number;
  private destroyed = false;

  constructor(
    scene: Phaser.Scene,
    who: PlayerSlot | { characterId: string; variant?: number },
    opts: CharacterSpriteOptions = {},
  ) {
    this.scene = scene;
    const seat = isSlot(who);
    this.playerIndex = seat ? who.index : null;
    this.characterId = who.characterId;
    this.variant = seat ? who.variant : who.variant ?? 0;
    this.scale = opts.scale ?? 'full';
    this.bob = opts.bob ?? true;
    this.depthBase = opts.depthBase ?? 20;
    registerCharacterAnims(scene, this.scale); // no-op after the first call; covers scenes started without Preload
    this.texKey = heroTextureKey(scene, this.scale, this.characterId, this.variant);

    this.shadow = opts.shadow ?? true
      ? scene.add.image(0, 0, shadowTexture(scene, this.playerIndex, this.scale)).setDepth(18)
      : null;
    this.ring = this.playerIndex !== null && (opts.ring ?? true)
      ? scene.add.image(0, 0, ringTexture(scene, this.playerIndex, this.scale)).setDepth(17)
      : null;
    this.body = scene.add.sprite(0, 0, this.texKey, 'idle_0');
    // Feet anchor inside the cell: (48, 88) of 96 px, or (32, 59) of 64 px for the mini hero.
    const cell = CHARACTER_SCALES[this.scale];
    this.body.setOrigin(cell.feetX / cell.cell, cell.feetY / cell.cell);
    this.tag = this.playerIndex !== null && (opts.tag ?? true) ? new PlayerTag(scene, this.playerIndex) : null;
    this.play('idle');
    this.setDepthByY();

    // Graphics: HD. Ask for this hero's HD art (no-op in Pixel mode) and swap to it once it is ready.
    requestHdHeroes(scene, [{ characterId: this.characterId, variant: this.variant }], [this.scale]);
    onHdReady(scene, this.onHdReady);

    scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
  }

  /** Feet position, snapped to whole pixels. */
  setPos(x: number, y: number): this {
    this.x = Math.round(x);
    this.y = Math.round(y);
    this.layout();
    return this;
  }

  /** Raise the body above its shadow (jumps, hops) without moving the shadow. */
  setLift(px: number): this {
    this.lift = Math.round(px);
    this.layout();
    return this;
  }

  setFacing(dir: 1 | -1): this {
    if (dir === this.facing) return this;
    this.facing = dir;
    this.body.setFlipX(dir < 0);
    return this;
  }

  play(anim: CharacterAnim, restart = false): this {
    if (!CHARACTER_ANIMS[anim]) return this;
    if (!restart && this.current === anim) return this;
    this.current = anim;
    this.body.play(animKey(this.texKey, anim), !restart);
    if (restart) this.body.anims.restart();
    return this;
  }

  get anim(): CharacterAnim | null {
    return this.current;
  }

  /** White for 2 ticks. */
  hitFlash(): this {
    this.flashLeft = FLASH_MS;
    this.body.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    return this;
  }

  /** Semi-transparent (respawn invulnerability, ghosts). 1 = normal. */
  setGhost(alpha: number): this {
    this.body.setAlpha(alpha);
    this.tag?.setAlpha(Math.max(alpha, 0.6));
    return this;
  }

  /** Depth inside the world band (20-59) by feet y, so lower heroes draw in front. */
  setDepthByY(): this {
    const k = Math.max(0, Math.min(1, this.y / GAME_H));
    this.body.setDepth(this.depthBase + k * 39);
    return this;
  }

  setVisible(v: boolean): this {
    this.body.setVisible(v);
    this.shadow?.setVisible(v);
    this.ring?.setVisible(v);
    this.tag?.setVisible(v);
    return this;
  }

  /** Swap hero or palette (character select previews). */
  setCharacter(characterId: string, variant = 0): this {
    this.characterId = characterId;
    this.variant = variant;
    this.texKey = heroTextureKey(this.scene, this.scale, characterId, variant);
    requestHdHeroes(this.scene, [{ characterId, variant }], [this.scale]);
    const anim = this.current ?? 'idle';
    this.current = null;
    this.body.setTexture(this.texKey, 'idle_0');
    return this.play(anim);
  }

  private readonly onHdReady = (): void => {
    if (this.destroyed) return;
    const key = heroTextureKey(this.scene, this.scale, this.characterId, this.variant);
    if (key === this.texKey) return;
    // Keep the pose and frame progress: same frame names in both atlases.
    const frame = this.body.frame.name;
    const progress = this.body.anims.getProgress();
    this.setCharacter(this.characterId, this.variant);
    if (this.body.anims.currentAnim) this.body.anims.setProgress(progress);
    else this.body.setFrame(frame);
  };

  private layout(): void {
    this.body.setPosition(this.x, this.y - this.lift - this.bobOffset);
    this.shadow?.setPosition(this.x, this.y);
    this.ring?.setPosition(this.x, this.y);
    this.tag?.setPosition(this.x, this.y - this.lift - MARKS[this.scale].tagAbove);
  }

  private update(time: number, delta: number): void {
    if (this.flashLeft > 0) {
      this.flashLeft -= delta;
      if (this.flashLeft <= 0) this.body.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    }
    const bobbing = this.bob && this.current === 'idle' && !settings.get('reducedMotion');
    const phase = this.playerIndex ?? 0;
    const off = bobbing ? (Math.floor((time + phase * 230) / (BOB_MS / 2)) % 2) : 0;
    if (off !== this.bobOffset) {
      this.bobOffset = off;
      this.layout();
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this);
    this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    this.body.destroy();
    this.shadow?.destroy();
    this.ring?.destroy();
    this.tag?.destroy();
  }
}
