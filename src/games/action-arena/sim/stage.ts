/** Stage runtime: builds platform state from arena data and moves / crumbles platforms each tick. */
import type { ArenaDef, ArenaEvent, PlatformDef, PlatformState, Vec } from './types';

export function createPlatforms(arena: ArenaDef): PlatformState[] {
  return arena.platforms.map((p) => {
    const pos = platformPos(p, 0);
    return {
      id: p.id, kind: p.kind, x: pos.x, y: pos.y, w: p.w, h: p.h, dx: 0, dy: 0, active: true,
      crumble: p.crumble ? 'idle' : '', crumbleT: 0, entity: -1, sprite: p.sprite ?? '',
    };
  });
}

/** Position (top-left) of a platform at a tick. Pure, so the motion is exactly repeatable. */
export function platformPos(p: PlatformDef, tick: number): Vec {
  const m = p.motion;
  if (!m) return { x: p.x, y: p.y };
  if (m.kind === 'swing') {
    const a = m.amplitude * Math.sin((2 * Math.PI * tick) / m.period);
    const cx = m.pivot.x + Math.sin(a) * m.length;
    const cy = m.pivot.y + Math.cos(a) * m.length;
    return { x: cx - p.w / 2, y: cy };
  }
  // path: ping-pong along the polyline; points are offsets from (x, y)
  const pts = m.points;
  if (pts.length < 2) return { x: p.x + (pts[0]?.x ?? 0), y: p.y + (pts[0]?.y ?? 0) };
  const t = (tick % m.period) / m.period;
  const s = t < 0.5 ? t * 2 : 2 - t * 2;
  const segs = pts.length - 1;
  const f = s * segs;
  const i = Math.min(segs - 1, Math.floor(f));
  const u = f - i;
  // smoothstep at the ends of each segment so lifts ease in and out
  const e = u * u * (3 - 2 * u);
  return { x: p.x + pts[i].x + (pts[i + 1].x - pts[i].x) * e, y: p.y + pts[i].y + (pts[i + 1].y - pts[i].y) * e };
}

/**
 * Advances moving and crumbling platforms. `stoodOn[i]` tells whether any fighter stands on
 * platform i this tick. Writes dx/dy so carried bodies can follow.
 */
export function stepPlatforms(arena: ArenaDef, platforms: PlatformState[], tick: number, stoodOn: readonly boolean[], events: ArenaEvent[]): void {
  for (let i = 0; i < arena.platforms.length; i++) {
    const def = arena.platforms[i];
    const p = platforms[i];
    if (def.motion) {
      const pos = platformPos(def, tick);
      p.dx = pos.x - p.x;
      p.dy = pos.y - p.y;
      p.x = pos.x;
      p.y = pos.y;
    } else {
      p.dx = 0;
      p.dy = 0;
    }
    const c = def.crumble;
    if (!c) continue;
    p.crumbleT++;
    if (p.crumble === 'idle') {
      if (stoodOn[i]) {
        if (p.crumbleT >= c.stand) { p.crumble = 'shake'; p.crumbleT = 0; events.push({ type: 'platform', id: p.id, state: 'shake' }); }
      } else {
        // standing time recovers slowly while nobody is on it
        p.crumbleT = Math.max(0, p.crumbleT - 2);
      }
    } else if (p.crumble === 'shake' && p.crumbleT >= c.shake) {
      p.crumble = 'gone'; p.crumbleT = 0; p.active = false;
      events.push({ type: 'platform', id: p.id, state: 'gone' });
    } else if (p.crumble === 'gone' && p.crumbleT >= c.gone) {
      p.crumble = 'idle'; p.crumbleT = 0; p.active = true;
      events.push({ type: 'platform', id: p.id, state: 'back' });
    }
  }
}
