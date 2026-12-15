/**
 * Turns finger events into one input device. Knows nothing about the DOM: the layer tells it which
 * finger (pointer id) touched which control. Several fingers at once are fine: a button stays down
 * until every finger on it is lifted.
 */
import type { ButtonId } from '@/core/contracts';
import type { VirtualDevice } from '@/core/input/types';
import { FloatingStick, type Vec2 } from './stick';

export class TouchController {
  readonly stick: FloatingStick;
  private readonly onButton = new Map<number, ButtonId>();

  constructor(private readonly dev: VirtualDevice, stick = new FloatingStick()) {
    this.stick = stick;
  }

  stickDown(id: number, x: number, y: number): boolean {
    return this.stick.begin(id, x, y);
  }

  stickMove(id: number, x: number, y: number): Vec2 | null {
    const v = this.stick.move(id, x, y);
    if (v) this.dev.setMove(v.x, v.y);
    return v;
  }

  buttonDown(id: number, b: ButtonId): void {
    this.onButton.set(id, b);
    this.dev.setButton(b, true);
  }

  /** A finger left the screen (or was cancelled). Releases whatever it held. */
  pointerUp(id: number): void {
    if (this.stick.end(id)) this.dev.setMove(0, 0);
    const b = this.onButton.get(id);
    if (b === undefined) return;
    this.onButton.delete(id);
    if (![...this.onButton.values()].includes(b)) this.dev.setButton(b, false);
  }

  /** Window lost focus, layer hidden: let go of everything. */
  releaseAll(): void {
    this.onButton.clear();
    this.stick.end(this.stick.pointerId);
    this.dev.reset();
  }

  /** Buttons currently held by at least one finger. */
  held(): ButtonId[] {
    return [...new Set(this.onButton.values())];
  }
}
