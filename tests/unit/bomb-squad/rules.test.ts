import { describe, expect, it } from 'vitest';
import { neutralInput } from '@/core/contracts';
import { TUNING } from '@/games/bomb-squad/data/tuning';
import { ARENA_IDS } from '@/games/bomb-squad/data/arenas';
import { Rng } from '@/core/rng';
import { blastGeometry, buildArena, SPIRAL } from '@/games/bomb-squad/sim/grid';
import { cornerFor, createBombSquadSim } from '@/games/bomb-squad/sim/sim';
import { bombBot } from '@/games/bomb-squad/sim/bot';
import { computeDanger, NEVER } from '@/games/bomb-squad/sim/danger';
import { F_CENTER, F_DOWN, F_LEFT, F_RIGHT, type Bomb, type BombEvent, type BombState } from '@/games/bomb-squad/sim/types';
import { bombSquadDef } from '@/games/bomb-squad/def';
import { DEFAULTS, center, clearField, idle, idx, input, makeSim, place, run, setTile, T_HARD, T_SOFT } from './helpers';

function bomb(s: BombState, owner: number, tx: number, ty: number, fuse = 150, range = 2): Bomb {
  const b: Bomb = { id: s.nextBombId++, owner, x: center(tx), y: center(ty), tx, ty, fuse, range, slide: null, passers: 0, chained: false, padLock: -1 };
  s.bombs.push(b);
  s.players[owner].activeBombs++;
  return b;
}

/** Field with both heroes parked safely in their corners. */
function field(players = 2, settings = {}) {
  const sim = makeSim(players, settings);
  clearField(sim.state);
  return sim;
}

const tiles = (fl: { x: number; y: number }[]) => fl.map((f) => `${f.x},${f.y}`).sort();

describe('def', () => {
  it('declares every GAME_DESIGN setting with valid defaults', () => {
    const ids = bombSquadDef.settings.map((d) => d.id);
    expect(ids).toEqual(['wins', 'roundTime', 'arena', 'powerups', 'suddenDeath']);
    for (const d of bombSquadDef.settings) expect(d.choices.some((c) => c.value === d.default)).toBe(true);
    expect(bombSquadDef.minPlayers).toBe(2);
    expect(bombSquadDef.maxPlayers).toBe(4);
    expect(bombSquadDef.rules.length).toBeGreaterThanOrEqual(3);
    expect(bombSquadDef.rules.length).toBeLessThanOrEqual(5);
  });
});

describe('arenas', () => {
  it.each(ARENA_IDS)('%s: 15x11, closed border, four free spawn corners, mirrored soft blocks', (id) => {
    for (let seed = 1; seed <= 5; seed++) {
      const a = buildArena(id, new Rng(seed), 0.35);
      expect(a.tiles).toHaveLength(165);
      for (let x = 0; x < 15; x++) {
        expect(a.tiles[idx(x, 0)]).toBe(T_HARD);
        expect(a.tiles[idx(x, 10)]).toBe(T_HARD);
      }
      expect(new Set(a.spawns).size).toBe(4);
      for (const sp of a.spawns) {
        const x = sp % 15, y = Math.floor(sp / 15);
        expect(a.tiles[sp]).toBe(0);
        // Every spawn has at least two free neighbours (room to drop a bomb and hide).
        const free = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => a.tiles[idx(x + dx, y + dy)] === 0);
        expect(free.length).toBeGreaterThanOrEqual(2);
      }
      for (let y = 0; y < 11; y++) for (let x = 0; x < 15; x++) {
        if (a.tiles[idx(x, y)] === T_SOFT) {
          const m = a.tiles[idx(14 - x, y)];
          if (m !== T_HARD) expect([T_SOFT, 0]).toContain(m);
        }
      }
      const soft = a.tiles.filter((t) => t === T_SOFT).length;
      expect(soft).toBeGreaterThan(30);
    }
  });

  it('server farm has exactly two pads', () => {
    expect(buildArena('server_farm', new Rng(1), 0.35).pads).toHaveLength(2);
  });

  it('spiral covers every interior tile once, outside first', () => {
    expect(SPIRAL).toHaveLength(13 * 9);
    expect(new Set(SPIRAL).size).toBe(13 * 9);
    expect(SPIRAL[0]).toBe(idx(1, 1));
    expect(Math.floor(SPIRAL[SPIRAL.length - 1] / 15)).toBe(5); // ends on the middle row
  });
});

