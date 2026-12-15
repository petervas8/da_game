/**
 * Floating thumb stick maths. The stick appears where the thumb lands and the pull is measured from
 * there. Pure: pixel positions in, a unit-circle vector out.
 */
export interface Vec2 { x: number; y: number }

/** Pull (CSS px) that counts as full tilt. */
export const STICK_RADIUS = 52;
/** Below this share of the radius the stick reads zero, so a resting thumb does not drift. */
export const STICK_DEAD = 0.18;

export class FloatingStick {
  private id = -1;
  private ox = 0;
  private oy = 0;
  private vx = 0;
  private vy = 0;
  /** Thumb offset from the origin, clamped to the radius (for drawing). */
  private tx = 0;
  private ty = 0;

  constructor(readonly radius = STICK_RADIUS, readonly dead = STICK_DEAD) {}

  get active(): boolean {
    return this.id >= 0;
  }

  get pointerId(): number {
    return this.id;
  }

  get origin(): Vec2 {
    return { x: this.ox, y: this.oy };
  }

  get thumb(): Vec2 {
    return { x: this.tx, y: this.ty };
  }

  get value(): Vec2 {
    return { x: this.vx, y: this.vy };
  }

  /** Starts the stick under one finger. Ignored while another finger holds it. */
  begin(id: number, x: number, y: number): boolean {
    if (this.active) return false;
    this.id = id;
    this.ox = x;
    this.oy = y;
    this.tx = this.ty = this.vx = this.vy = 0;
    return true;
  }

  /** Moves the stick. Returns the new value, or null when `id` is not the stick finger. */
  move(id: number, x: number, y: number): Vec2 | null {
    if (id !== this.id) return null;
    let dx = x - this.ox;
    let dy = y - this.oy;
    const len = Math.hypot(dx, dy);
    if (len > this.radius) {
      dx = (dx / len) * this.radius;
      dy = (dy / len) * this.radius;
    }
    this.tx = dx;
    this.ty = dy;
    const mag = Math.hypot(dx, dy) / this.radius; // 0..1
    if (mag <= this.dead) {
      this.vx = this.vy = 0;
    } else {
      const scaled = (mag - this.dead) / (1 - this.dead); // rescale so the edge of the dead zone is 0
      const k = scaled / mag;
      this.vx = (dx / this.radius) * k;
      this.vy = (dy / this.radius) * k;
    }
    return this.value;
  }

  /** Lifts the finger. Returns true if it was the stick finger. */
  end(id: number): boolean {
    if (id !== this.id) return false;
    this.id = -1;
    this.tx = this.ty = this.vx = this.vy = 0;
    return true;
  }
}
