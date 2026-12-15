import { neutralInput, type BotFn } from '@/core/contracts';
import { TILE, TUNING } from '../data/tuning';
import { pushBlockReason } from './crates';
import { bfs, centre as centreOf, DIRS, DX, DY, inBounds, tileOf } from './maze';
import { isDangerous } from './tools';
import type { Dir, HeroState, MazeGrid, MazeState } from './types';
import { buildCrateIndex } from './world';

type Skill = 1 | 2 | 3;
interface Memory {
  tile: number;
  dir: Dir | null;
  plannedAt: number;
  progressAt: number;
  left: number;
}

// Keep walking between tile decisions. The grid object changes at each level.
const memory = new WeakMap<MazeGrid, Memory[]>();

export const mazeBot: BotFn<MazeState> = (s, player, skill) => {
  const input = neutralInput();
  const h = s.heroes[player];
  if (!h || h.status !== 'active' || s.phase !== 'play') return input;
  const g = s.maze;
  let players = memory.get(g);
  if (!players) memory.set(g, players = []);
  const m = players[player] ??= { tile: -1, dir: null, plannedAt: -1, progressAt: 0, left: -1 };
  const tile = tileOf(h.y) * g.cols + tileOf(h.x);
  if (s.tilesLeft !== m.left) {
    m.progressAt = s.levelTick;
    m.left = s.tilesLeft;
  }
  // A short reaction delay for beginners gives them less time to dodge.
  const due = s.levelTick - m.plannedAt >= (skill === 1 ? 14 : 6);
  if (!h.moving || (tile !== m.tile && due) || h.blockedCrate >= 0) {
    m.tile = tile;
    m.plannedAt = s.levelTick;
    m.dir = chooseDirection(s, h, tile, skill, s.levelTick - m.progressAt);
  }
  if (m.dir) {
    input.moveX = DX[m.dir];
    input.moveY = DY[m.dir];
  }
  return input;
};