describe('blast geometry', () => {
  it('is a plus shape that stops before hard walls', () => {
    const sim = field();
    const g = blastGeometry(sim.state, () => false, 1, 1, 2);
    expect(tiles(g.flames)).toEqual(['1,1', '1,2', '1,3', '2,1', '3,1'].sort());
    const c = g.flames.find((f) => f.x === 1 && f.y === 1)!;
    expect(c.shape).toBe(F_CENTER | F_RIGHT | F_DOWN);
  });

  it('pillars stop arms, range is exact', () => {
    const sim = field();
    const g = blastGeometry(sim.state, () => false, 2, 1, 3); // (2,2) is a pillar
    expect(tiles(g.flames)).toEqual(['1,1', '2,1', '3,1', '4,1', '5,1'].sort());
    const end = g.flames.find((f) => f.x === 5)!;
    expect(end.shape).toBe(F_LEFT);
  });

  it('stops ON the first soft block and destroys only that one', () => {
    const sim = field();
    const s = sim.state;
    setTile(s, 3, 1, T_SOFT);
    setTile(s, 4, 1, T_SOFT);
    place(s, 0, 1, 3);
    bomb(s, 0, 2, 1, 1, 5);
    const ev = sim.step(idle(2));
    const ex = ev.find((e) => e.type === 'bomb_exploded') as Extract<BombEvent, { type: 'bomb_exploded' }>;
    expect(tiles(ex.flames)).toContain('3,1');
    expect(tiles(ex.flames)).not.toContain('4,1');
    expect(ev.filter((e) => e.type === 'block_destroyed')).toHaveLength(1);
    // The block crumbles for the flame time, then is gone.
    expect(s.tiles[idx(3, 1)]).toBe(T_SOFT);
    run(sim, TUNING.flameTicks, () => idle(2));
    expect(s.tiles[idx(3, 1)]).toBe(0);
    expect(s.tiles[idx(4, 1)]).toBe(T_SOFT);
  });

  it('flames are lethal for exactly flameTicks', () => {
    const sim = field();
    const s = sim.state;
    place(s, 0, 1, 9);
    bomb(s, 0, 5, 1, 1, 1);
    sim.step(idle(2));
    expect(s.flame[idx(5, 1)]).toBe(TUNING.flameTicks);
    run(sim, TUNING.flameTicks - 1, () => idle(2));
    expect(s.flame[idx(5, 1)]).toBe(1);
    sim.step(idle(2));
    expect(s.flame[idx(5, 1)]).toBe(0);
  });
});

