/**
 * Floor-plan generator for Maze v2 (UPDATE_3 section C). Its output is frozen into `floors.ts`
 * (shipped data) and a unit test checks that running it again gives exactly the frozen rows, so
 * the shipped floors are reviewed data, not a runtime roll of the dice. Pure: no Phaser, no
 * Math.random.
 *
 * A floor is 29 x 15 tiles on a lattice: tiles with odd column AND odd row are "nodes" (always
 * walkable), tiles between two nodes are "edges" (walkable or closed), tiles with even column and
 * even row are "pillars" (never walkable). So lanes are one tile wide and no open 2x2 square can
 * appear. The 14 x 7 nodes are cut into rectangular rooms. Room borders are structural walls with
 * doorways; inside a room, closed edges and pillars become furniture, laid out by the room style.
 */
import { Rng } from '@/core/rng';
import { SMOKE_RADIUS } from './tuning';
import { bfs, validateMazeRows, VENT_MIN_APART } from '../sim/maze';
import type { MazeTheme } from '../sim/types';
import { FURN_KITS, furnLetter, layoutFurniture } from './furniture';

/** Node grid size. Tile = 2 * node + 1. */
export const NODES_X = 14;
export const NODES_Y = 7;
const COLS = NODES_X * 2 + 1;
const ROWS = NODES_Y * 2 + 1;

/**
 * Room interiors:
 * - `hall`: every inner lane open; each pillar is a lone piece of furniture (lots of loops).
 * - `rows` / `cols`: pillars joined in pairs into 3-tile desks, benches, beds running across / down.
 * - `ring`: one lane around the walls, one big furniture island in the middle.
 * - `blocks`: 3x3 furniture islands with lanes between them (tables, cars, tubs).
 */
export type RoomStyle = 'hall' | 'rows' | 'cols' | 'ring' | 'blocks';

export interface RoomSpec {
  /** Node rectangle [x0, y0, x1, y1], inclusive. All rooms together cover the 14 x 7 nodes. */
  at: readonly [number, number, number, number];
  style: RoomStyle;
  /** Furniture of this room (kit names). Default: the floor's `furn`. */
  furn?: readonly string[];
  /** Share (0..1) of the remaining inner lanes closed at random, never leaving a dead end. */
  fill?: number;
}

export interface FloorSpec {
  /** Floor id (`f01_parking_garage`), used by the ladder. */
  id: string;
  name: string;
  building: MazeTheme;
  tier: 1 | 2 | 3 | 4 | 5;
  seed: number;
  rooms: readonly RoomSpec[];
  furn: readonly string[];
  /** Start pens of P1..P4 as nodes. Each becomes a dead end. */
  pens: readonly (readonly [number, number])[];
  /** Chaser hatch (node). */
  spawn: readonly [number, number];
  /** Top / bottom exits sit in the centre column; left / right exits at node row `at`. */
  exit: { side: 'top' | 'bottom' | 'left' | 'right'; at?: number };
  /** Doorways added to every wall two rooms share, beyond the first (long walls get one more). */
  doors?: number;
  tools?: { box?: number; horn?: number; cart?: number; crate?: number };
  /** Building tricks. Each only in its own building (the ladder tests check it). */
  vents?: number;
  bookcases?: number;
  /** Indices of the rooms with slime floor. */
  slime?: readonly number[];
  /** Gold coin patches (a node and its open lanes). */
  coins?: number;
  /** Smoke machines. */
  smoke?: number;
}

export interface FloorDef {
  id: string;
  name: string;
  theme: MazeTheme;
  tier: 1 | 2 | 3 | 4 | 5;
  rows: readonly string[];
}

type Cell = [number, number];

/** Generates `spec`, retrying derived seeds until the validator and the furniture check are happy. */
export function generateFloor(spec: FloorSpec): string[] {
  checkRooms(spec);
  let last = '';
  for (let attempt = 0; attempt < 300; attempt++) {
    try {
      const rows = new Builder(spec, new Rng(spec.seed * 7919 + attempt * 104729 + 1)).build();
      const errs = [...validateMazeRows(rows), ...layoutFurniture(rows, spec.building).errors];
      if (errs.length === 0) return rows;
      last = errs[0];
    } catch (e) {
      last = (e as Error).message;
    }
  }
  throw new Error(`could not build ${spec.id}: ${last}`);
}

