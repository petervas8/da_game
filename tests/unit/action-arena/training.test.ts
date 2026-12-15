import { describe, expect, it } from 'vitest';
import { neutralInput, type InputFrame } from '@/core/contracts';
import { CHARACTER_IDS, getCharacter } from '@/data/characters';
import { arenaBot } from '@/games/action-arena/sim/bot';
import { getKit } from '@/games/action-arena/kits';
import {
  ComboTracker, DEFAULT_TRAINING, DUMMY_MODES, InputLog, MOVE_GROUPS, applyTrainingRules, createDummyMemory, cycleDummy,
  dummyInput, moveListColumns, overlayBoxes, separatorBefore, tokenArt, trainingMoveList, type DummyMode,
} from '@/games/action-arena/training';
import { makeSim, place, step, tap } from './helpers';

const kitOf = (id: string) => getCharacter(id as never).arenaKitId || id;

describe('move list', () => {
  for (const id of CHARACTER_IDS) {
    it(`${id}: full list from kit data, every token drawable`, () => {
      const kitId = kitOf(id);
      const kit = getKit(kitId);
      const rows = trainingMoveList(kitId);
      const count = (g: string) => rows.filter((r) => r.group === g).length;
      expect(count('special')).toBe(3);
      expect(count('string')).toBe(kit.strings.length);
      expect(count('string')).toBeGreaterThanOrEqual(1);
      expect(count('normal')).toBeGreaterThanOrEqual(8);
      for (const g of ['weapon', 'super', 'finisher', 'signature', 'throw', 'recovery']) expect(count(g), g).toBe(1);
      expect(count('ability')).toBe(kit.ability.type === 'none' ? 0 : 1);
      for (const r of rows) {
        expect(r.name.length, `${id} ${r.group}`).toBeGreaterThan(0);
        for (const tk of [...r.input, ...(r.easy ?? [])]) expect(() => tokenArt(tk)).not.toThrow();
      }
      // specials carry their motion and the Easy alternative
      for (const [i, sp] of kit.specials.entries()) {
        const row = rows.filter((r) => r.group === 'special')[i];
        expect(row.name).toBe(sp.name);
        expect(row.input.length).toBe(3);
        expect(row.easy).toEqual([sp.easy, 'r1']);
      }
    });
  }

  it('groups come out in display order and split into two columns', () => {
    const rows = trainingMoveList('mcpain');
    const order = MOVE_GROUPS.map((g) => g.group);
    const idx = rows.map((r) => order.indexOf(r.group));
    expect([...idx].sort((a, b) => a - b)).toEqual(idx);
    const [l, r] = moveListColumns(rows);
    expect(l.length + r.length).toBe(rows.length);
    expect(l.every((x) => x.group === 'normal' || x.group === 'string')).toBe(true);
  });

  it('separators: plus after directions, arrow between buttons, none between directions', () => {
    expect(separatorBefore(['d', 'b', 'lp'], 1)).toBe('');
    expect(separatorBefore(['d', 'b', 'lp'], 2)).toBe('+');
    expect(separatorBefore(['lp', 'lp', 'hp'], 1)).toBe('>');
    expect(tokenArt('hp')).toEqual({ kind: 'button', button: 'y' });
  });

  it('follows a kit change (reads the kit, no copy)', () => {
    const before = trainingMoveList('mcpain').find((r) => r.group === 'special')!.name;
    expect(before).toBe(getKit('mcpain').specials[0].name);
  });
});

