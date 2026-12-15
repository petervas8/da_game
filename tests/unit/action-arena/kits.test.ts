import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '@/data/characters';
import { getKit, hasOwnKit, KITS, kitMoveList, kitMoveNames } from '@/games/action-arena/kits';
import { ARENA_STRINGS } from '@/games/action-arena/strings';
import { isStrong } from '@/games/action-arena/sim/combat';
import { STATUS_CAPS, WINDUP_MIN } from '@/games/action-arena/sim/constants';
import { createArenaSim } from '@/games/action-arena/sim/arenaSim';
import { ANIM_NAMES, NORMAL_SLOTS, type HitDef, type KitDef, type MoveDef } from '@/games/action-arena/sim/types';
import { labA, labB, labC } from './fixtureKits';

const ALL: KitDef[] = [...Object.values(KITS), labA, labB, labC];
const SHIPPED: KitDef[] = Object.values(KITS);
/** Kits a content agent has written by hand (the rest are derived from v1). */
const PILOTS = ['mcpain', 'slayclaus', 'wuhoo', 'governator', 'bride', 'deadfool', 'tuxinator', 'wolfgang', 'germinator', 'riley', 'bones', 'ohno', 'maxine', 'juan', 'yeti', 'robochop', 'ian', 'shhnobi', 'gran', 'creditor', 'major', 'smirk', 'bossman'];

/** [min, max] tick of the first active hitbox, per normal. */
const STARTUP: Partial<Record<string, [number, number]>> = {
  lp: [3, 5], lk: [3, 6], hp: [5, 9], hk: [7, 11], b_hk: [10, 14], cr_lp: [3, 5], cr_lk: [3, 6], cr_hp: [6, 10], cr_hk: [8, 12],
  j_lp: [3, 5], j_lk: [3, 5], j_hp: [5, 9], j_hk: [5, 9],
};
const NORMAL_MAX_DAMAGE = 14;
const NORMAL_MAX_TICKS = 60;
const SPECIAL_STARTUP: [number, number] = [2, 20];
const SPECIAL_MAX_TICKS = 150;
const SPECIAL_MAX_DAMAGE = 14;
const SIGNATURE_DAMAGE: [number, number] = [12, 20];
const SUPER_TOTAL_DAMAGE: [number, number] = [25, 70];
const ENTITY_MAX_DAMAGE = 16;
const PROJ_MAX_SPEED = 10;

function hitsOf(m: MoveDef): { hit: HitDef; tick: number }[] {
  const out: { hit: HitDef; tick: number }[] = [];
  let t = 0;
  for (const p of m.phases) {
    for (const h of p.hitboxes ?? []) out.push({ hit: h.hit, tick: t + (h.from ?? 0) });
    if (p.release) out.push({ hit: p.release, tick: t });
    t += p.ticks;
  }
  return out;
}

const totalTicks = (m: MoveDef): number => m.phases.reduce((t, p) => t + p.ticks, 0);

/** Rough total damage of a move: each hitbox once per rehit window, plus spawned shots. */
function totalDamage(k: KitDef, m: MoveDef): number {
  let sum = 0;
  for (const p of m.phases) {
    for (const h of p.hitboxes ?? []) {
      const span = (h.to ?? p.ticks) - (h.from ?? 0);
      sum += h.hit.damage * (h.hit.rehit ? Math.max(1, Math.floor(span / h.hit.rehit)) : 1);
    }
    for (const s of p.spawn ?? []) sum += k.entities[s.entity]?.hit?.damage ?? 0;
  }
  return sum;
}

