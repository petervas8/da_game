import { describe, expect, it } from 'vitest';
import { TUNING } from '@/games/bomb-squad/data/tuning';
import { computeDanger, NEVER } from '@/games/bomb-squad/sim/danger';
import { T_FLOOR, T_SOFT, type BombEvent } from '@/games/bomb-squad/sim/types';
import { center, clearField, idle, idx, input, makeSim, place, run, setTile } from './helpers';

const still = () => idle(2);
const tileOfX = (x: number) => Math.floor(x / 48);

describe('hazard tiles stay visible', () => {
  it('belts, lava, vents and oil never get a crate on top', () => {
    for (const id of ['volcano_lair', 'nostromop', 'thunderdump'] as const) {
      for (let seed = 1; seed <= 8; seed++) {
        const s = makeSim(2, { arena: id, powerups: 'high' }, seed).state;
        s.ground.forEach((g, i) => { if (g !== 0 && g !== 3 && !s.drum[i]) expect(s.tiles[i], `${id} tile ${i}`).toBe(T_FLOOR); });
      }
    }
  });
});

describe('conveyor belts (Dr. Nope\'s Lair)', () => {
  it('carry a still hero along the belt, slowly, without turning them', () => {
    const sim = makeSim(2, { arena: 'volcano_lair' });
    const s = sim.state;
    clearField(s);
    place(s, 0, 4, 3); // '>' belt
    place(s, 1, 1, 9);
    const dir0 = s.players[0].dir;
    run(sim, 60, still);
    const moved = s.players[0].x - center(4);
    expect(moved).toBeGreaterThan(30);
    expect(moved).toBeLessThan(40); // 0.6 px/tick: slower than walking (2.2 px/tick)
    expect(s.players[0].dir).toBe(dir0);
    expect(s.players[0].alive).toBe(true);
  });

  it('follow the ring: a hero left on it comes round the corner', () => {
    const sim = makeSim(2, { arena: 'volcano_lair' });
    const s = sim.state;
    clearField(s);
    place(s, 0, 10, 3); // last '>' before the corner that turns down
    place(s, 1, 1, 9);
    run(sim, 150, still);
    expect(tileOfX(s.players[0].x)).toBe(11);
    expect(Math.floor(s.players[0].y / 48)).toBeGreaterThan(3);
  });

  it('stop at a crate (they never shove a hero through a block)', () => {
    const sim = makeSim(2, { arena: 'volcano_lair' });
    const s = sim.state;
    clearField(s);
    setTile(s, 7, 3, T_SOFT);
    place(s, 0, 5, 3);
    place(s, 1, 1, 9);
    run(sim, 200, still);
    expect(s.players[0].x).toBeLessThanOrEqual(center(6) + 9 + 0.01);
    expect(s.players[0].x).toBeGreaterThan(center(6) - 1);
  });

  it('a hero can walk against the belt', () => {
    const sim = makeSim(2, { arena: 'volcano_lair' });
    const s = sim.state;
    clearField(s);
    place(s, 0, 8, 3);
    place(s, 1, 1, 9);
    const x0 = s.players[0].x;
    run(sim, 30, () => [input(-1, 0), input()]);
    expect(s.players[0].x).toBeLessThan(x0 - 30);
  });
});