describe('fuse and chains', () => {
  it('explodes after exactly fuseTicks', () => {
    const sim = field();
    const s = sim.state;
    place(s, 0, 3, 1);
    sim.step([input(0, 0, { a: true }), input()]);
    place(s, 0, 1, 9);
    let t = 1;
    while (!s.bombs.length || s.bombs[0].fuse > 0) {
      const ev = sim.step(idle(2));
      t++;
      if (ev.some((e) => e.type === 'bomb_exploded')) break;
    }
    expect(t).toBe(TUNING.fuseTicks);
  });

  it('accepts X as well as A and releases capacity after the explosion', () => {
    const sim = field();
    const f = neutralInput();
    f.pressed.x = true;
    expect(sim.step([f])).toContainEqual(expect.objectContaining({ type: 'bomb_placed', player: 0 }));
    place(sim.state, 0, 5, 1);
    expect(sim.step([f])).toEqual([]);
    run(sim, TUNING.fuseTicks - 2, () => idle(2));
    expect(sim.state.players[0].activeBombs).toBe(0);
    expect(sim.step([f])).toContainEqual(expect.objectContaining({ type: 'bomb_placed', player: 0 }));
  });

  it('predicts a kicked bomb entering existing flames and gives it six full ticks', () => {
    const sim = field();
    const s = sim.state;
    const b = bomb(s, 1, 3, 3, 120, 2);
    b.slide = 'right';
    s.flame[idx(4, 3)] = 28;
    s.flameOwner[idx(4, 3)] = 0;
    const forecast = computeDanger(s);
    expect(forecast.start[idx(6, 3)]).toBe(12);
    expect(b.x).toBe(center(3));
    const ev = run(sim, 6, () => idle(2));
    expect(ev).toContainEqual({ type: 'chain_lit', id: b.id, by: 0 });
    expect(b.fuse).toBe(6);
    run(sim, 5, () => idle(2));
    expect(s.bombs).toHaveLength(1);
    expect(sim.step(idle(2))).toContainEqual(expect.objectContaining({ type: 'bomb_exploded', x: 4, chained: true }));
  });

  it('predicts through a crate that will be gone before a later blast', () => {
    const sim = field();
    const s = sim.state;
    setTile(s, 5, 3, T_SOFT);
    bomb(s, 0, 5, 1, 2, 2);
    bomb(s, 1, 3, 3, 35, 4);
    expect(computeDanger(s).start[idx(7, 3)]).toBe(35);
    run(sim, 35, () => idle(2));
    expect(s.flame[idx(7, 3)]).toBe(30);
  });

  it('chain reaction: a bomb hit by flames goes off chainDelay ticks later', () => {
    const sim = field();
    const s = sim.state;
    place(s, 0, 1, 9);
    place(s, 1, 13, 9);
    const a = bomb(s, 0, 3, 1, 10, 2);
    const b = bomb(s, 1, 5, 1, 150, 2);
    const times: Record<number, number> = {};
    for (let t = 1; t <= 30; t++) {
      for (const e of sim.step(idle(2))) if (e.type === 'bomb_exploded') times[e.id] = t;
    }
    expect(times[a.id]).toBe(10);
    expect(times[b.id]).toBe(10 + TUNING.chainDelay);
  });

  it('danger map predicts chains with the same timing', () => {
    const sim = field();
    const s = sim.state;
    bomb(s, 0, 3, 1, 10, 2);
    bomb(s, 1, 5, 1, 150, 2);
    const d = computeDanger(s);
    expect(d.start[idx(3, 1)]).toBe(10);
    expect(d.start[idx(7, 1)]).toBe(10 + TUNING.chainDelay);
    expect(d.end[idx(7, 1)]).toBe(10 + TUNING.chainDelay + TUNING.flameTicks);
    expect(d.start[idx(1, 5)]).toBe(NEVER);
  });
});

describe('kick', () => {
  it('walking into a bomb with Kick slides it until it hits something', () => {
    const sim = field();
    const s = sim.state;
    const p = s.players[0];
    p.kick = true;
    place(s, 0, 1, 1);
    const b = bomb(s, 0, 3, 1, 200, 1);
    const ev = run(sim, 160, () => [input(1, 0), input()]);
    expect(ev.some((e) => e.type === 'kick')).toBe(true);
    // P2 stands at (13,9); row 1 is clear to the wall at x = 14.
    expect(b.tx).toBe(13);
    expect(b.slide).toBeNull();
    expect(ev.some((e) => e.type === 'bomb_stopped')).toBe(true);
  });

  it('stops in front of a hero', () => {
    const sim = field();
    const s = sim.state;
    s.players[0].kick = true;
    place(s, 0, 1, 1);
    place(s, 1, 9, 1);
    const b = bomb(s, 0, 3, 1, 200, 1);
    run(sim, 120, () => [input(1, 0), input()]);
    expect(b.tx).toBe(8);
  });

  it('without Kick a bomb is just a wall', () => {
    const sim = field();
    const s = sim.state;
    place(s, 0, 1, 1);
    const b = bomb(s, 0, 3, 1, 150, 1);
    run(sim, 60, () => [input(1, 0), input()]);
    expect(b.tx).toBe(3);
    expect(b.slide).toBeNull();
    expect(s.players[0].x).toBeCloseTo(center(2) + 9, 6);
  });
});