describe('dummy', () => {
  const setup = (mode: DummyMode, rules = {}) => {
    const { sim, pads } = makeSim({ kits: ['mcpain', 'mcpain'], rules, settings: { mode: 'deathmatch' } });
    place(sim, 0, 400, 1);
    place(sim, 1, 450, -1);
    const mem = createDummyMemory();
    const run = (n: number) => {
      const ev = [];
      for (let i = 0; i < n; i++) {
        const d = dummyInput(sim.state, sim.kits, 1, mode, mem);
        ev.push(...sim.step([pads[0].frame(), d]));
      }
      return ev;
    };
    return { sim, pads, mem, run };
  };

  it('stand does nothing', () => {
    const { sim, run } = setup('stand');
    const x = sim.state.fighters[1].x;
    run(60);
    expect(sim.state.fighters[1].x).toBe(x);
    expect(sim.state.fighters[1].crouching).toBe(false);
  });

  it('crouch holds down', () => {
    const { sim, run } = setup('crouch');
    run(10);
    expect(sim.state.fighters[1].crouching).toBe(true);
  });

  it('jump leaves the ground and comes back, again and again', () => {
    const { sim, run } = setup('jump');
    let airTicks = 0;
    let jumps = 0;
    let was = true;
    for (let i = 0; i < 400; i++) {
      run(1);
      const g = sim.state.fighters[1].grounded;
      if (!g) airTicks++;
      if (was && !g) jumps++;
      was = g;
    }
    expect(jumps).toBeGreaterThanOrEqual(3);
    expect(airTicks).toBeGreaterThan(40);
  });

  const hits = (ev: { type: string }[], t: string) => ev.filter((e) => e.type === t).length;

  it('block all blocks a punch', () => {
    const { pads, run, sim } = setup('block');
    tap(sim, pads, 0, 'x');
    const ev = run(40);
    expect(hits(ev, 'block')).toBeGreaterThanOrEqual(1);
    expect(hits(ev, 'hit')).toBe(0);
  });

  it('block all crouches against a low', () => {
    const { pads, run, sim } = setup('block');
    pads[0].stick(0, 1);
    tap(sim, pads, 0, 'a'); // crouching kick hits low
    pads[0].stick(0, 0);
    const ev = run(40);
    expect(hits(ev, 'hit')).toBe(0);
  });

  it('block after first hit: the first hit lands, the next is blocked', () => {
    const { pads, run, sim } = setup('blockFirst');
    tap(sim, pads, 0, 'x');
    const first = run(30);
    expect(hits(first, 'hit')).toBe(1);
    expect(hits(first, 'block')).toBe(0);
    place(sim, 0, 400, 1);
    place(sim, 1, 450, -1);
    tap(sim, pads, 0, 'x');
    const second = run(30);
    expect(hits(second, 'block')).toBeGreaterThanOrEqual(1);
  });

  it('block after first hit relaxes when left alone', () => {
    const { run, mem, pads, sim } = setup('blockFirst');
    tap(sim, pads, 0, 'x');
    run(30);
    expect(mem.armed).toBe(true);
    run(120);
    expect(mem.armed).toBe(false);
  });

  it('CPU modes use the bot at that level', () => {
    for (const [mode, level] of [['cpu1', 1], ['cpu2', 2], ['cpu3', 3]] as const) {
      const { sim } = makeSim({ kits: ['mcpain', 'mcpain'] });
      const a: InputFrame = dummyInput(sim.state, sim.kits, 1, mode, createDummyMemory());
      const b: InputFrame = arenaBot(sim.state, 1, level);
      expect(a.moveX).toBe(b.moveX);
      expect(a.held).toEqual(b.held);
    }
  });

  it('every mode returns a valid frame on a fresh sim', () => {
    for (const m of DUMMY_MODES) {
      const { sim } = makeSim({ kits: ['mcpain', 'wuhoo'] });
      const f = dummyInput(sim.state, sim.kits, 1, m, createDummyMemory());
      expect(Number.isFinite(f.moveX + f.moveY)).toBe(true);
      expect(Object.keys(f.held).length).toBe(Object.keys(neutralInput().held).length);
    }
  });

  it('cycles through every mode both ways', () => {
    let m: DummyMode = 'stand';
    const seen = new Set<DummyMode>();
    for (let i = 0; i < DUMMY_MODES.length; i++) { seen.add(m); m = cycleDummy(m, 1); }
    expect(seen.size).toBe(DUMMY_MODES.length);
    expect(m).toBe('stand');
    expect(cycleDummy('stand', -1)).toBe('cpu3');
  });
});

