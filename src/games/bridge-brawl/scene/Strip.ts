/**
 * The bridge strip (top 80 px): strip plate, both cliffs, the trophy rock, the planks each racer has
 * laid, and the two heroes. Planks fly up from the broken brick in a short arc, land with dust, then
 * the hero walks one plank forward, so cause and effect are obvious. Purely presentational: the sim
 * only counts steps; this view lags the count on purpose while a plank is in the air.
 */
import type * as Phaser from 'phaser';
import type { PlayerSlot } from '@/core/contracts';
import { CharacterSprite } from '@/core/characters';
import { popActor, quietBackdrop, type Fx } from '@/core/fx';
import { TUNING } from '../data/tuning';
import { settings } from '@/core/settings';
import { hasAsset } from '@/core/assets';
import { audio } from '@/core/audio';
import { STRIP, bridgeStartX, plankX, racerX } from '../data/strip';
import type { ArenaId } from '../data/types';
import { arenaPlates } from '../assets';
import { LOOKS, stripPlate } from './backdrop';
import type { Frames } from './frames';

const D_BG = 1;
const D_SURF = 12;
const D_PLANK = 13;
const D_TROPHY = 21;
const D_FLY = 62;
const FLY_MS = 420;
const WALK_PX_PER_MS = 36 / 230; // one plank in ~14 ticks
const MAX_PLANKS = 10;

interface Flyer {
  img: Phaser.GameObjects.Image;
  side: number;
  fx: number;
  fy: number;
  tx: number;
  ty: number;
  t: number;
}