describe('power-ups', () => {
  it('apply effects and respect caps', () => {
    const sim = field();
    const s = sim.state;
    const p = s.players[0];
    place(s, 0, 1, 1);
    const grab = (kind: 'bomb' | 'range' | 'speed' | 'kick' | 'shield', n: number) => {
      const ev: BombEvent[] = [];
      for (let k = 0; k < n; k++) {
        s.powerups[idx(1, 1)] = kind;
        ev.push(...sim.step(idle(2)));
      }
      return ev.filter((e) => e.type === 'powerup_collected') as Extract<BombEvent, { type: 'powerup_collected' }>[];
    };
    grab('bomb', 10);
    expect(p.maxBombs).toBe(TUNING.maxBombs);
    grab('range', 10);
    expect(p.range).toBe(TUNING.maxRange);
    const sp = grab('speed', 5);
    expect(p.speedSteps).toBe(TUNING.speedStepsMax);
    expect(sp.filter((e) => e.capped)).toHaveLength(2);
    grab('kick', 1);
    expect(p.kick).toBe(true);
    grab('shield', 2);
    expect(p.shield).toBe(TUNING.shieldTicks);
  });

  it('Speed Up adds 18 px/s per step', () => {
    const sim = field();
    const s = sim.state;
    const p = s.players[0];
    place(s, 0, 3, 1);
    p.speedSteps = 2;
    sim.step([input(1, 0), input()]);
    expect(p.x - center(3)).toBeCloseTo((TUNING.baseSpeed + 36) / 60, 6);
  });

  it('a revealed power-up appears after the block crumbles and survives its own blast', () => {
    const sim = field();
    const s = sim.state;
    place(s, 0, 1, 9);
    setTile(s, 3, 1, T_SOFT);
    s.hidden[idx(3, 1)] = 'range';
    bomb(s, 0, 1, 1, 1, 3);
    const ev = run(sim, TUNING.flameTicks + 2, () => idle(2));
    expect(ev.some((e) => e.type === 'powerup_spawned' && e.kind === 'range')).toBe(true);
    expect(ev.some((e) => e.type === 'powerup_burned')).toBe(false);
    expect(s.powerups[idx(3, 1)]).toBe('range');
  });

  it('exposed power-ups burn without blocking the rest of the blast', () => {
    const sim = field();
    const s = sim.state;
    place(s, 0, 1, 9);
    s.powerups[idx(3, 1)] = 'bomb';
    bomb(s, 0, 1, 1, 1, 5);
    const ev = sim.step(idle(2));
    expect(ev.some((e) => e.type === 'powerup_burned' && e.kind === 'bomb')).toBe(true);
    expect(s.powerups[idx(3, 1)]).toBeNull();
    expect(s.flame[idx(4, 1)]).toBe(TUNING.flameTicks);
  });
});