describe('toggles', () => {
  it('map onto the sim rules: meter and ammo for humans only', () => {
    const { sim } = makeSim({ kits: ['mcpain', 'mcpain'] });
    applyTrainingRules(sim.rules, { ...DEFAULT_TRAINING, refill: true, meter: true, ammo: true }, [true, false]);
    expect(sim.rules.refillHealth).toEqual([true, true]);
    expect(sim.rules.meterFull).toEqual([true, false]);
    expect(sim.rules.infiniteAmmo).toEqual([true, false]);
    expect(sim.rules.noFinisher).toBe(true);
    applyTrainingRules(sim.rules, { ...DEFAULT_TRAINING, refill: false, meter: false, ammo: false }, [true, false]);
    expect(sim.rules.refillHealth).toEqual([false, false]);
    expect(sim.rules.meterFull).toEqual([false, false]);
  });

  it('meter always full fills the human meter, infinite ammo keeps the clip full', () => {
    const { sim, pads } = makeSim({ kits: ['mcpain', 'mcpain'], settings: { mode: 'deathmatch' } });
    applyTrainingRules(sim.rules, { ...DEFAULT_TRAINING, meter: true, ammo: true }, [true, false]);
    place(sim, 0, 200, 1);
    place(sim, 1, 800, -1);
    for (let i = 0; i < 4; i++) { tap(sim, pads, 0, 'r'); step(sim, pads, 40); }
    const f = sim.state.fighters[0];
    expect(f.meter).toBeGreaterThan(0);
    expect(f.ammo).toBe(getKit('mcpain').weapon.ammo);
    expect(sim.state.fighters[1].meter).toBeLessThan(f.meter);
  });

  it('health refills after the combo', () => {
    const { sim, pads } = makeSim({ kits: ['mcpain', 'mcpain'], settings: { mode: 'deathmatch' } });
    applyTrainingRules(sim.rules, { ...DEFAULT_TRAINING, refill: true }, [true, false]);
    place(sim, 0, 400, 1);
    place(sim, 1, 440, -1);
    tap(sim, pads, 0, 'x');
    step(sim, pads, 200);
    const v = sim.state.fighters[1];
    expect(v.stats.damageTaken).toBeGreaterThan(0);
    expect(v.hp).toBe(v.maxHp);
  });
});

describe('input display and combo counter data', () => {
  const frame = (mx: number, my: number, ...b: string[]): InputFrame => {
    const f = neutralInput();
    f.moveX = mx; f.moveY = my;
    for (const x of b) (f.held as Record<string, boolean>)[x] = true;
    return f;
  };

  it('merges identical ticks into one row with a frame count, skips idle', () => {
    const log = new InputLog();
    for (let i = 0; i < 5; i++) log.push(frame(1, 0));
    log.push(frame(0, 0));
    log.push(frame(1, 1, 'x'));
    expect(log.entries).toEqual([
      { dx: 1, dy: 0, buttons: [], frames: 5 },
      { dx: 1, dy: 1, buttons: ['x'], frames: 1 },
    ]);
  });

  it('a release then the same input again is a new row', () => {
    const log = new InputLog();
    log.push(frame(0, 0, 'x'));
    log.push(frame(0, 0));
    log.push(frame(0, 0, 'x'));
    expect(log.entries.length).toBe(2);
  });

  it('keeps only the newest rows', () => {
    const log = new InputLog();
    for (let i = 0; i < 30; i++) { log.push(frame(0, 0, i % 2 ? 'x' : 'y')); log.push(frame(0, 0)); }
    expect(log.entries.length).toBeLessThanOrEqual(9);
  });

  it('combo counter sums damage, restarts on a new combo and remembers the last one', () => {
    const c = new ComboTracker();
    c.hit(0, 5, 1); c.hit(0, 4, 2); c.hit(0, 3, 3);
    expect(c.hits).toBe(3);
    expect(c.damage).toBe(12);
    expect(c.lastComboDamage).toBe(12);
    c.hit(0, 6, 1);
    expect(c.hits).toBe(1);
    expect(c.damage).toBe(6);
    expect(c.lastComboDamage).toBe(12);
    expect(c.lastComboHits).toBe(3);
  });

  it('counts real hits from the sim', () => {
    const { sim, pads } = makeSim({ kits: ['mcpain', 'mcpain'], settings: { mode: 'deathmatch' } });
    place(sim, 0, 400, 1);
    place(sim, 1, 440, -1);
    const c = new ComboTracker();
    pads[0].hold('x');
    for (let i = 0; i < 90; i++) for (const e of sim.step([pads[0].frame(), neutralInput()])) if (e.type === 'hit') c.hit(e.attacker, e.damage, e.combo);
    expect(c.hits).toBeGreaterThanOrEqual(1);
    expect(c.damage).toBeGreaterThan(0);
  });
});

describe('hitbox overlay', () => {
  it('gives a hurtbox per fighter and a hitbox while a move is active', () => {
    const { sim, pads } = makeSim({ kits: ['mcpain', 'mcpain'] });
    place(sim, 0, 400, 1);
    place(sim, 1, 700, -1);
    const out = [] as ReturnType<typeof overlayBoxes>;
    expect(overlayBoxes(sim.state, sim.kits, out).filter((b) => b.kind === 'hurt').length).toBe(2);
    pads[0].hold('x');
    let sawHit = false;
    for (let i = 0; i < 30 && !sawHit; i++) {
      sim.step([pads[0].frame(), neutralInput()]);
      sawHit = overlayBoxes(sim.state, sim.kits, out).some((b) => b.kind === 'hit' && b.player === 0);
    }
    expect(sawHit).toBe(true);
  });
});
