/**
 * Input display data: the last inputs of one seat as (direction, buttons, frames) rows. Pure.
 * Directions are shown as pressed (absolute), buttons as pad button ids; the scene turns them into
 * arrows and glyphs for the device in use.
 */
import type { ButtonId, InputFrame } from '@/core/contracts';

/** Buttons worth showing (Start / Select are menu buttons). Display order. */
export const LOG_BUTTONS: readonly ButtonId[] = ['x', 'y', 'a', 'b', 'l', 'r', 'r2', 'l2'];

export interface InputEntry {
  /** Horizontal -1 left, 0, 1 right. */
  dx: number;
  /** Vertical -1 up, 0, 1 down. */
  dy: number;
  buttons: ButtonId[];
  /** Ticks this exact combination was held (capped at 99). */
  frames: number;
}

export const LOG_ROWS = 9;
const DEAD = 0.45;

/** The log of one seat: newest entry last. `version` changes whenever a row changes. */
export class InputLog {
  readonly entries: InputEntry[] = [];
  version = 0;

  /** Record one tick. Idle ticks (nothing held) are not logged, but they end the current row. */
  push(inp: InputFrame): void {
    const dx = inp.moveX > DEAD ? 1 : inp.moveX < -DEAD ? -1 : 0;
    const dy = inp.moveY > DEAD ? 1 : inp.moveY < -DEAD ? -1 : 0;
    const buttons = LOG_BUTTONS.filter((b) => inp.held[b]);
    const last = this.entries[this.entries.length - 1];
    if (dx === 0 && dy === 0 && buttons.length === 0) {
      this.idle = true;
      return;
    }
    const same = last && !this.idle && last.dx === dx && last.dy === dy && last.buttons.length === buttons.length && last.buttons.every((b, i) => b === buttons[i]);
    this.idle = false;
    if (same) {
      if (last.frames < 99) {
        last.frames++;
        // the counter on screen only needs to refresh now and then
        if (last.frames % 4 === 0) this.version++;
      }
      return;
    }
    this.entries.push({ dx, dy, buttons, frames: 1 });
    if (this.entries.length > LOG_ROWS) this.entries.shift();
    this.version++;
  }

  clear(): void {
    this.entries.length = 0;
    this.idle = true;
    this.version++;
  }

  private idle = true;
}

/** Combo counter and damage, per attacker, from sim `hit` events. Pure. */
export class ComboTracker {
  /** Hits and damage of the combo in progress (or just finished) for the last attacker. */
  hits = 0;
  damage = 0;
  attacker = -1;
  /** Damage of the last combo that had 2 or more hits (stays on screen). */
  lastComboDamage = 0;
  lastComboHits = 0;
  /** Ticks since the last hit. */
  quiet = 0;
  version = 0;

  /** Feed `hit` events (attacker, victim, damage, combo = hit number in the string). */
  hit(attacker: number, damage: number, comboNo: number): void {
    if (comboNo <= 1 || attacker !== this.attacker) {
      this.hits = 0;
      this.damage = 0;
    }
    this.attacker = attacker;
    this.hits = Math.max(this.hits + 1, comboNo);
    this.damage += damage;
    this.quiet = 0;
    if (this.hits >= 2) {
      this.lastComboDamage = this.damage;
      this.lastComboHits = this.hits;
    }
    this.version++;
  }

  tick(): void {
    this.quiet++;
  }

  reset(): void {
    this.hits = 0;
    this.damage = 0;
    this.attacker = -1;
    this.lastComboDamage = 0;
    this.lastComboHits = 0;
    this.version++;
  }
}