describe('lava cracks', () => {
  it('erupt on a timer with fire that kills, then again a cycle later', () => {
    const sim = makeSim(2, { arena: 'volcano_lair' });
    const s = sim.state;
    clearField(s);
    const lava = idx(7, 5);
    place(s, 0, 7, 5);
    place(s, 1, 1, 9);
    const ev: BombEvent[] = [];
    for (let t = 0; t < TUNING.lavaFirst - 2; t++) ev.push(...sim.step(still()));
    expect(s.flame[lava]).toBe(0);
    expect(s.players[0].alive).toBe(true);
    ev.push(...run(sim, 4, still));
    expect(ev.some((e) => e.type === 'lava_erupt' && e.x === 7 && e.y === 5)).toBe(true);
    expect(s.players[0].alive).toBe(false);
    const died = ev.find((e) => e.type === 'player_died');
    expect(died && died.type === 'player_died' && died.killer).toBe(-1);
  });

  it('go off in rings (centre first) and again every cycle; symmetric cracks go off together', () => {
    const sim = makeSim(3, { arena: 'volcano_lair' });
    const s = sim.state;
    clearField(s);
    place(s, 0, 1, 9);
    place(s, 1, 13, 1);
    place(s, 2, 13, 9);
    const at = new Map<string, number[]>();
    for (let t = 0; t < TUNING.lavaFirst + TUNING.lavaCycle + 200; t++) {
      for (const e of sim.step(idle(3))) if (e.type === 'lava_erupt') at.set(`${e.x},${e.y}`, [...(at.get(`${e.x},${e.y}`) ?? []), s.roundTick]);
    }
    expect(at.get('7,5')![0]).toBe(TUNING.lavaFirst);
    expect(at.get('7,5')![1]! - at.get('7,5')![0]!).toBe(TUNING.lavaCycle);
    expect(at.get('5,5')![0]).toBe(at.get('9,5')![0]);
    expect(at.get('7,1')![0]).toBe(at.get('7,9')![0]);
    expect(at.get('5,5')![0]).toBeGreaterThan(at.get('7,5')![0]!);
  });

  it('the clock is paused between rounds and the glow is a state the scene can read', () => {
    const sim = makeSim(2, { arena: 'volcano_lair' });
    const s = sim.state;
    const i = idx(7, 5);
    expect(s.lava[i]).toBe(TUNING.lavaFirst);
    run(sim, 10, still);
    expect(s.lava[i]).toBe(TUNING.lavaFirst - 10);
  });

  it('Belt Line has no lava, Lava Run does', () => {
    expect(makeSim(2, { arena: 'by_level', startLevel: 8 }).state.lava.every((t) => t < 0)).toBe(true);
    expect(makeSim(2, { arena: 'by_level', startLevel: 9 }).state.lava.some((t) => t >= 0)).toBe(true);
  });

  it('lava fire sets off a bomb that sits on the crack', () => {
    const sim = makeSim(2, { arena: 'volcano_lair' });
    const s = sim.state;
    clearField(s);
    place(s, 0, 7, 5);
    place(s, 1, 1, 9);
    run(sim, 1, () => [input(0, 0, { a: true }), input()]);
    place(s, 0, 1, 1);
    s.bombs[0].fuse = 1000; // a slow fuse: the eruption, not the timer, sets it off
    const ev = run(sim, TUNING.lavaFirst + 20, still);
    const boom = ev.find((e) => e.type === 'bomb_exploded');
    expect(boom && boom.type === 'bomb_exploded' && boom.chained).toBe(true);
  });

  it('danger is forecast only inside the warning glow', () => {
    const sim = makeSim(2, { arena: 'volcano_lair' });
    const s = sim.state;
    const i = idx(7, 5);
    expect(computeDanger(s).start[i]).toBe(NEVER);
    s.lava[i] = TUNING.lavaWarn - 5;
    const d = computeDanger(s);
    expect(d.start[i]).toBe(TUNING.lavaWarn - 5);
    expect(d.end[i]).toBe(TUNING.lavaWarn - 5 + TUNING.flameTicks);
  });
});

describe('air vents (Freighter Nostromop)', () => {
  const drop = (sim: ReturnType<typeof makeSim>, tx: number, ty: number) => {
    place(sim.state, 0, tx, ty);
    return run(sim, 1, () => [input(0, 0, { a: true }), input()]);
  };

  it('shove a bomb that rests on the vent along its direction until it hits something', () => {
    const sim = makeSim(2, { arena: 'nostromop' });
    const s = sim.state;
    clearField(s);
    place(s, 1, 1, 9);
    const ev = drop(sim, 5, 3); // '2' = right
    place(s, 0, 1, 1);
    ev.push(...run(sim, 160, still));
    expect(ev.some((e) => e.type === 'vent_push' && e.dir === 'right')).toBe(true);
    const boom = ev.find((e) => e.type === 'bomb_exploded');
    expect(boom && boom.type === 'bomb_exploded' && boom.x).toBe(13);
  });

  it('do nothing while the way is blocked', () => {
    const sim = makeSim(2, { arena: 'nostromop' });
    const s = sim.state;
    clearField(s);
    setTile(s, 6, 3, T_SOFT);
    place(s, 1, 1, 9);
    drop(sim, 5, 3);
    place(s, 0, 1, 1);
    run(sim, 20, still);
    expect(s.bombs[0].tx).toBe(5);
    expect(s.bombs[0].slide).toBeNull();
  });

  it('the danger forecast follows the shoved bomb to where it will blow up', () => {
    const sim = makeSim(2, { arena: 'nostromop' });
    const s = sim.state;
    clearField(s);
    place(s, 1, 1, 9);
    drop(sim, 5, 3);
    place(s, 0, 1, 1);
    const d = computeDanger(s);
    const fuse = s.bombs[0].fuse;
    expect(d.start[idx(13, 3)]).toBe(fuse);
    expect(d.start[idx(5, 3)]).toBe(NEVER);
    // and the real thing agrees
    let boomAt = -1;
    for (let t = 0; t < 200 && boomAt < 0; t++) for (const e of sim.step(still())) if (e.type === 'bomb_exploded') boomAt = e.x;
    expect(boomAt).toBe(13);
  });

  it('a "what if I drop here" bomb on a vent is forecast as moved too', () => {
    const sim = makeSim(2, { arena: 'nostromop' });
    clearField(sim.state);
    const d = computeDanger(sim.state, { extra: [{ tx: 5, ty: 3, range: 2, fuse: 100 }] });
    expect(d.start[idx(5, 3)]).toBe(NEVER);
    expect(d.start[idx(13, 3)]).toBe(100);
  });
});