describe('shield, deaths, rounds', () => {
  it('shield blocks one blast, then the hero is mortal again', () => {
    const sim = field();
    const s = sim.state;
    const p = s.players[0];
    p.shield = TUNING.shieldTicks;
    place(s, 0, 3, 1);
    bomb(s, 1, 4, 1, 1, 1);
    const ev = run(sim, TUNING.flameTicks + 5, () => idle(2));
    expect(ev.some((e) => e.type === 'shield_popped' && e.player === 0)).toBe(true);
    expect(p.alive).toBe(true);
    expect(p.shield).toBe(0);
    bomb(s, 1, 4, 1, 1, 1);
    sim.step(idle(2));
    expect(p.alive).toBe(false);
  });

  it('a second blast can kill during the first blast after a shield pops', () => {
    const sim = field();
    const s = sim.state;
    place(s, 0, 5, 3);
    s.players[0].shield = 100;
    bomb(s, 1, 5, 1, 1, 2);
    bomb(s, 1, 3, 3, 8, 2);
    run(sim, 7, () => idle(2));
    expect(s.players[0].alive).toBe(true);
    expect(sim.step(idle(2))).toContainEqual(expect.objectContaining({ type: 'player_died', player: 0 }));
  });

  it('shield runs out after 20 s', () => {
    const sim = field();
    const s = sim.state;
    s.players[0].shield = TUNING.shieldTicks;
    const ev = run(sim, TUNING.shieldTicks, () => idle(2));
    expect(ev.some((e) => e.type === 'shield_expired')).toBe(true);
    expect(s.players[0].shield).toBe(0);
  });

  it('credits the owner and awards the last hero the round immediately', () => {
    const sim = field(2, { wins: 3 });
    const s = sim.state;
    place(s, 0, 9, 9);
    place(s, 1, 5, 1);
    bomb(s, 0, 3, 1, 1, 3);
    const ev = run(sim, 1, () => idle(2));
    const d = ev.find((e) => e.type === 'player_died') as Extract<BombEvent, { type: 'player_died' }>;
    expect(d).toMatchObject({ player: 1, killer: 0, self: false, cause: 'flame' });
    const end = ev.find((e) => e.type === 'round_end') as Extract<BombEvent, { type: 'round_end' }>;
    expect(end.winner).toBe(0);
    expect(s.players[0].wins).toBe(1);
    expect(s.players[0].kos).toBe(1);
    expect(s.phase).toBe('end');
  });

  it('everyone gone in the same blast is a draw with no point', () => {
    const sim = field();
    const s = sim.state;
    place(s, 0, 3, 1);
    place(s, 1, 5, 1);
    bomb(s, 0, 4, 1, 1, 2);
    const ev = run(sim, 5, () => idle(2));
    const end = ev.find((e) => e.type === 'round_end') as Extract<BombEvent, { type: 'round_end' }>;
    expect(end.winner).toBe(-1);
    expect(s.players.map((p) => p.wins)).toEqual([0, 0]);
    expect(s.players[0].selfKos).toBe(1);
  });

  it('freezes a later fuse once the last hero wins', () => {
    const sim = field();
    const s = sim.state;
    place(s, 1, 5, 1);
    place(s, 0, 9, 1);
    bomb(s, 0, 4, 1, 1, 2);
    bomb(s, 1, 10, 1, 10, 2);
    const ev = run(sim, 20, () => idle(2));
    const end = ev.find((e) => e.type === 'round_end') as Extract<BombEvent, { type: 'round_end' }>;
    expect(end.winner).toBe(0);
    expect(s.players[0].alive).toBe(true);
  });

  it('round flow: end pause, next round with rotated spawns and a freeze', () => {
    const sim = field(2, { wins: 3 });
    const s = sim.state;
    place(s, 0, 9, 9);
    place(s, 1, 5, 1);
    bomb(s, 0, 3, 1, 1, 3);
    run(sim, 1, () => idle(2));
    expect(s.phase).toBe('end');
    const ev: BombEvent[] = [];
    let pause = 0;
    while (!ev.some((e) => e.type === 'round_start')) {
      ev.push(...sim.step(idle(2)));
      pause++;
    }
    expect(pause).toBeLessThanOrEqual(TUNING.roundEndPause);
    expect(ev.some((e) => e.type === 'round_start' && e.round === 2)).toBe(true);
    expect(s.phase).toBe('start');
    expect(s.players.every((p) => p.alive)).toBe(true);
    expect(s.players.map((p) => p.corner)).toEqual([cornerFor(0, 2, 2), cornerFor(1, 2, 2)]);
    // Frozen during the start card.
    const x = s.players[0].x;
    run(sim, TUNING.roundFreeze - 1, () => [input(1, 1, { a: true }), input()]);
    expect(s.players[0].x).toBe(x);
    expect(s.bombs).toHaveLength(0);
    const go = run(sim, 1, () => idle(2));
    expect(go.some((e) => e.type === 'round_go')).toBe(true);
    expect(s.phase).toBe('play');
    // Wins and KOs survive the round change; power-ups do not.
    expect(s.players[0].wins).toBe(1);
    expect(s.players[0].maxBombs).toBe(TUNING.startBombs);
  });

  it('spawns: two players always start in opposite corners, every corner gets used', () => {
    const seen = new Set<number>();
    for (let r = 1; r <= 4; r++) {
      const a = cornerFor(0, 2, r), b = cornerFor(1, 2, r);
      expect((a + 2) % 4).toBe(b);
      seen.add(a);
    }
    expect(seen.size).toBe(4);
    for (let r = 1; r <= 4; r++) {
      expect(new Set([0, 1, 2, 3].map((i) => cornerFor(i, 4, r))).size).toBe(4);
    }
  });

  it('match ends at N wins with placements by wins, KOs, fewer self-KOs', () => {
    const sim = createBombSquadSim({ players: [{ index: 2 }, { index: 0 }, { index: 3 }], settings: { ...DEFAULTS, wins: 1 }, seed: 3 });
    const s = sim.state;
    clearField(s);
    place(s, 1, 5, 1);
    place(s, 2, 1, 5);
    bomb(s, 0, 3, 1, 1, 3); // hits P2 (sim 1) in the row
    bomb(s, 0, 1, 3, 1, 3); // hits sim 2 in the column
    place(s, 0, 9, 9);
    const ev = run(sim, TUNING.roundEndPause + 1, () => idle(3));
    expect(ev.some((e) => e.type === 'match_end' && e.winner === 0)).toBe(true);
    expect(sim.over).toBe(true);
    const pl = sim.placements();
    expect(pl[0]).toMatchObject({ playerIndex: 2, rank: 1, score: 1 });
    expect(pl.slice(1).map((p) => p.rank)).toEqual([2, 2]);
    // No more stepping after the match.
    const tick = sim.state.tick;
    expect(sim.step(idle(3))).toEqual([]);
    expect(sim.state.tick).toBe(tick);
  });
});

