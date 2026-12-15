import { describe, expect, it } from 'vitest';
import { createArenaSim, type ArenaSim } from '@/games/action-arena/sim/arenaSim';
import { STATUS_CAPS } from '@/games/action-arena/sim/constants';
import { overlapsSolid } from '@/games/action-arena/sim/physics';
import type { ArenaEvent, KitDef } from '@/games/action-arena/sim/types';
import { labA, labB, labC } from './fixtureKits';
import { Pad, place, special, step, tap } from './helpers';

function duel(a: string | KitDef, b: string | KitDef, settings = {}): { sim: ArenaSim; pads: Pad[] } {
  const cfg = (k: string | KitDef) => (typeof k === 'string' ? { kitId: k } : { kitId: k.id, kit: k });
  const sim = createArenaSim({
    players: [cfg(a), cfg(b)], seed: 7, entranceTicks: 0,
    // Knockout keeps `damage` as a running total, which these template checks read
    settings: { mode: 'knockout', arena: 'rooftop', items: 'off', hazards: false, ...settings },
  });
  return { sim, pads: [new Pad(), new Pad()] };
}


const types = (ev: ArenaEvent[]) => ev.map((e) => e.type);

describe('move templates', () => {
  it('proj: Taped Backup (weapon, R1) fires bullets that travel and hit', () => {
    const { sim, pads } = duel('mcpain', 'default');
    place(sim, 0, 300, 1); place(sim, 1, 480, -1);
    const ev = [];
    for (let i = 0; i < 3; i++) ev.push(...tap(sim, pads, 0, 'r'), ...step(sim, pads, 24));
    ev.push(...step(sim, pads, 40));
    expect(ev.filter((e) => e.type === 'entitySpawn').length).toBe(3);
    expect(ev.filter((e) => e.type === 'hit' && e.attacker === 0).length).toBeGreaterThanOrEqual(2);
    expect(sim.state.fighters[1].damage).toBeGreaterThanOrEqual(6);
  });

  it('arc: Bouquet Toss lands and bursts into a multi-hit thorn blast', () => {
    const { sim, pads } = duel('bride', 'default');
    place(sim, 0, 300, 1); place(sim, 1, 380, -1);
    const ev = [...special(sim, pads, 0, 0, 0), ...step(sim, pads, 80)];
    expect(ev.some((e) => e.type === 'entityEnd' && e.kind === 'arc')).toBe(true);
    expect(ev.some((e) => e.type === 'entitySpawn' && e.kind === 'blast')).toBe(true);
  });

  it('dash: Penguin Slide travels far with a low hurtbox and hits', () => {
    const { sim, pads } = duel('tuxinator', 'default');
    place(sim, 0, 200, 1); place(sim, 1, 400, -1);
    const x0 = sim.state.fighters[0].x;
    special(sim, pads, 0, 1, 0);
    step(sim, pads, 10);
    const f = sim.state.fighters[0];
    expect(sim.kits[0].moves[f.moveId]?.phases[f.phaseIdx].low).toBe(true);
    const ev = step(sim, pads, 30);
    expect(f.x - x0).toBeGreaterThan(120);
    expect(ev.some((e) => e.type === 'hit' && e.attacker === 0) || sim.state.fighters[1].damage > 0).toBe(true);
  });

  it('slam: Kernel Panic sends waves both ways along the floor that stop at the edge', () => {
    const { sim, pads } = duel('tuxinator', 'default');
    place(sim, 0, 480, 1); place(sim, 1, 640, -1);
    const ev = [...special(sim, pads, 0, 0, 1), ...step(sim, pads, 30)];
    const waves = sim.state.entities.filter((e) => e.kind === 'wave');
    expect(ev.filter((e) => e.type === 'entitySpawn' && e.kind === 'wave').length).toBe(2);
    expect(waves.some((w) => w.vx > 0) && waves.some((w) => w.vx < 0)).toBe(true);
    for (const w of waves) expect(w.y + w.h / 2).toBeCloseTo(420, 0);
    step(sim, pads, 60);
    expect(sim.state.fighters[1].damage).toBeGreaterThan(0);
  });

  it('armor: Root Access lets Tuxinator take a jab without flinching', () => {
    const { sim, pads } = duel('tuxinator', 'default');
    place(sim, 0, 400, 1); place(sim, 1, 430, -1);
    special(sim, pads, 0, 0, 0);
    step(sim, pads, 30);
    const t = sim.state.fighters[0];
    expect(t.armorT).toBeGreaterThan(0);
    const ev = [...tap(sim, pads, 1, 'x'), ...step(sim, pads, 8)];
    const h = ev.find((e) => e.type === 'hit' && e.victim === 0);
    expect(h && h.type === 'hit' && h.armored).toBe(true);
    expect(t.act).not.toBe('hitstun');
    expect(t.damage).toBeGreaterThan(0);
  });

  it('counter: Plot Armor blinks behind the attacker and bonks', () => {
    const { sim, pads } = duel('deadfool', 'default');
    place(sim, 0, 400, 1); place(sim, 1, 430, -1);
    special(sim, pads, 0, 0, 1);
    step(sim, pads, 3);
    const ev = [...tap(sim, pads, 1, 'x'), ...step(sim, pads, 25)];
    expect(types(ev)).toContain('counter');
    const df = sim.state.fighters[0];
    expect(df.x).toBeGreaterThan(sim.state.fighters[1].x - 5);
    expect(ev.some((e) => e.type === 'hit' && e.attacker === 0 && e.victim === 1)).toBe(true);
  });

  it('counter whiffs badly when nothing hits', () => {
    const { sim, pads } = duel('deadfool', 'default');
    place(sim, 0, 300, 1); place(sim, 1, 700, -1);
    special(sim, pads, 0, 0, 1);
    step(sim, pads, 30);
    expect(sim.state.fighters[0].anim).toBe('hurt');
  });

  it('trap: the office chair rolls along the floor and explodes on contact', () => {
    const { sim, pads } = duel('mcpain', 'default');
    place(sim, 0, 300, 1); place(sim, 1, 520, -1);
    const ev = [...special(sim, pads, 0, 0, 1), ...step(sim, pads, 90)];
    expect(ev.some((e) => e.type === 'trapPlaced' && e.effect === 'roller')).toBe(true);
    expect(ev.some((e) => e.type === 'trapTriggered')).toBe(true);
    expect(sim.state.fighters[1].damage).toBeGreaterThan(10);
  });

  it('trap: a banana peel makes a foe slip into a knockdown', () => {
    const { sim, pads } = duel('deadfool', 'default');
    place(sim, 0, 300, 1); place(sim, 1, 700, -1);
    special(sim, pads, 0, 1, 0);
    step(sim, pads, 60);
    const peel = sim.state.entities.find((e) => e.kind === 'trap');
    expect(peel).toBeDefined();
    const v = sim.state.fighters[1];
    place(sim, 1, peel!.x + 60, -1);
    pads[1].stick(-1, 0);
    let slipped = false;
    for (let i = 0; i < 40 && !slipped; i++) { step(sim, pads); slipped = v.act === 'knockdown'; }
    expect(slipped).toBe(true);
  });

  it('grab: command grab beats a shield and throws', () => {
    const { sim, pads } = duel(labA, 'default');
    place(sim, 0, 400, 1); place(sim, 1, 432, -1);
    pads[1].hold('r2');
    step(sim, pads, 2);
    expect(sim.state.fighters[1].act).toBe('shield');
    const ev = [...special(sim, pads, 0, 1, 0), ...step(sim, pads, 30)];
    pads[1].clear();
    expect(types(ev)).toContain('grab');
    expect(ev.some((e) => e.type === 'hit' && e.attacker === 0 && e.damage === 9)).toBe(true);
  });

  it('cone: freeze spray multi-hits, freeze is capped, stun chains at most twice', () => {
    const { sim, pads } = duel(labA, 'default');
    place(sim, 0, 400, 1); place(sim, 1, 440, -1);
    const ev = [...special(sim, pads, 0, 0, 0), ...step(sim, pads, 40)];
    const hits = ev.filter((e) => e.type === 'hit' && e.attacker === 0);
    expect(hits.length).toBeGreaterThanOrEqual(2);
    const st = ev.filter((e) => e.type === 'status');
    expect(st.length).toBeGreaterThanOrEqual(1);
    expect(st.length).toBeLessThanOrEqual(2);
    for (const s of st) if (s.type === 'status') expect(s.ticks).toBeLessThanOrEqual(STATUS_CAPS.freeze);
  });

  it('tele: Blink moves forward and the hit lands late along the path', () => {
    const { sim, pads } = duel(labB, 'default');
    place(sim, 0, 300, 1); place(sim, 1, 370, -1);
    special(sim, pads, 0, 1, 0);
    step(sim, pads, 5);
    expect(sim.state.fighters[0].x).toBeGreaterThan(420);
    expect(sim.state.fighters[1].damage).toBe(0);
    step(sim, pads, 20);
    expect(sim.state.fighters[1].damage).toBe(8);
  });

  it('boom: Rubber Chicken flies out, comes back and is caught', () => {
    const { sim, pads } = duel('deadfool', 'default');
    place(sim, 0, 300, 1); place(sim, 1, 800, -1);
    const ev = [...special(sim, pads, 0, 0, 0), ...step(sim, pads, 120)];
    expect(ev.some((e) => e.type === 'entityEnd' && e.reason === 'caught')).toBe(true);
  });

  it('pull: Vacuum drags a foe toward the user, then blasts', () => {
    const { sim, pads } = duel(labA, 'default');
    place(sim, 0, 400, 1); place(sim, 1, 560, -1);
    special(sim, pads, 0, 0, 1);
    step(sim, pads, 30);
    expect(sim.state.fighters[1].x).toBeLessThan(530);
  });

  it('pull and grab-hold never put a foe inside a wall (the temple shrine)', () => {
    const solid = (sim: ArenaSim, i: number): boolean => {
      const f = sim.state.fighters[i];
      const st = sim.kits[i].stats;
      return overlapsSolid(sim.state.stage.platforms, f.x, f.y - 1, st.width - 2, st.height - 2);
    };
    // Vacuum from the shrine top drags a foe standing on the step into the shrine's left wall
    const a = duel(labA, 'default', { arena: 'temple' });
    place(a.sim, 0, 450, -1, 376); place(a.sim, 1, 330, 1, 408);
    special(a.sim, a.pads, 0, 0, 1);
    for (let i = 0; i < 40; i++) { step(a.sim, a.pads); expect(solid(a.sim, 1)).toBe(false); }
    expect(a.sim.state.fighters[1].x).toBeGreaterThan(340);
    // A grab whose hold point is inside the wall keeps the held foe outside it
    const b = duel(labA, 'default', { arena: 'temple' });
    place(b.sim, 0, 330, 1, 408); place(b.sim, 1, 340, -1, 408);
    special(b.sim, b.pads, 0, 1, 0);
    for (let i = 0; i < 30; i++) { step(b.sim, b.pads); expect(solid(b.sim, 1)).toBe(false); }
  });

  it('reflect: Mirror sends bullets back and they now hurt their shooter', () => {
    const { sim, pads } = duel('default', labB);
    place(sim, 0, 300, 1); place(sim, 1, 470, -1);
    special(sim, pads, 0, 0, 0);
    step(sim, pads, 16);
    special(sim, pads, 1, 0, 0);
    const ev = step(sim, pads, 60);
    expect(types(ev)).toContain('reflect');
    expect(sim.state.fighters[0].damage).toBeGreaterThan(0);
  });

  it('trap: a wall blocks enemy projectiles', () => {
    const { sim, pads } = duel('mcpain', labC);
    place(sim, 0, 300, 1); place(sim, 1, 520, -1);
    special(sim, pads, 1, 0, 0);
    step(sim, pads, 20);
    const ev = [...tap(sim, pads, 0, 'r'), ...step(sim, pads, 60)];
    expect(ev.some((e) => e.type === 'entityEnd' && e.reason === 'wall')).toBe(true);
    expect(sim.state.fighters[1].damage).toBe(0);
  });

  it('trap: fire patch burns over time (status capped)', () => {
    const { sim, pads } = duel(labC, 'default');
    place(sim, 0, 300, 1); place(sim, 1, 335, -1);
    special(sim, pads, 0, 1, 0);
    step(sim, pads, 12);
    const v = sim.state.fighters[1];
    expect(v.status.burn).toBeGreaterThan(0);
    expect(v.status.burn).toBeLessThanOrEqual(STATUS_CAPS.burn);
    const d0 = v.damage;
    place(sim, 1, 700, -1);
    step(sim, pads, 70);
    expect(v.damage).toBeGreaterThan(d0);
  });

  it('trap: a beacon blast grows with age', () => {
    const { sim, pads } = duel(labB, 'default');
    place(sim, 0, 300, 1); place(sim, 1, 800, -1);
    special(sim, pads, 0, 0, 1);
    step(sim, pads, 20);
    const b = sim.state.entities.find((e) => e.kind === 'trap')!;
    const w0 = b.w;
    step(sim, pads, 100);
    expect(b.scale).toBeGreaterThan(1.4);
    expect(b.w).toBeGreaterThan(w0);
  });

  it('cone: a stun ray applies stun at most twice in a row', () => {
    const { sim, pads } = duel(labC, 'default');
    place(sim, 0, 400, 1); place(sim, 1, 440, -1);
    const ev = [...special(sim, pads, 0, 0, 1), ...step(sim, pads, 60)];
    expect(ev.filter((e) => e.type === 'status' && e.kind === 'stun').length).toBeLessThanOrEqual(2);
  });
});