describe.each(ALL.map((k) => [k.id, k] as const))('kit %s', (_id, kit) => {
  it('has the full v2 move set and valid phase data', () => {
    for (const slot of NORMAL_SLOTS) expect(kit.moves[kit.normals[slot]], slot).toBeDefined();
    expect(kit.specials).toHaveLength(3);
    for (const id of [kit.recovery, kit.throwMove, kit.weapon.move, kit.superMove.move, ...kit.specials.map((s) => s.move)]) {
      expect(kit.moves[id], id).toBeDefined();
    }
    for (const [key, m] of Object.entries(kit.moves)) {
      expect(m.id).toBe(key);
      expect(m.phases.length).toBeGreaterThan(0);
      for (const p of m.phases) {
        expect(Number.isInteger(p.ticks) && p.ticks >= 1, `${key} ticks`).toBe(true);
        expect(ANIM_NAMES).toContain(p.anim);
        for (const h of p.hitboxes ?? []) {
          expect(h.w > 0 && h.h > 0).toBe(true);
          expect((h.from ?? 0) < (h.to ?? p.ticks)).toBe(true);
          if (h.hit.status) expect(h.hit.status.ticks).toBeGreaterThan(0);
        }
        for (const s of p.spawn ?? []) expect(kit.entities[s.entity], `${key} spawns ${s.entity}`).toBeDefined();
        if (p.counter) expect(kit.moves[p.counter.move]).toBeDefined();
      }
      if (m.chain) expect(kit.moves[m.chain.move]).toBeDefined();
      if (m.onGrab) expect(kit.moves[m.onGrab]).toBeDefined();
      if (m.onGrabBack) expect(kit.moves[m.onGrabBack]).toBeDefined();
      if (m.cancel) expect(m.cancel.from).toBeLessThan(m.cancel.to);
    }
    for (const [k, e] of Object.entries(kit.entities)) {
      if (e.explode) expect(kit.entities[e.explode], `${k} explodes`).toBeDefined();
      expect(e.life).toBeGreaterThan(0);
      expect(e.sprite).toMatch(/^[a-z0-9_]+$/);
    }
  });

  it('specials: three distinct motions, Easy directions f, b and d once each, cooldowns', () => {
    const sp = kit.specials;
    expect(sp.map((s) => s.easy).sort()).toEqual(['b', 'd', 'f']);
    expect(new Set(sp.map((s) => s.motion + s.button)).size).toBe(3);
    for (const s of sp) {
      const m = kit.moves[s.move];
      expect(m.kind).toBe('special');
      expect(m.name).toBe(s.name);
      expect(m.phases[0].ticks, `${s.move} wind-up`).toBeGreaterThanOrEqual(SPECIAL_STARTUP[0]);
      expect(m.phases[0].ticks, `${s.move} wind-up`).toBeLessThanOrEqual(SPECIAL_STARTUP[1]);
      expect(totalTicks(m), `${s.move} length`).toBeLessThanOrEqual(SPECIAL_MAX_TICKS);
      expect((m.cooldown ?? 0) >= 30 || m.airOnce, `${s.move} cooldown`).toBe(true);
    }
    // exactly one recovery move, once per airtime
    const recs = Object.values(kit.moves).filter((m) => m.recovery);
    expect(recs.map((m) => m.id)).toEqual([kit.recovery]);
    expect(kit.moves[kit.recovery].airOnce).toBe(true);
  });

  it('normals, strings and the signature stay inside the frame-data and damage budget', () => {
    for (const [slot, range] of Object.entries(STARTUP)) {
      const m = kit.moves[kit.normals[slot as keyof typeof kit.normals]];
      const first = Math.min(...hitsOf(m).map((h) => h.tick));
      expect(first, `${slot} startup`).toBeGreaterThanOrEqual(range![0]);
      expect(first, `${slot} startup`).toBeLessThanOrEqual(range![1]);
      expect(totalTicks(m), `${slot} length`).toBeLessThanOrEqual(NORMAL_MAX_TICKS);
      for (const { hit } of hitsOf(m)) expect(hit.damage, `${slot} damage`).toBeLessThanOrEqual(NORMAL_MAX_DAMAGE);
      expect(m.cancel, `${slot} cancel window`).toBeDefined();
    }
    // lows and overheads where the block rules expect them
    expect(hitsOf(kit.moves[kit.normals.cr_lk])[0].hit.level).toBe('low');
    expect(hitsOf(kit.moves[kit.normals.cr_hk])[0].hit).toMatchObject({ level: 'low', knockdown: true });
    expect(hitsOf(kit.moves[kit.normals.j_hp])[0].hit.level).toBe('overhead');
    const sig = kit.moves[kit.normals.f_hp];
    expect(sig.kind).toBe('signature');
    for (const { hit } of hitsOf(sig)) {
      expect(hit.damage).toBeGreaterThanOrEqual(SIGNATURE_DAMAGE[0]);
      expect(hit.damage).toBeLessThanOrEqual(SIGNATURE_DAMAGE[1]);
      expect(hit.breaksShield).toBe(true);
    }
    expect(kit.strings.length).toBeGreaterThanOrEqual(2);
    expect(kit.strings.length).toBeLessThanOrEqual(3);
    for (const st of kit.strings) {
      expect(st.steps.length).toBeGreaterThanOrEqual(2);
      for (const s of st.steps) expect(kit.moves[s.move], `${st.name} ${s.move}`).toBeDefined();
      // the first step is the plain standing normal, so the string starts from neutral
      expect(st.steps[0].move).toBe(kit.normals[st.steps[0].button]);
    }
    for (const [key, m] of Object.entries(kit.moves)) {
      for (const { hit } of hitsOf(m)) {
        expect(hit.kbGrowth, `${key} growth`).toBeLessThanOrEqual(102);
        expect(hit.kbBase, `${key} base`).toBeLessThanOrEqual(55);
        if (m.kind === 'special' || m.kind === 'weapon') expect(hit.damage, `${key} damage`).toBeLessThanOrEqual(SPECIAL_MAX_DAMAGE);
        if (hit.status) expect(hit.status.ticks <= STATUS_CAPS[hit.status.kind] || kit.id.startsWith('lab')).toBe(true);
      }
    }
    for (const [k, e] of Object.entries(kit.entities)) {
      if (e.hit) expect(e.hit.damage, `${k} damage`).toBeLessThanOrEqual(ENTITY_MAX_DAMAGE);
      if (e.kind === 'proj' || e.kind === 'boom' || e.kind === 'arc') {
        expect(Math.abs(e.vel?.x ?? 0), `${k} speed`).toBeLessThanOrEqual(PROJ_MAX_SPEED);
        expect(e.maxPerOwner, `${k} limited per hero`).toBeGreaterThan(0);
        expect(e.maxPerOwner!).toBeLessThanOrEqual(10);
      }
    }
  });

  it(`strong specials have a wind-up of ${WINDUP_MIN}+ ticks (counters, grabs, throws, supers and the signature excepted)`, () => {
    for (const [key, m] of Object.entries(kit.moves)) {
      if (m.kind !== 'special' && m.kind !== 'weapon') continue;
      if (m.tags.includes('counter') || m.tags.includes('grab')) continue;
      for (const { hit, tick } of hitsOf(m)) {
        if (isStrong(hit)) expect(tick, `${key} wind-up`).toBeGreaterThanOrEqual(WINDUP_MIN);
      }
    }
  });

  it('weapon, throw, super, ability and finisher are complete', () => {
    expect(kit.weapon.ammo).toBeGreaterThanOrEqual(3);
    expect(kit.weapon.ammo).toBeLessThanOrEqual(12);
    expect(kit.weapon.refill).toBeGreaterThanOrEqual(30);
    expect(kit.moves[kit.weapon.move].kind).toBe('weapon');
    const th = kit.moves[kit.throwMove];
    expect(th.kind).toBe('throw');
    expect(kit.moves[th.onGrab!].breakable).toBeGreaterThan(0);
    expect(kit.moves[th.onGrabBack!].breakable).toBeGreaterThan(0);
    const sup = kit.moves[kit.superMove.move];
    expect(sup.kind).toBe('super');
    expect(sup.phases[0].invuln).toBe(true);
    const dmg = totalDamage(kit, sup);
    expect(dmg, 'super damage').toBeGreaterThanOrEqual(SUPER_TOTAL_DAMAGE[0]);
    expect(dmg, 'super damage').toBeLessThanOrEqual(SUPER_TOTAL_DAMAGE[1]);
    if (kit.ability.type !== 'none') expect(kit.ability.name.length).toBeGreaterThan(2);
    const fin = kit.finisher;
    expect(['bf', 'db', 'df']).toContain(fin.motion);
    expect(fin.steps.length).toBeGreaterThanOrEqual(2);
    const gag = fin.steps.reduce((t, s) => t + s.ticks, 0);
    expect(gag, 'finisher length').toBeGreaterThanOrEqual(60);
    expect(gag, 'finisher length').toBeLessThanOrEqual(300);
    expect(fin.caption).toMatch(/^arena\.gag\./);
    expect(ARENA_STRINGS[fin.caption.slice('arena.'.length)], fin.caption).toBeDefined();
  });
});