describe('timer, hurry-up, sudden death', () => {
  it('hurry-up fires once at 30 s left', () => {
    const sim = field(2, { roundTime: 60 });
    const ev = run(sim, 60 * 30 + 2, () => idle(2));
    expect(ev.filter((e) => e.type === 'hurry_up')).toHaveLength(1);
    expect(sim.state.hurry).toBe(true);
  });

  it('steel blocks spiral in every 24 ticks and crush heroes', () => {
    const sim = field(3);
    const s = sim.state;
    place(s, 0, 1, 1);
    place(s, 1, 7, 5);
    place(s, 2, 7, 7);
    s.timeLeft = 1;
    const ev = sim.step(idle(3));
    expect(ev.map((e) => e.type)).toEqual(expect.arrayContaining(['time_up', 'sudden_death']));
    expect(s.sdNext).toBe(idx(1, 1));
    expect(s.sdTimer).toBe(24);
    run(sim, 23, () => idle(3));
    expect(s.players[0].alive).toBe(true);
    const later = sim.step(idle(3));
    const blk = later.find((e) => e.type === 'sd_block') as Extract<BombEvent, { type: 'sd_block' }>;
    expect(blk).toMatchObject({ x: 1, y: 1, crushed: [0] });
    expect(s.tiles[idx(1, 1)]).toBe(3);
    expect(s.players[0].alive).toBe(false);
    run(sim, TUNING.suddenDeathInterval, () => idle(3));
    expect(s.tiles[idx(2, 1)]).toBe(3);
    run(sim, TUNING.suddenDeathInterval, () => idle(3));
    expect(s.tiles[idx(3, 1)]).toBe(3);
    // Then down the right edge.
    run(sim, TUNING.suddenDeathInterval * 10, () => idle(3));
    expect(s.tiles[idx(13, 1)]).toBe(3);
    expect(s.tiles[idx(13, 2)]).toBe(0);
    run(sim, TUNING.suddenDeathInterval, () => idle(3));
    expect(s.tiles[idx(13, 2)]).toBe(3);
  });

  it('sudden death always ends the round', () => {
    const sim = field();
    const s = sim.state;
    s.timeLeft = 1;
    let t = 0;
    while (s.phase === 'play' && t < 4000) {
      sim.step(idle(2));
      t++;
    }
    expect(s.phase).toBe('end');
    // P1 starts at (1,1) and is crushed first; P2 in the far corner outlasts them.
    expect(s.roundWinner).toBe(1);
  });

  it('steel clears bombs and power-ups, ignores shields and gives no KO', () => {
    const sim = field();
    const s = sim.state;
    s.timeLeft = 1;
    s.players[0].shield = 60;
    const b = bomb(s, 1, 1, 1);
    b.passers = 1;
    s.hidden[idx(1, 1)] = 'kick';
    const ev = run(sim, 25, () => idle(2));
    expect(ev).toContainEqual(expect.objectContaining({ type: 'player_died', cause: 'crush', killer: -1, self: false }));
    expect(s.bombs).toEqual([]);
    expect(s.players[1].activeBombs).toBe(0);
    expect(s.players[1].kos).toBe(0);
    expect(s.hidden[idx(1, 1)]).toBeNull();
  });

  it('draws cannot award a match below the win target', () => {
    const sim = field(2, { wins: 1, suddenDeath: false });
    for (let i = 1; i <= 11; i++) {
      sim.state.timeLeft = 1;
      run(sim, 181, () => idle(2));
      expect(sim.state.phase).toBe('play');
      expect(sim.state.round).toBe(i + 1);
    }
    expect(sim.state.matchWinner).toBeNull();
  });

  it('with sudden death off, time-up is a draw', () => {
    const sim = field(2, { suddenDeath: false });
    sim.state.timeLeft = 1;
    const ev = sim.step(idle(2));
    expect(ev.some((e) => e.type === 'round_end' && e.winner === -1)).toBe(true);
  });
});