/** Rooms must tile the node grid exactly. */
function checkRooms(spec: FloorSpec): void {
  const seen = new Array<number>(NODES_X * NODES_Y).fill(-1);
  spec.rooms.forEach((room, k) => {
    const [x0, y0, x1, y1] = room.at;
    if (x0 > x1 || y0 > y1 || x0 < 0 || y0 < 0 || x1 >= NODES_X || y1 >= NODES_Y) throw new Error(`${spec.id}: bad room ${k}`);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (seen[y * NODES_X + x] >= 0) throw new Error(`${spec.id}: rooms ${seen[y * NODES_X + x]} and ${k} overlap at ${x},${y}`);
        seen[y * NODES_X + x] = k;
      }
    }
  });
  const gap = seen.indexOf(-1);
  if (gap >= 0) throw new Error(`${spec.id}: node ${gap % NODES_X},${Math.floor(gap / NODES_X)} is in no room`);
}

const FREE = '.';
const FURN = 'F';
const WALL = '#';
const DOOR = '+';
const STEPS: readonly Cell[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

class Builder {
  private readonly g: string[][];
  /** Room index per tile (-1 = structural wall line). */
  private readonly room: number[][];
  private readonly mouths = new Set<number>();
  private readonly pens: Cell[] = [];

  constructor(private readonly spec: FloorSpec, private readonly rng: Rng) {
    this.g = Array.from({ length: ROWS }, () => new Array<string>(COLS).fill(WALL));
    this.room = Array.from({ length: ROWS }, () => new Array<number>(COLS).fill(-1));
  }

  build(): string[] {
    const s = this.spec;
    s.rooms.forEach((rm, k) => this.carveRoom(rm, k));
    this.makePens();
    this.addDoors();
    this.makeExit();
    const [sx, sy] = s.spawn;
    this.set(2 * sx + 1, 2 * sy + 1, 'G');
    this.mouths.add(this.key(2 * sx + 1, 2 * sy + 1));
    if (!this.connected()) throw new Error('rooms do not connect');
    this.addVents(s.vents ?? 0);
    this.addBookcases(s.bookcases ?? 0);
    for (const k of s.slime ?? []) this.slimeRoom(k);
    this.addCoins(s.coins ?? 0);
    this.addSmoke(s.smoke ?? 0);
    this.addTools();
    this.furnish();
    return this.g.map((row) => row.join(''));
  }

  // --- grid helpers ----------------------------------------------------------

  private key(c: number, r: number): number {
    return r * COLS + c;
  }

  private at(c: number, r: number): string {
    return c < 0 || r < 0 || c >= COLS || r >= ROWS ? WALL : this.g[r][c];
  }

  private set(c: number, r: number, ch: string): void {
    this.g[r][c] = ch;
  }

  private walkable(ch: string): boolean {
    return ch !== WALL && ch !== FURN && !(ch >= 'a' && ch <= 'z');
  }

  private isNode(c: number, r: number): boolean {
    return c % 2 === 1 && r % 2 === 1;
  }

  /** Open lane cells next to node (c, r). */
  private openEdges(c: number, r: number): Cell[] {
    return STEPS.map(([dx, dy]): Cell => [c + dx, r + dy]).filter(([x, y]) => this.walkable(this.at(x, y)));
  }

  private grid(): { cols: number; rows: number } {
    return { cols: COLS, rows: ROWS };
  }

  /** Path distances on foot from a tile over the current layout. */
  private dist(c: number, r: number): Int16Array {
    return bfs(this.grid(), [{ c, r }], (i) => this.walkable(this.g[Math.floor(i / COLS)][i % COLS]));
  }

  /** Every walkable tile reachable from every other one. */
  private connected(): boolean {
    let start: Cell | null = null;
    let count = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (!this.walkable(this.g[r][c])) continue;
        count++;
        start ??= [c, r];
      }
    }
    if (!start) return false;
    const d = this.dist(start[0], start[1]);
    let reached = 0;
    for (let i = 0; i < d.length; i++) if (d[i] >= 0) reached++;
    return reached === count;
  }

  /** Close a lane if the floor stays connected; returns whether it did. */
  private tryClose(c: number, r: number, to: string): boolean {
    const was = this.g[r][c];
    this.g[r][c] = to;
    if (this.connected()) return true;
    this.g[r][c] = was;
    return false;
  }

  // --- rooms -----------------------------------------------------------------

  private carveRoom(rm: RoomSpec, k: number): void {
    const [x0, y0, x1, y1] = rm.at;
    const c0 = 2 * x0 + 1;
    const r0 = 2 * y0 + 1;
    const c1 = 2 * x1 + 1;
    const r1 = 2 * y1 + 1;
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        this.room[r][c] = k;
        // pillars are furniture, nodes and lanes start open
        this.g[r][c] = c % 2 === 0 && r % 2 === 0 ? FURN : FREE;
      }
    }
    const inside = (c: number, r: number) => c > c0 && c < c1 && r > r0 && r < r1;
    if (rm.style === 'rows' || rm.style === 'cols') {
      // Join pillar i and i+1 (the lane cell between them), skip one, join the next pair...
      const across = rm.style === 'rows';
      for (let r = r0 + 1; r < r1; r++) {
        for (let c = c0 + 1; c < c1; c++) {
          const lane = across ? c % 2 === 1 && r % 2 === 0 : c % 2 === 0 && r % 2 === 1;
          if (!lane || !inside(c, r)) continue;
          const i = across ? (c - c0 - 2) / 2 : (r - r0 - 2) / 2; // pillar pair index along the run
          if (i % 2 === 0) this.g[r][c] = FURN;
        }
      }
    } else if (rm.style === 'ring' && x1 - x0 >= 2 && y1 - y0 >= 2) {
      for (let r = r0 + 1; r < r1; r++) for (let c = c0 + 1; c < c1; c++) this.g[r][c] = FURN;
    } else if (rm.style === 'blocks') {
      for (let y = y0 + 1; y < y1; y += 2) {
        for (let x = x0 + 1; x < x1; x += 2) {
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) this.g[2 * y + 1 + dy][2 * x + 1 + dx] = FURN;
        }
      }
    }
    if (rm.fill) this.fillRoom(rm, k, rm.fill);
  }

  /** Close some inner lanes at random; never leaves a node with fewer than two ways out. */
  private fillRoom(rm: RoomSpec, k: number, share: number): void {
    const [x0, y0, x1, y1] = rm.at;
    const lanes: Cell[] = [];
    for (let r = 2 * y0 + 1; r <= 2 * y1 + 1; r++) {
      for (let c = 2 * x0 + 1; c <= 2 * x1 + 1; c++) {
        if ((c + r) % 2 === 1 && this.g[r][c] === FREE && this.room[r][c] === k) lanes.push([c, r]);
      }
    }
    this.rng.shuffle(lanes);
    let left = Math.round(lanes.length * share);
    for (const [c, r] of lanes) {
      if (left <= 0) break;
      const ends: Cell[] = c % 2 === 1 ? [[c, r - 1], [c, r + 1]] : [[c - 1, r], [c + 1, r]];
      if (ends.some(([x, y]) => this.openEdges(x, y).length <= 2)) continue;
      // Only a room's own lanes are known now; the floor-wide check runs once the doors exist.
      if (this.tryCloseInRoom(c, r, k)) left--;
    }
  }

  private tryCloseInRoom(c: number, r: number, k: number): boolean {
    this.g[r][c] = FURN;
    const [x0, y0] = this.spec.rooms[k].at;
    const d = bfs(this.grid(), [{ c: 2 * x0 + 1, r: 2 * y0 + 1 }], (i) => {
      const cc = i % COLS;
      const rr = Math.floor(i / COLS);
      return this.room[rr][cc] === k && this.walkable(this.g[rr][cc]);
    });
    for (let rr = 0; rr < ROWS; rr++) {
      for (let cc = 0; cc < COLS; cc++) {
        if (this.room[rr][cc] === k && this.walkable(this.g[rr][cc]) && d[this.key(cc, rr)] < 0) {
          this.g[r][c] = FREE;
          return false;
        }
      }
    }
    return true;
  }

  // --- pens, doors, exit -------------------------------------------------------

  /** Each pen node keeps one lane (to its busiest neighbour) and loses the rest. */
  private makePens(): void {
    this.spec.pens.forEach(([x, y], p) => {
      const c = 2 * x + 1;
      const r = 2 * y + 1;
      const lanes = this.openEdges(c, r);
      if (lanes.length === 0) throw new Error(`pen ${p + 1} is walled in`);
      lanes.sort((a, b) => this.degreeBeyond(c, r, b) - this.degreeBeyond(c, r, a));
      const [keep, ...close] = lanes;
      for (const [lc, lr] of close) this.g[lr][lc] = FURN;
      this.set(c, r, String(p + 1));
      this.pens.push([c, r]);
      this.mouths.add(this.key(keep[0], keep[1]));
      this.mouths.add(this.key(c, r));
    });
  }

  /** Lanes out of the node on the far side of lane cell `lane` from (c, r). */
  private degreeBeyond(c: number, r: number, lane: Cell): number {
    const nc = 2 * lane[0] - c;
    const nr = 2 * lane[1] - r;
    return this.openEdges(nc, nr).length;
  }

  private nearPen(c: number, r: number): boolean {
    return this.pens.some(([pc, pr]) => Math.abs(pc - c) + Math.abs(pr - r) <= 1);
  }

  /** Every pair of rooms that share a wall gets doorways, spread along that wall. */
  private addDoors(): void {
    const shared = new Map<string, Cell[]>();
    for (let r = 1; r < ROWS - 1; r++) {
      for (let c = 1; c < COLS - 1; c++) {
        if (this.room[r][c] >= 0 || (c + r) % 2 === 0) continue;
        const [a, b]: Cell[] = c % 2 === 0 ? [[c - 1, r], [c + 1, r]] : [[c, r - 1], [c, r + 1]];
        const ra = this.room[a[1]][a[0]];
        const rb = this.room[b[1]][b[0]];
        if (ra < 0 || rb < 0 || ra === rb) continue;
        if (this.nearPen(a[0], a[1]) || this.nearPen(b[0], b[1])) continue;
        const id = `${Math.min(ra, rb)}-${Math.max(ra, rb)}`;
        if (!shared.has(id)) shared.set(id, []);
        shared.get(id)!.push([c, r]);
      }
    }
    for (const id of [...shared.keys()].sort()) {
      const cells = shared.get(id)!;
      const want = Math.min(cells.length, 1 + (cells.length >= 5 ? 1 : 0) + (this.spec.doors ?? 0));
      const picked: Cell[] = [];
      for (const cell of this.rng.shuffle([...cells])) {
        if (picked.length >= want) break;
        if (picked.some(([pc, pr]) => Math.abs(pc - cell[0]) + Math.abs(pr - cell[1]) < 4)) continue;
        picked.push(cell);
      }
      for (const [c, r] of picked) this.set(c, r, DOOR);
    }
  }

  private makeExit(): void {
    const { side, at } = this.spec.exit;
    const mid = (COLS - 1) / 2;
    let exit: Cell;
    let mouth: Cell;
    if (side === 'top' || side === 'bottom') {
      const r = side === 'top' ? 0 : ROWS - 1;
      exit = [mid, r];
      mouth = [mid, side === 'top' ? 1 : ROWS - 2];
    } else {
      const r = 2 * (at ?? 3) + 1;
      exit = [side === 'left' ? 0 : COLS - 1, r];
      mouth = [side === 'left' ? 1 : COLS - 2, r];
    }
    if (!this.walkable(this.at(mouth[0], mouth[1]))) this.set(mouth[0], mouth[1], FREE);
    this.set(exit[0], exit[1], 'E');
    this.mouths.add(this.key(mouth[0], mouth[1]));
  }

  // --- tricks and tools --------------------------------------------------------

  /** Plain nodes that may take a tool or trick: not a pen, mouth, door side or the hatch. */
  private freeNodes(): Cell[] {
    const out: Cell[] = [];
    for (let r = 1; r < ROWS; r += 2) {
      for (let c = 1; c < COLS; c += 2) {
        if (this.g[r][c] !== FREE || this.mouths.has(this.key(c, r)) || this.nearPen(c, r)) continue;
        out.push([c, r]);
      }
    }
    return out;
  }

  private spread(cands: Cell[], count: number, minApart: number, ok: (c: Cell) => boolean = () => true): Cell[] {
    const picked: Cell[] = [];
    const dists: Int16Array[] = [];
    for (const cell of this.rng.shuffle([...cands])) {
      if (picked.length >= count) break;
      if (!ok(cell)) continue;
      if (dists.some((d) => {
        const v = d[this.key(cell[0], cell[1])];
        return v >= 0 && v < minApart;
      })) continue;
      picked.push(cell);
      dists.push(this.dist(cell[0], cell[1]));
    }
    if (picked.length < count) throw new Error(`only ${picked.length} of ${count} spots`);
    return picked;
  }

  private spawnDist(): Int16Array {
    const [sx, sy] = this.spec.spawn;
    return this.dist(2 * sx + 1, 2 * sy + 1);
  }

  /**
   * Vent pairs are dead ends far apart on foot. Pair k lives in its own band of node rows, so the
   * reading-order pairing of the parser matches: one end on the left half, one on the right.
   */
  private addVents(pairs: number): void {
    for (let k = 0; k < pairs; k++) {
      const yLo = Math.floor((k * NODES_Y) / pairs);
      const yHi = Math.floor(((k + 1) * NODES_Y) / pairs) - 1;
      const band = (cell: Cell) => {
        const y = (cell[1] - 1) / 2;
        return y >= yLo && y <= yHi && this.openEdges(cell[0], cell[1]).length >= 2;
      };
      const left = this.freeNodes().filter((n) => band(n) && n[0] < COLS / 2 - 4);
      const right = this.freeNodes().filter((n) => band(n) && n[0] > COLS / 2 + 4);
      const a = this.rng.pick(left);
      const b = this.rng.pick(right);
      if (!a || !b) throw new Error('no room for vents');
      for (const v of [a, b]) this.deadEnd(v);
      const d = this.dist(a[0], a[1])[this.key(b[0], b[1])];
      if (d >= 0 && d < VENT_MIN_APART + 4) throw new Error('vents too close');
      for (const [c, r] of [a, b]) this.set(c, r, 'V');
    }
  }

  /** Close every lane of a node but one, keeping the floor connected. */
  private deadEnd([c, r]: Cell): void {
    for (const [lc, lr] of this.rng.shuffle(this.openEdges(c, r))) {
      if (this.openEdges(c, r).length <= 1) break;
      this.tryClose(lc, lr, this.room[lr][lc] < 0 ? WALL : FURN);
    }
    if (this.openEdges(c, r).length !== 1) throw new Error('vent is not a dead end');
  }

  /** Bookcase doors in room walls, where they save the longest walk. */
  private addBookcases(count: number): void {
    if (count <= 0) return;
    const cands: { cell: Cell; gain: number }[] = [];
    for (let r = 1; r < ROWS - 1; r++) {
      for (let c = 1; c < COLS - 1; c++) {
        if (this.g[r][c] !== WALL || this.room[r][c] >= 0 || (c + r) % 2 === 0) continue;
        const [a, b]: Cell[] = c % 2 === 0 ? [[c - 1, r], [c + 1, r]] : [[c, r - 1], [c, r + 1]];
        if (this.at(a[0], a[1]) !== FREE || this.at(b[0], b[1]) !== FREE) continue;
        if (this.mouths.has(this.key(a[0], a[1])) || this.mouths.has(this.key(b[0], b[1]))) continue;
        const gain = this.dist(a[0], a[1])[this.key(b[0], b[1])];
        if (gain >= 8) cands.push({ cell: [c, r], gain: gain + this.rng.int(6) });
      }
    }
    cands.sort((p, q) => q.gain - p.gain);
    const picked: Cell[] = [];
    for (const { cell } of cands) {
      if (picked.length >= count) break;
      if (picked.some(([pc, pr]) => Math.abs(pc - cell[0]) + Math.abs(pr - cell[1]) < 6)) continue;
      picked.push(cell);
    }
    if (picked.length < count) throw new Error('no room for bookcases');
    for (const [c, r] of picked) this.set(c, r, 'S');
  }

  private slimeRoom(k: number): void {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (this.room[r][c] === k && this.g[r][c] === FREE && !this.mouths.has(this.key(c, r))) this.set(c, r, '~');
      }
    }
  }

  private addCoins(patches: number): void {
    if (patches <= 0) return;
    const sd = this.spawnDist();
    const spots = this.spread(this.freeNodes(), patches, 7, ([c, r]) => sd[this.key(c, r)] >= 4);
    for (const [c, r] of spots) {
      this.set(c, r, '$');
      for (const [lc, lr] of this.openEdges(c, r)) {
        if (this.g[lr][lc] === FREE && !this.mouths.has(this.key(lc, lr))) this.set(lc, lr, '$');
      }
    }
  }

  private addSmoke(count: number): void {
    if (count <= 0) return;
    const sd = this.spawnDist();
    const spots = this.spread(this.freeNodes(), count, 7, ([c, r]) => sd[this.key(c, r)] > SMOKE_RADIUS + 2);
    for (const [c, r] of spots) this.set(c, r, 'M');
  }

  private addTools(): void {
    const t = this.spec.tools ?? {};
    const sd = this.spawnDist();
    const kinds: [string, number][] = [['D', t.cart ?? 0], ['C', t.crate ?? 0], ['B', t.box ?? 0], ['H', t.horn ?? 0]];
    const total = kinds.reduce((n, [, k]) => n + k, 0);
    if (total === 0) return;
    const spots = this.spread(this.freeNodes(), total, 5, ([c, r]) => sd[this.key(c, r)] >= 3);
    let i = 0;
    for (const [ch, n] of kinds) {
      for (let k = 0; k < n; k++) {
        // carts and crates want a busy crossing; boxes and horns go anywhere
        const want = ch === 'C' ? 3 : ch === 'D' ? 2 : 1;
        const j = spots.findIndex(([c, r], idx) => idx >= i && this.openEdges(c, r).length >= want);
        if (j < 0) throw new Error(`no spot for ${ch}`);
        [spots[i], spots[j]] = [spots[j], spots[i]];
        this.set(spots[i][0], spots[i][1], ch);
        i++;
      }
    }
  }

  // --- furniture ---------------------------------------------------------------

  /** Turns every furniture blob into kit pieces (wide and tall pieces where they fit). */
  private furnish(): void {
    const b = this.spec.building;
    const kit = FURN_KITS[b];
    const seen = new Set<number>();
    const done = new Set<number>();
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (this.g[r][c] !== FURN || seen.has(this.key(c, r))) continue;
        const k = this.room[r][c];
        const names = this.spec.rooms[k]?.furn ?? this.spec.furn;
        const small = names.filter((n) => (kit.small as readonly string[]).includes(n));
        const wide = names.filter((n) => (kit.wide as readonly string[]).includes(n));
        const tall = names.filter((n) => n === kit.tall);
        const smalls = small.length > 0 ? small : [kit.small[4]];
        // flood the blob so its cells are handled together, in reading order
        const blob: Cell[] = [];
        const stack: Cell[] = [[c, r]];
        seen.add(this.key(c, r));
        while (stack.length > 0) {
          const [x, y] = stack.pop()!;
          blob.push([x, y]);
          for (const [dx, dy] of STEPS) {
            const nx = x + dx;
            const ny = y + dy;
            if (this.at(nx, ny) === FURN && !seen.has(this.key(nx, ny))) {
              seen.add(this.key(nx, ny));
              stack.push([nx, ny]);
            }
          }
        }
        blob.sort((p, q) => p[1] - q[1] || p[0] - q[0]);
        const inBlob = (x: number, y: number) => this.at(x, y) === FURN && !done.has(this.key(x, y));
        for (const [x, y] of blob) {
          if (done.has(this.key(x, y))) continue;
          const canWide = wide.length > 0 && inBlob(x + 1, y);
          const canTall = tall.length > 0 && inBlob(x, y + 1);
          // a lone first tile sometimes, so 3-tile runs read as "chair + desk" as well as "desk + chair"
          const lone = this.rng.chance(0.35) && (inBlob(x + 2, y) || inBlob(x, y + 2));
          if (canTall && (!canWide || this.rng.chance(0.5)) && !lone) {
            this.place(this.rng.pick(tall), [[x, y], [x, y + 1]], done);
          } else if (canWide && !lone) {
            this.place(this.rng.pick(wide), [[x, y], [x + 1, y]], done);
          } else {
            this.place(this.rng.pick(smalls), [[x, y]], done);
          }
        }
      }
    }
  }

  private place(name: string, cells: Cell[], done: Set<number>): void {
    const letter = furnLetter(this.spec.building, name);
    for (const [c, r] of cells) {
      done.add(this.key(c, r));
      this.g[r][c] = letter;
    }
  }
}
