/** Hurtboxes and live hitboxes for the training overlay. Pure; mirrors what `resolveMelee` tests. */
import { hurtbox, inPlay, worldBox } from '../sim/ctx';
import type { Ctx } from '../sim/ctx';
import type { ArenaState, KitDef } from '../sim/types';

export interface OverlayBox {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'hurt' | 'hit' | 'shot';
  player: number;
}

/** Appends every box into `out` (cleared first) so the scene can reuse one array. */
export function overlayBoxes(state: ArenaState, kits: readonly KitDef[], out: OverlayBox[]): OverlayBox[] {
  out.length = 0;
  // the sim helpers only read `ctx.kits`
  const ctx = { kits } as unknown as Ctx;
  for (const f of state.fighters) {
    if (!inPlay(f)) continue;
    const hb = hurtbox(ctx, f);
    out.push({ x: hb.x, y: hb.y, w: hb.w, h: hb.h, kind: 'hurt', player: f.index });
    if (f.act !== 'attack' || f.hbPhase < 0) continue;
    const p = kits[f.index].moves[f.moveId]?.phases[f.hbPhase];
    for (const box of p?.hitboxes ?? []) {
      if (f.hbTick < (box.from ?? 0) || f.hbTick >= (box.to ?? p!.ticks)) continue;
      const r = worldBox(f, box);
      out.push({ x: r.x, y: r.y, w: r.w, h: r.h, kind: 'hit', player: f.index });
    }
  }
  for (const e of state.entities) {
    if (e.dead) continue;
    out.push({ x: e.x - e.w / 2, y: e.y - e.h / 2, w: e.w, h: e.h, kind: 'shot', player: e.owner });
  }
  return out;
}