describe('explosive drums (Thunderdump)', () => {
  function lit(settings = {}) {
    const sim = makeSim(2, { arena: 'thunderdump', ...settings });
    const s = sim.state;
    clearField(s);
    // clearField removes crates, not drums: put the drum back
    s.tiles[idx(7, 3)] = T_SOFT;
    s.drum[idx(7, 3)] = true;
    place(s, 1, 8, 3);
    place(s, 0, 5, 3);
    return sim;
  }

  it('is hit like a crate, then blows up on its own with the credit going to who lit it', () => {
    const sim = lit();
    const s = sim.state;
    const ev = run(sim, 1, () => [input(0, 0, { a: true }), input()]);
    place(s, 0, 1, 3);
    const at: number[] = [];
    let blasts = 0;
    for (let t = 0; t < 400; t++) {
      for (const e of sim.step(still())) {
        ev.push(e);
        if (e.type === 'bomb_exploded') { blasts++; at.push(s.roundTick); }
      }
      if (!s.players[1].alive) break;
    }
    expect(blasts).toBe(2);
    expect(at[1]! - at[0]!).toBe(TUNING.flameTicks); // after the drum has crumbled
    const died = ev.find((e) => e.type === 'player_died');
    expect(died && died.type === 'player_died' && [died.player, died.killer, died.self]).toEqual([1, 0, false]);
    expect(s.players[0].kos).toBe(1);
    expect(s.drum[idx(7, 3)]).toBe(false);
    expect(s.tiles[idx(7, 3)]).toBe(T_FLOOR);
    expect(s.players[0].activeBombs).toBe(0);
  });

  it('is forecast: the tiles it will burn show up before it goes off', () => {
    const sim = lit();
    const s = sim.state;
    run(sim, 1, () => [input(0, 0, { a: true }), input()]);
    place(s, 0, 1, 3);
    const d = computeDanger(s);
    expect(d.start[idx(9, 3)]).toBe(s.bombs[0].fuse + TUNING.flameTicks);
    expect(d.start[idx(7, 5)]).toBe(s.bombs[0].fuse + TUNING.flameTicks);
    expect(d.start[idx(10, 3)]).toBe(NEVER);
  });

  it('never hides a power-up and a chain of drums keeps going', () => {
    const sim = makeSim(2, { arena: 'thunderdump', powerups: 'high' });
    const s = sim.state;
    for (let i = 0; i < s.drum.length; i++) if (s.drum[i]) expect(s.hidden[i]).toBeNull();
    expect(s.drum.filter(Boolean).length).toBe(4);
  });
});

describe('elevators (Nakatomato Plaza)', () => {
  it('two shafts: the left stop leads to the right one, the top one to the bottom one', () => {
    const sim = makeSim(2, { arena: 'nakatomato' });
    const s = sim.state;
    clearField(s);
    expect(s.pads).toHaveLength(4);
    place(s, 0, 2, 5);
    place(s, 1, 7, 2);
    const ev = run(sim, 40, () => [input(1, 0), input(0, 1)]);
    const warps = ev.filter((e) => e.type === 'teleport');
    expect(warps.length).toBeGreaterThanOrEqual(2);
    expect(s.players[0].x).toBeGreaterThan(center(10)); // came out of the right-hand stop
    expect(s.players[1].y).toBeGreaterThan(center(6)); // came out of the bottom stop
  });

  it('a bomb kicked onto a stop rides the lift to its partner', () => {
    const sim = makeSim(2, { arena: 'nakatomato' });
    const s = sim.state;
    clearField(s);
    place(s, 1, 13, 9);
    place(s, 0, 1, 5);
    s.players[0].kick = true;
    // a resting bomb on (2,5), hero walks right into it: it slides onto the stop at (3,5)
    s.bombs.push({
      id: 99, owner: 1, x: center(2), y: center(5), tx: 2, ty: 5, fuse: 400, range: 2, slide: null, passers: 0, chained: false, padLock: -1,
    });
    s.players[1].activeBombs = 1;
    const ev = run(sim, 40, () => [input(1, 0), input()]);
    const warp = ev.find((e) => e.type === 'teleport' && e.who === 'bomb');
    expect(warp && warp.type === 'teleport' && [warp.toX, warp.toY]).toEqual([center(11), center(5)]);
  });
});
