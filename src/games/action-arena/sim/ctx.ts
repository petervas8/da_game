/** Shared per-tick context and small helpers used by every engine module. */
import type { InputFrame } from '@/core/contracts';
import type { Rng } from '@/core/rng';
import { AIR_DODGE_INVULN, CROUCH_HEIGHT, ROLL_INVULN } from './constants';
import type { ArenaDef, ArenaEvent, ArenaState, Box, EntityDef, FighterState, KitDef, MoveDef, PhaseDef, Rect } from './types';

export interface Ctx {
  state: ArenaState;
  arena: ArenaDef;
  /** Kit per fighter index. */
  kits: KitDef[];
  rng: Rng;
  events: ArenaEvent[];
  inputs: readonly InputFrame[];
  /** Resolves entity defs for kit, item and hazard owners. */
  entityDef(kitId: string, key: string): EntityDef | undefined;
}

/** Kits per state, so readers that only get the state (bots) see the exact kit data in use. */
const STATE_KITS = new WeakMap<ArenaState, readonly KitDef[]>();
export function registerKits(state: ArenaState, kits: readonly KitDef[]): void { STATE_KITS.set(state, kits); }
export function kitsOf(state: ArenaState): readonly KitDef[] | undefined { return STATE_KITS.get(state); }

export function moveOf(ctx: Ctx, f: FighterState): MoveDef | undefined {
  return f.moveId ? ctx.kits[f.index].moves[f.moveId] : undefined;
}

export function phaseOf(ctx: Ctx, f: FighterState): PhaseDef | undefined {
  if (f.act !== 'attack') return undefined;
  return moveOf(ctx, f)?.phases[f.phaseIdx];
}

/** Hurtbox in world space. Low-profile phases halve the height. */
export function hurtbox(ctx: Ctx, f: FighterState): Rect {
  const st = ctx.kits[f.index].stats;
  let h = st.height;
  const p = phaseOf(ctx, f);
  if (p?.low || f.act === 'knockdown') h = Math.round(h / 2);
  else if (f.crouching) h = Math.round(h * CROUCH_HEIGHT);
  return { x: f.x - st.width / 2, y: f.y - h, w: st.width, h };
}

/** A facing-right Box relative to the feet, placed in the world. */
export function worldBox(f: { x: number; y: number; facing: 1 | -1 }, b: Box): Rect {
  const x = f.facing > 0 ? f.x + b.x : f.x - b.x - b.w;
  return { x, y: f.y + b.y, w: b.w, h: b.h };
}

/** True while nothing can hurt the fighter. */
export function isInvuln(ctx: Ctx, f: FighterState): boolean {
  if (f.invulnT > 0 || f.juggleLock) return true;
  switch (f.act) {
    case 'out': case 'ko': case 'respawn': case 'entrance': case 'knockdown': case 'dazed': case 'finisher': return true;
    case 'roll': return f.actT >= ROLL_INVULN[0] && f.actT < ROLL_INVULN[1];
    case 'airdodge': return f.actT >= AIR_DODGE_INVULN[0] && f.actT < AIR_DODGE_INVULN[1];
    case 'attack': return !!phaseOf(ctx, f)?.invuln;
    default: return false;
  }
}

/** True for fighters that take part in the round right now (can hit and be hit). */
export function inPlay(f: FighterState): boolean {
  return f.act !== 'out' && f.act !== 'ko';
}

export function centreY(ctx: Ctx, f: FighterState): number {
  return f.y - ctx.kits[f.index].stats.height / 2;
}

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const sign = (v: number): 1 | -1 => (v < 0 ? -1 : 1);