describe('determinism', () => {
  function scripted(seed: number): BombState {
    const sim = createBombSquadSim({ players: 4, settings: { ...DEFAULTS, arena: 'random' }, seed });
    let r = seed;
    for (let t = 0; t < 5000; t++) {
      const inputs = [0, 1, 2, 3].map((i) => {
        r = (Math.imul(r, 1664525) + 1013904223) >>> 0;
        const f = neutralInput();
        const k = (r >>> 24) % 7;
        f.moveX = k === 0 ? 1 : k === 1 ? -1 : k === 4 ? 0.6 : 0;
        f.moveY = k === 2 ? 1 : k === 3 ? -1 : k === 4 ? 0.6 : 0;
        if (((r >>> 8) & 63) === 0) f.pressed.a = true;
        return i < 2 ? f : bombBot(sim.state, i, i === 2 ? 1 : 3);
      });
      sim.step(inputs);
    }
    return sim.state;
  }

  it('same seed + same inputs = identical state after 5000 ticks', () => {
    const a = JSON.stringify(scripted(1234));
    const b = JSON.stringify(scripted(1234));
    expect(a).toBe(b);
    expect(JSON.stringify(scripted(999))).not.toBe(a);
  });

  it('never reads characterId (cosmetic heroes)', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const dir = path.resolve('src/games/bomb-squad/sim');
    for (const f of fs.readdirSync(dir)) {
      const src = fs.readFileSync(path.join(dir, f), 'utf8');
      expect(src).not.toMatch(/characterId|Math\.random|Date\.now|from 'phaser'/);
    }
  });
});