describe('recovery styles', () => {
  const rise = (kit: string | KitDef, x = 300) => {
    const { sim, pads } = duel(kit, 'default');
    const f = sim.state.fighters[0];
    // v2: the recovery is Up in the air with no jumps left, so start it in mid-air
    place(sim, 0, x, 1, 300);
    f.grounded = false; f.groundId = -1; f.act = 'air';
    special(sim, pads, 0, 0, -1);
    let minY = f.y;
    for (let i = 0; i < 40; i++) { step(sim, pads); minY = Math.min(minY, f.y); }
    return { sim, pads, f, gain: 300 - minY };
  };

  it('burst (Reboot) rises fast', () => { expect(rise('tuxinator').gain).toBeGreaterThan(90); });
  it('thrust (lab) rises steerably', () => { expect(rise(labA).gain).toBeGreaterThan(120); });

  it('pillar (lab) leaves a temporary platform', () => {
    const { sim } = rise(labB);
    expect(sim.state.stage.platforms.some((p) => p.entity >= 0)).toBe(true);
  });

  it('glide (Veil Glide) falls slowly', () => {
    const { sim, pads } = duel('bride', 'default');
    const f = sim.state.fighters[0];
    place(sim, 0, 480, 1, 100);
    f.grounded = false; f.act = 'air';
    special(sim, pads, 0, 0, -1);
    step(sim, pads, 30);
    expect(f.vy).toBeLessThanOrEqual(1.7);
    expect(f.act).toBe('attack');
  });

  it('tether (Fire Hose Swing) snaps to a ledge from below', () => {
    const { sim, pads } = duel('mcpain', 'default');
    const f = sim.state.fighters[0];
    place(sim, 0, 95, 1, 480);
    f.grounded = false; f.groundId = -1; f.act = 'air'; f.vy = 2;
    special(sim, pads, 0, 0, -1);
    step(sim, pads, 30);
    expect(f.grounded).toBe(true);
    expect(f.y).toBe(420);
  });

  it('recovery is once per airtime and refreshes on landing', () => {
    const { sim, pads } = duel('tuxinator', 'default');
    const f = sim.state.fighters[0];
    place(sim, 0, 480, 1, 100);
    f.grounded = false; f.act = 'air';
    special(sim, pads, 0, 0, -1);
    step(sim, pads, 40);
    expect(f.recUsed).toBe(true);
    special(sim, pads, 0, 0, -1);
    expect(f.moveId).not.toBe('rec');
    step(sim, pads, 120);
    expect(f.grounded).toBe(true);
    expect(f.recUsed).toBe(false);
  });
});
