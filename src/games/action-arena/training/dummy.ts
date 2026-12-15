/**
 * Training dummy: what the sparring partner does. Pure (no Phaser, no Math.random): it reads the sim
 * state and returns an InputFrame for the dummy's seat. Hero kits are read only through `state` and the
 * kit list the sim already holds.
 */
import { neutralInput, type InputFrame } from '@/core/contracts';
import { arenaBot } from '../sim/bot';
import type { ArenaState, HitLevel, KitDef } from '../sim/types';

export type DummyMode = 'stand' | 'crouch' | 'jump' | 'block' | 'blockFirst' | 'cpu1' | 'cpu2' | 'cpu3';

export const DUMMY_MODES: readonly DummyMode[] = ['stand', 'crouch', 'jump', 'block', 'blockFirst', 'cpu1', 'cpu2', 'cpu3'];

/** Ticks without a hit after which "block after first hit" relaxes again. */
export const BLOCK_RESET_TICKS = 70;
/** The jumping dummy presses Up every this many ticks. */
export const JUMP_PERIOD = 70;

/** Per-seat memory of the dummy. */
export interface DummyMemory {
  /** Block-after-first-hit: true once the dummy has been hit and until it has been left alone a while. */
  armed: boolean;
  lastHp: number;
  quietT: number;
}

export function createDummyMemory(): DummyMemory {
  return { armed: false, lastHp: -1, quietT: 0 };
}

/** The most dangerous incoming hit level among the live attacks aimed at `seat`. */
export function incomingLevel(state: ArenaState, kits: readonly KitDef[], seat: number): HitLevel | null {
  let level: HitLevel | null = null;
  const me = state.fighters[seat];
  for (const a of state.fighters) {
    if (a === me || a.act !== 'attack' || a.eliminated) continue;
    // react from the wind-up on: the move's first hit level
    const move = kits[a.index].moves[a.moveId];
    if (!move) continue;
    for (const p of move.phases) {
      for (const b of p.hitboxes ?? []) {
        const l = b.hit.level ?? 'mid';
        if (l === 'low') return 'low';
        level = level ?? l;
      }
    }
  }
  for (const e of state.entities) {
    if (e.dead || e.owner === seat) continue;
    const def = kits[e.owner]?.entities[e.def];
    const l = def?.hit?.level;
    if (Math.abs(e.x - (me?.x ?? 0)) < 160) level = level ?? l ?? 'mid';
  }
  return level;
}

function hold(f: InputFrame, button: keyof InputFrame['held']): void {
  f.held[button] = true;
}

/** One tick of dummy input for sim player `seat`. Call every tick (it tracks being hit). */
export function dummyInput(state: ArenaState, kits: readonly KitDef[], seat: number, mode: DummyMode, mem: DummyMemory): InputFrame {
  const me = state.fighters[seat];
  if (mode === 'cpu1' || mode === 'cpu2' || mode === 'cpu3') return arenaBot(state, seat, Number(mode.slice(3)) as 1 | 2 | 3);
  const f = neutralInput();
  if (!me) return f;
  // track hits for "block after first hit"
  if (mem.lastHp >= 0 && me.hp < mem.lastHp) {
    mem.armed = true;
    mem.quietT = 0;
  } else mem.quietT++;
  mem.lastHp = me.hp;
  if (mem.armed && mem.quietT > BLOCK_RESET_TICKS) mem.armed = false;

  switch (mode) {
    case 'stand':
      return f;
    case 'crouch':
      f.moveY = 1;
      hold(f, 'down');
      return f;
    case 'jump': {
      // a clean press every JUMP_PERIOD ticks (held for 3) so the engine sees an Up edge
      const up = state.tick % JUMP_PERIOD < 3;
      if (up) {
        f.moveY = -1;
        hold(f, 'up');
        if (state.tick % JUMP_PERIOD === 0) f.pressed.up = true;
      }
      return f;
    }
    case 'block':
    case 'blockFirst': {
      if (mode === 'blockFirst' && !mem.armed) return f;
      hold(f, 'r2');
      // crouch against lows, stand against overheads; mids are fine either way
      if (incomingLevel(state, kits, seat) === 'low') {
        f.moveY = 1;
        hold(f, 'down');
      }
      return f;
    }
    default:
      return f;
  }
}