describe('roster rules', () => {
  it('weights follow the weight class and speed follows the speed column', () => {
    for (const k of SHIPPED) {
      expect(k.stats.weight).toBe({ L: 85, M: 100, H: 118 }[k.weightClass]);
      expect(k.stats.runSpeed).toBeCloseTo(2.6 + 0.5 * k.speed);
    }
    expect(getKit('deadfool').stats.runSpeed).toBeGreaterThan(getKit('tuxinator').stats.runSpeed);
    expect(getKit('deadfool').stats.weight).toBeLessThan(getKit('governator').stats.weight);
  });

  it('the pilots are hand-made v2 kits with an ability; the rest are derived', () => {
    for (const k of SHIPPED) {
      if (PILOTS.includes(k.id)) {
        expect(k.derived, k.id).toBe(false);
        expect(k.ability.type, k.id).not.toBe('none');
        expect(k.finisher.caption).toBe(`arena.gag.${k.id}`);
      } else {
        expect(k.derived, k.id).toBe(true);
      }
    }
  });

  it('all 23 heroes keep their CHARACTERS.md signature and special names', () => {
    // [signature, special 1, special 2, special 3, recovery]. Derived kits: v1 neutral -> 1, down -> 2, side -> 3, up -> recovery.
    const table: Record<string, [string, string, string, string, string]> = {
      tuxinator: ['Sudo Punch', 'Root Access', 'Kernel Panic', 'Penguin Slide', 'Reboot'],
      mcpain: ['Bad Day Haymaker', 'Vent Crawl', 'Office Chair Express', 'Broken Glass Stomp', 'Fire Hose Swing'],
      bride: ['Something Borrowed', 'Bouquet Toss', 'Cake Cutter', 'Cold Feet', 'Veil Glide'],
      deadfool: ['Punchline', 'Rubber Chicken', 'Plot Armor', 'Pratfall', 'Confetti Cannon'],
      governator: ['Veto Slam', 'Filibuster', 'Mud Camo', 'Campaign Charge', 'Rope Ladder'],
      wolfgang: ['Crescendo', 'Explosive Sonata', 'Encore', 'Allegro', 'High C'],
      wuhoo: ['One-Inch Ouch', 'Chi-Yah!', 'Beard Whirl', 'Hundred Slaps', 'Crane Hop'],
      germinator: ['Deep Clean', 'Sanitizer Spray', 'Quarantine', 'Wet Floor', 'Steam Jet'],
      riley: ['Loader Lariat', 'Blowtorch', 'Airlock', 'Forklift', 'Thruster Pack'],
      bones: ['Bone to Pick', 'Whip Crack', 'Fall Apart', 'Boulder Dash', 'Grapple Whip'],
      ohno: ['Shaken AND Stirred', 'Exploding Pen', 'Oil Slick', 'Ejector Seat', 'Umbrella Copter'],
      maxine: ['Tyre Iron Tornado', 'Hubcap', 'Fuel Dump', 'Road Rage', 'Nitro Boost'],
      juan: ['Deja Vu', 'Glitch Shot', 'Lag Dash', 'Lean Back', 'Upload'],
      yeti: ['Pencil Pusher', 'Snowball Contract', 'Cold Stare', 'Avalanche', 'Ice Pillar'],
      robochop: ["Citizen's Arrest", 'Taser Dart', 'Riot Wall', 'Board Breaker', 'Jet Boots'],
      ian: ['The Big Snip', 'Blow Dry', 'Hairspray', 'Close Shave', 'Barber Pole Vault'],
      shhnobi: ['Hardcover', 'Silent Step', 'SHHH!', 'Dust Jacket', 'Paper Crane'],
      gran: ['Handbag of Holding', 'Knitting Needles', 'Garlic Bomb', 'Rocking Chair', 'Bat Lift'],
      creditor: ['Final Notice', 'Repo Net', 'Compound Interest', 'Seize Assets', 'Cloak Leap'],
      major: ['Attitude Adjustment', 'Give Me Twenty!', 'Rocket Fist', 'Drill Charge', 'Malfunction'],
      smirk: ['Take Two', 'Slow-Mo Dive', 'Stay in Character', 'Prop Department', 'Stunt Wire'],
      bossman: ['Dance Break', 'Speakerphone Scream', "You're Fired", 'Cash Stack', 'Helicopter Call'],
      slayclaus: ['The Naughty Stick', 'Sleigh Dash', 'Chimney Drop', 'Naughty List', 'Reindeer Lift'],
    };
    expect(Object.keys(table).sort()).toEqual(CHARACTERS.map((c) => c.arenaKitId).sort());
    for (const [id, names] of Object.entries(table)) {
      const k = getKit(id);
      expect(hasOwnKit(id)).toBe(true);
      expect([k.moves[k.normals.f_hp].name, ...k.specials.map((s) => s.name), k.moves[k.recovery].name], id).toEqual(names);
    }
  });

  it('every hero has an answer to projectiles (a weapon of their own at least)', () => {
    for (const k of SHIPPED) expect(k.moves[k.weapon.move].phases.some((p) => p.spawn?.length || p.hitboxes?.length), k.id).toBe(true);
  });

  it('all 23 heroes are playable: unknown kits fall back to the default kit', () => {
    expect(CHARACTERS.length).toBe(23);
    for (const c of CHARACTERS) {
      const k = getKit(c.arenaKitId);
      expect(k.id === c.arenaKitId || k.id === 'default').toBe(true);
    }
    expect(getKit('no_such_hero').id).toBe('default');
    const sim = createArenaSim({ players: [{ kitId: 'no_such_hero' }, { kitId: 'wolfgang' }], seed: 2 });
    expect(sim.state.fighters.map((f) => f.kitId)).toEqual(['default', 'wolfgang']);
  });

  it('the heroes feel different: distinct stats, frame data and special tags', () => {
    const sig = (k: KitDef) => JSON.stringify([
      k.stats.weight, k.stats.runSpeed, k.moves[k.normals.f_hp].phases.map((p) => p.ticks),
      k.specials.map((s) => [k.moves[s.move].tags, k.moves[s.move].phases.map((p) => p.ticks)]),
    ]);
    const heroes = SHIPPED.filter((k) => k.id !== 'default');
    expect(new Set(heroes.map(sig)).size).toBe(heroes.length);
    const names = heroes.flatMap((k) => k.specials.map((s) => s.name));
    expect(new Set(names).size).toBe(names.length);
  });

  it('kitMoveNames gives five move names of every hero for the menus', () => {
    for (const c of CHARACTERS) {
      const n = kitMoveNames(c.arenaKitId);
      const k = getKit(c.arenaKitId);
      expect(n).toEqual({
        heavy: k.moves[k.normals.f_hp].name, neutral: k.specials[0].name, down: k.specials[1].name, side: k.specials[2].name,
        up: k.moves[k.recovery].name,
      });
      for (const name of Object.values(n)) expect(name.length).toBeGreaterThan(2);
    }
  });

  it('kitMoveList lists specials with motions and Easy inputs, strings, weapon, throw, super and finisher', () => {
    const rows = kitMoveList('mcpain');
    const groups = rows.map((r) => r.group);
    for (const g of ['special', 'string', 'signature', 'weapon', 'throw', 'recovery', 'super', 'finisher', 'ability'] as const) {
      expect(groups, g).toContain(g);
    }
    const vent = rows.find((r) => r.name === 'Vent Crawl')!;
    expect(vent.input).toEqual(['b', 'f', 'k']);
    expect(vent.easy).toEqual(['f', 'r1']);
    expect(rows.find((r) => r.group === 'finisher')!.input).toEqual(['d', 'f', 'hp']);
  });
});