export class StripView {
  readonly heroes: CharacterSprite[];
  private readonly bg: Phaser.GameObjects.Image;
  private readonly surf: Phaser.GameObjects.Graphics;
  private readonly ghost: Phaser.GameObjects.Graphics;
  private readonly ledges: Phaser.GameObjects.Image[] = [];
  private readonly planks: Phaser.GameObjects.Image[][] = [[], []];
  private readonly posts: Phaser.GameObjects.Image[][] = [[], []];
  private readonly rock: Phaser.GameObjects.Image;
  private readonly trophy: Phaser.GameObjects.Image;
  private readonly shine: Phaser.GameObjects.Image;
  private readonly flyers: Flyer[] = [];
  private readonly freeFly: Phaser.GameObjects.Image[] = [];
  private shown = [0, 0];
  private heroX = [0, 0];
  private steps = 8;
  private clock = 0;
  private finish?: { winner: number | null; trophy: boolean };
  private celebrating = false;
  /** Short reaction poses (hurt on a conceded goal...) that end back in idle. */
  private poseLeft = [0, 0];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly frames: Frames,
    private readonly fx: Fx,
    private readonly slots: readonly PlayerSlot[],
  ) {
    this.bg = scene.add.image(0, 0, '__DEFAULT').setOrigin(0, 0).setDepth(D_BG);
    this.surf = scene.add.graphics().setDepth(D_SURF - 1);
    this.ghost = scene.add.graphics().setDepth(D_SURF);
    this.rock = frames.image(scene, STRIP.rockL, 56, 'strip_canyon_rock').setOrigin(0, 0).setDepth(D_SURF);
    this.trophy = frames.image(scene, 464, 24, 'strip_trophy_0').setOrigin(0, 0).setDepth(D_TROPHY);
    this.shine = frames.image(scene, 0, 0, 'brick_plank_sparkle_0').setDepth(D_TROPHY + 1).setVisible(false);
    for (let s = 0; s < 2; s++) {
      for (let k = 0; k < MAX_PLANKS; k++) {
        this.planks[s].push(frames.image(scene, 0, STRIP.deckY, k % 2 ? 'strip_plank_b' : 'strip_plank_a').setOrigin(0, 0).setDepth(D_PLANK).setVisible(false));
        this.posts[s].push(frames.image(scene, 0, STRIP.deckY - 18, 'strip_rope_post').setOrigin(0, 0).setDepth(D_PLANK - 0.5).setVisible(false));
      }
    }
    this.heroes = slots.map((slot, side) => {
      const h = new CharacterSprite(scene, slot);
      h.setFacing(side === 0 ? 1 : -1);
      popActor(scene, h.body);
      return h;
    });
    // UPDATE_2 pop: the skyline behind the race strip recedes (deck, planks and heroes stay)
    quietBackdrop(scene, { depth: D_BG + 0.5, amount: 0.28, h: TUNING.field.top });
  }

  /** New level: arena look, cliff lengths and empty bridges. */
  build(arena: ArenaId, steps: number): void {
    this.steps = steps;
    this.celebrating = false;
    this.finish = undefined;
    this.poseLeft = [0, 0];
    const plate = arenaPlates(arena).strip;
    const key = this.scene.textures.exists(plate.key) && hasAsset(plate.path) ? plate.key : stripPlate(this.scene, arena);
    this.bg.setTexture(key);
    for (const l of this.ledges) l.destroy();
    this.ledges.length = 0;
    const look = LOOKS[arena];
    this.surf.clear();
    this.ghost.clear();
    for (let side = 0; side < 2; side++) {
      const start = bridgeStartX(side, steps);
      // cliff surface tiles, from the bridge start outwards
      const n = Math.ceil((side === 0 ? start : 960 - start) / STRIP.plankW);
      for (let i = 0; i < n; i++) {
        const x = side === 0 ? start - STRIP.plankW * (i + 1) : start + STRIP.plankW * i;
        const img = this.frames.image(this.scene, x, STRIP.deckY, `strip_${arena}_ledge`).setOrigin(0, 0).setDepth(D_SURF);
        if (side === 1) img.setFlipX(true);
        this.ledges.push(img);
      }
      const post = this.frames.image(this.scene, side === 0 ? start - 12 : start, STRIP.deckY - 8, `strip_${arena}_ledge_end`)
        .setOrigin(0, 0).setDepth(D_SURF + 0.5);
      if (side === 1) post.setFlipX(true);
      this.ledges.push(post);
      // ghost slots: where the remaining planks go (the race track, readable at a glance)
      this.ghost.fillStyle(0xc7dcd0, 0.28);
      for (let k = 0; k < steps; k++) {
        const x = plankX(side, k, steps);
        for (let dx = 1; dx < STRIP.plankW - 1; dx += 4) this.ghost.fillRect(x + dx, STRIP.deckY, 2, 1);
        this.ghost.fillRect(x + 1, STRIP.deckY + 1, 1, 3);
        this.ghost.fillRect(x + STRIP.plankW - 2, STRIP.deckY + 1, 1, 3);
      }
    }
    // field top wall: the strip's last 2 rows are a light edge (ART_NEEDS 2)
    this.surf.fillStyle(0x18141f, 1).fillRect(0, 77, 960, 1);
    this.surf.fillStyle(look.railLight, 1).fillRect(0, 78, 960, 2);
    this.frames.apply(this.rock, `strip_${arena}_rock`);
    this.trophy.setVisible(true).setPosition(464, 24).setScale(1);
    for (let s = 0; s < 2; s++) {
      this.shown[s] = 0;
      this.heroX[s] = racerX(s, 0, steps);
      for (let k = 0; k < MAX_PLANKS; k++) {
        this.planks[s][k].setVisible(false);
        this.posts[s][k].setVisible(false);
      }
      const h = this.heroes[s];
      h.play('idle').setFacing(s === 0 ? 1 : -1).setPos(this.heroX[s], STRIP.deckY);
    }
    for (const f of this.flyers) this.recycle(f);
    this.flyers.length = 0;
  }

  /** A plank brick broke for `side`: fly a plank from the brick to the next slot. */
  flyPlank(side: number, fromX: number, fromY: number): void {
    const k = this.shown[side] + this.flyers.filter((f) => f.side === side).length;
    if (k >= this.steps) return;
    const tx = plankX(side, k, this.steps) + STRIP.plankW / 2;
    if (settings.get('reducedMotion')) {
      this.land(side);
      return;
    }
    const img = this.freeFly.pop() ?? this.scene.add.image(0, 0, '__DEFAULT').setDepth(D_FLY);
    const r = this.frames.get(k % 2 ? 'strip_plank_b' : 'strip_plank_a');
    img.setTexture(r.key, r.frame).setVisible(true).setPosition(Math.round(fromX), Math.round(fromY)).setAngle(0);
    this.flyers.push({ img, side, fx: fromX, fy: fromY, tx, ty: STRIP.deckY + 4, t: 0 });
  }

  /** Let the last plank land and the hero reach it before locking the win pose. */
  finishRace(winner: number | null, trophy: boolean): void {
    this.finish = { winner, trophy };
  }

  /** A short reaction pose. Ignored while walking or celebrating. */
  pose(side: number, anim: 'hurt' | 'victory' | 'action', ms: number): void {
    if (this.celebrating || this.heroes[side].anim === 'run') return;
    this.poseLeft[side] = ms;
    this.heroes[side].play(anim, true);
  }

  /** Level end: winner celebrates at the trophy, loser slumps. `winner` null = timeout tie. */
  private celebrate(winner: number | null, trophy: boolean): void {
    this.celebrating = true;
    for (let s = 0; s < 2; s++) {
      const h = this.heroes[s];
      const slot = this.slots[s];
      if (winner === s) {
        h.play('victory', true);
        audio.voice(slot.characterId, 'victory', { playerIndex: slot.index, priority: 2 });
        this.fx.burst(h.x, STRIP.deckY - 30, 'confetti');
      } else if (winner !== null) {
        h.play(trophy ? 'ko' : 'hurt', true);
        audio.voice(slot.characterId, trophy ? 'ko' : 'defeat', { playerIndex: slot.index, priority: 1 });
      } else {
        h.play('hurt', true);
      }
    }
    if (trophy) {
      this.fx.burst(STRIP.trophyX, 40, 'confetti');
      this.fx.burst(STRIP.trophyX, 40, 'sparkle', { count: 10 });
      this.fx.ring(STRIP.trophyX, 40, 0xfbff86, 26, 420);
    }
  }

  update(dtMs: number): void {
    this.clock += dtMs;
    const still = settings.get('reducedMotion');
    // flying planks
    for (let i = this.flyers.length - 1; i >= 0; i--) {
      const f = this.flyers[i];
      f.t += dtMs;
      const k = still ? 1 : Math.min(1, f.t / FLY_MS);
      const e = k * k * (3 - 2 * k);
      const x = f.fx + (f.tx - f.fx) * e;
      const y = f.fy + (f.ty - f.fy) * e - Math.sin(Math.PI * k) * Math.min(45, (f.fy - f.ty) / 2);
      f.img.setPosition(Math.round(x), Math.round(y));
      if (k >= 1) {
        this.flyers.splice(i, 1);
        this.recycle(f);
        this.land(f.side);
      }
    }
    let arrived = this.flyers.length === 0;
    // walking heroes
    for (let s = 0; s < 2; s++) {
      const h = this.heroes[s];
      const target = racerX(s, this.shown[s], this.steps);
      const dx = target - this.heroX[s];
      if (Math.abs(dx) > 0.5 && !still && !this.celebrating) {
        arrived = false;
        this.poseLeft[s] = 0;
        const speed = this.finish ? Math.max(WALK_PX_PER_MS, Math.abs(dx) / 100) : WALK_PX_PER_MS;
        const stepPx = Math.min(Math.abs(dx), speed * dtMs);
        this.heroX[s] += Math.sign(dx) * stepPx;
        h.play('run');
      } else if (!this.celebrating) {
        this.heroX[s] = target;
        if (this.poseLeft[s] > 0) {
          this.poseLeft[s] -= dtMs;
          if (this.poseLeft[s] <= 0) h.play('idle');
        } else if (h.anim === 'run') h.play('idle');
      }
      h.setPos(this.heroX[s], STRIP.deckY);
    }
    if (arrived && this.finish && !this.celebrating) this.celebrate(this.finish.winner, this.finish.trophy);
    if (still || !settings.get('flashes')) {
      this.shine.setVisible(false);
      this.frames.apply(this.trophy, 'strip_trophy_0');
      return;
    }
    // trophy glint and shine
    const glint = Math.floor(this.clock / 700) % 4 === 0;
    this.frames.apply(this.trophy, glint ? 'strip_trophy_1' : 'strip_trophy_0');
    const sf = Math.floor(this.clock / 120) % 12;
    if (sf < 4) {
      this.shine.setVisible(true).setPosition(sf % 2 ? 470 : 491, sf < 2 ? 30 : 38);
      this.frames.apply(this.shine, `brick_plank_sparkle_${sf}`);
    } else this.shine.setVisible(false);
  }

  private land(side: number): void {
    const k = this.shown[side];
    if (k >= this.steps) return;
    const x = plankX(side, k, this.steps);
    const img = this.planks[side][k];
    img.setPosition(x, STRIP.deckY).setVisible(true).setFlipX(side === 1);
    if (k % 4 === 3 && k < this.steps - 1) this.posts[side][k].setPosition(side === 0 ? x + STRIP.plankW - 3 : x + 1, STRIP.deckY - 18).setVisible(true);
    this.shown[side] = k + 1;
    audio.sfx('bb_plank_land', { pan: side === 0 ? -0.5 : 0.5 });
    this.fx.burst(x + STRIP.plankW / 2, STRIP.deckY + 2, 'dust', { count: 4 });
  }

  private recycle(f: Flyer): void {
    f.img.setVisible(false);
    this.freeFly.push(f.img);
  }
}
