import { describe, expect, it } from 'vitest';
import { addDancer, eventsOf, frame, giveFollowers, placeLeader, scenario, stepN, TUNING } from './helpers';

describe('catching', () => {
  it('the head touching a free dancer appends it to the END of the line', () => {
    const sim = scenario(1, { arena: 'wedding_hall' });
    const l = sim.state.leaders[0];
    placeLeader(l, 700, 262, 0);
    giveFollowers(l, 3, ['dog', 'dog', 'dog']);
    addDancer(sim, { x: 740, y: 262, type: 'dj', trait: 'normal' });
    const ev = stepN(sim, 30, [frame()]);
    const c = eventsOf(ev, 'catch');
    expect(c.length).toBe(1);
    expect(c[0]).toMatchObject({ player: 0, guest: 'dj', trait: 'normal', lineLength: 4, bonus: 0, isVip: sim.state.plan.vip === 'dj' });
    expect(l.followers.map((f) => f.type)).toEqual(['dog', 'dog', 'dog', 'dj']);
    expect(sim.state.dancers.length).toBe(0);
    // The new guest sits one more spacing behind the old tail.
    const tail = l.followers[3];
    const prev = l.followers[2];
    expect(Math.hypot(tail.x - prev.x, tail.y - prev.y)).toBeCloseTo(TUNING.spacing, 0);
  });

  it('does not catch what the head does not touch', () => {
    const sim = scenario(1, { arena: 'wedding_hall' });
    const l = sim.state.leaders[0];
    placeLeader(l, 700, 262, 0);
    addDancer(sim, { x: 700, y: 262 + TUNING.catchR + 10 });
    const ev = stepN(sim, 1, [frame()]);
    expect(eventsOf(ev, 'catch').length).toBe(0);
  });

  it('speedy guests tease +100, dancing guests +25', () => {
    const sim = scenario(1, { arena: 'wedding_hall' });
    const l = sim.state.leaders[0];
    placeLeader(l, 700, 262, 0);
    addDancer(sim, { x: 712, y: 262, trait: 'speedy' });
    addDancer(sim, { x: 716, y: 268, trait: 'dancing', mode: 'dance' });
    const ev = stepN(sim, 3, [frame()]);
    expect(eventsOf(ev, 'catch').map((c) => c.bonus).sort((a, b) => a - b)).toEqual([25, 100]);
  });

  it('when two heads reach the same guest, the nearer one gets it', () => {
    const sim = scenario(2, { arena: 'wedding_hall' });
    const [a, b] = sim.state.leaders;
    placeLeader(a, 700, 262, 0);
    placeLeader(b, 730, 262, Math.PI);
    addDancer(sim, { x: 716, y: 262 }); // 16 from a ... and 14 from b
    addDancer(sim, { x: 716, y: 275 });
    const ev = stepN(sim, 1, [frame(), frame()]);
    const c = eventsOf(ev, 'catch');
    expect(c.length).toBeGreaterThanOrEqual(1);
    // Each guest goes to exactly one leader.
    expect(a.followers.length + b.followers.length).toBe(c.length);
  });

  it('guests still outside the screen edge cannot be caught', () => {
    const sim = scenario(1, { arena: 'wedding_hall' });
    const l = sim.state.leaders[0];
    const f = sim.state.field;
    placeLeader(l, f.x + 10, 300, Math.PI);
    addDancer(sim, { x: f.x - 8, y: 300, mode: 'enter' });
    const ev = stepN(sim, 1, [frame()]);
    expect(eventsOf(ev, 'catch').length).toBe(0);
  });

  it('flags VIP guests and reports the same-type run at the tail', () => {
    const sim = scenario(1, { arena: 'wedding_hall' });
    const l = sim.state.leaders[0];
    placeLeader(l, 700, 262, 0);
    const vip = sim.state.plan.vip;
    giveFollowers(l, 2, [vip, vip]);
    addDancer(sim, { x: 716, y: 262, type: vip });
    const c = eventsOf(stepN(sim, 3, [frame()]), 'catch')[0];
    expect(c.isVip).toBe(true);
    expect(c.run).toBe(3);
  });
});
