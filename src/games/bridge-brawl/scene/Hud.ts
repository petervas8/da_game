/**
 * HUD: one compact `PlayerBadge` per seat in the strip corners (score = running total + live level
 * total), a row under each badge with the block multiplier badge and Wide / Twin timer bars, and a
 * safety clock over the trophy in the last 15 s of a level. The badges swap to the open side of the racers
 * until both have cleared their starting cliffs.
 */
import type * as Phaser from 'phaser';
import type { PlayerSlot } from '@/core/contracts';
import { settings } from '@/core/settings';
import type { CharacterSprite } from '@/core/characters';
import { PlayerBadge } from '@/core/ui/PlayerBadge';
import { text } from '@/core/ui/text';
import { PAL } from '@/core/ui/palette';
import { TUNING } from '../data/tuning';
import type { BridgeState } from '../sim/types';
import { liveLevelTotal } from '../sim/sim';
import type { Frames } from './frames';

const BADGE_W = 184;
const D_HUD = 80;
const CLOCK_FROM = 15 * 60;

interface Row {
  c: Phaser.GameObjects.Container;
  mult: Phaser.GameObjects.Image;
  wideIcon: Phaser.GameObjects.Image;
  twinIcon: Phaser.GameObjects.Image;
  bars: Phaser.GameObjects.Graphics;
}

export class Hud {
  readonly badges: PlayerBadge[];
  private readonly rows: Row[];
  private readonly values: number[] = [NaN, NaN];
  private readonly clock: Phaser.GameObjects.Image;
  private readonly clockText: Phaser.GameObjects.BitmapText;
  private lastSecs = -1;
  private t = 0;

  constructor(scene: Phaser.Scene, private readonly frames: Frames, slots: readonly PlayerSlot[]) {
    this.badges = slots.map((slot, side) =>
      new PlayerBadge(scene, side === 0 ? 4 : 960 - 4 - BADGE_W, 3, slot, { compact: true, width: BADGE_W, value: '0', depth: D_HUD }));
    this.rows = slots.map((_slot, side) => {
      const c = scene.add.container(side === 0 ? 6 : 960 - 6, 42).setDepth(D_HUD);
      const mk = (name: string) => {
        const r = frames.get(name);
        return scene.make.image({ x: 0, y: 0, key: r.key, frame: r.frame }, false).setOrigin(side === 0 ? 0 : 1, 0);
      };
      const mult = mk('hud_mult_x2');
      const wideIcon = mk('hud_timer_wide');
      const twinIcon = mk('hud_timer_twin');
      const bars = scene.make.graphics({}, false);
      c.add([bars, mult, wideIcon, twinIcon]);
      return { c, mult, wideIcon, twinIcon, bars };
    });
    const r = frames.get('hud_safety_clock_0');
    this.clock = scene.add.image(452, 1, r.key, r.frame).setOrigin(0, 0).setDepth(D_HUD).setVisible(false);
    this.clockText = text(scene, 480, 4, '', 'title', { outline: true, color: PAL.danger }).setDepth(D_HUD).setVisible(false);
  }

  update(state: BridgeState, dtMs: number, heroes: readonly CharacterSprite[]): void {
    this.t += dtMs;
    for (let side = 0; side < 2; side++) {
      const p = state.players[side];
      const total = p.runningTotal + (state.phase === 'playing' ? liveLevelTotal(state, side) : 0);
      if (total !== this.values[side]) {
        this.values[side] = total;
        this.badges[side].setValue(String(total));
      }
      // The short strip cannot fit a standard head tag above the tallest hats.
      // Keep the tip beside the head, on the side opposite the HUD.
      const hero = heroes[side];
      const distance = side === 0 ? hero.x : 960 - hero.x;
      const inside = distance < 222;
      const inset = inside ? 254 : 4;
      const dir = side === 0 ? 1 : -1;
      this.badges[side].x = side === 0 ? inset : 960 - inset - BADGE_W;
      this.rows[side].c.x = side === 0 ? inset + 2 : 958 - inset;
      const offset = inside || distance >= 366 ? -38 : 38;
      hero.tag?.setPos(hero.x + dir * offset, hero.tag.tagHeight + 3);
      this.layoutRow(side, state);
    }
    // safety clock
    const show = state.phase === 'playing' && state.safetyLeft < CLOCK_FROM;
    this.clock.setVisible(show);
    this.clockText.setVisible(show);
    if (show) {
      const secs = Math.ceil(state.safetyLeft / 60);
      this.frames.apply(this.clock, settings.get('flashes') && !settings.get('reducedMotion') && Math.floor(this.t / 500) % 2 ? 'hud_safety_clock_1' : 'hud_safety_clock_0');
      if (secs !== this.lastSecs) {
        this.lastSecs = secs;
        this.clockText.setText(String(secs));
      }
    }
  }

  private layoutRow(side: number, state: BridgeState): void {
    const row = this.rows[side];
    const p = state.players[side];
    const dir = side === 0 ? 1 : -1;
    let x = 0;
    row.bars.clear();
    if (p.multiplier > 1) {
      this.frames.apply(row.mult, p.multiplier >= 3 ? 'hud_mult_x3' : 'hud_mult_x2');
      row.mult.setVisible(true).setPosition(x, 0);
      x += dir * 28;
    } else row.mult.setVisible(false);
    const timers: [Phaser.GameObjects.Image, number, number][] = [
      [row.wideIcon, p.paddle.wideTimer, TUNING.timing.wideTicks],
      [row.twinIcon, p.twinTimer, TUNING.timing.twinTicks],
    ];
    for (const [icon, left, full] of timers) {
      if (left <= 0) {
        icon.setVisible(false);
        continue;
      }
      icon.setVisible(true).setPosition(x, 0);
      const bx = side === 0 ? x + 18 : x - 18 - 24;
      const fill = Math.max(1, Math.round((24 * left) / full));
      const blink = left < 120 && settings.get('flashes') && !settings.get('reducedMotion') && Math.floor(this.t / 250) % 2 === 0;
      row.bars.fillStyle(PAL.ink, 1).fillRect(bx - 1, 5, 26, 6);
      row.bars.fillStyle(0x3e3546, 1).fillRect(bx, 6, 24, 4);
      row.bars.fillStyle(blink ? 0xffffff : 0xfbff86, 1).fillRect(side === 0 ? bx : bx + 24 - fill, 6, fill, 4);
      x += dir * 48;
    }
  }
}
