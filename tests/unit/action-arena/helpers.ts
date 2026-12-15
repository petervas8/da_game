import { emptyButtons, neutralInput, type ButtonId, type InputFrame } from '@/core/contracts';
import { createArenaSim, type ArenaSim } from '@/games/action-arena/sim/arenaSim';
import type { SettingValue } from '@/core/contracts';
import type { ArenaRules, KitDef } from '@/games/action-arena/sim/types';

/** Scripted controller: hold/release buttons and the stick; frame() derives pressed/released. */
export class Pad {
  private held = new Set<ButtonId>();
  private prev = new Set<ButtonId>();
  mx = 0;
  my = 0;
  hold(...b: ButtonId[]): this { for (const x of b) this.held.add(x); return this; }
  release(...b: ButtonId[]): this { for (const x of b) this.held.delete(x); return this; }
  stick(x: number, y: number): this { this.mx = x; this.my = y; return this; }
  clear(): this { this.held.clear(); this.mx = 0; this.my = 0; return this; }
  frame(): InputFrame {
    const f = neutralInput();
    f.moveX = this.mx;
    f.moveY = this.my;
    f.held = emptyButtons();
    for (const b of this.held) {
      f.held[b] = true;
      if (!this.prev.has(b)) f.pressed[b] = true;
    }
    for (const b of this.prev) if (!this.held.has(b)) f.released[b] = true;
    this.prev = new Set(this.held);
    return f;
  }
}

export const N = (): InputFrame => neutralInput();

export interface MakeOpts {
  kits?: string[];
  /** Explicit kit data per player (overrides `kits`). */
  kitDefs?: KitDef[];
  rules?: Partial<ArenaRules>;
  settings?: Record<string, SettingValue>;
  seed?: number;
}

/** A sim with entrance skipped, items and hazards off unless asked. */
export function makeSim(o: MakeOpts = {}): { sim: ArenaSim; pads: Pad[] } {
  const kits = o.kitDefs?.map((k) => k.id) ?? o.kits ?? ['default', 'default'];
  const sim = createArenaSim({
    players: kits.map((k, i) => ({ kitId: k, kit: o.kitDefs?.[i] })),
    rules: o.rules,
    // Knockout keeps `damage` as a running total, which the engine checks read; pass mode to test Health
    settings: { mode: 'knockout', arena: 'rooftop', items: 'off', hazards: false, ...o.settings },
    seed: o.seed ?? 1,
    entranceTicks: 0,
  });
  return { sim, pads: kits.map(() => new Pad()) };
}

export function step(sim: ArenaSim, pads: Pad[], n = 1) {
  const all = [];
  for (let i = 0; i < n; i++) all.push(...sim.step(pads.map((p) => p.frame())));
  return all;
}

/** Tap a button for one tick then release it (counts as 1 tick stepped). */
export function tap(sim: ArenaSim, pads: Pad[], who: number, b: ButtonId) {
  pads[who].hold(b);
  const ev = step(sim, pads, 1);
  pads[who].release(b);
  return ev;
}

/** Place fighter i at x on the main floor, facing `facing`, idle. */
export function place(sim: ArenaSim, i: number, x: number, facing: 1 | -1 = 1, y = 420) {
  const f = sim.state.fighters[i];
  f.x = x; f.y = y; f.vx = 0; f.vy = 0; f.lvx = 0; f.lvy = 0; f.facing = facing;
  f.grounded = true; f.groundId = 0; f.act = 'idle'; f.actT = 0;
}

/**
 * Fires a special the v1 way the old tests describe it, through the v2 controls: (0,0) neutral =
 * special 1, (±1,0) side = special 3, (0,1) down = special 2 (the order `deriveV2` maps them), all by
 * Easy specials (direction + R1); (0,-1) up = the recovery (Up in the air with no jumps left).
 */
export function special(sim: ArenaSim, pads: Pad[], who: number, x: number, y: number) {
  const f = sim.state.fighters[who];
  if (y < 0) {
    if (f.grounded) { f.grounded = false; f.groundId = -1; f.act = 'air'; f.actT = 0; f.vy = 0; }
    f.jumpsLeft = 0;
    f.coyote = 0;
    pads[who].stick(0, -1);
    const ev = step(sim, pads, 1);
    pads[who].stick(0, 0);
    return ev;
  }
  if (x !== 0) f.facing = x > 0 ? 1 : -1;
  const easy = y > 0 ? 'b' : x !== 0 ? 'd' : 'f';
  pads[who].stick(easy === 'f' ? f.facing : easy === 'b' ? -f.facing : 0, easy === 'd' ? 1 : 0);
  const ev = tap(sim, pads, who, 'r');
  pads[who].stick(0, 0);
  return ev;
}

/** Holds a direction sequence (stick vectors) one entry per tick, then taps `b` on the last one. */
export function motion(sim: ArenaSim, pads: Pad[], who: number, sticks: [number, number][], b: ButtonId) {
  const ev = [];
  for (let i = 0; i < sticks.length - 1; i++) { pads[who].stick(...sticks[i]); ev.push(...step(sim, pads, 2)); }
  pads[who].stick(...sticks[sticks.length - 1]);
  ev.push(...tap(sim, pads, who, b));
  pads[who].stick(0, 0);
  return ev;
}
