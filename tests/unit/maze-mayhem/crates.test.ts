import { expect, it } from 'vitest';
import { ALL_MAZES } from '@/games/maze-mayhem/sim/levels';
import { pushBlockReason } from '@/games/maze-mayhem/sim/crates';
import { centre, DIRS, DX, DY, tileOf } from '@/games/maze-mayhem/sim/maze';
import { advance, fixture, guard, LOOP, place, walk } from './fixtures';

function crateMaze(top = '#1..C......2#') {
  const rows = [...LOOP];
  rows[1] = top;
  return rows;
}

it('slides one tile per push and stamps the newly uncovered path only when walked on', () => {
  const sim = fixture(crateMaze());
  const s = sim.state;
  const h = place(sim, 3, 1);
  const total = s.tilesTotal;
  const events = sim.step([walk('right')]);
  expect(events).toContainEqual({ type: 'cratePush', crate: 0, player: 0, fromC: 4, fromR: 1, toC: 5, toR: 1 });
  expect(s.crates[0]).toMatchObject({ c: 5, r: 1, fromC: 4, slideTicks: 10 });
  expect(s.tilesLeft).toBe(total - 1);
  expect(h.tracks).toBe(1);
  expect(s.stamps[17]).toBe(-1);
  advance(sim, 10, walk('right'));
  expect(h.tracks).toBe(2);
  expect(s.crates[0]).toMatchObject({ c: 5, slideTicks: 0 });
  // The next push would seal the only exit. Holding the stick emits only one bump.
  expect(advance(sim, 60, walk('right')).filter(e => e.type === 'crateBlocked')).toEqual([
    { type: 'crateBlocked', crate: 0, player: 0, reason: 'wouldSplit' },
  ]);
  expect(h.x).toBe(centre(4));
});

it.each([
  ['#1..C#.....2#', 'wall'], ['#1..CC.....2#', 'crate'], ['#1..CB.....2#', 'item'],
  ['#1..CH.....2#', 'item'], ['#1..CD.....2#', 'item'], ['#1........C2#', 'wall'],
  ['#1...C.....2#', 'wouldSplit'],
])('rejects pushes into blocked cells on %s', (top, reason) => {
  const sim = fixture(crateMaze(top));
  const crate = sim.state.crates[0];
  const c = crate.c;
  place(sim, c - 1, 1);
  expect(sim.step([walk('right')])).toContainEqual({ type: 'crateBlocked', player: 0, crate: 0, reason });
  expect(crate.c).toBe(c);
});

it('does not crush heroes or ground guards, but can pass under a drone', () => {
  const sim = fixture(crateMaze(), 2);
  const s = sim.state;
  place(sim, 3, 1);
  place(sim, 5, 1, 1);
  expect(pushBlockReason(s, s.crates[0], 5, 1)).toBe('occupied');
  place(sim, 8, 1, 1);
  guard(sim, 5, 1);
  expect(pushBlockReason(s, s.crates[0], 5, 1)).toBe('occupied');
  guard(sim, 6, 3);
  guard(sim, 5, 1, 2);
  expect(pushBlockReason(s, s.crates[0], 5, 1)).toBeNull();
});

it('keeps existing prints and the progress count when a crate covers one', () => {
  const sim = fixture(crateMaze(), 2);
  const s = sim.state;
  place(sim, 5, 1, 1);
  sim.step([walk('right'), walk('right')]);
  place(sim, 8, 1, 1);
  place(sim, 3, 1);
  sim.step([walk('right')]);
  expect(s.stamps[18]).toBe(1);
  expect(s.tilesTotal - s.tilesLeft).toBe(s.heroes[0].tracks + s.heroes[1].tracks);
  s.gateOpen = true;
  expect(pushBlockReason(s, s.crates[0], 4, 1)).toBeNull();
  s.stamps[18] = -1;
  expect(pushBlockReason(s, s.crates[0], 4, 1)).toBe('gateOpen');
});

it('forces a guard to route around the moved crate instead of pushing through it', () => {
  const sim = fixture(crateMaze());
  place(sim, 3, 1);
  const dog = guard(sim, 6, 1);
  sim.step([walk('right')]);
  expect(dog).toMatchObject({ dir: 'down', targetPlayer: 0 });
  for (let t = 0; t < 160; t++) {
    sim.step([]);
    expect([tileOf(dog.x), tileOf(dog.y)]).not.toEqual([5, 1]);
  }
  expect(sim.state.crates[0].c).toBe(5);
  expect(sim.state.heroes[0].captures).toBe(1);
});

it('keeps all exposed paths, four pens and gate connected after legal pushes on every floor', () => {
  let checked = 0;
  for (const map of ALL_MAZES) {
    const sim = fixture([...map.rows], 4);
    const s = sim.state;
    const g = s.maze;
    for (const crate of s.crates) for (const d of DIRS) {
      const col = crate.c + DX[d], row = crate.r + DY[d];
      if (pushBlockReason(s, crate, col, row)) continue;
      const blocked = new Set(s.crates.map(other => other === crate ? row * g.cols + col : other.r * g.cols + other.c));
      const open = g.tiles.map((kind, i) => kind !== 'wall' && !blocked.has(i));
      // Independent flood from the exit. Pens are dead ends by construction.
      const seen = new Set([g.exit.r * g.cols + g.exit.c]);
      for (const i of seen) {
        for (const j of [i - 1, i + 1, i - g.cols, i + g.cols]) if (open[j]) seen.add(j);
      }
      expect(seen.size, map.id).toBe(open.filter(Boolean).length);
      checked++;
    }
  }
  expect(checked).toBeGreaterThan(20);
});

it('never pushes a crate onto the exit gate, even when the gate is open', () => {
  const sim = fixture(crateMaze('#1....C....2#'));
  const s = sim.state;
  expect(s.maze.tiles[6]).toBe('exit');
  expect(pushBlockReason(s, s.crates[0], 6, 0)).toBe('wall');
  s.gateOpen = true;
  s.stamps[1 * 13 + 6] = 0;
  expect(pushBlockReason(s, s.crates[0], 6, 0)).toBe('wall');
});