/** Plan through safe tiles first. A blocked route is a risk, never a permanent veto. */
function chooseDirection(s: MazeState, h: HeroState, start: number, skill: Skill, stale: number): Dir | null {
  const g = s.maze;
  const cols = g.cols;
  const n = g.tiles.length;
  const crates = buildCrateIndex(s);
  const path = (i: number) => g.tiles[i] === 'path' && crates[i] < 0;
  // Heroes also slip through bookcase doors, which guards cannot use.
  const walk = (i: number) => path(i) || g.tiles[i] === 'secret';
  const threat = new Float32Array(n).fill(Infinity);
  const tools = skill >= 2 && !s.gateOpen && stale < 300;
  const protectedTicks = Math.max(h.disguiseTicks, h.graceTicks);
  const ticksPerTile = TILE / TUNING.heroSpeed;
  let near = 0;
  let nearest = Infinity;
  let closest = -1;
  for (const ch of s.chasers) {
    if (!isDangerous(ch)) continue;
    if (ch.kind === 'air') {
      // Predict the sweep at our next three tile crossings.
      const dx = ch.aimX - ch.x, dy = ch.aimY - ch.y;
      const length = Math.hypot(dx, dy);
      for (let k = 0; k <= (skill === 1 ? 0 : 3); k++) {
        const f = ch.mode === 'sweep' && length ? Math.min(1, k * ticksPerTile * s.droneSpeed / length) : 0;
        const i = tileOf(ch.y + dy * f) * cols + tileOf(ch.x + dx * f);
        threat[i] = Math.min(threat[i], k);
      }
      continue;
    }
    const c = tileOf(ch.x), r = tileOf(ch.y);
    const dist = bfs(g, [{ c, r }], path);
    if (dist[start] < 0) continue;
    if (dist[start] <= 7) near++;
    if (dist[start] < nearest) {
      nearest = dist[start];
      closest = r * cols + c;
    }
    // Project the guard down its lane. It cannot reverse until the next junction.
    for (let i = 0; i < n; i++) {
      if (dist[i] >= 0) threat[i] = Math.min(threat[i], dist[i] * TUNING.heroSpeed / s.guardSpeed);
    }
    if (skill > 1 && ch.dir) {
      const next = (r + DY[ch.dir]) * cols + c + DX[ch.dir];
      if (path(next)) threat[next] = 0;
    }
  }

  if (tools && nearest <= 5 && !h.hasHorn && !protectedTicks) {
    // Barricade a junction before a pursuing guard can come around the corner.
    const c = start % cols, r = Math.floor(start / cols);
    for (const d of DIRS) {
      const id = crates[start + DY[d] * cols + DX[d]];
      if (id < 0 || id === h.blockedCrate) continue;
      const tc = c + 2 * DX[d], tr = r + 2 * DY[d];
      if (threat[tr * cols + tc] > 4) continue;
      if (!pushBlockReason(s, s.crates[id], tc, tr, crates)) return d;
    }
  }

  const queue = new Int16Array(n);
  const distances = new Int16Array(n);
  const first: Dir[] = [];
  const order = [h.dir, ...DIRS.filter(d => d !== h.dir)];
  const exit = g.exit.r * cols + g.exit.c;
  const bonus = new Map<number, number>();
  if (tools && !protectedTicks) {
    if (h.hasHorn && nearest <= 4) bonus.set(closest, 6);
    if (near === 2) for (const cart of s.carts) if (cart.full) bonus.set(cart.r * cols + cart.c, 8);
    for (const p of s.pickups) {
      if (!p.present) continue;
      if (p.kind === 'box' && nearest <= 5) bonus.set(p.r * cols + p.c, 7);
      if (p.kind === 'horn' && !h.hasHorn) bonus.set(p.r * cols + p.c, 4);
    }
  }

  const sc = start % cols, sr = (start - sc) / cols;
  const offX = centreOf(sc) - h.x, offY = centreOf(sr) - h.y;
  const inward: Dir | null = Math.abs(offX) > 0.01 ? (offX > 0 ? 'right' : 'left')
    : Math.abs(offY) > 0.01 ? (offY > 0 ? 'down' : 'up') : null;

  function search(cautious: boolean): Dir | null {
    distances.fill(-1);
    distances[start] = 0;
    queue[0] = start;
    let tail = 1;
    let best = Infinity;
    let goal = -1;
    // Already inside a vent tile on the way in: the crawl is one step on. Without this the bot
    // turns back at the tile edge, then turns in again, and never reaches the middle.
    const partner = g.ventPair[start];
    if (partner >= 0 && h.ventLock !== start && inward && distances[partner] < 0) {
      distances[partner] = 1;
      first[partner] = inward;
      queue[tail++] = partner;
    }
    for (let head = 0; head < tail; head++) {
      const i = queue[head];
      const c = i % cols, r = (i - c) / cols;
      const steps = distances[i] + 1;
      if (steps > best + 9) break;
      for (const d of order) {
        const x = c + DX[d], y = r + DY[d];
        if (!inBounds(g, x, y)) continue;
        const j = y * cols + x;
        if (distances[j] >= 0) continue;
        const direction = i === start ? d : first[i];
        if (s.gateOpen && j === exit) return direction;
        if (!walk(j)) continue;
        if (cautious && steps <= skill + 1 && !h.hasHorn && protectedTicks < steps * ticksPerTile &&
            threat[j] <= steps + (skill === 3 ? 0.8 : 0)) continue;
        distances[j] = steps;
        first[j] = direction;
        queue[tail++] = j;
        // Walking into a vent comes out of its partner.
        const partner = g.ventPair[j];
        if (partner >= 0 && j !== h.ventLock && distances[partner] < 0) {
          distances[partner] = steps + 1;
          first[partner] = direction;
          queue[tail++] = partner;
        }
        if (s.gateOpen || ((g.tiles[j] !== 'path' || s.stamps[j] >= 0) && !bonus.has(j))) continue;
        let score = steps - (bonus.get(j) ?? 0);
        // Prefer a route leading to another new stamp over an isolated one.
        if (skill > 1) for (const turn of DIRS) {
          const k = j + DY[turn] * cols + DX[turn];
          if (path(k) && s.stamps[k] < 0) score -= 0.25;
        }
        if (score < best) {
          best = score;
          goal = j;
        }
      }
    }
    return goal < 0 ? null : first[goal];
  }

  if (stale < 300) {
    const safe = search(true);
    if (safe) return safe;
    if (nearest <= 3 && skill > 1 && !h.hasHorn) {
      // If surrounded, buy a little time for a guard to turn or go on patrol.
      let escape: Dir | null = null;
      let lead = threat[start];
      for (const d of order) {
        const j = start + DY[d] * cols + DX[d];
        if (path(j) && threat[j] > lead) {
          escape = d;
          lead = threat[j];
        }
      }
      if (escape) return escape;
    }
  }
  return search(false);
}
